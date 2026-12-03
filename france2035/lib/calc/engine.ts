/**
 * Moteur de calcul traçable, indépendant de l'interface.
 *
 * Toute exécution produit une `CalcTrace` qui conserve : les données d'entrée, les hypothèses
 * (chacune avec sa nature : officielle, hypothèse, calcul…), la formule, la version du calcul, la
 * date, le résultat et les limites. Deux empreintes SHA-256 (entrées canoniques, résultat) permettent
 * de vérifier qu'une même entrée redonne le même résultat avec la même version.
 */
import type { DataKind } from "@/lib/types";

export interface Assumption {
  key: string;
  label: string;
  value: unknown;
  kind: DataKind;
  /** Référence de la donnée (identifiant de DataPoint, série collectée…) quand elle existe. */
  reference?: string;
}

export interface CalculationDef<I = unknown, O = unknown> {
  id: string;
  /** Version sémantique : à incrémenter dès qu'une formule ou une valeur par défaut change. */
  version: string;
  title: string;
  description: string;
  formula: string;
  limits: string[];
  /** Valide et normalise l'entrée ; lève une erreur lisible sinon. */
  parse(raw: unknown): I;
  assumptions(input: I): Assumption[];
  run(input: I): O;
}

export interface CalcTrace<O = unknown> {
  calcId: string;
  calcVersion: string;
  title: string;
  formula: string;
  inputs: unknown;
  assumptions: Assumption[];
  result: O;
  limits: string[];
  inputHash: string;
  resultHash: string;
  computedAt: string;
}

/** JSON canonique : clés triées, nombres non finis refusés. Base des empreintes reproductibles. */
export function canonicalJson(v: unknown): string {
  if (v === null || typeof v !== "object") {
    if (typeof v === "number" && !Number.isFinite(v)) throw new Error("Nombre non fini dans un calcul");
    return JSON.stringify(v ?? null);
  }
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
    .join(",")}}`;
}

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export class CalcInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CalcInputError";
  }
}

export async function runCalculation<I, O>(def: CalculationDef<I, O>, raw: unknown, now: Date = new Date()): Promise<CalcTrace<O>> {
  let input: I;
  try {
    input = def.parse(raw);
  } catch (e) {
    const issues = (e as { issues?: { path: (string | number)[]; message: string }[] }).issues;
    throw new CalcInputError(issues ? issues.slice(0, 5).map((i) => `${i.path.join(".") || "entrée"} : ${i.message}`).join(" ; ") : (e as Error).message);
  }
  const result = def.run(input);
  const inputs = JSON.parse(canonicalJson(input)) as unknown;
  return {
    calcId: def.id,
    calcVersion: def.version,
    title: def.title,
    formula: def.formula,
    inputs,
    assumptions: def.assumptions(input),
    result,
    limits: def.limits,
    inputHash: await sha256Hex(`${def.id}@${def.version}:${canonicalJson(input)}`),
    resultHash: await sha256Hex(canonicalJson(result)),
    computedAt: now.toISOString(),
  };
}
