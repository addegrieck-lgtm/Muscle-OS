import { describe, expect, it } from 'vitest';
import { makeUser } from './fixtures';
import { buildProgram } from '../src/engines/programService';
import { calculateNutrition } from '../src/engines/nutritionCalculator';
import { makePrimary, toggleGoal, userGoals } from '../src/engines/goals';
import { MMA_TECHNIQUES, MMA_WORKOUTS, mmaTechnique, workoutMinutes, workoutMuscles } from '../src/data/mma';
import { LUNCH_CONTEXTS } from '../src/data/lunch';
import { PATTERN_GUIDE } from '../src/data/technique';
import { EXERCISES } from '../src/data/exercises';
import { MUSCLE_IDS } from '../src/data/reference';

const nutri = { sex: 'male' as const, age: 30, heightCm: 180, weightKg: 80, activityLevel: 'moderate' as const, level: 'beginner' as const, trainingDaysPerWeek: 3, sessionMinutes: 45 };

describe('Objectifs multiples', () => {
  it('garde goal synchronisé avec le premier objectif', () => {
    let s = toggleGoal(['muscle_gain'], 'cardio');
    expect(s).toEqual({ goal: 'muscle_gain', goals: ['muscle_gain', 'cardio'] });
    s = makePrimary(s.goals, 'cardio');
    expect(s).toEqual({ goal: 'cardio', goals: ['cardio', 'muscle_gain'] });
    // on ne peut pas tout décocher
    expect(toggleGoal(['cardio'], 'cardio').goals).toEqual(['cardio']);
    expect(userGoals(makeUser())).toEqual(['muscle_gain']);
  });

  it('prise de muscle + perte de gras ≈ recomposition (calories moyennées, protéines max)', () => {
    const gain = calculateNutrition({ ...nutri, goal: 'muscle_gain' });
    const cut = calculateNutrition({ ...nutri, goal: 'fat_loss' });
    const both = calculateNutrition({ ...nutri, goal: 'muscle_gain', goals: ['muscle_gain', 'fat_loss'] });
    expect(both.targetKcal).toBeLessThan(gain.targetKcal);
    expect(both.targetKcal).toBeGreaterThan(cut.targetKcal);
    expect(both.protein).toBe(cut.protein);
  });

  it('ajouter le cardio augmente le volume de cardio sans dépasser 150 min de base', () => {
    const base = buildProgram(makeUser({ level: 'intermediate', runningExperience: 'regular' }), { week: 6 });
    const multi = buildProgram(makeUser({ level: 'intermediate', runningExperience: 'regular', goals: ['muscle_gain', 'cardio'] }), { week: 6 });
    expect(multi.weeklyCardioMinutes).toBeGreaterThan(base.weeklyCardioMinutes);
    expect(multi.weeklyCardioMinutes).toBeLessThanOrEqual(150 * 1.0 + 5);
  });
});

describe('Full body + cardio à la maison', () => {
  for (const days of [3, 4, 5, 6]) {
    it(`${days} jours : full body uniquement, jamais deux jours de suite, cardio les autres jours`, () => {
      const p = buildProgram(makeUser({ daysPerWeek: days, trainingStyle: 'full_body', cardioEquipment: ['none'] }), { week: 3 });
      const strength = p.workouts.filter((w) => w.kind !== 'core');
      expect(strength.every((w) => w.kind === 'full')).toBe(true);
      expect(strength.length).toBe(Math.min(3, days));
      const sDays = p.schedule.filter((d) => d.workoutId && d.workoutId !== 'w-core').map((d) => d.weekday);
      for (let i = 1; i < sDays.length; i++) expect(sDays[i] - sDays[i - 1]).toBeGreaterThan(1);
      const cardioDays = p.schedule.filter((d) => d.cardio && !d.workoutId).length;
      expect(cardioDays).toBeGreaterThanOrEqual(days - 3);
      // sans matériel cardio : marche ou circuit au poids du corps
      expect(p.schedule.filter((d) => d.cardio).every((d) => ['walk', 'bodyweight'].includes(d.cardio!.modality))).toBe(true);
    });
  }
});

