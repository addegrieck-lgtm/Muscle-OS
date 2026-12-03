/**
 * Simulateur budgétaire : dynamique de la dette publique (ensemble des administrations publiques).
 *
 * Modèle volontairement simple et entièrement explicite :
 *   PIB_t        = PIB_{t-1} × (1 + g) × (1 + π) × (1 − m × impulsion_t)   (effet de niveau des mesures)
 *   intérêts_t   = r_app,t-1 × Dette_{t-1}
 *   r_app,t      = r_app,t-1 + part_refinancée × (r_marginal − r_app,t-1)
 *   primaire_t   = s × PIB_t + mesures_t − ε × m × mesures_t
 *   solde_t      = primaire_t − intérêts_t
 *   Dette_t      = Dette_{t-1} − solde_t
 * où s est le solde primaire tendanciel en part du PIB, m le multiplicateur budgétaire et ε la
 * semi-élasticité du solde à l'activité.
 *
 * Limites (affichées dans l'interface) : pas d'ajustements stock-flux, pas de bouclage
 * macroéconomique complet, multiplicateur constant, aucune réaction de la politique monétaire.
 * Les résultats sont des ordres de grandeur conditionnels aux hypothèses, jamais des prévisions.
 */
import { aggregateImpact, type ConsolidationOptions } from "@/lib/engines/consolidation";
import type { Measure } from "@/lib/types";

export interface BaseYear {
  year: number;
  gdp: number;
  debt: number;
  /** Taux apparent de la dette (%). */
  apparentRate: number;
  /** Solde primaire (Md€, signé). */
  primaryBalance: number;
}

/** Année de départ construite à partir des données INSEE (voir lib/data/indicators.ts). */
export const BASE_2025: BaseYear = { year: 2025, gdp: 2990.9, debt: 3460.5, apparentRate: 1.96, primaryBalance: -87.8 };

export interface Assumptions {
  /** Croissance réelle annuelle (%). */
  realGrowth: number;
  /** Inflation / déflateur du PIB (%). */
  inflation: number;
  /** Taux moyen des nouvelles émissions de dette (%). */
  marginalRate: number;
  /** Part du stock de dette refinancée chaque année (0–1). */
  rolloverShare: number;
  /** Taux de réalisation des économies et recettes probables (0–1). */
  realization: number;
  includeUncertain: boolean;
  /** Multiplicateur budgétaire (effet d'un euro de consolidation sur le PIB). */
  multiplier: number;
  /** Semi-élasticité du solde public au PIB. */
  semiElasticity: number;
  /** Variation spontanée annuelle du solde primaire tendanciel (points de PIB). */
  primaryTrend: number;
}

export type ScenarioId = "prudent" | "central" | "ambitieux";

/**
 * Jeux d'hypothèses de la plateforme. Ce ne sont PAS des prévisions officielles :
 * ce sont des conventions de calcul, modifiables, destinées à encadrer l'incertitude.
 */
export const SCENARIOS: Record<ScenarioId, { label: string; description: string; assumptions: Assumptions }> = {
  prudent: {
    label: "Prudent",
    description: "Croissance faible, taux d'emprunt élevés, économies partiellement réalisées, multiplicateur fort.",
    assumptions: { realGrowth: 0.6, inflation: 1.5, marginalRate: 3.8, rolloverShare: 0.12, realization: 0.6, includeUncertain: false, multiplier: 0.8, semiElasticity: 0.6, primaryTrend: 0 },
  },
  central: {
    label: "Central",
    description: "Hypothèses intermédiaires.",
    assumptions: { realGrowth: 1.0, inflation: 1.8, marginalRate: 3.3, rolloverShare: 0.12, realization: 0.8, includeUncertain: false, multiplier: 0.6, semiElasticity: 0.6, primaryTrend: 0 },
  },
  ambitieux: {
    label: "Ambitieux",
    description: "Croissance plus forte, taux plus bas, économies intégralement réalisées, multiplicateur faible.",
    assumptions: { realGrowth: 1.4, inflation: 1.9, marginalRate: 2.9, rolloverShare: 0.12, realization: 1, includeUncertain: false, multiplier: 0.4, semiElasticity: 0.6, primaryTrend: 0 },
  },
};

export const ASSUMPTION_DOCS: Record<keyof Assumptions, { label: string; unit: string; min: number; max: number; step: number; help: string }> = {
  realGrowth: { label: "Croissance réelle", unit: "%/an", min: -2, max: 4, step: 0.1, help: "Croissance du PIB en volume hors effet des mesures." },
  inflation: { label: "Inflation (déflateur du PIB)", unit: "%/an", min: 0, max: 5, step: 0.1, help: "Hausse des prix retenue pour passer du PIB en volume au PIB en valeur." },
  marginalRate: { label: "Taux des nouvelles émissions", unit: "%", min: 0, max: 8, step: 0.1, help: "Taux moyen auquel la dette arrivant à échéance est refinancée." },
  rolloverShare: { label: "Part du stock refinancée chaque année", unit: "part", min: 0.05, max: 0.3, step: 0.01, help: "Approximation de l'inverse de la maturité moyenne de la dette." },
  realization: { label: "Taux de réalisation des économies", unit: "part", min: 0, max: 1, step: 0.05, help: "Part des économies et recettes « probables » effectivement obtenue." },
  includeUncertain: { label: "Inclure les financements incertains", unit: "", min: 0, max: 1, step: 1, help: "Par défaut exclus : une recette théorique n'est jamais considérée comme encaissée." },
  multiplier: { label: "Multiplicateur budgétaire", unit: "", min: 0, max: 1.5, step: 0.1, help: "Perte de PIB pour 1 € de consolidation (ou gain pour 1 € de dépense)." },
  semiElasticity: { label: "Semi-élasticité du solde", unit: "", min: 0, max: 1, step: 0.05, help: "Variation du solde (en points de PIB) pour 1 % de PIB en moins. Hypothèse de la plateforme, ordre de grandeur des estimations européennes à vérifier." },
  primaryTrend: { label: "Dérive du solde primaire tendanciel", unit: "pt PIB/an", min: -0.5, max: 0.5, step: 0.05, help: "0 = solde primaire 2025 maintenu en part du PIB à politique inchangée." },
};

