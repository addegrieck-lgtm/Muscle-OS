/**
 * Registre des calculs de la plateforme. Chaque calcul enveloppe un moteur pur de lib/engines/ et
 * déclare sa formule, ses hypothèses et ses limites.
 */
import { z } from "zod";
import { BASE_2025, SCENARIOS, compareToBaseline, debtStabilizingPrimaryBalance, type Assumptions } from "@/lib/engines/budget";
import { consolidate } from "@/lib/engines/consolidation";
import { evaluateScenario, nationalScenarioSchema } from "@/lib/engines/futures";
import { simulateWorkforce, validateInputs, type WorkforceInputs } from "@/lib/engines/workforce";
import { measureSchema } from "@/lib/types";
import type { Assumption, CalculationDef } from "./engine";

const BASE_REFS: Assumption[] = [
  { key: "base.annee", label: "Année de départ", value: BASE_2025.year, kind: "officielle" },
  { key: "base.pib", label: "PIB de l'année de départ (Md€)", value: BASE_2025.gdp, kind: "calcul", reference: "calc.pib.2025" },
  { key: "base.dette", label: "Dette de l'année de départ (Md€)", value: BASE_2025.debt, kind: "officielle", reference: "apu.dette.2025.md" },
  { key: "base.taux-apparent", label: "Taux apparent de la dette (%)", value: BASE_2025.apparentRate, kind: "calcul", reference: "calc.taux-apparent.2025" },
  { key: "base.solde-primaire", label: "Solde primaire (Md€)", value: BASE_2025.primaryBalance, kind: "calcul", reference: "calc.solde-primaire.2025" },
];

function macroAssumptions(a: Assumptions): Assumption[] {
  return Object.entries(a).map(([k, v]) => ({ key: `hyp.${k}`, label: k, value: v, kind: "hypothese" as const }));
}

const observationsSchema = z.array(z.object({ period: z.string(), value: z.number().finite() }));

export const difference: CalculationDef<{ a: { period: string; value: number }[]; b: { period: string; value: number }[]; scale: number; aRef: string; bRef: string }, { period: string; value: number }[]> = {
  id: "indicateur.difference",
  version: "1.0.0",
  title: "Différence de deux séries",
  description: "Calcule a − b pour chaque période présente dans les deux séries, puis applique l'échelle d'affichage.",
  formula: "x_t = (a_t − b_t) × échelle, pour les seules périodes où a_t et b_t sont publiés",
  limits: ["Aucune période n'est interpolée : une période absente de l'une des séries est absente du résultat.", "Les deux séries doivent partager unité et périmètre (vérifié dans le catalogue)."],
  parse: (raw) => z.object({ a: observationsSchema, b: observationsSchema, scale: z.number().positive(), aRef: z.string(), bRef: z.string() }).parse(raw),
  assumptions: (i) => [
    { key: "a", label: "Série a", value: `${i.a.length} observations`, kind: "officielle", reference: i.aRef },
    { key: "b", label: "Série b", value: `${i.b.length} observations`, kind: "officielle", reference: i.bRef },
    { key: "echelle", label: "Échelle d'affichage", value: i.scale, kind: "calcul" },
  ],
  run: (i) => {
    const b = new Map(i.b.map((o) => [o.period, o.value]));
    return i.a.filter((o) => b.has(o.period)).map((o) => ({ period: o.period, value: Math.round((o.value - b.get(o.period)!) * i.scale * 1e6) / 1e6 }));
  },
};

const trajectoryInput = z.object({
  scenario: z.enum(["prudent", "central", "ambitieux"]).default("central"),
  overrides: z.record(z.string(), z.union([z.number(), z.boolean()])).default({}),
  measures: z.array(measureSchema).default([]),
});

export const debtTrajectory: CalculationDef<z.infer<typeof trajectoryInput> & { assumptions: Assumptions }, ReturnType<typeof compareToBaseline>> = {
  id: "dette.trajectoire",
  version: "1.0.0",
  title: "Trajectoire de la dette et du solde public",
  description: "Projection à 10 ans de la dette des APU, avec et sans les mesures, et écarts à 1, 3, 5 et 10 ans.",
  formula: "PIB_t = PIB_{t−1}(1+g)(1+π) − m·impact_t ; intérêts_t = r_app,t−1·D_{t−1} ; r_app,t = r_app,t−1 + ρ(r_marg − r_app,t−1) ; solde_t = s·PIB_tend + impact_t + ε(PIB_t − PIB_tend) − intérêts_t ; D_t = D_{t−1} − solde_t",
  limits: ["Pas d'ajustements stock-flux.", "Pas de bouclage macroéconomique complet ; multiplicateur constant.", "Aucune réaction de la politique monétaire.", "Ordres de grandeur conditionnels aux hypothèses, jamais des prévisions."],
  parse: (raw) => {
    const p = trajectoryInput.parse(raw);
    const base = SCENARIOS[p.scenario].assumptions;
    const assumptions = { ...base };
    for (const [k, v] of Object.entries(p.overrides)) {
      if (!(k in base)) throw new Error(`Hypothèse inconnue : ${k}`);
      (assumptions as unknown as Record<string, unknown>)[k] = v;
    }
    return { ...p, assumptions };
  },
  assumptions: (i) => [...BASE_REFS, ...macroAssumptions(i.assumptions), { key: "mesures", label: "Mesures (montants saisis)", value: i.measures.length, kind: "hypothese" }],
  run: (i) => compareToBaseline(BASE_2025, i.assumptions, i.measures),
};

