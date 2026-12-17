import { describe, expect, it } from 'vitest';
import { makeUser } from './fixtures';
import { CHALLENGES, getChallenge, objectiveFor } from '../src/data/challenges';
import {
  bestStreak,
  categoryCounts,
  challengeRules,
  currentStreak,
  eligibleChallenges,
  isAllowed,
  jokersLeft,
  levelFromPoints,
  pickChallenge,
  resolveDailyChallenge,
  suggestSafely,
  totalPoints,
  type ChallengeContext,
  type ChallengeEntry,
} from '../src/engines/challengeEngine';
import { migrate } from '../src/store/store';
import { addDays } from '../src/utils';

const D = '2026-12-14'; // lundi

function ctx(over: Partial<ChallengeContext> = {}): ChallengeContext {
  return {
    date: D,
    user: makeUser({ level: 'intermediate', cardioEquipment: ['outdoor_run'] }),
    day: { weekday: 0, rest: false, core: true }, // jour léger (gainage seul)
    workoutPlanned: false,
    workoutDone: false,
    hardCardio: false,
    readiness: { band: 'high', pain: false },
    history: [],
    ...over,
  };
}

const done = (date: string, challengeId = 'mo-hips'): ChallengeEntry => ({ date, challengeId, status: 'done', points: 40 });

describe('Catalogue des défis', () => {
  it('chaque défi a un titre, une description, un objectif mesurable, des consignes et une validation', () => {
    const ids = new Set<string>();
    for (const c of CHALLENGES) {
      expect(ids.has(c.id)).toBe(false);
      ids.add(c.id);
      expect(c.title.length).toBeGreaterThan(3);
      expect(c.description.length).toBeGreaterThan(10);
      for (const lvl of ['beginner', 'intermediate', 'advanced'] as const) expect(objectiveFor(c, lvl).length).toBeGreaterThan(3);
      expect(c.instructions.length).toBeGreaterThan(0);
      if (c.validation.kind === 'timer') expect(c.validation.seconds).toBeGreaterThan(0);
    }
  });
  it('couvre les 7 disciplines', () => {
    expect(new Set(CHALLENGES.map((c) => c.category)).size).toBe(7);
  });
});

describe('Règles de sécurité', () => {
  it('douleur → récupération / souplesse / nutrition, intensité douce uniquement', () => {
    const c = ctx({ readiness: { band: 'low', pain: true } });
    const pool = eligibleChallenges(c);
    expect(pool.length).toBeGreaterThan(0);
    for (const x of pool) {
      expect(x.intensity).toBe('low');
      expect(['recuperation', 'souplesse', 'nutrition']).toContain(x.category);
    }
  });
  it('jamais d’effort supplémentaire après (ou avant) une séance exigeante', () => {
    for (const over of [{ workoutPlanned: true }, { workoutDone: true }, { hardCardio: true }]) {
      const pool = eligibleChallenges(ctx(over));
      expect(pool.length).toBeGreaterThan(0);
      expect(pool.every((x) => x.intensity === 'low')).toBe(true);
      expect(pool.some((x) => x.category === 'musculation')).toBe(false);
    }
  });
  it('jour de repos → mobilité, souplesse, récupération ou nutrition', () => {
    const pool = eligibleChallenges(ctx({ day: { weekday: 2, rest: true } }));
    for (const x of pool) expect(['mobilite', 'souplesse', 'recuperation', 'nutrition']).toContain(x.category);
  });
  it('forme basse → défi doux ; débutant → jamais soutenu', () => {
    expect(challengeRules(ctx({ readiness: { band: 'low', pain: false } })).maxIntensity).toBe('low');
    const beginner = ctx({ user: makeUser({ level: 'beginner' }) });
    expect(eligibleChallenges(beginner).some((x) => x.intensity === 'high')).toBe(false);
  });
  it('matériel : la corde à sauter n’est proposée qu’à qui en possède une', () => {
    const rope = getChallenge('ca-rope')!;
    expect(isAllowed(rope, ctx())).toBe(false);
    expect(isAllowed(rope, ctx({ user: makeUser({ level: 'intermediate', cardioEquipment: ['jump_rope'] }) }))).toBe(true);
  });
  it('une suggestion externe (IA) dangereuse est re-filtrée', () => {
    const c = ctx({ workoutDone: true });
    const unsafe = { suggest: () => getChallenge('mm-sprawl') };
    const out = suggestSafely(unsafe, c);
    expect(out.id).not.toBe('mm-sprawl');
    expect(isAllowed(out, c)).toBe(true);
  });
});

