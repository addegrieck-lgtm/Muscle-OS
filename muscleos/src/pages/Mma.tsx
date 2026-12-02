import { useEffect, useMemo, useRef, useState } from 'react';
import type { Feedback } from '../types/models';
import { MMA_CATEGORIES, MMA_SAFETY, MMA_TECHNIQUES, MMA_WORKOUTS, mmaTechnique, workoutMinutes, workoutMuscles, type MmaCategory, type MmaTechnique, type MmaWorkout } from '../data/mma';
import { MusclesWorked } from '../components/BodyMap';
import { PageHeader, Segmented, Sheet } from '../components/ui';
import { IconBack, IconPlay } from '../components/Icons';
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
                <div>❌ {err}</div>
                <div className="muted">✅ {fix}</div>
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
        {t.safety && <div className="card warning small">⚠️ {t.safety}</div>}
        <p className="tiny faint" style={{ margin: 0 }}>
          Décrit pour une garde orthodoxe (pied gauche devant). Gaucher : inverse gauche et droite.
        </p>
      </div>
    </Sheet>
  );
}

// ---------------- Minuteur de rounds ----------------

interface Phase {
  kind: 'work' | 'rest' | 'prep';
  label: string;
  instruction: string;
  seconds: number;
  techniqueIds: string[];
  roundInfo: string;
}