export const stabilizingBalance: CalculationDef<{ debtRatio: number; apparentRate: number; nominalGrowth: number }, { stabilizingPrimaryBalancePct: number }> = {
  id: "dette.solde-stabilisant",
  version: "1.0.0",
  title: "Solde primaire stabilisant la dette",
  description: "Solde primaire (en % du PIB) qui maintient le ratio de dette constant.",
  formula: "s* = d × (r − γ) / (1 + γ)",
  limits: ["Suppose un taux apparent et une croissance nominale constants.", "Ignore les ajustements stock-flux."],
  parse: (raw) => z.object({ debtRatio: z.number().min(0).max(400), apparentRate: z.number().min(-5).max(30), nominalGrowth: z.number().min(-20).max(30) }).parse(raw),
  assumptions: (i) => [
    { key: "d", label: "Ratio de dette (% PIB)", value: i.debtRatio, kind: "hypothese" },
    { key: "r", label: "Taux apparent (%)", value: i.apparentRate, kind: "hypothese" },
    { key: "gamma", label: "Croissance nominale (%)", value: i.nominalGrowth, kind: "hypothese" },
  ],
  run: (i) => ({ stabilizingPrimaryBalancePct: Math.round(debtStabilizingPrimaryBalance(i.debtRatio, i.apparentRate, i.nominalGrowth) * 1e6) / 1e6 }),
};

const consolidationInput = z.object({ measures: z.array(measureSchema), realization: z.number().min(0).max(1).default(0.8), includeUncertain: z.boolean().default(false) });

export const programConsolidation: CalculationDef<z.infer<typeof consolidationInput>, ReturnType<typeof consolidate>> = {
  id: "programme.consolidation",
  version: "1.0.0",
  title: "Consolidation budgétaire d'un programme",
  description: "Agrège les mesures en distinguant économies certaines, probables et incertaines, et détecte les doubles comptages.",
  formula: "solde_net = Σ montant × facteur(certitude) ; facteur = 1 (certaine), taux de réalisation (probable), 0 ou 0,5 × réalisation (incertaine)",
  limits: ["La détection des doubles comptages repose sur les assiettes déclarées (baseKeys).", "Les capacités libérées ne sont pas des économies tant qu'elles ne sont pas traduites en décisions."],
  parse: (raw) => consolidationInput.parse(raw),
  assumptions: (i) => [
    { key: "realisation", label: "Taux de réalisation des mesures probables", value: i.realization, kind: "hypothese" },
    { key: "incertaines", label: "Inclure les mesures incertaines", value: i.includeUncertain, kind: "hypothese" },
    { key: "mesures", label: "Mesures (montants saisis)", value: i.measures.length, kind: "hypothese" },
  ],
  run: (i) => consolidate(i.measures, { realization: i.realization, includeUncertain: i.includeUncertain }),
};

export const workforce: CalculationDef<WorkforceInputs, ReturnType<typeof simulateWorkforce>> = {
  id: "effectifs.transformation",
  version: "1.0.0",
  title: "Transformation des effectifs par l'IA",
  description: "Capacité de travail libérée, coûts, économies selon la stratégie de ressources humaines, retour sur investissement.",
  formula: "capacité_t = ETP × Σ_k part_k × taux_k × min(1, t / montée) ; économies = non-remplacements décidés × coût employeur",
  limits: ["La capacité libérée n'est pas une économie budgétaire.", "Les taux d'automatisation sont des hypothèses à mesurer sur pilote."],
  parse: (raw) => {
    const i = raw as WorkforceInputs;
    if (!i || typeof i !== "object" || !i.taskShare || !i.automationRate) throw new Error("Entrée incomplète : taskShare et automationRate requis.");
    const errors = validateInputs(i);
    if (errors.length) throw new Error(errors.join(" "));
    return i;
  },
  assumptions: (i) => Object.entries(i).map(([k, v]) => ({ key: k, label: k, value: v, kind: "hypothese" as const })),
  run: (i) => simulateWorkforce(i),
};

export const nationalScenario: CalculationDef<z.infer<typeof nationalScenarioSchema>, ReturnType<typeof evaluateScenario>> = {
  id: "futurs.scenario-national",
  version: "1.0.0",
  title: "Scénario national (combinaison de réformes)",
  description: "Applique les interactions déclarées, consolide les mesures, détecte doubles comptages et contradictions, projette dette et solde.",
  formula: "montant'_cible = montant_cible × (1 ∓ facteur) pour chaque interaction ; puis programme.consolidation et dette.trajectoire",
  limits: ["Les interactions sont des hypothèses déclarées par l'utilisateur, appliquées dans l'ordre de saisie.", "Les effets économiques et sociaux non budgétaires ne sont pas chiffrés par ce calcul."],
  parse: (raw) => nationalScenarioSchema.parse(raw),
  assumptions: (i) => [
    ...BASE_REFS,
    { key: "scenario-macro", label: "Scénario macroéconomique", value: i.macroScenario, kind: "hypothese" },
    ...Object.entries(i.assumptionsOverride).map(([k, v]) => ({ key: `hyp.${k}`, label: k, value: v, kind: "hypothese" as const })),
    ...i.interactions.map((it) => ({ key: `interaction.${it.id}`, label: it.rationale, value: `${it.effect} ${Math.round(it.factor * 100)} %`, kind: "hypothese" as const })),
  ],
  run: (i) => evaluateScenario(i),
};

export const CALCULATIONS: CalculationDef<never, unknown>[] = [difference, debtTrajectory, stabilizingBalance, programConsolidation, workforce, nationalScenario] as unknown as CalculationDef<never, unknown>[];

export function getCalculation(id: string): CalculationDef<unknown, unknown> | undefined {
  return CALCULATIONS.find((c) => c.id === id) as CalculationDef<unknown, unknown> | undefined;
}
