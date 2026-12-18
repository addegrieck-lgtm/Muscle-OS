import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../src/data/exercises';
import { exerciseAnimation } from '../src/animation/library';
import { applyFault, exerciseFaults, FAULTS, goodPoints } from '../src/data/execution';
import { sourceById } from '../src/data/sources';
import { body3, cycleLength, poseAt } from '../src/animation/engine';

describe('bonne / mauvaise exécution', () => {
  it('chaque erreur et chaque point de bonne exécution cite au moins une source vérifiable (DOI)', () => {
    for (const f of Object.values(FAULTS)) {
      expect(f.sources.length).toBeGreaterThan(0);
      for (const id of f.sources) expect(sourceById(id)?.doi, `${f.id} → ${id}`).toBeTruthy();
    }
    for (const e of EXERCISES)
      for (const p of goodPoints(e)) {
        expect(p.sources.length).toBeGreaterThan(0);
        for (const id of p.sources) expect(sourceById(id)?.doi, `${e.id} → ${id}`).toBeTruthy();
      }
  });

  it('les versions fautives restent des mouvements calculables', () => {
    let shown = 0;
    for (const e of EXERCISES) {
      const anim = exerciseAnimation(e.id);
      for (const f of exerciseFaults(e, anim)) {
        const bad = applyFault(e.id, anim!, f.id)!;
        expect(bad).toBeTruthy();
        const total = cycleLength(bad);
        for (let i = 0; i <= 8; i++) {
          const b = body3(bad, poseAt(bad, (total * i) / 8).pose);
          for (const s of b.segs) for (const v of [...s.a, ...s.b]) expect(Number.isFinite(v)).toBe(true);
        }
        shown++;
      }
    }
    expect(shown).toBeGreaterThan(40);
  });

  it('les exercices clés montrent leurs erreurs typiques', () => {
    const ids = (id: string) => exerciseFaults(EXERCISES.find((e) => e.id === id)!, exerciseAnimation(id)).map((f) => f.id);
    expect(ids('pushup')).toContain('elbows_flare');
    expect(ids('bodyweight_squat')).toContain('knees_in');
    expect(ids('db_rdl')).toContain('round_back');
    expect(ids('plank')).toContain('hips_sag');
    expect(ids('db_curl')).toContain('momentum');
  });
});
