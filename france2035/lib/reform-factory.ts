import type { Measure, Reform, ReformStatus } from "@/lib/types";

export const STATUS_LABEL: Record<ReformStatus, string> = {
  brouillon: "Brouillon",
  "analyse-en-cours": "Analyse en cours",
  "analyse-documentee": "Analyse documentée",
  "validation-juridique": "Validation juridique",
  "validation-financiere": "Validation financière",
  adoptee: "Réforme adoptée",
  executee: "Réforme exécutée",
};

export function uid(prefix: string): string {
  const rnd = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rnd}`;
}

export function newMeasure(over: Partial<Measure> = {}): Measure {
  return {
    id: uid("m"),
    title: "Nouvelle mesure",
    domain: "finances-publiques",
    type: "economie",
    perimeter: "etat",
    certainty: "probable",
    initialCost: 0,
    annualAmount: 0,
    rampYears: 1,
    transitionCost: 0,
    startYear: 2027,
    baseKeys: [],
    origin: "manuel",
    ...over,
  };
}

export function newReform(over: Partial<Reform> = {}): Reform {
  return {
    id: uid("r"),
    title: "Nouvelle réforme",
    domain: "finances-publiques",
    status: "brouillon",
    problem: "",
    diagnosis: "",
    availableData: [],
    solution: "",
    howItWorks: "",
    legalFeasibility: "",
    legalTexts: [],
    operationalFeasibility: "",
    bodies: [],
    ministries: [],
    financing: "",
    economicEffects: "",
    socialEffects: "",
    risks: [],
    timeline: [],
    indicators: [],
    alternatives: [],
    measures: [],
    observations: [],
    updatedAt: new Date().toISOString(),
    ...over,
  };
}

/** Variante : copie indépendante d'une réforme (identifiants régénérés). */
export function variantOf(r: Reform): Reform {
  return { ...structuredClone(r), id: uid("r"), title: `${r.title} (variante)`, status: "brouillon", measures: r.measures.map((m) => ({ ...m, id: uid("m") })), observations: [], updatedAt: new Date().toISOString() };
}

/** Le statut ne peut avancer que d'une étape à la fois : aucune réforme n'est validée automatiquement. */
export function allowedStatuses(current: ReformStatus): ReformStatus[] {
  const order = Object.keys(STATUS_LABEL) as ReformStatus[];
  const i = order.indexOf(current);
  return order.filter((_, j) => j <= i + 1);
}
