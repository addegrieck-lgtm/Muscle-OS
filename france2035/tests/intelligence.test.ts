import { describe, expect, it } from "vitest";
import { DATA_POINTS } from "@/lib/data/indicators";
import { detectContradictions, importDataPoints, parseCsv } from "@/lib/engines/intelligence";

const header = "id;indicator;label;value;unit;sourceId;url;publication;publishedAt;collectedAt;period;methodology;perimeter;kind;reliability;notes";

describe("import de données", () => {
  it("analyse un CSV avec guillemets et séparateur point-virgule", () => {
    const rows = parseCsv('a;b\n"x;y";"il dit ""oui"""\n');
    expect(rows).toEqual([{ a: "x;y", b: 'il dit "oui"' }]);
  });

  it("importe une ligne valide et refuse une ligne sans source ni nature", () => {
    const csv = `${header}\nimp.test.2025;dette-pib-courant;Dette;115,2;% PIB;insee;https://www.insee.fr/x;Test;2026-05;2026-12-03;Fin 2025;Maastricht;apu;estimation;moyenne;\nimp.bad;x;y;1;% PIB;inconnue;https://a.b;p;2026;2026-12-03;2025;m;apu;officielle;elevee;`;
    const r = importDataPoints(csv, "csv");
    expect(r.valid).toHaveLength(1);
    expect(r.valid[0]!.value).toBe(115.2);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]!.message).toMatch(/registre/);
  });

  it("refuse une donnée sans nature (officielle, estimation…)", () => {
    const r = importDataPoints(JSON.stringify({ id: "a", indicator: "x", label: "x", value: 1, unit: "%", sourceId: "insee", url: "https://www.insee.fr", publication: "p", publishedAt: "2026", collectedAt: "2026-12-03", period: "2025", methodology: "m", perimeter: "apu", reliability: "elevee" }), "json");
    expect(r.valid).toHaveLength(0);
  });

  it("refuse le JSON illisible sans planter", () => {
    expect(importDataPoints("{", "json").errors[0]!.message).toMatch(/illisible/);
  });
});

describe("détection de contradictions", () => {
  it("signale une valeur importée divergente pour le même indicateur et la même période", () => {
    const r = importDataPoints(`${header}\nimp.test.2025;dette-pib-courant;Dette;115,2;% PIB;insee;https://www.insee.fr/x;Test;2026-05;2026-12-03;Fin 2025;Maastricht;apu;estimation;moyenne;`, "csv");
    const c = detectContradictions([...DATA_POINTS, ...r.valid]);
    expect(c.some((x) => x.indicator === "dette-pib-courant" && x.period === "Fin 2025")).toBe(true);
  });

  it("le jeu de référence ne contient pas de contradiction", () => {
    expect(detectContradictions(DATA_POINTS)).toEqual([]);
  });
});
