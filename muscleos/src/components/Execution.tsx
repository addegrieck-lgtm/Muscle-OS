import { useMemo, useState } from 'react';
import type { Exercise, MuscleGroupId } from '../types/models';
import type { Anim } from '../animation/engine';
import { applyFault, exerciseFaults, goodPoints, type FaultId } from '../data/execution';
import { sourceById } from '../data/sources';
import { Motion } from './Motion';
import { IconCheck, IconClose } from './Icons';

/** Références d'un point : auteur principal + année, lien vers la publication (DOI). */
export function SourceChips({ ids }: { ids: string[] }) {
  return (
    <span className="ex-src">
      {ids.map((id) => {
        const s = sourceById(id);
        if (!s) return null;
        const label = `${s.authors.split(',')[0].split(' ')[0]} ${s.year}`;
        return s.doi ? (
          <a key={id} href={`https://doi.org/${s.doi}`} target="_blank" rel="noreferrer" title={`${s.title} — ${s.publication}`}>
            {label}
          </a>
        ) : (
          <span key={id} title={s.title}>
            {label}
          </span>
        );
      })}
    </span>
  );
}

/**
 * Démonstration bonne / mauvaise exécution sur le mannequin.
 * Chaque erreur et chaque point de bonne exécution est rattaché à ses sources.
 */
export function ExecutionDemo({ exercise, anim, roles }: { exercise: Exercise; anim: Anim; roles?: Partial<Record<MuscleGroupId, string>> }) {
  const faults = useMemo(() => exerciseFaults(exercise, anim), [exercise, anim]);
  const good = useMemo(() => goodPoints(exercise), [exercise]);
  const [mode, setMode] = useState<'good' | FaultId>('good');
  const fault = mode === 'good' ? undefined : faults.find((f) => f.id === mode);
  const shown = useMemo(() => (fault ? applyFault(exercise.id, anim, fault.id) ?? anim : anim), [fault, exercise.id, anim]);

  return (
    <div className="stack ex-demo">
      {faults.length > 0 && (
        <div className="ex-modes" role="tablist" aria-label="Exécution">
          <button type="button" role="tab" aria-selected={mode === 'good'} className={`ex-mode good ${mode === 'good' ? 'on' : ''}`} onClick={() => setMode('good')}>
            <IconCheck width={14} height={14} aria-hidden="true" /> Bonne exécution
          </button>
          {faults.map((f) => (
            <button key={f.id} type="button" role="tab" aria-selected={mode === f.id} className={`ex-mode bad ${mode === f.id ? 'on' : ''}`} onClick={() => setMode(f.id)}>
              <IconClose width={13} height={13} aria-hidden="true" /> {f.label}
            </button>
          ))}
        </div>
      )}
      <div className={`ex-stage ${fault ? 'bad' : ''}`}>
        <Motion key={`${exercise.id}-${mode}`} anim={shown} primary={[exercise.primary]} secondary={exercise.secondary} roles={roles} view={fault?.view} />
        {fault && <span className="ex-flag">À éviter</span>}
      </div>

      {fault ? (
        <div className="card ex-card bad">
          <div className="eyebrow">Erreur · {fault.label}</div>
          <p className="small">
            <b>Ce que tu vois :</b> {fault.see}
          </p>
          <p className="small">
            <b>Pourquoi l’éviter :</b> {fault.why}
          </p>
          <div className="ex-meta">
            <span className="tag">{fault.evidence}</span>
            <SourceChips ids={fault.sources} />
          </div>
        </div>
      ) : (
        <div className="card ex-card">
          <div className="eyebrow">Bonne exécution · ce que disent les études</div>
          {good.length ? (
            <ul className="ex-points">
              {good.map((p) => (
                <li key={p.text}>
                  <span>{p.text}</span>
                  <SourceChips ids={p.sources} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="small muted">Pas de recommandation scientifique spécifique à cet exercice dans nos sources : suis les consignes pratiques plus bas.</p>
          )}
          {faults.length > 0 && <p className="tiny faint">Touche une erreur au-dessus pour la voir sur le mannequin.</p>}
        </div>
      )}
    </div>
  );
}
