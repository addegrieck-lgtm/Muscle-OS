import type { DayPlan, GoalId, ISODate, Level, User } from '../types/models';
import { CHALLENGES, GOAL_AFFINITY, getChallenge, type Challenge, type ChallengeCategory, type ChallengeIntensity } from '../data/challenges';
import type { ReadinessBand } from './recoveryAdjuster';
import { addDays, hashString, seededRandom, startOfWeek } from '../utils';

/**
 * ChallengeEngine — le « défi du jour ».
 * Pur et déterministe : le même contexte donne le même défi, et le défi est figé une fois par jour par le store.
 * Règles de sécurité (prioritaires sur tout le reste, y compris une future suggestion IA) :
 *  - douleur déclarée → récupération / souplesse / nutrition, intensité douce uniquement ;
 *  - forme basse → intensité douce uniquement ;
 *  - séance de musculation ou cardio exigeant prévu/fait aujourd'hui → jamais d'effort supplémentaire au-delà de « doux » ;
 *  - jour de repos → mobilité, souplesse, récupération ou nutrition ;
 *  - intensité soutenue seulement pour un niveau intermédiaire+ et une bonne forme.
 */

export type ChallengeStatus = 'proposed' | 'done' | 'skipped';

export interface ChallengeEntry {
  date: ISODate;
  challengeId: string;
  status: ChallengeStatus;
  /** points gagnés (uniquement si validé) */
  points?: number;
  doneAt?: number;
  /** passé en utilisant un joker (la série n'est pas perdue) */
  joker?: boolean;
  /** remplacé automatiquement pour raison de sécurité (douleur, séance exigeante…) */
  swappedForSafety?: boolean;
  /** nombre de changements manuels dans la journée */
  swaps?: number;
}

export interface ChallengeContext {
  date: ISODate;
  user: Pick<User, 'id' | 'level' | 'goal' | 'goals' | 'cardioEquipment'>;
  day?: DayPlan;
  /** séance de musculation prévue aujourd'hui */
  workoutPlanned: boolean;
  /** séance (musculation ou gainage) terminée aujourd'hui */
  workoutDone: boolean;
  /** cardio exigeant prévu ou cardio déjà fait aujourd'hui */
  hardCardio: boolean;
  readiness?: { band: ReadinessBand; pain: boolean };
  history: ChallengeEntry[];
}

export interface ChallengeRules {
  maxIntensity: ChallengeIntensity;
  categories: ChallengeCategory[];
  reason: string;
}

const INTENSITY_RANK: Record<ChallengeIntensity, number> = { low: 0, moderate: 1, high: 2 };
const LEVEL_RANK: Record<Level, number> = { beginner: 0, intermediate: 1, advanced: 2 };
const ALL: ChallengeCategory[] = ['musculation', 'cardio', 'mma', 'mobilite', 'souplesse', 'nutrition', 'recuperation'];
const RECOVERY_CATS: ChallengeCategory[] = ['mobilite', 'souplesse', 'recuperation', 'nutrition'];

/** Jour exigeant = musculation prévue ou faite, ou cardio exigeant. */
export const isDemandingDay = (ctx: ChallengeContext) => ctx.workoutPlanned || ctx.workoutDone || ctx.hardCardio;
export const isRestDay = (ctx: ChallengeContext) => !ctx.day || ctx.day.rest || (!ctx.day.workoutId && !ctx.day.cardio && !ctx.day.core);

