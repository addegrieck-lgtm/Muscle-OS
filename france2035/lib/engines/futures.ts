/**
 * Laboratoire des futurs possibles : combinaison de plusieurs réformes en un scénario national.
 *
 * Le moteur ne crée aucun chiffre : les montants viennent des mesures saisies par l'utilisateur
 * (hypothèses) et les interactions entre mesures sont déclarées explicitement, avec leur facteur
 * et leur justification. Il calcule ensuite, de manière reproductible :
 *   1. l'application des interactions (effets croisés) aux montants ;
 *   2. la consolidation (doubles comptages, certitudes, coûts de transition) ;
 *   3. la trajectoire de dette et de solde à 1, 3, 5 et 10 ans par rapport à la politique inchangée ;
 *   4. les contradictions et les écarts entre les objectifs affichés et les résultats calculés.
 */
import { z } from "zod";
import { BASE_2025, SCENARIOS, compareToBaseline, type Assumptions, type HorizonDelta, type ScenarioId } from "@/lib/engines/budget";
import { consolidate, type ConsolidationSummary } from "@/lib/engines/consolidation";
import { measureSchema, reformSchema, type Measure } from "@/lib/types";

export const NATIONAL_OBJECTIVES = [
  { id: "reduction-deficit", label: "Réduction du déficit public" },
  { id: "reorganisation-depenses", label: "Réorganisation des dépenses" },
  { id: "modernisation-administrative", label: "Modernisation administrative" },
  { id: "developpement-industriel", label: "Développement industriel" },
  { id: "pouvoir-achat", label: "Amélioration du pouvoir d'achat" },
  { id: "souverainete-energetique", label: "Souveraineté énergétique" },
  { id: "reforme-fiscalite", label: "Réforme de la fiscalité" },
] as const;
export type ObjectiveId = (typeof NATIONAL_OBJECTIVES)[number]["id"];

export const interactionSchema = z.object({
  id: z.string().min(1),
  /** Mesure qui produit l'effet. */
  fromMeasureId: z.string().min(1),
  /** Mesure dont le montant est modifié. */
  toMeasureId: z.string().min(1),
  effect: z.enum(["reduit", "augmente"]),
  /** Part du montant annuel de la mesure cible modifiée (0–1). Hypothèse de l'utilisateur. */
  factor: z.number().min(0).max(1),
  rationale: z.string().min(3, "Justifiez l'interaction déclarée."),
});
export type Interaction = z.infer<typeof interactionSchema>;

export const nationalScenarioSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(3),
  objectives: z.array(z.enum(NATIONAL_OBJECTIVES.map((o) => o.id) as [ObjectiveId, ...ObjectiveId[]])).default([]),
  macroScenario: z.enum(["prudent", "central", "ambitieux"]).default("central"),
  assumptionsOverride: z.record(z.string(), z.union([z.number(), z.boolean()])).default({}),
  reforms: z.array(reformSchema).default([]),
  interactions: z.array(interactionSchema).default([]),
});
export type NationalScenario = z.infer<typeof nationalScenarioSchema>;

export type CrossWarningCode = "interaction-invalide" | "interaction-circulaire" | "sens-oppose" | "objectif-non-atteint" | "reforme-dupliquee" | "aucune-mesure";

export interface CrossWarning {
  level: "bloquant" | "attention";
  code: CrossWarningCode | ConsolidationSummary["warnings"][number]["code"];
  message: string;
  measureIds: string[];
}

export interface Adjustment {
  interactionId: string;
  measureId: string;
  before: number;
  after: number;
  rationale: string;
}

export interface FuturesResult {
  measures: (Measure & { reformId: string; reformTitle: string })[];
  adjustments: Adjustment[];
  consolidation: ConsolidationSummary;
  assumptions: Assumptions;
  deltas: HorizonDelta[];
  final: { year: number; debtPct: number; balancePct: number; baselineDebtPct: number; baselineBalancePct: number };
  warnings: CrossWarning[];
  blocked: boolean;
}

function resolveAssumptions(s: NationalScenario): Assumptions {
  const base = SCENARIOS[s.macroScenario as ScenarioId].assumptions;
  const out = { ...base } as Assumptions;
  for (const [k, v] of Object.entries(s.assumptionsOverride)) {
    if (k in base && typeof v === typeof (base as unknown as Record<string, unknown>)[k]) (out as unknown as Record<string, unknown>)[k] = v;
  }
  return out;
}

