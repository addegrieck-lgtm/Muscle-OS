import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { normalizePeriod } from "@/lib/connectors/http";
import { parseEurostat, parseImfDataMapper, parseInseeSdmx, parseOdsCatalog, parseOecdCsv, parseWorldBank } from "@/lib/connectors/parsers";
import { CONNECTORS, fetchSeries } from "@/lib/connectors/registry";
import { ConnectorError } from "@/lib/connectors/types";
import { SOURCES } from "@/lib/data/sources";
import { allSeriesSpecs, CATALOG } from "@/lib/data/catalog";
import { markFailure, mergeSeries, snapshotSchema } from "@/lib/data/snapshot";
import snapshot from "@/data/collected/indicators.json";
import checks from "@/data/collected/connectors.json";

const fx = (f: string) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8");

describe("normalisation des périodes", () => {
  it("convertit les formats des sources", () => {
    expect(normalizePeriod("2025")).toBe("2025");
    expect(normalizePeriod("2026-Q3")).toBe("2026-T3");
    expect(normalizePeriod("2026Q1")).toBe("2026-T1");
    expect(normalizePeriod("2026-07")).toBe("2026-07");
    expect(normalizePeriod("2026M13")).toBeNull();
    expect(normalizePeriod("hier")).toBeNull();
  });
});

describe("analyseurs sur réponses réelles enregistrées", () => {
  it("Eurostat JSON-stat : dette des APU", () => {
    const s = parseEurostat(JSON.parse(fx("eurostat-dette.json")));
    expect(s.frequency).toBe("A");
    expect(s.observations.find((o) => o.period === "2025")?.value).toBe(115.7);
    expect(s.sourceUpdatedAt).toMatch(/^2026-/);
  });

  it("Eurostat : conserve le statut provisoire publié par la source", () => {
    const s = parseEurostat(JSON.parse(fx("eurostat-pib.json")));
    expect(s.observations.at(-1)?.status).toBe("provisoire");
  });

  it("Eurostat : refuse une requête ambiguë au lieu de choisir une série", () => {
    expect(() => parseEurostat(JSON.parse(fx("eurostat-ambigu.json")))).toThrow(/ambiguë/);
  });

  it("INSEE SDMX : taux de chômage trimestriel", () => {
    const s = parseInseeSdmx(fx("insee-chomage.xml"));
    expect(s.idbank).toBe("001688527");
    expect(s.frequency).toBe("T");
    expect(s.observations).toHaveLength(4);
    expect(s.observations.at(-1)!.period).toMatch(/^\d{4}-T[1-4]$/);
    expect(s.stopped).toBe(false);
  });

  it("INSEE : détecte une série arrêtée", () => {
    expect(parseInseeSdmx(fx("insee-arretee.xml")).stopped).toBe(true);
  });

  it("refuse une réponse vide ou d'un autre format", () => {
    expect(() => parseInseeSdmx("<html></html>")).toThrow(ConnectorError);
    expect(() => parseOecdCsv("NoRecordsFound")).toThrow(/aucune/);
    expect(() => parseWorldBank([{ message: [{ id: "120" }] }])).toThrow(ConnectorError);
  });

  it("Banque mondiale, FMI, OCDE, Opendatasoft", () => {
    const wb = parseWorldBank(JSON.parse(fx("worldbank-pop.json")));
    expect(wb.observations.length).toBeGreaterThan(0);
    const imf = parseImfDataMapper(JSON.parse(fx("imf-dette.json")), "GGXWDG_NGDP", "FRA");
    expect(imf.observations[0]!.period).toBe("2022");
    const oecd = parseOecdCsv(fx("oecd-chomage.csv"));
    expect(oecd.frequency).toBe("M");
    const ods = parseOdsCatalog(JSON.parse(fx("ods-catalog.json")));
    expect(ods.total).toBeGreaterThan(0);
  });

  it("fetchSeries signale une erreur HTTP typée (pas de valeur inventée)", async () => {
    const fake = (async () => new Response("non", { status: 404, statusText: "Not Found" })) as typeof fetch;
    await expect(fetchSeries({ connector: "insee", idbank: "001688527" }, { fetchImpl: fake, retries: 0 })).rejects.toMatchObject({ kind: "http", httpStatus: 404 });
  });

  it("fetchSeries refuse un idBank différent de celui demandé", async () => {
    const fake = (async () => new Response(fx("insee-chomage.xml"), { status: 200 })) as typeof fetch;
    await expect(fetchSeries({ connector: "insee", idbank: "000000001" }, { fetchImpl: fake })).rejects.toThrow(/attendu/);
  });
});

