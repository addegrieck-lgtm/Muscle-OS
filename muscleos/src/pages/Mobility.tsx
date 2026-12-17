import { useState } from 'react';
import { muscleLabel } from '../data/reference';
import {
  AREA_LABEL,
  KIND_HINT,
  KIND_LABEL,
  MOBILITY_MOVES,
  MOBILITY_PRINCIPLES,
  MOBILITY_ROUTINES,
  MOBILITY_TESTS,
  mobilityMove,
  mobilityRoutine,
  routineMinutes,
  routineMuscles,
  type MobilityArea,
  type MobilityMove,
  type MobilityRoutine,
} from '../data/mobility';
import { MusclesWorked } from '../components/BodyMap';
import { ExerciseAnimation, LoopAnimation } from '../animation/engine';
import { MOBILITY_ANIMATIONS } from '../animation/library';
import { MUSCLE_ROLE } from '../data/technique';
import { GuidedTimer, type TimerPhase } from '../components/GuidedTimer';
import { PageHeader, Segmented, Sheet } from '../components/ui';
import { IconBack, IconBook, IconCheck, IconClose, IconPlay, IconWarning } from '../components/Icons';
import { useApp } from '../store/store';
import { logMobility, saveMobilityTest } from '../store/actions';
import { navigate, useRoute } from '../hooks/useRoute';
import { addDays, formatDate, today, weekdayIndex } from '../utils';

const LEVEL_LABEL = { beginner: 'Débutant', intermediate: 'Intermédiaire', advanced: 'Avancé' } as const;

// ---------------- Fiche mouvement ----------------

