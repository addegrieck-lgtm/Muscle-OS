/**
 * Analyse multicritère du comparateur de politiques publiques.
 * Le moteur ne désigne jamais de « gagnant » : il calcule des scores pondérés, transparents,
 * et mesure la robustesse du classement aux variations de pondération.
 */

export const CRITERIA = [
  { id: "efficacite", label: "Efficacité" },
  { id: "cout", label: "Coût maîtrisé" },
  { id: "equite", label: "Équité" },
  { id: "rapidite", label: "Rapidité" },
  { id: "acceptabilite", label: "Acceptabilité" },
  { id: "juridique", label: "Faisabilité juridique" },
  { id: "operationnelle", label: "Faisabilité opérationnelle" },
  { id: "durabilite", label: "Durabilité" },
] as const;

export type CriterionId = (typeof CRITERIA)[number]["id"];
export type Weights = Record<CriterionId, number>;
/** Notes de 1 (défavorable) à 5 (favorable), ou null si non évaluées. */
export type Scores = Record<CriterionId, number | null>;

export const EQUAL_WEIGHTS: Weights = Object.fromEntries(CRITERIA.map((c) => [c.id, 1])) as Weights;

export interface ScoreResult {
  id: string;
  score: number | null;
  /** Part des poids couverte par des critères effectivement notés (0–1). */
  coverage: number;
}

export function weightedScore(scores: Scores, weights: Weights): { score: number | null; coverage: number } {
  let num = 0;
  let den = 0;
  let total = 0;
  for (const c of CRITERIA) {
    const w = Math.max(0, weights[c.id]);
    total += w;
    const s = scores[c.id];
    if (s === null || w === 0) continue;
    num += s * w;
    den += w;
  }
  return { score: den > 0 ? num / den : null, coverage: total > 0 ? den / total : 0 };
}

export function scoreAll(options: { id: string; scores: Scores }[], weights: Weights): ScoreResult[] {
  return options.map((o) => ({ id: o.id, ...weightedScore(o.scores, weights) }));
}

/**
 * Robustesse : part des tirages aléatoires de pondération (±50 % autour des poids choisis)
 * pour lesquels chaque option obtient le meilleur score. Générateur pseudo-aléatoire déterministe.
 */
export function rankStability(options: { id: string; scores: Scores }[], weights: Weights, draws = 500): Record<string, number> {
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const wins: Record<string, number> = Object.fromEntries(options.map((o) => [o.id, 0]));
  let counted = 0;
  for (let d = 0; d < draws; d++) {
    const w = Object.fromEntries(CRITERIA.map((c) => [c.id, weights[c.id] * (0.5 + rand())])) as Weights;
    const res = scoreAll(options, w).filter((r) => r.score !== null);
    if (!res.length) continue;
    const best = Math.max(...res.map((r) => r.score!));
    const leaders = res.filter((r) => Math.abs(r.score! - best) < 1e-9);
    for (const l of leaders) wins[l.id] = (wins[l.id] ?? 0) + 1 / leaders.length;
    counted++;
  }
  return Object.fromEntries(Object.entries(wins).map(([k, v]) => [k, counted ? v / counted : 0]));
}
