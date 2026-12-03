/**
 * Analyseurs purs (sans réseau) des formats des sources publiques. Testés sur des réponses réelles
 * enregistrées dans tests/fixtures/. Chaque analyseur refuse un format inattendu au lieu de deviner.
 */
import { parseCsv } from "@/lib/engines/intelligence";
import { byPeriod, normalizePeriod } from "./http";
import { ConnectorError, type ObsStatus, type Observation } from "./types";

export interface ParsedSeries {
  label: string;
  unit: string;
  frequency: "A" | "T" | "M";
  observations: Observation[];
  sourceUpdatedAt: string | null;
}

function freqOf(periods: string[]): "A" | "T" | "M" {
  const p = periods[0] ?? "";
  return p.includes("-T") ? "T" : p.includes("-") ? "M" : "A";
}

/* ------------------------------------------------------------ Eurostat (JSON-stat 2.0) */

const EUROSTAT_STATUS: Record<string, ObsStatus> = { p: "provisoire", e: "estime", b: "rupture", d: "definition-differente" };

interface JsonStat {
  label?: string;
  updated?: string;
  id: string[];
  size: number[];
  dimension: Record<string, { label?: string; category: { index: Record<string, number>; label?: Record<string, string> } }>;
  value: Record<string, number> | (number | null)[];
  status?: Record<string, string> | string[];
  error?: unknown;
}

/** La requête doit filtrer toutes les dimensions sauf le temps à une seule valeur. */
export function parseEurostat(raw: unknown): ParsedSeries {
  const j = raw as JsonStat;
  if (j?.error) throw new ConnectorError("http", `Eurostat : ${JSON.stringify(j.error).slice(0, 200)}`);
  if (!j?.id || !j.dimension?.time) throw new ConnectorError("format", "Réponse Eurostat sans dimension temporelle");
  const multi = j.id.filter((d, i) => d !== "time" && (j.size[i] ?? 0) > 1);
  if (multi.length) throw new ConnectorError("format", `Requête Eurostat ambiguë : plusieurs valeurs pour ${multi.join(", ")}`);
  const timeIdx = j.dimension.time.category.index;
  const byPos = new Map(Object.entries(timeIdx).map(([k, v]) => [v, k]));
  const values = Array.isArray(j.value) ? Object.fromEntries(j.value.map((v, i) => [String(i), v])) : j.value;
  const status = Array.isArray(j.status) ? Object.fromEntries(j.status.map((v, i) => [String(i), v])) : (j.status ?? {});
  const obs: Observation[] = [];
  for (const [pos, v] of Object.entries(values)) {
    if (v === null || v === undefined || !Number.isFinite(v)) continue;
    const period = normalizePeriod(byPos.get(Number(pos)) ?? "");
    if (!period) continue;
    const s = (status as Record<string, string>)[pos];
    obs.push({ period, value: v, status: s ? (EUROSTAT_STATUS[s] ?? "inconnu") : "definitif" });
  }
  if (!obs.length) throw new ConnectorError("vide", "Aucune observation Eurostat pour ce filtre");
  obs.sort(byPeriod);
  const unitDim = j.dimension.unit;
  const unitCode = unitDim ? Object.keys(unitDim.category.index)[0] : undefined;
  const unit = (unitCode && unitDim?.category.label?.[unitCode]) || unitCode || "";
  return { label: j.label ?? "", unit, frequency: freqOf(obs.map((o) => o.period)), observations: obs, sourceUpdatedAt: j.updated ?? null };
}

/* ------------------------------------------------------------ INSEE BDM (SDMX 2.1 XML) */

