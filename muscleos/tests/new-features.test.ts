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