export function MoveSheet({ move, onClose }: { move?: MobilityMove; onClose: () => void }) {
  if (!move) return null;
  const m = move;
  const active = (m.active ?? []).filter((x) => !m.stretched.includes(x));
  return (
    <Sheet open onClose={onClose} title={m.name}>
      <div className="stack">
        <div className="chips">
          <span className="tag accent">{KIND_LABEL[m.kind]}</span>
          <span className="tag">{AREA_LABEL[m.area]}</span>
          <span className="tag">{LEVEL_LABEL[m.level]}</span>
          <span className="tag">{m.dose}</span>
        </div>
        {MOBILITY_ANIMATIONS[m.id] && <ExerciseAnimation anim={MOBILITY_ANIMATIONS[m.id]} primary={m.stretched} secondary={active} roles={MUSCLE_ROLE} />}
        <p className="small" style={{ margin: 0 }}>
          <b>Ce que ça te libère :</b> {m.benefit}
        </p>
        <p className="tiny faint" style={{ margin: 0 }}>
          {KIND_HINT[m.kind]}
        </p>

        <div className="card">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Ce que tu étires
          </div>
          <MusclesWorked primary={m.stretched} secondary={active} labels={['Étirés', 'Travaillent pour tenir la position']} />
        </div>

        <div className="card">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Position de départ
          </div>
          <ul style={{ margin: 0, paddingLeft: 18 }} className="stack small">
            {m.setup.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>

        <div className="card">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Exécution, étape par étape
          </div>
          <ol style={{ margin: 0, paddingLeft: 20 }} className="stack small">
            {m.steps.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
        </div>

        <div className="card accent">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Points clés
          </div>
          <ul style={{ margin: 0, paddingLeft: 18 }} className="stack small">
            {m.cues.map((x) => (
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
            {m.mistakes.map(([err, fix]) => (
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
            <div className="small">{m.breathing}</div>
          </div>
          <div className="card tight">
            <div className="tiny faint">Dosage</div>
            <div className="small">
              {m.dose}
              {m.perSide ? ' (chaque côté)' : ''}
            </div>
          </div>
          <div className="card tight">
            <div className="tiny faint">⬇️ Plus facile</div>
            <div className="small">{m.easier}</div>
          </div>
          <div className="card tight">
            <div className="tiny faint">⬆️ Plus difficile</div>
            <div className="small">{m.harder}</div>
          </div>
        </div>
        {m.safety && <div className="card warning small"><IconWarning className="ico-inline" aria-hidden="true" />{m.safety}</div>}
      </div>
    </Sheet>
  );
}

// ---------------- Routine ----------------

function routinePhases(r: MobilityRoutine): TimerPhase[] {
  const phases: TimerPhase[] = [];
  const first = mobilityMove(r.steps[0].moveId);
  phases.push({ kind: 'prep', label: 'Prépare-toi', instruction: `Premier mouvement : ${first?.name ?? ''}`, seconds: 10, chips: [], roundInfo: '' });
  r.steps.forEach((s, i) => {
    const m = mobilityMove(s.moveId);
    if (!m) return;
    const sides = m.perSide ? ['côté droit', 'côté gauche'] : [''];
    sides.forEach((side, si) => {
      phases.push({
        kind: 'work',
        label: m.name + (side ? ` — ${side}` : ''),
        instruction: m.cues.slice(0, 3).join(' · '),
        seconds: s.seconds,
        chips: [{ id: m.id, label: 'Voir la fiche' }],
        roundInfo: `${i + 1}/${r.steps.length}`,
        workLabel: KIND_LABEL[m.kind],
        visual: MOBILITY_ANIMATIONS[m.id] ? <LoopAnimation anim={MOBILITY_ANIMATIONS[m.id]} primary={m.stretched} /> : undefined,
      });
      if (si < sides.length - 1) phases.push({ kind: 'rest', label: 'Change de côté', instruction: m.name, seconds: 5, chips: [], roundInfo: '' });
    });
    const next = r.steps[i + 1] && mobilityMove(r.steps[i + 1].moveId);
    if (next) phases.push({ kind: 'rest', label: 'Transition', instruction: `Prochain : ${next.name}`, seconds: 8, chips: [], roundInfo: '' });
  });
  return phases;
}

function RoutineSheet({ routine, onClose, onStart, onMove }: { routine?: MobilityRoutine; onClose: () => void; onStart: () => void; onMove: (m: MobilityMove) => void }) {
  if (!routine) return null;
  const r = routine;
  return (
    <Sheet open onClose={onClose} title={r.title}>
      <div className="stack">
        <div className="chips">
          <span className="tag">≈ {routineMinutes(r)} min</span>
          <span className="tag">{r.when}</span>
          <span className="tag">{LEVEL_LABEL[r.level]}</span>
        </div>
        <p className="small" style={{ margin: 0 }}>
          {r.goal}
        </p>
        <button className="btn primary block" onClick={onStart}>
          <IconPlay width={16} height={16} /> Démarrer la routine guidée
        </button>
        <div className="card">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Zones étirées
          </div>
          <MusclesWorked primary={routineMuscles(r)} secondary={[]} labels={['Étirés', '']} />
        </div>
        <div className="list">
          {r.steps.map((s, i) => {
            const m = mobilityMove(s.moveId);
            if (!m) return null;
            return (
              <button key={i} className="list-item" onClick={() => onMove(m)}>
                <span className="tag" style={{ minWidth: 28, justifyContent: 'center' }}>
                  {i + 1}
                </span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{m.name}</div>
                  <div className="small faint">
                    {KIND_LABEL[m.kind]} · {s.seconds} s{m.perSide ? ' par côté' : ''}
                  </div>
                </div>
                <span className="tiny faint"><IconBook width={14} height={14} aria-hidden="true" /></span>
              </button>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}

// ---------------- Tests ----------------

function Tests() {
  const tests = useApp((s) => s.mobilityTests);
  const last = tests[tests.length - 1];
  const prev = tests[tests.length - 2];
  const [scores, setScores] = useState<Record<string, number>>(last?.scores ?? {});
  const [saved, setSaved] = useState(false);
  const complete = MOBILITY_TESTS.every((t) => scores[t.id]);
  const weakest = last ? [...MOBILITY_TESTS].sort((a, b) => (last.scores[a.id] ?? 0) - (last.scores[b.id] ?? 0))[0] : undefined;
  const weakRoutine = weakest && mobilityRoutine(weakest.routineId);

  return (
    <div className="stack fade-in">
      <p className="small muted" style={{ margin: 0 }}>
        4 tests rapides pour mesurer ta souplesse. Échauffe-toi 2 minutes avant, ne force jamais, et refais-les une fois par mois pour voir tes progrès.
      </p>
      {last && (
        <div className="card hero">
          <div className="eyebrow">Dernier bilan · {formatDate(last.date)}</div>
          <div className="stack small" style={{ gap: 6, marginTop: 8 }}>
            {MOBILITY_TESTS.map((t) => {
              const v = last.scores[t.id] ?? 0;
              const d = prev ? v - (prev.scores[t.id] ?? 0) : 0;
              return (
                <div key={t.id} className="row-between">
                  <span>{t.name}</span>
                  <span>
                    {'●'.repeat(v)}
                    {'○'.repeat(4 - v)} {d > 0 ? <span style={{ color: 'var(--ok)' }}>▲</span> : d < 0 ? <span style={{ color: 'var(--danger)' }}>▼</span> : null}
                  </span>
                </div>
              );
            })}
          </div>
          {weakest && weakRoutine && (last.scores[weakest.id] ?? 0) < 4 && (
            <button className="btn block" style={{ marginTop: 12 }} onClick={() => navigate(`mobility/${weakRoutine.id}`)}>
              Ton point à travailler : {weakest.name.toLowerCase()} → routine « {weakRoutine.title} »
            </button>
          )}
        </div>
      )}
      {MOBILITY_TESTS.map((t) => (
        <div key={t.id} className="card">
          <div style={{ fontWeight: 700 }}>{t.name}</div>
          <p className="small muted" style={{ margin: '4px 0 10px' }}>
            {t.how}
          </p>
          <div className="stack" style={{ gap: 6 }}>
            {t.levels.map((l, i) => (
              <button
                key={l}
                type="button"
                className={`choice ${scores[t.id] === i + 1 ? 'on' : ''}`}
                style={{ padding: '10px 14px' }}
                onClick={() => {
                  setScores({ ...scores, [t.id]: i + 1 });
                  setSaved(false);
                }}
              >
                <span className="tag" style={{ minWidth: 28, justifyContent: 'center' }}>
                  {i + 1}
                </span>
                <span className="small">{l}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      <button
        className="btn primary block"
        disabled={!complete}
        onClick={() => {
          saveMobilityTest({ date: today(), scores });
          setSaved(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      >
        {saved ? 'Bilan enregistré' : complete ? 'Enregistrer mon bilan du jour' : 'Réponds aux 4 tests pour enregistrer'}
      </button>
      {tests.length > 1 && (
        <div className="card">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Historique
          </div>
          <div className="stack small" style={{ gap: 4 }}>
            {[...tests].reverse().map((e) => (
              <div key={e.date} className="row-between">
                <span>{formatDate(e.date)}</span>
                <span className="faint">{MOBILITY_TESTS.reduce((a, t) => a + (e.scores[t.id] ?? 0), 0)} / 16</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------- Page ----------------

export function Mobility() {
  const { param } = useRoute();
  const s = useApp((x) => x);
  const [tab, setTab] = useState<'routines' | 'moves' | 'tests'>('routines');
  const [area, setArea] = useState<MobilityArea | 'all'>('all');
  const [move, setMove] = useState<MobilityMove | undefined>();
  const [routine, setRoutine] = useState<MobilityRoutine | undefined>(() => (param ? mobilityRoutine(param) : undefined));
  const [running, setRunning] = useState<MobilityRoutine | undefined>();
  const t = today();

  if (running) {
    return (
      <>
        <GuidedTimer
          title={running.title}
          doneTitle="Routine terminée"
          phases={routinePhases(running)}
          onExit={() => setRunning(undefined)}
          onChip={(id) => setMove(mobilityMove(id))}
          onSave={(minutes, feedback) => logMobility({ date: today(), routineId: running.id, minutes, feedback })}
        />
        <MoveSheet move={move} onClose={() => setMove(undefined)} />
      </>
    );
  }

  const todayId = s.program?.schedule[weekdayIndex(t)]?.mobility ?? 'wake';
  const todayRoutine = mobilityRoutine(todayId)!;
  const doneToday = s.mobilitySessions.some((m) => m.date === t);
  const weekStart = addDays(t, -6);
  const weekSessions = s.mobilitySessions.filter((m) => m.date >= weekStart);
  const weekMinutes = weekSessions.reduce((a, m) => a + m.minutes, 0);
  let streak = 0;
  for (let d = doneToday ? t : addDays(t, -1); s.mobilitySessions.some((m) => m.date === d); d = addDays(d, -1)) streak++;

  const moves = MOBILITY_MOVES.filter((m) => area === 'all' || m.area === area);
  const start = (r: MobilityRoutine) => {
    setRoutine(undefined);
    setRunning(r);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="page">
      <button className="icon-btn" onClick={() => navigate('training')} aria-label="Retour" style={{ marginBottom: 8 }}>
        <IconBack />
      </button>
      <PageHeader eyebrow="Mobilité · étirements · liberté de mouvement" title={<><span className="thin">Ta</span> souplesse</>} />

      <div className="card hero" style={{ marginBottom: 14 }}>
        <div className="eyebrow">Aujourd’hui</div>
        <div className="row-between" style={{ marginTop: 6, gap: 12 }}>
          <div>
            <div className="title-md">{todayRoutine.title}</div>
            <div className="small muted">
              ≈ {routineMinutes(todayRoutine)} min · {todayRoutine.when}
            </div>
          </div>
          {doneToday ? <span className="tag ok"><IconCheck className="ico-inline" aria-hidden="true" />Fait</span> : <button className="btn primary sm" onClick={() => start(todayRoutine)}>Go</button>}
        </div>
        <div className="divider" />
        <div className="grid-3 small">
          <div>
            <div className="faint">Série</div>
            <div style={{ fontWeight: 700 }}>
              {streak} jour{streak > 1 ? 's' : ''}
            </div>
          </div>
          <div>
            <div className="faint">7 derniers jours</div>
            <div style={{ fontWeight: 700 }}>
              {weekSessions.length} routine{weekSessions.length > 1 ? 's' : ''}
            </div>
          </div>
          <div>
            <div className="faint">Temps</div>
            <div style={{ fontWeight: 700 }}>{weekMinutes} min</div>
          </div>
        </div>
      </div>

      <div style={{ marginBottom: 14 }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'routines', label: 'Routines' },
            { value: 'moves', label: `Mouvements (${MOBILITY_MOVES.length})` },
            { value: 'tests', label: 'Tests' },
          ]}
        />
      </div>

      {tab === 'routines' && (
        <div className="stack fade-in">
          {MOBILITY_ROUTINES.map((r) => (
            <button key={r.id} className="card clickable" style={{ textAlign: 'left' }} onClick={() => setRoutine(r)}>
              <div className="row-between">
                <div style={{ fontWeight: 750 }}>{r.title}</div>
                <span className="tag">≈ {routineMinutes(r)} min</span>
              </div>
              <div className="small muted" style={{ marginTop: 4 }}>
                {r.goal}
              </div>
              <div className="tiny faint" style={{ marginTop: 6 }}>
                {r.when} · {r.steps.length} mouvements
              </div>
            </button>
          ))}
          <div className="card">
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              Les règles pour gagner en souplesse
            </div>
            <ul style={{ margin: 0, paddingLeft: 18 }} className="stack small">
              {MOBILITY_PRINCIPLES.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === 'moves' && (
        <div className="stack fade-in">
          <div className="chips">
            <button className={`chip ${area === 'all' ? 'on' : ''}`} onClick={() => setArea('all')}>
              Toutes les zones
            </button>
            {(Object.keys(AREA_LABEL) as MobilityArea[]).map((a) => (
              <button key={a} className={`chip ${area === a ? 'on' : ''}`} onClick={() => setArea(a)}>
                {AREA_LABEL[a]}
              </button>
            ))}
          </div>
          <div className="list">
            {moves.map((m) => (
              <button key={m.id} className="list-item" onClick={() => setMove(m)}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 650 }}>{m.name}</div>
                  <div className="small faint">
                    {KIND_LABEL[m.kind]} · {m.stretched.map(muscleLabel).join(', ')}
                  </div>
                </div>
                <span className="tiny faint">{AREA_LABEL[m.area]}</span>
              </button>
            ))}
            {moves.length === 0 && <div className="empty">Aucun mouvement pour cette zone.</div>}
          </div>
        </div>
      )}

      {tab === 'tests' && <Tests />}

      <RoutineSheet routine={routine} onClose={() => setRoutine(undefined)} onStart={() => routine && start(routine)} onMove={setMove} />
      <MoveSheet move={move} onClose={() => setMove(undefined)} />
    </div>
  );
}