function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([A-Z_]+)="([^"]*)"/g)) out[m[1]!] = decodeXml(m[2]!);
  return out;
}
function decodeXml(s: string): string {
  return s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

const INSEE_STATUS: Record<string, ObsStatus> = { A: "definitif", P: "provisoire", SD: "provisoire", DEF: "definitif", E: "estime" };

/** Analyse une réponse SDMX « StructureSpecificData » de la BDM contenant une seule série. */
export function parseInseeSdmx(xml: string): ParsedSeries & { idbank: string; stopped: boolean } {
  if (!xml.includes("StructureSpecificData")) throw new ConnectorError("format", "Réponse INSEE non SDMX");
  const series = [...xml.matchAll(/<Series\s([^>]*)>([\s\S]*?)<\/Series>/g)];
  if (series.length !== 1) throw new ConnectorError(series.length ? "format" : "vide", `INSEE : ${series.length} série(s) dans la réponse, 1 attendue`);
  const a = attrs(series[0]![1]!);
  const obs: Observation[] = [];
  for (const m of series[0]![2]!.matchAll(/<Obs\s([^>]*)\/>/g)) {
    const o = attrs(m[1]!);
    const value = Number(o.OBS_VALUE);
    const period = normalizePeriod(o.TIME_PERIOD ?? "");
    if (!period || o.OBS_VALUE === undefined || o.OBS_VALUE === "" || !Number.isFinite(value)) continue;
    const qual = o.OBS_QUAL ?? o.OBS_STATUS ?? "";
    obs.push({ period, value, status: INSEE_STATUS[qual] ?? "inconnu" });
  }
  if (!obs.length) throw new ConnectorError("vide", "Série INSEE sans observation");
  obs.sort(byPeriod);
  const mult = Number(a.UNIT_MULT ?? 0);
  const unit = [a.UNIT_MEASURE ?? "", mult ? `×10^${mult}` : ""].filter(Boolean).join(" ");
  const title = a.TITLE_FR ?? "";
  return {
    idbank: a.IDBANK ?? "",
    label: title,
    unit,
    frequency: a.FREQ === "T" ? "T" : a.FREQ === "M" ? "M" : "A",
    observations: obs,
    sourceUpdatedAt: a.LAST_UPDATE ?? null,
    stopped: /série arrêtée/i.test(title),
  };
}

/* ------------------------------------------------------------ Banque mondiale */

export function parseWorldBank(raw: unknown): ParsedSeries {
  if (!Array.isArray(raw) || raw.length < 2) {
    const msg = Array.isArray(raw) ? JSON.stringify(raw[0]).slice(0, 200) : "format inattendu";
    throw new ConnectorError("format", `Banque mondiale : ${msg}`);
  }
  const [meta, rows] = raw as [{ lastupdated?: string }, { date: string; value: number | null; indicator: { value: string } }[] | null];
  if (!rows?.length) throw new ConnectorError("vide", "Banque mondiale : aucune ligne");
  const obs: Observation[] = [];
  for (const r of rows) {
    const period = normalizePeriod(r.date);
    if (period && r.value !== null && Number.isFinite(r.value)) obs.push({ period, value: r.value, status: "inconnu" });
  }
  if (!obs.length) throw new ConnectorError("vide", "Banque mondiale : toutes les valeurs sont vides");
  obs.sort(byPeriod);
  return { label: rows[0]!.indicator.value, unit: "", frequency: "A", observations: obs, sourceUpdatedAt: meta.lastupdated ?? null };
}

/* ------------------------------------------------------------ FMI (DataMapper) */

export function parseImfDataMapper(raw: unknown, indicator: string, country: string): ParsedSeries {
  const values = (raw as { values?: Record<string, Record<string, Record<string, number>>> })?.values?.[indicator]?.[country];
  if (!values) throw new ConnectorError("vide", `FMI : pas de valeurs pour ${indicator}/${country}`);
  const obs = Object.entries(values)
    .map(([y, v]) => ({ period: normalizePeriod(y), value: v }))
    .filter((o): o is { period: string; value: number } => !!o.period && Number.isFinite(o.value))
    .map((o) => ({ ...o, status: "inconnu" as ObsStatus }))
    .sort(byPeriod);
  if (!obs.length) throw new ConnectorError("vide", "FMI : série vide");
  return { label: indicator, unit: "", frequency: "A", observations: obs, sourceUpdatedAt: null };
}

/* ------------------------------------------------------------ OCDE (SDMX CSV avec libellés) */

export function parseOecdCsv(text: string): ParsedSeries {
  if (text.startsWith("NoRecordsFound") || !text.trim()) throw new ConnectorError("vide", "OCDE : aucune observation");
  const rows = parseCsv(text);
  if (!rows.length || !("TIME_PERIOD" in rows[0]!) || !("OBS_VALUE" in rows[0]!)) throw new ConnectorError("format", "OCDE : colonnes TIME_PERIOD/OBS_VALUE absentes");
  const keys = new Set(rows.map((r) => r.STRUCTURE_ID + "|" + Object.entries(r).filter(([k]) => k !== "TIME_PERIOD" && k !== "OBS_VALUE" && k !== "Time period" && k !== "Observation value" && k !== "OBS_STATUS" && k !== "Observation status").map(([, v]) => v).join("|")));
  if (keys.size > 1) throw new ConnectorError("format", `OCDE : ${keys.size} séries dans la réponse, 1 attendue`);
  const obs: Observation[] = [];
  for (const r of rows) {
    const period = normalizePeriod(r.TIME_PERIOD ?? "");
    const v = Number(r.OBS_VALUE);
    if (period && r.OBS_VALUE !== "" && Number.isFinite(v)) obs.push({ period, value: v, status: r.OBS_STATUS === "P" ? "provisoire" : r.OBS_STATUS === "E" ? "estime" : r.OBS_STATUS === "A" ? "definitif" : "inconnu" });
  }
  if (!obs.length) throw new ConnectorError("vide", "OCDE : valeurs vides");
  obs.sort(byPeriod);
  const r0 = rows[0]!;
  return { label: r0.STRUCTURE_NAME ?? "", unit: r0["Unit of measure"] ?? r0.UNIT_MEASURE ?? "", frequency: freqOf(obs.map((o) => o.period)), observations: obs, sourceUpdatedAt: null };
}

/* ------------------------------------------------------------ Opendatasoft (catalogue) */

export interface OdsDataset {
  id: string;
  title: string;
  publisher: string | null;
  modified: string | null;
  records: number | null;
}

export function parseOdsCatalog(raw: unknown): { total: number; datasets: OdsDataset[] } {
  const j = raw as { total_count?: number; results?: Record<string, unknown>[]; error_code?: string; message?: string };
  if (j?.error_code) throw new ConnectorError("http", `Opendatasoft : ${j.message ?? j.error_code}`);
  if (!Array.isArray(j?.results)) throw new ConnectorError("format", "Opendatasoft : champ results absent");
  return {
    total: j.total_count ?? j.results.length,
    datasets: j.results.map((r) => ({
      id: String(r.dataset_id ?? ""),
      title: String(r.title ?? r.dataset_id ?? ""),
      publisher: (r.publisher as string) ?? null,
      modified: (r.modified as string) ?? null,
      records: typeof r.records_count === "number" ? r.records_count : null,
    })),
  };
}
