import { lazy, Suspense, useState } from 'react';
import { MMA_ANIMATIONS } from '../animation/library';
import { ExerciseAnimation } from '../animation/engine';
import { webglAvailable } from '../animation/webgl';
import { MUSCLE_ROLE } from '../data/technique';

const Human3D = lazy(() => import('../animation/Human3D'));
import { GuidedTimer, fmt, type TimerPhase } from '../components/GuidedTimer';
import { MMA_CATEGORIES, MMA_SAFETY, MMA_TECHNIQUES, MMA_WORKOUTS, mmaTechnique, workoutMinutes, workoutMuscles, type MmaCategory, type MmaTechnique, type MmaWorkout } from '../data/mma';
import { MusclesWorked } from '../components/BodyMap';
import { PageHeader, Segmented, Sheet } from '../components/ui';
import { IconBack, IconBook, IconCheck, IconClose, IconPlay, IconStretch, IconWarning } from '../components/Icons';
import { logCardio } from '../store/actions';
import { navigate } from '../hooks/useRoute';
import { today } from '../utils';

const LEVEL_LABEL = { beginner: 'Débutant', intermediate: 'Intermédiaire', advanced: 'Avancé' } as const;

// ---------------- Fiche technique ----------------

export function TechniqueSheet({ technique, onClose }: { technique?: MmaTechnique; onClose: () => void }) {
  if (!technique) return null;
  const t = technique;
  return (
    <Sheet open onClose={onClose} title={t.name}>
      <div className="stack">
        <div className="chips">
          {t.alias && <span className="tag">{t.alias}</span>}
          <span className="tag">{LEVEL_LABEL[t.level]}</span>
          <span className="tag">{MMA_CATEGORIES.find((c) => c.id === t.category)?.label}</span>
        </div>
        {MMA_ANIMATIONS[t.id] &&
          (webglAvailable() ? (
            <Suspense fallback={<div className="card tight small muted">Chargement du mannequin 3D…</div>}>
              <Human3D anim={MMA_ANIMATIONS[t.id]} primary={t.primary} secondary={t.secondary} roles={MUSCLE_ROLE} />
            </Suspense>
          ) : (
            <ExerciseAnimation anim={MMA_ANIMATIONS[t.id]} primary={t.primary} secondary={t.secondary} roles={MUSCLE_ROLE} />
          ))}
        <p className="small" style={{ margin: 0 }}>
          {t.purpose}
        </p>

        <div className="card">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Ce que tu travailles
          </div>
          <MusclesWorked primary={t.primary} secondary={t.secondary} />
          <div className="chips" style={{ marginTop: 10 }}>
            {t.qualities.map((q) => (
              <span key={q} className="tag accent">
                {q}
              </span>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Position de départ
          </div>
          <ul style={{ margin: 0, paddingLeft: 18 }} className="stack small">
            {t.setup.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>

        <div className="card">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Exécution, étape par étape
          </div>
          <ol style={{ margin: 0, paddingLeft: 20 }} className="stack small">
            {t.steps.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
        </div>

        <div className="card accent">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Points clés du mouvement parfait
          </div>
          <ul style={{ margin: 0, paddingLeft: 18 }} className="stack small">
            {t.cues.map((x) => (
              <li key={x}>
                <b>{x}</b>
              </li>
            ))}
          </ul>
        </div>

        <div className="card">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Erreurs fréquentes et corrections
          </div>
          <div className="stack small" style={{ gap: 10 }}>
            {t.mistakes.map(([err, fix]) => (
              <div key={err}>
                <div className="row" style={{ alignItems: 'flex-start', gap: 6 }}><IconClose className="ico-inline bad" aria-hidden="true" />{err}</div>
                <div className="muted row" style={{ alignItems: 'flex-start', gap: 6 }}><IconCheck className="ico-inline good" aria-hidden="true" />{fix}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid-2">
          <div className="card tight">
            <div className="tiny faint">Respiration</div>
            <div className="small">{t.breathing}</div>
          </div>
          <div className="card tight">
            <div className="tiny faint">Exercice solo à la maison</div>
            <div className="small">{t.drill}</div>
          </div>
        </div>
        {t.safety && <div className="card warning small"><IconWarning className="ico-inline" aria-hidden="true" />{t.safety}</div>}
        <p className="tiny faint" style={{ margin: 0 }}>
          Décrit pour une garde orthodoxe (pied gauche devant). Gaucher : inverse gauche et droite.
        </p>
      </div>
    </Sheet>
  );
}

// ---------------- Minuteur de rounds ----------------

function buildPhases(w: MmaWorkout): TimerPhase[] {
  const chips = (ids: string[]) => ids.map((id) => ({ id, label: mmaTechnique(id)?.name ?? id }));
  const phases: TimerPhase[] = [{ kind: 'prep', label: 'Prépare-toi', instruction: w.blocks[0].title, seconds: 10, chips: [], roundInfo: '' }];
  w.blocks.forEach((b, bi) => {
    for (let r = 0; r < b.rounds; r++) {
      phases.push({
        kind: 'work',
        label: b.title,
        instruction: b.instructions[r] ?? b.instructions[r % b.instructions.length],
        seconds: b.workSec,
        chips: chips(b.techniqueIds),
        roundInfo: b.rounds > 1 ? `Round ${r + 1}/${b.rounds}` : '',
      });
      const last = r === b.rounds - 1;
      const next = w.blocks[bi + 1];
      if (!last && b.restSec) phases.push({ kind: 'rest', label: 'Repos', instruction: `Prochain : ${b.instructions[r + 1] ?? b.instructions[(r + 1) % b.instructions.length]}`, seconds: b.restSec, chips: [], roundInfo: '' });
      if (last && next) phases.push({ kind: 'rest', label: 'Transition', instruction: `Prochain bloc : ${next.title}`, seconds: 15, chips: [], roundInfo: '' });
    }
  });
  return phases;
}

// ---------------- Page ----------------

function WorkoutSheet({ workout, onClose, onStart, onTechnique }: { workout?: MmaWorkout; onClose: () => void; onStart: () => void; onTechnique: (t: MmaTechnique) => void }) {
  if (!workout) return null;
  const w = workout;
  const muscles = workoutMuscles(w);
  return (
    <Sheet open onClose={onClose} title={w.title}>
      <div className="stack">
        <div className="chips">
          <span className="tag">{LEVEL_LABEL[w.level]}</span>
          <span className="tag">≈ {workoutMinutes(w)} min</span>
          <span className="tag">{w.equipment}</span>
        </div>
        <p className="small" style={{ margin: 0 }}>
          {w.goal}
        </p>
        <button className="btn primary block" onClick={onStart}>
          <IconPlay width={16} height={16} /> Démarrer avec le minuteur
        </button>
        <div className="card">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Ce que tu travailles
          </div>
          <MusclesWorked primary={muscles.primary} secondary={muscles.secondary} />
        </div>
        {w.blocks.map((b, i) => (
          <div key={i} className="card">
            <div className="row-between">
              <div style={{ fontWeight: 700 }}>{b.title}</div>
              <span className="tiny faint">
                {b.rounds > 1 ? `${b.rounds} × ${fmt(b.workSec)} · repos ${b.restSec} s` : fmt(b.workSec)}
              </span>
            </div>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18 }} className="stack small">
              {b.instructions.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            {b.techniqueIds.length > 0 && (
              <div className="chips" style={{ marginTop: 8 }}>
                {b.techniqueIds.map((id) => {
                  const t = mmaTechnique(id);
                  return t ? (
                    <button key={id} className="chip" onClick={() => onTechnique(t)}>
                      <IconBook className="ico-inline" aria-hidden="true" />{t.name}
                    </button>
                  ) : null;
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </Sheet>
  );
}

export function Mma() {
  const [tab, setTab] = useState<'workouts' | 'techniques'>('workouts');
  const [cat, setCat] = useState<MmaCategory | 'all'>('all');
  const [technique, setTechnique] = useState<MmaTechnique | undefined>();
  const [workout, setWorkout] = useState<MmaWorkout | undefined>();
  const [running, setRunning] = useState<MmaWorkout | undefined>();

  if (running) {
    return (
      <>
        <GuidedTimer
          title={running.title}
          doneTitle="Séance terminée"
          phases={buildPhases(running)}
          onExit={() => setRunning(undefined)}
          onChip={(id) => setTechnique(mmaTechnique(id))}
          onSave={(minutes, feedback) => logCardio({ date: today(), plannedId: `mma-${running.id}`, type: 'conditioning', minutes, feedback })}
        />
        <TechniqueSheet technique={technique} onClose={() => setTechnique(undefined)} />
      </>
    );
  }

  const techniques = MMA_TECHNIQUES.filter((t) => cat === 'all' || t.category === cat);

  return (
    <div className="page">
      <button className="icon-btn" onClick={() => navigate('training')} aria-label="Retour" style={{ marginBottom: 8 }}>
        <IconBack />
      </button>
      <PageHeader eyebrow="Pieds-poings · lutte · sol — en solo à la maison" title={<><span className="thin">Entraînement</span> MMA</>} />

      <div style={{ marginBottom: 14 }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'workouts', label: `Séances (${MMA_WORKOUTS.length})` },
            { value: 'techniques', label: `Techniques (${MMA_TECHNIQUES.length})` },
          ]}
        />
      </div>

      {tab === 'workouts' && (
        <div className="stack fade-in">
          {MMA_WORKOUTS.map((w) => {
            const m = workoutMuscles(w);
            return (
              <button key={w.id} className="card clickable" style={{ textAlign: 'left' }} onClick={() => setWorkout(w)}>
                <div className="row-between">
                  <div style={{ fontWeight: 750 }}>{w.title}</div>
                  <span className="tag">≈ {workoutMinutes(w)} min</span>
                </div>
                <div className="small muted" style={{ marginTop: 4 }}>
                  {w.goal}
                </div>
                <div className="tiny faint" style={{ marginTop: 6 }}>
                  {LEVEL_LABEL[w.level]} · {w.equipment}
                  {m.primary.length ? ` · ${m.primary.length + m.secondary.length} groupes musculaires` : ''}
                </div>
              </button>
            );
          })}
          <button className="card clickable" style={{ textAlign: 'left' }} onClick={() => navigate('mobility/hips')}>
            <div style={{ fontWeight: 750 }}><IconStretch className="ico-inline" aria-hidden="true" />Hanches libres avant de combattre</div>
            <div className="small muted">Garde basse et coups de pied plus hauts : la routine de souplesse des hanches, guidée (≈ 15 min).</div>
          </button>
          <div className="card warning">
            <div className="eyebrow" style={{ marginBottom: 6 }}>
              Sécurité
            </div>
            <ul style={{ margin: 0, paddingLeft: 18 }} className="stack small">
              {MMA_SAFETY.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === 'techniques' && (
        <div className="stack fade-in">
          <div className="chips">
            <button className={`chip ${cat === 'all' ? 'on' : ''}`} onClick={() => setCat('all')}>
              Toutes
            </button>
            {MMA_CATEGORIES.map((c) => (
              <button key={c.id} className={`chip ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
          <div className="list">
            {techniques.map((t) => (
              <button key={t.id} className="list-item" onClick={() => setTechnique(t)}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 650 }}>{t.name}</div>
                  <div className="small faint">{t.qualities.join(' · ')}</div>
                </div>
                <span className="tiny faint">{LEVEL_LABEL[t.level]}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <WorkoutSheet
        workout={workout}
        onClose={() => setWorkout(undefined)}
        onStart={() => {
          const w = workout;
          setWorkout(undefined);
          setRunning(w);
          window.scrollTo({ top: 0 });
        }}
        onTechnique={setTechnique}
      />
      <TechniqueSheet technique={technique} onClose={() => setTechnique(undefined)} />
    </div>
  );
}