export function challengeRules(ctx: ChallengeContext): ChallengeRules {
  if (ctx.readiness?.pain)
    return { maxIntensity: 'low', categories: ['recuperation', 'souplesse', 'nutrition'], reason: 'Tu as signalé une douleur : défi de récupération, tout en douceur.' };
  if (isDemandingDay(ctx))
    return {
      maxIntensity: 'low',
      categories: ['mobilite', 'souplesse', 'recuperation', 'nutrition', 'mma'],
      reason: ctx.workoutDone ? 'Séance déjà faite : le défi reste léger pour ne pas ajouter de fatigue.' : 'Jour de séance : le défi reste léger pour garder ton énergie pour l’entraînement.',
    };
  if (isRestDay(ctx)) return { maxIntensity: 'low', categories: RECOVERY_CATS, reason: 'Jour de repos : un défi de mobilité ou de récupération.' };
  const band = ctx.readiness?.band;
  if (band === 'low') return { maxIntensity: 'low', categories: ALL, reason: 'Forme basse aujourd’hui : défi doux.' };
  if (band === 'reduced' || ctx.user.level === 'beginner') return { maxIntensity: 'moderate', categories: ALL, reason: 'Défi adapté à ta forme et à ton niveau.' };
  return { maxIntensity: 'high', categories: ALL, reason: 'Jour léger et bonne forme : un défi plus relevé est possible.' };
}

/** Un défi est-il autorisé dans ce contexte ? (sert aussi à re-filtrer toute suggestion externe) */
export function isAllowed(c: Challenge, ctx: ChallengeContext, rules = challengeRules(ctx)): boolean {
  if (!rules.categories.includes(c.category)) return false;
  if (INTENSITY_RANK[c.intensity] > INTENSITY_RANK[rules.maxIntensity]) return false;
  if (c.minLevel && LEVEL_RANK[ctx.user.level] < LEVEL_RANK[c.minLevel]) return false;
  if (c.requires && !ctx.user.cardioEquipment.includes(c.requires)) return false;
  return true;
}

export function eligibleChallenges(ctx: ChallengeContext): Challenge[] {
  const rules = challengeRules(ctx);
  return CHALLENGES.filter((c) => isAllowed(c, ctx, rules));
}

/**
 * Choisit le défi du jour, de façon déterministe (graine = date + utilisateur + décalage).
 * Évite les défis des 7 derniers jours et, si possible, la catégorie d'hier.
 * `exclude` permet un changement manuel (« une autre idée »).
 */