function buildPhases(w: MmaWorkout): Phase[] {
  const phases: Phase[] = [{ kind: 'prep', label: 'Prépare-toi', instruction: w.blocks[0].title, seconds: 10, techniqueIds: [], roundInfo: '' }];
  w.blocks.forEach((b, bi) => {
    for (let r = 0; r < b.rounds; r++) {
      phases.push({
        kind: 'work',
        label: b.title,
        instruction: b.instructions[r] ?? b.instructions[r % b.instructions.length],
        seconds: b.workSec,
        techniqueIds: b.techniqueIds,
        roundInfo: b.rounds > 1 ? `Round ${r + 1}/${b.rounds}` : '',
      });
      const last = r === b.rounds - 1;
      const next = w.blocks[bi + 1];
      if (!last && b.restSec) phases.push({ kind: 'rest', label: 'Repos', instruction: `Prochain : ${b.instructions[r + 1] ?? b.instructions[(r + 1) % b.instructions.length]}`, seconds: b.restSec, techniqueIds: [], roundInfo: '' });
      if (last && next) phases.push({ kind: 'rest', label: 'Transition', instruction: `Prochain bloc : ${next.title}`, seconds: 15, techniqueIds: [], roundInfo: '' });
    }
  });
  return phases;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function RoundTimer({ workout, onExit, onTechnique }: { workout: MmaWorkout; onExit: () => void; onTechnique: (t: MmaTechnique) => void }) {
  const phases = useMemo(() => buildPhases(workout), [workout]);
  const [idx, setIdx] = useState(0);
  const [remaining, setRemaining] = useState(phases[0].seconds);
  const [running, setRunning] = useState(true);
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState(false);
  const endAt = useRef(Date.now() + phases[0].seconds * 1000);
  const audio = useRef<AudioContext | null>(null);
  const startedAt = useRef(Date.now());

  const beep = (freq: number, ms: number) => {
    try {
      audio.current ??= new AudioContext();
      const ctx = audio.current;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.15, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + ms / 1000);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + ms / 1000);
    } catch {
      /* son indisponible */
    }
  };

  const goTo = (i: number) => {
    if (i >= phases.length) {
      setDone(true);
      setRunning(false);
      beep(880, 600);
      return;
    }
    setIdx(i);
    setRemaining(phases[i].seconds);
    endAt.current = Date.now() + phases[i].seconds * 1000;
    beep(phases[i].kind === 'work' ? 880 : 520, 350);
    if (navigator.vibrate) navigator.vibrate(phases[i].kind === 'work' ? [120, 60, 120] : 200);
  };

  useEffect(() => {
    if (!running || done) return;
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000));
      setRemaining((prev) => {
        if (left !== prev && left > 0 && left <= 3) beep(660, 120);
        return left;
      });
      if (left <= 0) goTo(idx + 1);
    }, 200);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, idx, done]);

  const toggle = () => {
    if (running) setRunning(false);
    else {
      endAt.current = Date.now() + remaining * 1000;
      setRunning(true);
    }
  };

  const save = (feedback: Feedback) => {
    logCardio({ date: today(), plannedId: `mma-${workout.id}`, type: 'conditioning', minutes: Math.max(1, Math.round((Date.now() - startedAt.current) / 60000)), feedback });
    setSaved(true);
  };

  const phase = phases[idx];
  const color = phase.kind === 'work' ? 'var(--accent)' : phase.kind === 'prep' ? 'var(--blue)' : '#4caf6e';
  const totalLeft = phases.slice(idx + 1).reduce((a, p) => a + p.seconds, 0) + remaining;

  if (done) {
    return (
      <div className="page">
        <PageHeader eyebrow={workout.title} title="Séance terminée 🥋" />
        <div className="card stack">
          {saved ? (
            <>
              <div style={{ fontWeight: 700 }}>Séance enregistrée dans ton historique cardio.</div>
              <button className="btn primary block" onClick={onExit}>
                Retour à l’espace MMA
              </button>
            </>
          ) : (
            <>
              <div style={{ fontWeight: 700 }}>Comment c’était ?</div>
              <div className="grid-2">
                {(
                  [
                    ['easy', 'Facile'],
                    ['ok', 'Correct'],
                    ['hard', 'Difficile'],
                    ['very_hard', 'Très difficile'],
                  ] as [Feedback, string][]
                ).map(([f, l]) => (
                  <button key={f} className="btn" onClick={() => save(f)}>
                    {l}
                  </button>
                ))}
              </div>
              <button className="btn ghost block" onClick={onExit}>
                Quitter sans enregistrer
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="page" style={{ display: 'flex', flexDirection: 'column', position: 'fixed', inset: 0, zIndex: 80, background: 'var(--bg)', overflowY: 'auto', paddingTop: 'calc(16px + var(--safe-top))' }}>
      <div className="row-between">
        <button className="btn ghost sm" onClick={() => (running ? setRunning(false) : onExit())}>
          {running ? 'Pause' : 'Quitter'}
        </button>
        <span className="small faint">Reste {fmt(totalLeft)}</span>
      </div>
      <div style={{ textAlign: 'center', marginTop: 24 }}>
        <div className="eyebrow" style={{ color }}>
          {phase.kind === 'work' ? 'Effort' : phase.label}
          {phase.roundInfo ? ` · ${phase.roundInfo}` : ''}
        </div>
        {phase.kind === 'work' && <div className="title-md" style={{ marginTop: 6 }}>{phase.label}</div>}
        <div style={{ fontSize: 'clamp(72px, 24vw, 128px)', fontWeight: 800, fontVariantNumeric: 'tabular-nums', color, lineHeight: 1.1, margin: '12px 0' }}>{fmt(remaining)}</div>
        <p style={{ fontSize: 18, lineHeight: 1.45, maxWidth: 520, margin: '0 auto' }}>{phase.instruction}</p>
      </div>
      {phase.techniqueIds.length > 0 && (
        <div className="chips" style={{ justifyContent: 'center', marginTop: 16 }}>
          {phase.techniqueIds.map((id) => {
            const t = mmaTechnique(id);
            return t ? (
              <button key={id} className="chip" onClick={() => onTechnique(t)}>
                {t.name}
              </button>
            ) : null;
          })}
        </div>
      )}
      <div style={{ flex: 1 }} />
      <div className="grid-2" style={{ marginBottom: 'calc(16px + var(--safe-bottom))' }}>
        <button className="btn primary block" onClick={toggle}>
          {running ? 'Pause' : 'Reprendre'}
        </button>
        <button className="btn block" onClick={() => goTo(idx + 1)}>
          Passer
        </button>
      </div>
      {!running && (
        <button className="btn ghost block" style={{ marginBottom: 'calc(16px + var(--safe-bottom))' }} onClick={() => setDone(true)}>
          Terminer la séance maintenant
        </button>
      )}
    </div>
  );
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
                      📖 {t.name}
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
        <RoundTimer workout={running} onExit={() => setRunning(undefined)} onTechnique={setTechnique} />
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
      <PageHeader eyebrow="Pieds-poings · lutte · sol — en solo à la maison" title="MMA" />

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
