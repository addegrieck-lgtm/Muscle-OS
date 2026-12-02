import type { GoalId, User } from '../types/models';

/**
 * Objectifs multiples : l'utilisateur peut en choisir plusieurs, le premier est le principal.
 * Les moteurs combinent les objectifs ainsi :
 *  - calories : moyenne des ajustements (ex. prise de muscle + perte de gras ≈ recomposition) ;
 *  - protéines : la valeur la plus haute des objectifs choisis ;
 *  - cardio : le volume le plus élevé, et la logique « cardio » dès que l'objectif cardio est coché.
 */

export function userGoals(u: Pick<User, 'goal' | 'goals'>): GoalId[] {
  const list = u.goals?.length ? u.goals : [u.goal];
  return [...new Set(list)];
}

/** Objectif qui pilote le choix des séances de cardio. */
export function cardioGoal(goals: GoalId[]): GoalId {
  return goals.includes('cardio') ? 'cardio' : goals[0];
}

/** Met à jour la liste en gardant `goal` synchronisé avec le premier élément. */
export function toggleGoal(goals: GoalId[], g: GoalId): { goal: GoalId; goals: GoalId[] } {
  const next = goals.includes(g) ? goals.filter((x) => x !== g) : [...goals, g];
  const safe = next.length ? next : [g];
  return { goal: safe[0], goals: safe };
}

/** Rend un objectif principal (le place en tête de liste). */
export function makePrimary(goals: GoalId[], g: GoalId): { goal: GoalId; goals: GoalId[] } {
  const next = [g, ...goals.filter((x) => x !== g)];
  return { goal: g, goals: next };
}