export function evaluateScenario(input: NationalScenario): FuturesResult {
  const s = nationalScenarioSchema.parse(input);
  const warnings: CrossWarning[] = [];

  const seen = new Set<string>();
  for (const r of s.reforms) {
    if (seen.has(r.id)) warnings.push({ level: "bloquant", code: "reforme-dupliquee", message: `La réforme « ${r.title} » figure deux fois dans le scénario.`, measureIds: r.measures.map((m) => m.id) });
    seen.add(r.id);
  }

  const measures = s.reforms.flatMap((r) => r.measures.map((m) => ({ ...measureSchema.parse(m), reformId: r.id, reformTitle: r.title })));
  if (!measures.length) warnings.push({ level: "attention", code: "aucune-mesure", message: "Aucune mesure chiffrée : le scénario ne produit aucun effet budgétaire.", measureIds: [] });
  const byId = new Map(measures.map((m) => [m.id, m]));

  // 1. Effets croisés déclarés.
  const adjustments: Adjustment[] = [];
  const targets = new Map<string, string[]>();
  for (const it of s.interactions) {
    const from = byId.get(it.fromMeasureId);
    const to = byId.get(it.toMeasureId);
    if (!from || !to || from.id === to.id) {
      warnings.push({ level: "bloquant", code: "interaction-invalide", message: `Interaction « ${it.rationale} » : mesure source ou cible introuvable, ou identique.`, measureIds: [it.fromMeasureId, it.toMeasureId] });
      continue;
    }
    targets.set(from.id, [...(targets.get(from.id) ?? []), to.id]);
    const before = to.annualAmount;
    const after = it.effect === "reduit" ? before * (1 - it.factor) : before * (1 + it.factor);
    to.annualAmount = after;
    adjustments.push({ interactionId: it.id, measureId: to.id, before, after, rationale: it.rationale });
  }
  // Interactions circulaires (A modifie B et B modifie A) : l'ordre d'application changerait le résultat.
  for (const [a, bs] of targets) for (const b of bs) if (targets.get(b)?.includes(a) && a < b) {
    warnings.push({ level: "attention", code: "interaction-circulaire", message: `Les mesures « ${byId.get(a)!.title} » et « ${byId.get(b)!.title} » se modifient mutuellement : le résultat dépend de l'ordre d'application (ordre de saisie retenu).`, measureIds: [a, b] });
  }

  // 2. Mesures de sens opposé sur une même assiette (une dépense nouvelle sur une base que l'on réduit).
  const byKey = new Map<string, typeof measures>();
  for (const m of measures) for (const k of m.baseKeys) {
    const key = k.trim().toLowerCase();
    if (key) byKey.set(key, [...(byKey.get(key) ?? []), m]);
  }
  for (const [key, ms] of byKey) {
    const spend = ms.filter((m) => m.type === "depense");
    const cut = ms.filter((m) => m.type === "economie");
    if (spend.length && cut.length) {
      warnings.push({ level: "attention", code: "sens-oppose", message: `Assiette « ${key} » : des économies (${cut.map((m) => m.title).join(", ")}) et des dépenses nouvelles (${spend.map((m) => m.title).join(", ")}) se compensent en partie. Vérifiez que les montants sont nets.`, measureIds: [...cut, ...spend].map((m) => m.id) });
    }
  }

  // 3. Consolidation et trajectoire.
  const assumptions = resolveAssumptions(s);
  const consolidation = consolidate(measures, { realization: assumptions.realization, includeUncertain: assumptions.includeUncertain });
  for (const w of consolidation.warnings) warnings.push(w);
  const { baseline, withReforms, deltas } = compareToBaseline(BASE_2025, assumptions, measures);
  const last = withReforms.at(-1)!;
  const lastBase = baseline.at(-1)!;

  // 4. Cohérence entre objectifs et résultats calculés.
  const objective = (id: ObjectiveId) => s.objectives.includes(id);
  const label = (id: ObjectiveId) => NATIONAL_OBJECTIVES.find((o) => o.id === id)!.label;
  if (objective("reduction-deficit") && consolidation.netBalance <= 0) {
    warnings.push({ level: "attention", code: "objectif-non-atteint", message: `Objectif « ${label("reduction-deficit")} » : le solde net des mesures en régime de croisière est de ${consolidation.netBalance.toFixed(1)} Md€ (il dégrade ou laisse inchangé le solde).`, measureIds: [] });
  }
  if (objective("reorganisation-depenses") && !measures.some((m) => m.type === "economie") ) {
    warnings.push({ level: "attention", code: "objectif-non-atteint", message: `Objectif « ${label("reorganisation-depenses")} » : aucune mesure d'économie n'est déclarée.`, measureIds: [] });
  }
  if (objective("reforme-fiscalite") && !measures.some((m) => m.type === "recette" || m.baseKeys.some((k) => k.startsWith("niche:") || k.startsWith("impot:")))) {
    warnings.push({ level: "attention", code: "objectif-non-atteint", message: `Objectif « ${label("reforme-fiscalite")} » : aucune mesure ne porte sur une recette ou une assiette fiscale (préfixes « impot: » ou « niche: »).`, measureIds: [] });
  }

  return {
    measures,
    adjustments,
    consolidation,
    assumptions,
    deltas,
    final: { year: last.year, debtPct: last.debtPct, balancePct: last.balancePct, baselineDebtPct: lastBase.debtPct, baselineBalancePct: lastBase.balancePct },
    warnings,
    blocked: warnings.some((w) => w.level === "bloquant"),
  };
}