describe('Défi du jour : déterminisme et renouvellement', () => {
  it('même jour, même contexte → même défi (pas de changement au rafraîchissement)', () => {
    expect(pickChallenge(ctx()).id).toBe(pickChallenge(ctx()).id);
  });
  it('figé une fois créé, même si le hasard du contexte change', () => {
    const first = resolveDailyChallenge(ctx());
    const again = resolveDailyChallenge(ctx({ readiness: { band: 'reduced', pain: false } }), first);
    const allowedStill = isAllowed(getChallenge(first.challengeId)!, ctx({ readiness: { band: 'reduced', pain: false } }));
    if (allowedStill) expect(again).toBe(first);
  });
  it('remplacé pour sécurité si une douleur est déclarée après coup', () => {
    const entry: ChallengeEntry = { date: D, challengeId: 'mm-sprawl', status: 'proposed' };
    const next = resolveDailyChallenge(ctx({ readiness: { band: 'low', pain: true } }), entry);
    expect(next.challengeId).not.toBe('mm-sprawl');
    expect(next.swappedForSafety).toBe(true);
    expect(getChallenge(next.challengeId)!.intensity).toBe('low');
  });
  it('un défi déjà validé n’est jamais modifié', () => {
    const entry: ChallengeEntry = { date: D, challengeId: 'mm-sprawl', status: 'done', points: 40 };
    expect(resolveDailyChallenge(ctx({ readiness: { band: 'low', pain: true } }), entry)).toBe(entry);
  });
  it('pas de répétition sur 7 jours', () => {
    const history: ChallengeEntry[] = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(D, i);
      const pick = pickChallenge(ctx({ date, history: [...history], day: { weekday: i, rest: true } }));
      expect(history.some((h) => h.challengeId === pick.id)).toBe(false);
      history.push(done(date, pick.id));
    }
  });
  it('varie d’un jour à l’autre', () => {
    const ids = new Set(Array.from({ length: 14 }, (_, i) => pickChallenge(ctx({ date: addDays(D, i) })).id));
    expect(ids.size).toBeGreaterThan(4);
  });
});

describe('Récompenses', () => {
  it('points et niveaux croissants, jamais négatifs', () => {
    expect(levelFromPoints(0)).toEqual({ level: 1, into: 0, need: 120 });
    expect(levelFromPoints(120).level).toBe(2);
    expect(levelFromPoints(120 + 160).level).toBe(3);
    expect(levelFromPoints(-50).level).toBe(1);
  });
  it('seuls les défis validés rapportent des points, quelle que soit l’intensité', () => {
    const h: ChallengeEntry[] = [done('2026-12-01', 're-breath'), done('2026-12-02', 'mm-sprawl'), { date: '2026-12-03', challengeId: 'mo-hips', status: 'skipped', joker: true }, { date: '2026-12-04', challengeId: 'mo-hips', status: 'proposed' }];
    expect(totalPoints(h)).toBe(80);
  });
  it('série : un joker la conserve, un jour manqué la remet à zéro, aujourd’hui non fait ne la casse pas', () => {
    const h: ChallengeEntry[] = [done('2026-12-10'), done('2026-12-11'), { date: '2026-12-12', challengeId: 'x', status: 'skipped', joker: true }, done('2026-12-13'), { date: D, challengeId: 'y', status: 'proposed' }];
    expect(currentStreak(h, D)).toBe(3);
    expect(currentStreak([...h.filter((x) => x.date !== '2026-12-12')], D)).toBe(1);
    expect(bestStreak(h)).toBe(3);
  });
  it('2 jokers par semaine', () => {
    const h: ChallengeEntry[] = [{ date: D, challengeId: 'x', status: 'skipped', joker: true }];
    expect(jokersLeft(h, addDays(D, 2))).toBe(1);
    expect(jokersLeft(h, addDays(D, 7))).toBe(2);
  });
  it('badges : compte par discipline', () => {
    expect(categoryCounts([done('2026-12-01', 'mo-hips'), done('2026-12-02', 'mo-ankles')]).mobilite).toBe(2);
  });
});

describe('Migration', () => {
  it('une sauvegarde sans défis reste intacte', () => {
    const s = migrate({ sessions: [], weights: [{ date: '2026-12-01', kg: 74 }] } as never);
    expect(s.challenges).toBeUndefined();
    expect(s.weights).toHaveLength(1);
  });
});