export function pickChallenge(ctx: ChallengeContext, opts: { exclude?: string[]; salt?: number } = {}): Challenge {
  const pool = eligibleChallenges(ctx);
  const recent = new Set(ctx.history.filter((h) => h.date < ctx.date && h.date >= addDays(ctx.date, -7)).map((h) => h.challengeId));
  const yesterday = ctx.history.find((h) => h.date === addDays(ctx.date, -1));
  const yCat = yesterday ? getChallenge(yesterday.challengeId)?.category : undefined;
  const exclude = new Set(opts.exclude ?? []);

  const tiers = [
    pool.filter((c) => !exclude.has(c.id) && !recent.has(c.id) && c.category !== yCat),
    pool.filter((c) => !exclude.has(c.id) && !recent.has(c.id)),
    pool.filter((c) => !exclude.has(c.id)),
    pool,
  ];
  const candidates = tiers.find((t) => t.length > 0) ?? [];
  // Filet de sécurité absolu : la respiration lente est toujours sûre.
  if (!candidates.length) return getChallenge('re-breath')!;

  const goals: GoalId[] = ctx.user.goals?.length ? ctx.user.goals : [ctx.user.goal];
  const favored = new Set(goals.flatMap((g) => GOAL_AFFINITY[g] ?? []));
  const weights = candidates.map((c) => (favored.has(c.category) ? 3 : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  const rnd = seededRandom(hashString(`${ctx.date}|${ctx.user.id}|${opts.salt ?? 0}`));
  rnd();
  let x = rnd() * total;
  for (let i = 0; i < candidates.length; i++) {
    x -= weights[i];
    if (x < 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

/**
 * Point d'extension pour une IA future : un fournisseur propose un défi,
 * mais la proposition est toujours re-vérifiée par les règles locales.
 */
export interface ChallengeProvider {
  suggest(ctx: ChallengeContext): Challenge | undefined;
}
export const localChallengeProvider: ChallengeProvider = { suggest: (ctx) => pickChallenge(ctx) };

export function suggestSafely(provider: ChallengeProvider, ctx: ChallengeContext): Challenge {
  const s = provider.suggest(ctx);
  return s && isAllowed(s, ctx) ? s : pickChallenge(ctx);
}

/**
 * Défi du jour figé : renvoie l'entrée à enregistrer (nouvelle, inchangée ou remplacée pour sécurité).
 * Un défi déjà validé ou passé n'est jamais modifié.
 */
export function resolveDailyChallenge(ctx: ChallengeContext, existing?: ChallengeEntry): ChallengeEntry {
  if (!existing) return { date: ctx.date, challengeId: suggestSafely(localChallengeProvider, ctx).id, status: 'proposed' };
  if (existing.status !== 'proposed') return existing;
  const current = getChallenge(existing.challengeId);
  if (current && isAllowed(current, ctx)) return existing;
  return { ...existing, challengeId: pickChallenge(ctx, { exclude: [existing.challengeId] }).id, swappedForSafety: true };
}

// ---------- Récompenses ----------

/** Même récompense pour un défi de récupération que pour un défi intense : pas d'incitation à forcer. */
export const POINTS_PER_CHALLENGE = 40;
export const JOKERS_PER_WEEK = 2;

/** Points nécessaires pour passer du niveau L au niveau L+1. */
export const pointsForNextLevel = (level: number) => 120 + 40 * (level - 1);

export function levelFromPoints(points: number): { level: number; into: number; need: number } {
  let level = 1;
  let rest = Math.max(0, points);
  while (rest >= pointsForNextLevel(level)) {
    rest -= pointsForNextLevel(level);
    level++;
  }
  return { level, into: rest, need: pointsForNextLevel(level) };
}

export const totalPoints = (history: ChallengeEntry[]) => history.reduce((a, h) => a + (h.status === 'done' ? (h.points ?? POINTS_PER_CHALLENGE) : 0), 0);

export function jokersLeft(history: ChallengeEntry[], date: ISODate): number {
  const ws = startOfWeek(date);
  const used = history.filter((h) => h.joker && h.date >= ws && h.date <= addDays(ws, 6)).length;
  return Math.max(0, JOKERS_PER_WEEK - used);
}

/**
 * Série de jours consécutifs avec un défi validé. Un joker conserve la série sans l'allonger.
 * Le jour J non encore validé ne casse pas la série (la journée n'est pas finie).
 */
export function currentStreak(history: ChallengeEntry[], date: ISODate): number {
  const byDate = new Map(history.map((h) => [h.date, h]));
  let streak = 0;
  let d = date;
  const todayEntry = byDate.get(d);
  if (!todayEntry || todayEntry.status === 'proposed') d = addDays(d, -1);
  for (;;) {
    const h = byDate.get(d);
    if (h?.status === 'done') streak++;
    else if (!(h?.status === 'skipped' && h.joker)) break;
    d = addDays(d, -1);
  }
  return streak;
}

export function bestStreak(history: ChallengeEntry[]): number {
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  let best = 0;
  let cur = 0;
  let prev: ISODate | undefined;
  for (const h of sorted) {
    if (prev && h.date !== addDays(prev, 1)) cur = 0;
    if (h.status === 'done') cur++;
    else if (!(h.status === 'skipped' && h.joker)) cur = 0;
    best = Math.max(best, cur);
    prev = h.date;
  }
  return best;
}

export const BADGE_TIERS = [
  { count: 5, label: 'Bronze' },
  { count: 15, label: 'Argent' },
  { count: 30, label: 'Or' },
] as const;

export function categoryCounts(history: ChallengeEntry[]): Record<ChallengeCategory, number> {
  const out = Object.fromEntries(ALL.map((c) => [c, 0])) as Record<ChallengeCategory, number>;
  for (const h of history) {
    if (h.status !== 'done') continue;
    const c = getChallenge(h.challengeId);
    if (c) out[c.category]++;
  }
  return out;
}

export function badgeTier(count: number): { label: string; next?: number } | undefined {
  const reached = BADGE_TIERS.filter((t) => count >= t.count);
  if (!reached.length) return undefined;
  const nextTier = BADGE_TIERS.find((t) => count < t.count);
  return { label: reached[reached.length - 1].label, next: nextTier?.count };
}
