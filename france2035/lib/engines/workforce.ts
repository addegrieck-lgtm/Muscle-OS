/**
 * Simulateur de transformation des effectifs par l'IA et l'automatisation.
 *
 * Distinction centrale, appliquée dans tous les calculs :
 *   - la CAPACITÉ DE TRAVAIL LIBÉRÉE (heures, ETP) n'est pas une économie ;
 *   - une ÉCONOMIE BUDGÉTAIRE n'apparaît que si des départs naturels ne sont pas remplacés
 *     (ou si une dépense est effectivement supprimée), dans la limite de la capacité libérée.
 * Aucun licenciement n'est modélisé : la fonction publique ne s'ajuste que par les départs.
 */

/** Catégories de tâches (prompt §11.2). */
export type TaskCategory = "A" | "B" | "C" | "D";

export const TASK_CATEGORIES: Record<TaskCategory, { label: string; description: string }> = {
  A: { label: "Automatisation complète envisageable", description: "Tâches répétitives, règles stables, faible risque, contrôle a posteriori par échantillonnage." },
  B: { label: "Automatisation avec contrôle humain", description: "L'outil prépare, un agent valide avant tout effet sur un usager." },
  C: { label: "Assistance IA uniquement", description: "Aide à la rédaction, à la recherche ou à l'analyse ; l'agent reste l'auteur." },
  D: { label: "Intervention humaine nécessaire", description: "Accueil, accompagnement, décision sensible, appréciation de situations individuelles." },
};

export type Strategy = "sans-reduction" | "redeploiement" | "non-remplacement-partiel";

export const STRATEGIES: Record<Strategy, { label: string; description: string }> = {
  "sans-reduction": { label: "Automatisation sans réduction d'effectifs", description: "Toute la capacité libérée est réinvestie dans la qualité de service et la réduction des délais. Aucune économie de masse salariale." },
  redeploiement: { label: "Redéploiement des agents", description: "La capacité libérée finance des postes dans d'autres missions de l'organisation. Aucune économie nette, mais des besoins de recrutement évités ailleurs (non chiffrés ici)." },
  "non-remplacement-partiel": { label: "Non-remplacement partiel des départs naturels", description: "Une part des départs à la retraite et autres départs n'est pas remplacée, dans la limite de la capacité effectivement libérée." },
};

export interface WorkforceInputs {
  /** Effectif actuel (ETP). */
  headcount: number;
  /** Coût employeur moyen par ETP (€/an, charges comprises). */
  avgEmployerCost: number;
  /** Heures travaillées par ETP et par an. */
  hoursPerFte: number;
  /** Répartition du temps de travail entre catégories (somme = 100). */
  taskShare: Record<TaskCategory, number>;
  /** Part du temps de chaque catégorie effectivement automatisable à maturité (0–1). */
  automationRate: Record<TaskCategory, number>;
  /** Années nécessaires pour atteindre la maturité (montée en charge linéaire). */
  rampYears: number;
  /** Coût annuel des outils (licences, API, calcul) par ETP couvert (€/an). */
  toolCostPerFte: number;
  /** Infrastructure initiale (€). */
  infrastructureCost: number;
  /** Maintenance annuelle en part du coût d'infrastructure (0–1). */
  maintenanceRate: number;
  /** Formation par agent la première année (€). */
  trainingPerFte: number;
  /** Cybersécurité et conformité annuelles (€/an). */
  securityCost: number;
  /** Recrutements techniques (ETP) et leur coût moyen (€/an). */
  techFte: number;
  techCost: number;
  /** Taux annuel de départs naturels (0–1). */
  attritionRate: number;
  /** Part des départs non remplacés, pour la stratégie de non-remplacement (0–1). */
  nonReplacementShare: number;
  strategy: Strategy;
}

/** Valeurs d'EXEMPLE pour une organisation fictive : ce ne sont pas des données réelles. */
export const EXAMPLE_INPUTS: WorkforceInputs = {
  headcount: 1000,
  avgEmployerCost: 60000,
  hoursPerFte: 1607,
  taskShare: { A: 15, B: 25, C: 30, D: 30 },
  automationRate: { A: 0.7, B: 0.4, C: 0.15, D: 0 },
  rampYears: 3,
  toolCostPerFte: 600,
  infrastructureCost: 2_000_000,
  maintenanceRate: 0.15,
  trainingPerFte: 800,
  securityCost: 300_000,
  techFte: 8,
  techCost: 75000,
  attritionRate: 0.04,
  nonReplacementShare: 0.5,
  strategy: "non-remplacement-partiel",
};

export const WORKFORCE_SCENARIOS: Record<"prudent" | "central" | "ambitieux", { label: string; automationScale: number; rampYears: number; costScale: number }> = {
  prudent: { label: "Prudent", automationScale: 0.5, rampYears: 5, costScale: 1.3 },
  central: { label: "Central", automationScale: 1, rampYears: 3, costScale: 1 },
  ambitieux: { label: "Ambitieux", automationScale: 1.3, rampYears: 2, costScale: 0.9 },
};

export function applyScenario(i: WorkforceInputs, s: keyof typeof WORKFORCE_SCENARIOS): WorkforceInputs {
  const sc = WORKFORCE_SCENARIOS[s];
  const rate = (r: number) => Math.min(1, r * sc.automationScale);
  return {
    ...i,
    automationRate: { A: rate(i.automationRate.A), B: rate(i.automationRate.B), C: rate(i.automationRate.C), D: i.automationRate.D },
    rampYears: sc.rampYears,
    toolCostPerFte: i.toolCostPerFte * sc.costScale,
    infrastructureCost: i.infrastructureCost * sc.costScale,
    securityCost: i.securityCost * sc.costScale,
  };
}

