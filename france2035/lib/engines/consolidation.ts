/**
 * Consolidation budgétaire d'un ensemble de mesures.
 *
 * Règles appliquées :
 * - une dépense pèse toujours intégralement sur le solde ;
 * - une économie ou une recette n'est comptée qu'après application d'un taux de réalisation,
 *   et une mesure « incertaine » est exclue du solde simulé sauf choix explicite de l'utilisateur ;
 * - deux économies portant sur la même assiette budgétaire sont signalées (double comptage) ;
 * - les économies issues de la transformation de l'État par l'IA ne sont jamais « certaines » :
 *   une capacité de travail libérée n'est pas une économie encaissée.
 */
import type { Certainty, Measure } from "@/lib/types";

export interface ConsolidationOptions {
  /** Taux de réalisation appliqué aux économies et recettes « probables » (0–1). */
  realization: number;
  /** Inclure les mesures incertaines (à 50 % du taux de réalisation) dans le solde simulé. */
  includeUncertain: boolean;
}

export const DEFAULT_OPTIONS: ConsolidationOptions = { realization: 0.8, includeUncertain: false };

/** Coefficient appliqué au montant brut d'une économie ou d'une recette selon sa certitude. */
export function certaintyFactor(c: Certainty, o: ConsolidationOptions): number {
  if (c === "certaine") return 1;
  if (c === "probable") return o.realization;
  return o.includeUncertain ? o.realization * 0.5 : 0;
}

export interface YearImpact {
  year: number;
  /** Montant brut en régime de montée en charge, avant taux de réalisation (Md€, ≥ 0). */
  gross: number;
  /** Coûts ponctuels et de transition de l'année (Md€, ≥ 0). */
  oneOff: number;
  /** Effet sur le solde public, signé : positif = amélioration (Md€). */
  balance: number;
}

/** Profil annuel d'une mesure, de `fromYear` à `toYear` inclus. */
export function measureProfile(m: Measure, fromYear: number, toYear: number, o: ConsolidationOptions = DEFAULT_OPTIONS): YearImpact[] {
  const out: YearImpact[] = [];
  for (let year = fromYear; year <= toYear; year++) {
    if (year < m.startYear) {
      out.push({ year, gross: 0, oneOff: 0, balance: 0 });
      continue;
    }
    const k = year - m.startYear + 1;
    const ramp = Math.min(1, k / m.rampYears);
    const gross = m.annualAmount * ramp;
    const oneOff = (k === 1 ? m.initialCost : 0) + (k <= m.rampYears ? m.transitionCost : 0);
    const balance = m.type === "depense" ? -(gross + oneOff) : gross * certaintyFactor(m.certainty, o) - oneOff;
    out.push({ year, gross, oneOff, balance });
  }
  return out;
}

/** Effet total des mesures sur le solde, par année (Md€, positif = amélioration). */
export function aggregateImpact(measures: Measure[], fromYear: number, toYear: number, o: ConsolidationOptions = DEFAULT_OPTIONS): number[] {
  const n = toYear - fromYear + 1;
  const totals = new Array<number>(n).fill(0);
  for (const m of measures) {
    measureProfile(m, fromYear, toYear, o).forEach((y, i) => {
      totals[i] = (totals[i] ?? 0) + y.balance;
    });
  }
  return totals;
}

export type WarningLevel = "bloquant" | "attention";

export interface ConsolidationWarning {
  level: WarningLevel;
  code: "double-comptage" | "ia-certaine" | "recette-certaine-sans-base" | "montant-nul";
  message: string;
  measureIds: string[];
}

export function detectWarnings(measures: Measure[]): ConsolidationWarning[] {
  const warnings: ConsolidationWarning[] = [];
  const byKey = new Map<string, Measure[]>();
  for (const m of measures) {
    if (m.type === "depense") continue;
    for (const k of m.baseKeys) {
      const key = k.trim().toLowerCase();
      if (!key) continue;
      byKey.set(key, [...(byKey.get(key) ?? []), m]);
    }
  }
  for (const [key, ms] of byKey) {
    if (ms.length > 1) {
      warnings.push({
        level: "bloquant",
        code: "double-comptage",
        message: `Assiette « ${key} » mobilisée par ${ms.length} mesures : ${ms.map((m) => m.title).join(", ")}. Une même économie ou recette ne peut être comptée deux fois ; fusionnez les mesures ou répartissez explicitement l'assiette.`,
        measureIds: ms.map((m) => m.id),
      });
    }
  }
  for (const m of measures) {
    if (m.origin === "transformation-ia" && m.type === "economie" && m.certainty === "certaine") {
      warnings.push({
        level: "bloquant",
        code: "ia-certaine",
        message: `« ${m.title} » : une économie issue de la transformation par l'IA ne peut être « certaine » avant d'avoir été mesurée. La capacité de travail libérée ne devient une économie que par des non-remplacements ou des réductions de dépenses effectivement décidés.`,
        measureIds: [m.id],
      });
    }
    if (m.type !== "depense" && m.baseKeys.length === 0) {
      warnings.push({
        level: "attention",
        code: "recette-certaine-sans-base",
        message: `« ${m.title} » n'indique aucune assiette budgétaire : le contrôle des doubles comptages ne peut pas s'appliquer.`,
        measureIds: [m.id],
      });
    }
    if (m.annualAmount === 0 && m.initialCost === 0 && m.transitionCost === 0) {
      warnings.push({ level: "attention", code: "montant-nul", message: `« ${m.title} » n'a aucun montant chiffré.`, measureIds: [m.id] });
    }
  }
  return warnings;
}

export interface ConsolidationSummary {
  /** Montants en régime de croisière, bruts (avant taux de réalisation). */
  newSpending: number;
  savings: number;
  newRevenue: number;
  /** Solde net en régime de croisière après taux de réalisation (positif = amélioration). */
  netBalance: number;
  /** Économies et recettes certaines ou probables (brutes). */
  identifiedFinancing: number;
  /** Économies et recettes incertaines (brutes), exclues par défaut du solde. */
  uncertainFinancing: number;
  oneOffCosts: number;
  byPerimeter: Record<string, number>;
  warnings: ConsolidationWarning[];
  blocked: boolean;
}

export function consolidate(measures: Measure[], o: ConsolidationOptions = DEFAULT_OPTIONS): ConsolidationSummary {
  let newSpending = 0;
  let savings = 0;
  let newRevenue = 0;
  let netBalance = 0;
  let identified = 0;
  let uncertain = 0;
  let oneOff = 0;
  const byPerimeter: Record<string, number> = {};
  for (const m of measures) {
    oneOff += m.initialCost + m.transitionCost * m.rampYears;
    let net: number;
    if (m.type === "depense") {
      newSpending += m.annualAmount;
      net = -m.annualAmount;
    } else {
      if (m.type === "economie") savings += m.annualAmount;
      else newRevenue += m.annualAmount;
      if (m.certainty === "incertaine") uncertain += m.annualAmount;
      else identified += m.annualAmount;
      net = m.annualAmount * certaintyFactor(m.certainty, o);
    }
    netBalance += net;
    byPerimeter[m.perimeter] = (byPerimeter[m.perimeter] ?? 0) + net;
  }
  const warnings = detectWarnings(measures);
  return {
    newSpending,
    savings,
    newRevenue,
    netBalance,
    identifiedFinancing: identified,
    uncertainFinancing: uncertain,
    oneOffCosts: oneOff,
    byPerimeter,
    warnings,
    blocked: warnings.some((w) => w.level === "bloquant"),
  };
}