export interface ProjectionRow {
  year: number;
  gdp: number;
  reformImpact: number;
  primaryBalance: number;
  interest: number;
  balance: number;
  balancePct: number;
  debt: number;
  debtPct: number;
  apparentRate: number;
}

export function project(base: BaseYear, a: Assumptions, measures: Measure[], horizon = 10): ProjectionRow[] {
  const from = base.year + 1;
  const to = base.year + horizon;
  const opts: ConsolidationOptions = { realization: a.realization, includeUncertain: a.includeUncertain };
  const impacts = aggregateImpact(measures, from, to, opts);
  const s0 = base.primaryBalance / base.gdp;
  const rows: ProjectionRow[] = [];
  let gdpTrend = base.gdp;
  let debt = base.debt;
  let rate = base.apparentRate / 100;
  for (let i = 0; i < horizon; i++) {
    const year = from + i;
    gdpTrend *= (1 + a.realGrowth / 100) * (1 + a.inflation / 100);
    const impact = impacts[i] ?? 0;
    // Effet de niveau sur le PIB : une consolidation (impact > 0) réduit l'activité, une dépense la soutient.
    const gdp = gdpTrend * (1 - (a.multiplier * impact) / gdpTrend);
    const interest = rate * debt;
    const s = s0 + (a.primaryTrend / 100) * (i + 1);
    const cyclical = a.semiElasticity * (gdp - gdpTrend);
    const primaryBalance = s * gdpTrend + impact + cyclical;
    const balance = primaryBalance - interest;
    debt = debt - balance;
    rows.push({
      year,
      gdp,
      reformImpact: impact,
      primaryBalance,
      interest,
      balance,
      balancePct: (balance / gdp) * 100,
      debt,
      debtPct: (debt / gdp) * 100,
      apparentRate: rate * 100,
    });
    rate = rate + a.rolloverShare * (a.marginalRate / 100 - rate);
  }
  return rows;
}

export interface HorizonDelta {
  horizon: number;
  year: number;
  balanceDelta: number;
  balancePctDelta: number;
  debtDelta: number;
  debtPctDelta: number;
}

/** Écart entre le programme et la trajectoire à politique inchangée, à 1, 3, 5 et 10 ans. */
export function compareToBaseline(base: BaseYear, a: Assumptions, measures: Measure[]): { baseline: ProjectionRow[]; withReforms: ProjectionRow[]; deltas: HorizonDelta[] } {
  const baseline = project(base, a, []);
  const withReforms = project(base, a, measures);
  const deltas = [1, 3, 5, 10].map((h) => {
    const b = baseline[h - 1]!;
    const r = withReforms[h - 1]!;
    return {
      horizon: h,
      year: r.year,
      balanceDelta: r.balance - b.balance,
      balancePctDelta: r.balancePct - b.balancePct,
      debtDelta: r.debt - b.debt,
      debtPctDelta: r.debtPct - b.debtPct,
    };
  });
  return { baseline, withReforms, deltas };
}

export interface SensitivityRow {
  parameter: string;
  low: { label: string; debtPct: number };
  high: { label: string; debtPct: number };
}

/** Analyse de sensibilité : ratio de dette à l'horizon pour des variations d'une hypothèse à la fois. */
export function sensitivity(base: BaseYear, a: Assumptions, measures: Measure[], horizon = 10): { reference: number; rows: SensitivityRow[] } {
  const last = (x: Assumptions) => project(base, x, measures, horizon).at(-1)!.debtPct;
  const reference = last(a);
  const vary = (parameter: string, key: keyof Assumptions, lowV: number, highV: number, fmt: (v: number) => string): SensitivityRow => ({
    parameter,
    low: { label: fmt(lowV), debtPct: last({ ...a, [key]: lowV }) },
    high: { label: fmt(highV), debtPct: last({ ...a, [key]: highV }) },
  });
  const pct = (v: number) => `${v.toFixed(1).replace(".", ",")} %`;
  return {
    reference,
    rows: [
      vary("Croissance réelle", "realGrowth", a.realGrowth - 1, a.realGrowth + 1, pct),
      vary("Taux des nouvelles émissions", "marginalRate", a.marginalRate - 1, a.marginalRate + 1, pct),
      vary("Inflation", "inflation", Math.max(0, a.inflation - 1), a.inflation + 1, pct),
      vary("Taux de réalisation", "realization", Math.max(0, a.realization - 0.3), Math.min(1, a.realization + 0.2), (v) => `${Math.round(v * 100)} %`),
      vary("Multiplicateur", "multiplier", Math.max(0, a.multiplier - 0.3), a.multiplier + 0.3, (v) => v.toFixed(1).replace(".", ",")),
    ],
  };
}

/**
 * Solde primaire stabilisant la dette (en part du PIB) : s* = d × (r − γ) / (1 + γ),
 * avec r le taux apparent et γ la croissance nominale.
 */
export function debtStabilizingPrimaryBalance(debtRatio: number, apparentRate: number, nominalGrowth: number): number {
  const r = apparentRate / 100;
  const g = nominalGrowth / 100;
  return ((debtRatio / 100) * (r - g)) / (1 + g) * 100;
}