export interface WorkforceYear {
  year: number;
  /** Capacité libérée cette année, en ETP (≠ économie). */
  capacityFreedFte: number;
  /** Effectif en fin d'année. */
  headcount: number;
  departures: number;
  /** Départs non remplacés cumulés (ETP). */
  nonReplacedCumulative: number;
  /** Capacité libérée réinvestie (service, redéploiement), en ETP. */
  reinvestedFte: number;
  /** Économie brute de masse salariale de l'année (€). */
  grossSavings: number;
  /** Coûts de l'année (outils, infra, maintenance, formation, sécurité, équipe technique) (€). */
  costs: number;
  netSavings: number;
  cumulativeNet: number;
  /** Indice indicatif de délai de traitement (100 = situation initiale), si la capacité est réinvestie. */
  delayIndex: number;
}

export interface WorkforceResult {
  years: WorkforceYear[];
  /** Capacité libérée à maturité (ETP) et en part de l'effectif. */
  capacityAtMaturityFte: number;
  capacityShare: number;
  /** Année où le cumul net devient positif, ou null. */
  breakEvenYear: number | null;
  /** Retour sur investissement à 10 ans : cumul net / cumul des coûts. */
  roi10: number;
  warnings: string[];
}

export function validateInputs(i: WorkforceInputs): string[] {
  const errors: string[] = [];
  const sum = i.taskShare.A + i.taskShare.B + i.taskShare.C + i.taskShare.D;
  if (Math.abs(sum - 100) > 0.5) errors.push(`La répartition des tâches totalise ${sum.toFixed(1)} % au lieu de 100 %.`);
  if (i.headcount <= 0) errors.push("L'effectif doit être positif.");
  if (i.automationRate.D > 0) errors.push("Les tâches de catégorie D (intervention humaine nécessaire) ne peuvent pas être automatisées.");
  for (const k of ["A", "B", "C"] as const) if (i.automationRate[k] < 0 || i.automationRate[k] > 1) errors.push(`Taux d'automatisation ${k} hors de [0 ; 1].`);
  return errors;
}

export function simulateWorkforce(i: WorkforceInputs, horizon = 10): WorkforceResult {
  const errors = validateInputs(i);
  if (errors.length) throw new Error(errors.join(" "));
  const maturityShare =
    (i.taskShare.A * i.automationRate.A + i.taskShare.B * i.automationRate.B + i.taskShare.C * i.automationRate.C) / 100;
  const years: WorkforceYear[] = [];
  let headcount = i.headcount;
  let nonReplaced = 0;
  let cumulative = 0;
  let cumulativeCosts = 0;
  let breakEven: number | null = null;
  for (let y = 1; y <= horizon; y++) {
    const ramp = Math.min(1, y / i.rampYears);
    // La capacité libérée s'applique à l'effectif initial : les tâches existent indépendamment des départs.
    const capacityFreed = i.headcount * maturityShare * ramp;
    const departures = headcount * i.attritionRate;
    let notReplacedThisYear = 0;
    if (i.strategy === "non-remplacement-partiel") {
      const room = Math.max(0, capacityFreed - nonReplaced);
      notReplacedThisYear = Math.min(departures * i.nonReplacementShare, room);
    }
    nonReplaced += notReplacedThisYear;
    headcount = i.headcount - nonReplaced;
    const reinvested = capacityFreed - nonReplaced;
    const grossSavings = nonReplaced * i.avgEmployerCost;
    const costs =
      i.toolCostPerFte * headcount * ramp +
      (y === 1 ? i.infrastructureCost + i.trainingPerFte * i.headcount : 0) +
      (y > 1 ? i.infrastructureCost * i.maintenanceRate : 0) +
      i.securityCost +
      i.techFte * i.techCost;
    const net = grossSavings - costs;
    cumulative += net;
    cumulativeCosts += costs;
    if (breakEven === null && cumulative > 0) breakEven = y;
    // Indice indicatif : à demande constante, le délai baisse si la capacité réinvestie augmente.
    const delayIndex = i.strategy === "non-remplacement-partiel" && reinvested <= 0 ? 100 : (100 * headcount) / (headcount + Math.max(0, reinvested));
    years.push({
      year: y,
      capacityFreedFte: capacityFreed,
      headcount,
      departures,
      nonReplacedCumulative: nonReplaced,
      reinvestedFte: reinvested,
      grossSavings,
      costs,
      netSavings: net,
      cumulativeNet: cumulative,
      delayIndex,
    });
  }
  const warnings: string[] = [];
  if (i.strategy !== "non-remplacement-partiel") warnings.push("Stratégie sans non-remplacement : la capacité libérée ne produit aucune économie budgétaire ; le solde net est donc négatif (coût de la transformation).");
  if (maturityShare > 0.35) warnings.push("Plus de 35 % du temps de travail jugé automatisable : hypothèse très élevée, à justifier par une analyse des processus réels.");
  if (i.automationRate.B > 0.6) warnings.push("Taux élevé sur la catégorie B : le contrôle humain consomme lui-même du temps, rarement inférieur à 30 % du temps initial.");
  return {
    years,
    capacityAtMaturityFte: i.headcount * maturityShare,
    capacityShare: maturityShare,
    breakEvenYear: breakEven,
    roi10: cumulativeCosts > 0 ? cumulative / cumulativeCosts : 0,
    warnings,
  };
}
