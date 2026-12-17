import { GoalIcon } from './Icons';
import type { GoalId, TrainingStyle } from '../types/models';
import { GOALS } from '../data/reference';
import { makePrimary, toggleGoal } from '../engines/goals';

/** Choix de plusieurs objectifs : le premier coché est l'objectif principal (modifiable). */
export function GoalPicker({ goals, onChange }: { goals: GoalId[]; onChange: (p: { goal: GoalId; goals: GoalId[] }) => void }) {
  return (
    <div className="stack" style={{ gap: 10 }}>
      <p className="small muted" style={{ margin: 0 }}>
        Coche autant d’objectifs que tu veux. Le premier est ton objectif <b>principal</b> ; touche « Principal » pour en changer.
      </p>
      {GOALS.map((g) => {
        const on = goals.includes(g.id);
        const primary = goals[0] === g.id;
        return (
          <div key={g.id} className={`choice ${on ? 'on' : ''}`} style={{ alignItems: 'center' }}>
            <button type="button" onClick={() => onChange(toggleGoal(goals, g.id))} aria-pressed={on} style={{ all: 'unset', display: 'flex', gap: 12, flex: 1, cursor: 'pointer', alignItems: 'center' }}>
              <span className="ico"><GoalIcon id={g.id} /></span>
              <span style={{ flex: 1 }}>
                <span style={{ display: 'block', fontWeight: 650 }}>{g.label}</span>
                <span className="small muted">{g.description}</span>
              </span>
            </button>
            {on &&
              (primary ? (
                <span className="tag accent">Principal</span>
              ) : (
                <button type="button" className="tag" onClick={() => onChange(makePrimary(goals, g.id))}>
                  Principal ?
                </button>
              ))}
          </div>
        );
      })}
    </div>
  );
}

export const TRAINING_STYLES: { value: TrainingStyle; title: string; desc: string }[] = [
  { value: 'auto', title: 'Programme automatique', desc: 'Le découpage s’adapte au nombre de jours (full body, haut/bas, push/pull/jambes).' },
  { value: 'full_body', title: 'Full body + cardio à la maison', desc: '3 séances full body maximum, jamais deux jours de suite ; les autres jours deviennent du cardio (course, vélo, corde ou circuit sans matériel).' },
];

export function TrainingStylePicker({ value, onChange }: { value: TrainingStyle; onChange: (v: TrainingStyle) => void }) {
  return (
    <div className="stack" style={{ gap: 10 }}>
      {TRAINING_STYLES.map((s) => (
        <button key={s.value} type="button" className={`choice ${value === s.value ? 'on' : ''}`} onClick={() => onChange(s.value)}>
          <span style={{ flex: 1 }}>
            <span style={{ display: 'block', fontWeight: 650 }}>{s.title}</span>
            <span className="small muted">{s.desc}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