describe("versionnement de l'instantané", () => {
  const fresh = (values: [string, number][], at: string) => ({
    connectorId: "eurostat",
    sourceSeriesId: "x",
    label: "x",
    unit: "",
    frequency: "A" as const,
    observations: values.map(([period, value]) => ({ period, value, status: "definitif" as const })),
    requestUrl: "https://example.org/a",
    datasetUrl: "https://example.org/b",
    sourceUpdatedAt: null,
    retrievedAt: at,
  });

  it("archive l'ancienne valeur lors d'une révision et conserve les périodes disparues", () => {
    const v1 = mergeSeries("k", undefined, fresh([["2023", 1], ["2024", 2]], "2026-01-01T00:00:00.000Z"), "2026-01-01T00:00:00.000Z");
    const v2 = mergeSeries("k", v1, fresh([["2024", 2.5], ["2025", 3]], "2026-02-01T00:00:00.000Z"), "2026-02-01T00:00:00.000Z");
    expect(v2.observations.map((o) => o.period)).toEqual(["2023", "2024", "2025"]);
    expect(v2.revisions).toEqual([{ period: "2024", previousValue: 2, newValue: 2.5, previousRetrievedAt: "2026-01-01T00:00:00.000Z", detectedAt: "2026-02-01T00:00:00.000Z" }]);
  });

  it("un échec de collecte ne supprime pas les données précédentes", () => {
    const v1 = mergeSeries("k", undefined, fresh([["2024", 2]], "2026-01-01T00:00:00.000Z"), "2026-01-01T00:00:00.000Z");
    const f = markFailure("k", v1, { kind: "delai", message: "Délai dépassé" }, "2026-03-01T00:00:00.000Z", { connectorId: "eurostat", requestUrl: "u", datasetUrl: "d" });
    expect(f.observations).toEqual(v1.observations);
    expect(f.retrievedAt).toBe(v1.retrievedAt);
    expect(f.lastError?.kind).toBe("delai");
  });
});

describe("catalogue, instantané et registre", () => {
  it("l'instantané collecté est valide et couvre toutes les séries du catalogue", () => {
    const s = snapshotSchema.parse(snapshot);
    for (const spec of allSeriesSpecs()) {
      const stored = s.series[spec.key];
      expect(stored, spec.key).toBeDefined();
      // Une série sans observation doit porter une erreur explicite.
      if (!stored!.observations.length) expect(stored!.lastError).not.toBeNull();
      expect(stored!.requestUrl).toMatch(/^https:\/\//);
    }
  });

  it("chaque indicateur a une méthodologie, une définition et une série principale ou un calcul", () => {
    expect(CATALOG.length).toBeGreaterThanOrEqual(13);
    for (const d of CATALOG) {
      expect(d.methodology.length).toBeGreaterThan(20);
      expect(d.definition.length).toBeGreaterThan(10);
      expect(d.series.some((s) => s.role === "principale") || !!d.derived).toBe(true);
    }
  });

  it("les connecteurs renvoient au registre des sources et chaque vérification correspond à un connecteur", () => {
    const ids = new Set(SOURCES.map((s) => s.id));
    for (const c of CONNECTORS) if (c.sourceId) expect(ids.has(c.sourceId), c.id).toBe(true);
    const cids = new Set(CONNECTORS.map((c) => c.id));
    for (const r of checks.results) expect(cids.has(r.connectorId)).toBe(true);
    // Les sources sans API ne sont jamais déclarées opérationnelles.
    for (const r of checks.results) if (CONNECTORS.find((c) => c.id === r.connectorId)!.access === "aucune") expect(r.status).toBe("sans-api");
  });
});
