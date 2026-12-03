/**
 * Moteur 1 — Intelligence nationale : import validé de données et détection d'incohérences.
 * Les documents importés sont des données à analyser, jamais des instructions.
 */
import { SOURCES } from "@/lib/data/sources";
import { dataPointSchema, type DataPoint } from "@/lib/types";

/** Analyseur CSV minimal (séparateur « ; » ou « , », guillemets doubles). */
export function parseCsv(text: string): Record<string, string>[] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim() !== ""));
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

export interface ImportResult {
  valid: DataPoint[];
  errors: { row: number; message: string }[];
}

const NUMERIC = new Set(["value"]);

export function importDataPoints(text: string, format: "json" | "csv"): ImportResult {
  let rows: unknown[];
  try {
    rows =
      format === "json"
        ? (() => {
            const j = JSON.parse(text);
            return Array.isArray(j) ? j : [j];
          })()
        : parseCsv(text).map((r) =>
            Object.fromEntries(
              Object.entries(r).map(([k, v]) => [k, NUMERIC.has(k) ? (v === "" ? null : Number(v.replace(",", ".").replace(/\s/g, ""))) : k === "revisions" ? [] : v === "" ? undefined : v]),
            ),
          );
  } catch (e) {
    return { valid: [], errors: [{ row: 0, message: `Format illisible : ${(e as Error).message}` }] };
  }
  const known = new Set(SOURCES.map((s) => s.id));
  const result: ImportResult = { valid: [], errors: [] };
  rows.forEach((r, i) => {
    const parsed = dataPointSchema.safeParse(r);
    if (!parsed.success) {
      result.errors.push({ row: i + 1, message: parsed.error.issues.map((x) => `${x.path.join(".") || "ligne"} : ${x.message}`).join(" ; ") });
      return;
    }
    if (!known.has(parsed.data.sourceId)) {
      result.errors.push({ row: i + 1, message: `Source « ${parsed.data.sourceId} » absente du registre : ajoutez-la avant d'importer.` });
      return;
    }
    result.valid.push(parsed.data);
  });
  return result;
}

export interface Contradiction {
  indicator: string;
  period: string;
  perimeter: string;
  values: { id: string; value: number; publication: string; publishedAt: string }[];
  /** Écart relatif maximal entre valeurs. */
  spread: number;
}

/**
 * Deux données sur le même indicateur, la même période et le même périmètre mais de valeurs
 * différentes sont signalées : révision non documentée, erreur de saisie ou différence de méthode.
 */
export function detectContradictions(points: DataPoint[], tolerance = 0.001): Contradiction[] {
  const groups = new Map<string, DataPoint[]>();
  for (const p of points) {
    if (p.value === null) continue;
    const k = `${p.indicator}|${p.period}|${p.perimeter}|${p.unit}`;
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const out: Contradiction[] = [];
  for (const ps of groups.values()) {
    if (ps.length < 2) continue;
    const vals = ps.map((p) => p.value!);
    const max = Math.max(...vals);
    const min = Math.min(...vals);
    const spread = Math.abs(max) > 0 ? (max - min) / Math.abs(max) : max - min;
    if (spread > tolerance) {
      out.push({
        indicator: ps[0]!.indicator,
        period: ps[0]!.period,
        perimeter: ps[0]!.perimeter,
        values: ps.map((p) => ({ id: p.id, value: p.value!, publication: p.publication, publishedAt: p.publishedAt })),
        spread,
      });
    }
  }
  return out;
}

/** Variation entre deux périodes d'une série, en unités et en pourcentage. */
export function yearOverYear(points: DataPoint[]): { from: DataPoint; to: DataPoint; delta: number }[] {
  const sorted = [...points].filter((p) => p.value !== null).sort((a, b) => a.period.localeCompare(b.period));
  return sorted.slice(1).map((to, i) => ({ from: sorted[i]!, to, delta: to.value! - sorted[i]!.value! }));
}