describe('MMA et documentation', () => {
  it('chaque technique est complète', () => {
    for (const t of MMA_TECHNIQUES) {
      expect(t.primary.length).toBeGreaterThan(0);
      expect([...t.primary, ...t.secondary].every((m) => MUSCLE_IDS.includes(m))).toBe(true);
      expect(t.steps.length).toBeGreaterThanOrEqual(4);
      expect(t.cues.length).toBeGreaterThanOrEqual(3);
      expect(t.mistakes.length).toBeGreaterThanOrEqual(3);
      expect(t.drill.length).toBeGreaterThan(10);
    }
    expect(new Set(MMA_TECHNIQUES.map((t) => t.id)).size).toBe(MMA_TECHNIQUES.length);
  });

  it('les séances référencent des techniques existantes et ont une durée réaliste', () => {
    for (const w of MMA_WORKOUTS) {
      for (const b of w.blocks) for (const id of b.techniqueIds) expect(mmaTechnique(id), `${w.id} → ${id}`).toBeDefined();
      expect(workoutMinutes(w)).toBeGreaterThanOrEqual(15);
      expect(workoutMinutes(w)).toBeLessThanOrEqual(45);
      expect(workoutMuscles(w).primary.length).toBeGreaterThan(0);
    }
  });

  it('chaque exercice a un guide technique pour sa famille de mouvement', () => {
    for (const e of EXERCISES) expect(PATTERN_GUIDE[e.pattern]).toBeDefined();
  });

  it('chaque régime a des idées de déjeuner dans chaque contexte', () => {
    for (const diet of ['omnivore', 'pescatarian', 'vegetarian'] as const) {
      for (const c of LUNCH_CONTEXTS) expect(c.ideas.filter((i) => i.diets.includes(diet)).length, `${diet} / ${c.id}`).toBeGreaterThanOrEqual(2);
    }
  });
});

import { MOBILITY_MOVES, MOBILITY_ROUTINES, MOBILITY_TESTS, mobilityMove, mobilityRoutine, routineMinutes } from '../src/data/mobility';

describe('Souplesse & mobilité', () => {
  it('chaque mouvement est documenté complètement', () => {
    for (const m of MOBILITY_MOVES) {
      expect(m.stretched.length, m.id).toBeGreaterThan(0);
      expect([...m.stretched, ...(m.active ?? [])].every((x) => MUSCLE_IDS.includes(x))).toBe(true);
      expect(m.steps.length, m.id).toBeGreaterThanOrEqual(4);
      expect(m.cues.length).toBeGreaterThanOrEqual(3);
      expect(m.mistakes.length).toBeGreaterThanOrEqual(3);
    }
    expect(new Set(MOBILITY_MOVES.map((m) => m.id)).size).toBe(MOBILITY_MOVES.length);
  });

  it('les routines et tests référencent des éléments existants, durée 5-30 min', () => {
    for (const r of MOBILITY_ROUTINES) {
      for (const st of r.steps) expect(mobilityMove(st.moveId), `${r.id} → ${st.moveId}`).toBeDefined();
      expect(routineMinutes(r)).toBeGreaterThanOrEqual(5);
      expect(routineMinutes(r)).toBeLessThanOrEqual(30);
    }
    for (const t of MOBILITY_TESTS) expect(mobilityRoutine(t.routineId)).toBeDefined();
  });

  it('objectif souplesse : une routine chaque jour, retour au calme les jours de musculation', () => {
    const p = buildProgram(makeUser({ goals: ['muscle_gain', 'mobility'] }), { week: 2 });
    expect(p.schedule.every((d) => d.mobility && mobilityRoutine(d.mobility))).toBe(true);
    for (const d of p.schedule) if (d.workoutId) expect(d.mobility).toBe('after');
    const without = buildProgram(makeUser(), { week: 2 });
    expect(without.schedule.some((d) => d.mobility)).toBe(false);
  });

  it('souplesse seule : calories de maintenance', () => {
    const m = calculateNutrition({ ...nutri, goal: 'mobility' });
    const g = calculateNutrition({ ...nutri, goal: 'general' });
    expect(m.targetKcal).toBe(g.targetKcal);
  });
});

import { exerciseAnimation, MMA_ANIMATIONS, MOBILITY_ANIMATIONS } from '../src/animation/library';
import { cycleLength, poseAt, solve, filmstripTimes } from '../src/animation/engine';

describe('Animations des mouvements', () => {
  const all = [
    ...EXERCISES.map((e) => [e.id, exerciseAnimation(e.id)] as const),
    ...MOBILITY_MOVES.map((m) => [m.id, MOBILITY_ANIMATIONS[m.id]] as const),
    ...MMA_TECHNIQUES.map((t) => [t.id, MMA_ANIMATIONS[t.id]] as const),
  ];
  it('chaque exercice, mouvement de souplesse et technique MMA a une animation', () => {
    for (const [id, a] of all) expect(a, id).toBeDefined();
  });
  it('aucune articulation ne traverse le sol, coordonnées valides, bande d’images non vide', () => {
    for (const [id, a] of all) {
      const total = cycleLength(a!);
      expect(total, id).toBeGreaterThan(0);
      expect(filmstripTimes(a!).length).toBeGreaterThan(0);
      for (let i = 0; i <= 20; i++) {
        const j = solve(poseAt(a!, (total * i) / 20).pose, a!.view ?? 'side');
        for (const [name, v] of Object.entries(j)) {
          if (!Array.isArray(v)) continue;
          expect(Number.isFinite(v[0]) && Number.isFinite(v[1]), `${id}.${name}`).toBe(true);
          expect(v[1], `${id}.${name} sous le sol`).toBeGreaterThan(-8);
        }
      }
    }
  });
});

import { buildFigure, body3 } from '../src/animation/engine';

describe('Mannequin 3D', () => {
  it('chaque muscle principal est visible et étiqueté sous au moins un angle', () => {
    for (const e of EXERCISES) {
      const a = exerciseAnimation(e.id)!;
      const seen = new Set<string>();
      for (const yaw of [0, 35, 90, 180, 270]) {
        for (const t of [0, cycleLength(a) * 0.3, cycleLength(a) * 0.6]) {
          const b = buildFigure({ anim: a, pose: poseAt(a, t).pose, yaw, primary: [e.primary], secondary: e.secondary, uid: 't' });
          b.labels.forEach((l) => seen.add(l.m));
        }
      }
      expect(seen.has(e.primary), `${e.id} : ${e.primary}`).toBe(true);
    }
  });

  it('mouvement fluide : pas de saut de position entre deux instants rapprochés', () => {
    const all = [...EXERCISES.map((e) => [e.id, exerciseAnimation(e.id)] as const), ...MOBILITY_MOVES.map((m) => [m.id, MOBILITY_ANIMATIONS[m.id]] as const), ...MMA_TECHNIQUES.map((t) => [t.id, MMA_ANIMATIONS[t.id]] as const)];
    for (const [id, a] of all) {
      const total = cycleLength(a!);
      let prev = body3(a!, poseAt(a!, 0).pose);
      for (let i = 1; i <= 200; i++) {
        const cur = body3(a!, poseAt(a!, (total * i) / 200).pose);
        const jump = Math.max(...cur.segs.map((s, k) => Math.hypot(s.b[0] - prev.segs[k].b[0], s.b[1] - prev.segs[k].b[1], s.b[2] - prev.segs[k].b[2])));
        expect(jump, `${id} @${i}`).toBeLessThan(12);
        prev = cur;
      }
    }
  });
});
