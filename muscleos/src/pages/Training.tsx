import { useMemo, useState, type ReactNode } from 'react';
import { confirmAction } from '../design/components';
import type { Exercise, MuscleGroupId, Workout } from '../types/models';
import { useApp, store } from '../store/store';
import { startSession, deleteSession, regenerateProgram } from '../store/actions';
import { EXERCISES, getExercise } from '../data/exercises';
import { MUSCLE_GROUPS, muscleLabel, WEEKDAYS } from '../data/reference';
import { hasEquipment } from '../engines/workoutGenerator';
import { computeAdjustment, adjustWorkout } from '../engines/recoveryAdjuster';
import { formatDate, normalize, today, weekdayIndex } from '../utils';
import { navigate } from '../hooks/useRoute';
import { PageHeader, SectionTitle, Sheet } from '../components/ui';
import { HBars } from '../components/Charts';
import { ExerciseDetail } from '../components/ExerciseDetail';
import { CardioLogSheet } from '../components/Sheets';
import { mobilityRoutine, routineMinutes } from '../data/mobility';
import { IconAnatomy, IconBook, IconBulb, IconCheck, IconChevron, IconCore, IconDumbbell, IconGlove, IconMoon, IconPlay, IconRefresh, IconRun, IconSparkle, IconStretch, IconTrendUp } from '../components/Icons';
import { Step } from '../components/Step';
import { ACTIVATION_COLORS } from '../data/anatomy';

/** Puces musculaires colorées selon l'ordre d'importance (vert foncé = muscle principal). */
export function MuscleChips({ muscles }: { muscles: MuscleGroupId[] }) {
  return (
    <div className="muscle-chips">
      {muscles.map((m, i) => (
        <span key={m} style={{ background: ACTIVATION_COLORS[i < 2 ? 3 : i < 4 ? 2 : 1], color: i < 4 ? '#fff' : '#0b3b1d' }}>
          {muscleLabel(m)}
        </span>
      ))}
    </div>
  );
}

/** Liste détaillée des exercices d'une séance (chaque ligne ouvre la fiche technique). */
function ExerciseRows({ w, onExercise }: { w: Workout; onExercise: (e: Exercise) => void }) {
  return (
    <div className="tr-ex">
      {w.exercises.map((p, i) => {
        const ex = getExercise(p.exerciseId);
        const reps = p.repMin === p.repMax ? `${p.repMin}` : `${p.repMin}-${p.repMax}`;
        return (
          <button key={i} type="button" onClick={() => onExercise(ex)}>
            <span className="tr-num">{i + 1}</span>
            <span className="tr-txt">
              <b>{ex.name}</b>
              <small>
                {p.sets} × {reps}
                {ex.mode === 'time' ? ' s' : ''}
                {p.load ? ` · ${p.load} kg` : ''} · repos {p.restSec} s{p.tempo ? ` · tempo ${p.tempo}` : ''}
              </small>
              {p.note && <small className="tr-note">{p.note}</small>}
            </span>
            <IconChevron width={16} height={16} />
          </button>
        );
      })}
    </div>
  );
}

export function Training() {
  const s = useApp((x) => x);
  const t = today();
  const [selDay, setSelDay] = useState(weekdayIndex(t));
  const [detail, setDetail] = useState<Exercise | undefined>();
  const [cardioOpen, setCardioOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroupId | 'all'>('all');
  const [onlyMine, setOnlyMine] = useState(true);
  const [libOpen, setLibOpen] = useState(false);
  const [openWorkout, setOpenWorkout] = useState<string | undefined>();
  const program = s.program;
  const user = s.user!;
  const adj = computeAdjustment(s.recovery.find((r) => r.date === t));
  const day = program?.schedule[selDay];
  const dayWorkout = program?.workouts.find((w) => w.id === day?.workoutId);

  const library = useMemo(
    () =>
      EXERCISES.filter((e) => (muscle === 'all' || e.primary === muscle) && (!onlyMine || hasEquipment(e, user.equipment)) && (!query || normalize(e.name).includes(normalize(query)))).sort(
        (a, b) => a.primary.localeCompare(b.primary) || a.difficulty - b.difficulty,
      ),
    [muscle, onlyMine, query, user.equipment],
  );

  const start = async (w: Workout) => {
    if (s.activeSession && !(await confirmAction({ title: 'Une séance est déjà en cours', text: 'La remplacer par celle-ci ? Les séries saisies seront perdues.', confirmLabel: 'Remplacer', danger: true }))) return;
    const forToday = selDay === weekdayIndex(t);
    startSession(forToday ? adjustWorkout(w, adj) : w, forToday && adj.volumeFactor < 1 ? adj.message : undefined);
    navigate('session');
  };

  const summary = s.lastSessionSummary;

  const isToday = selDay === weekdayIndex(t);
  const coreW = program?.workouts.find((w) => w.id === 'w-core');
  const routine = day?.mobility ? mobilityRoutine(day.mobility) : undefined;
  const sheetWorkout = program?.workouts.find((w) => w.id === openWorkout);
  const dayLabel = isToday ? 'Aujourd’hui' : WEEKDAYS[selDay];

  // Ce qui accompagne la séance principale ce jour-là
  const extras: { key: string; node: ReactNode }[] = [];
  if (day?.cardio && dayWorkout)
    extras.push({
      key: 'cardio',
      node: <Step icon={<IconRun width={20} height={20} />} title={day.cardio.title} detail={`Cardio ${day.cardio.hard ? 'intense' : 'facile'} · ${Math.round(day.cardio.totalMinutes)} min`} onClick={isToday ? () => setCardioOpen(true) : undefined} action={isToday ? <span className="btn sm">Fait</span> : undefined} />,
    });
  if (day?.core && coreW) extras.push({ key: 'core', node: <Step icon={<IconCore width={20} height={20} />} title="Gainage & abdos" detail={`${coreW.exercises.length} exercices · ≈ ${coreW.estimatedMinutes} min`} onClick={() => setOpenWorkout(coreW.id)} /> });
  if (routine) extras.push({ key: 'mob', node: <Step icon={<IconStretch width={20} height={20} />} title={routine.title} detail={`Souplesse · ≈ ${routineMinutes(routine)} min · ${routine.when}`} onClick={() => navigate(`mobility/${day!.mobility}`)} /> });

  return (
    <div className="page">
      <PageHeader
        eyebrow={`Semaine ${program?.week ?? 1} · ${program?.splitName ?? ''}`}
        title={<><span className="thin">Ton</span> entraînement</>}
        right={
          <button className="icon-btn" onClick={() => regenerateProgram('Programme régénéré.')} aria-label="Régénérer le programme">
            <IconRefresh />
          </button>
        }
      />

      {s.activeSession && (
        <button className="card hero clickable row-between tr-active" onClick={() => navigate('session')}>
          <div>
            <div className="eyebrow">Séance en cours</div>
            <div style={{ fontWeight: 760, fontSize: 17, marginTop: 4 }}>{s.activeSession.title}</div>
          </div>
          <span className="btn sm accent">Reprendre</span>
        </button>
      )}

      {summary && (
        <div className="card accent fade-in" style={{ marginBottom: 12 }}>
          <div className="row-between">
            <div className="title-md">Bilan de ta séance</div>
            <button className="btn ghost sm" onClick={() => store.set({ lastSessionSummary: undefined })}>
              OK
            </button>
          </div>
          <div className="stack small" style={{ marginTop: 10, gap: 8 }}>
            {summary.messages.map((m) => (
              <div key={m.exerciseId}>
                <strong>{getExercise(m.exerciseId).name}</strong>
                <div className="muted">
                  {m.change === 'variant' ? <IconSparkle className="ico-inline" aria-hidden="true" /> : m.change === 'load' || m.change === 'reps' ? <IconTrendUp className="ico-inline" aria-hidden="true" /> : m.change === 'reduce' || m.change === 'regress' ? <IconRefresh className="ico-inline" aria-hidden="true" /> : null}
                  {m.message}
                </div>
              </div>
            ))}
          </div>
          <button className="btn block" style={{ marginTop: 12 }} onClick={() => navigate('mobility/after')}>
            <IconStretch className="ico-inline" aria-hidden="true" />Étirements de retour au calme (≈ {routineMinutes(mobilityRoutine('after')!)} min)
          </button>
        </div>
      )}

      <div className="week-strip">
        {WEEKDAYS.map((d, i) => {
          const dp = program?.schedule[i];
          return (
            <button key={d} className={`day-pill ${i === weekdayIndex(t) ? 'today' : ''} ${i === selDay ? 'sel' : ''}`} onClick={() => setSelDay(i)} aria-pressed={i === selDay}>
              <span style={{ fontWeight: 750 }}>{d.slice(0, 3)}</span>
              <span className="day-dots">
                {dp?.workoutId && <i />}
                {dp?.cardio && <i className="c" />}
                {dp?.core && <i className="k" />}
              </span>
            </button>
          );
        })}
      </div>
      <div className="tr-legend tiny">
        <span><i /> Musculation</span>
        <span><i className="c" /> Cardio</span>
        <span><i className="k" /> Gainage</span>
      </div>

      {/* Carte principale du jour sélectionné */}
      <div className="card hero tr-hero">
        {dayWorkout ? (
          <>
            <div className="eyebrow">{dayLabel} · Musculation</div>
            <h2 className="home-hero-title" style={{ maxWidth: 'none' }}>{dayWorkout.title}</h2>
            <div className="home-stats">
              <div>
                <b>{dayWorkout.estimatedMinutes}</b>
                <span>minutes</span>
              </div>
              <div>
                <b>{dayWorkout.exercises.length}</b>
                <span>exercices</span>
              </div>
              <div>
                <b>{dayWorkout.exercises.reduce((a, p) => a + p.sets, 0)}</b>
                <span>séries</span>
              </div>
            </div>
            <MuscleChips muscles={dayWorkout.focus} />
            <ExerciseRows w={dayWorkout} onExercise={setDetail} />
            {isToday && adj.volumeFactor < 1 && <p className="small" style={{ color: 'var(--brand-glacier)', marginTop: 10 }}>{adj.message}</p>}
            <button className="btn accent block home-cta" onClick={() => start(dayWorkout)}>
              Démarrer cette séance <IconPlay width={14} height={14} />
            </button>
          </>
        ) : day?.cardio ? (
          <>
            <div className="eyebrow">{dayLabel} · Cardio {day.cardio.hard ? 'intense' : 'facile'}</div>
            <h2 className="home-hero-title" style={{ maxWidth: 'none' }}>{day.cardio.title}</h2>
            <div className="home-stats">
              <div>
                <b>{Math.round(day.cardio.totalMinutes)}</b>
                <span>minutes</span>
              </div>
            </div>
            <p className="small muted" style={{ marginTop: 10 }}>{day.cardio.description}</p>
            <div className="tr-ex">
              {day.cardio.blocks.map((b, i) => (
                <div key={i} className="tr-row">
                  <span>
                    {b.repeat ? `${b.repeat} × ` : ''}
                    {b.label}
                  </span>
                  {!b.repeat && <span className="muted">{Math.round(b.minutes)} min</span>}
                </div>
              ))}
            </div>
            {isToday && (
              <button className="btn accent block home-cta" onClick={() => setCardioOpen(true)}>
                J’ai fait ce cardio
              </button>
            )}
          </>
        ) : (
          <>
            <div className="eyebrow">
              <IconMoon className="ico-inline" aria-hidden="true" />
              {dayLabel} · Récupération
            </div>
            <h2 className="home-hero-title" style={{ maxWidth: 'none' }}>Repos</h2>
            <p className="small muted" style={{ marginTop: 8 }}>Récupération active possible : marche, mobilité, étirements doux. C’est pendant le repos que le muscle se construit.</p>
            {!routine && (
              <button className="btn accent block home-cta" onClick={() => navigate('mobility/evening')}>
                Routine détente
              </button>
            )}
          </>
        )}
      </div>

      {extras.length > 0 && (
        <>
          <SectionTitle>Aussi au programme</SectionTitle>
          <div className="card steps">{extras.map((x) => <div key={x.key}>{x.node}</div>)}</div>
        </>
      )}

      <SectionTitle>Disciplines</SectionTitle>
      <div className="tr-tiles">
        <button className="card clickable" onClick={() => navigate('mobility')}>
          <span className="step-ico"><IconStretch width={20} height={20} /></span>
          <b>Souplesse</b>
          <small>Routines guidées et tests</small>
        </button>
        <button className="card clickable" onClick={() => navigate('mma')}>
          <span className="step-ico"><IconGlove width={20} height={20} /></span>
          <b>MMA</b>
          <small>Rounds et fiches techniques</small>
        </button>
        <button className="card clickable" onClick={() => navigate('anatomy')}>
          <span className="step-ico"><IconAnatomy width={20} height={20} /></span>
          <b>Atlas 3D</b>
          <small>Chaque muscle, en 3D</small>
        </button>
      </div>

      <SectionTitle>Toutes mes séances</SectionTitle>
      <div className="card steps">
        {program?.workouts.map((w) => (
          <div key={w.id}>
            <Step icon={w.kind === 'core' ? <IconCore width={20} height={20} /> : <IconDumbbell width={20} height={20} />} title={w.title} detail={`${w.focus.map(muscleLabel).join(' · ')} · ≈ ${w.estimatedMinutes} min`} onClick={() => setOpenWorkout(w.id)} action={<IconChevron width={18} height={18} />} />
          </div>
        ))}
      </div>

      <SectionTitle right={<span>{Math.round(program?.weeklyCardioMinutes ?? 0)} min</span>}>Cardio de la semaine</SectionTitle>
      <div className="card steps">
        {program?.schedule
          .filter((d) => d.cardio)
          .map((d) => (
            <div key={d.weekday}>
              <Step icon={<span className="tr-day">{WEEKDAYS[d.weekday].slice(0, 3)}</span>} title={d.cardio!.title} detail={`${d.cardio!.hard ? 'Intense' : 'Facile'} · ${Math.round(d.cardio!.totalMinutes)} min`} onClick={() => setSelDay(d.weekday)} />
            </div>
          ))}
        {!program?.schedule.some((d) => d.cardio) && <div className="empty small">Pas de cardio cette semaine.</div>}
        <p className="tiny faint" style={{ padding: '10px 0 4px' }}>
          Progression ≤ 10 %/semaine, semaine allégée toutes les 4 semaines, majorité en intensité facile (OMS, ACSM).
        </p>
      </div>

      <SectionTitle right={<span>séries / semaine</span>}>Volume par muscle</SectionTitle>
      <div className="card">
        <HBars
          data={(program?.volumes ?? [])
            .slice()
            .sort((a, b) => b.weeklySets - a.weeklySets)
            .map((v) => ({
              label: muscleLabel(v.muscle),
              value: v.weeklySets,
              note: `${v.frequency}×/sem`,
              color: user.musclePriorities[v.muscle] === 'priority' ? ACTIVATION_COLORS[3] : user.musclePriorities[v.muscle] === 'important' ? ACTIVATION_COLORS[2] : 'var(--performance)',
            }))}
        />
        <div className="tr-legend tiny" style={{ marginTop: 14 }}>
          <span><i style={{ background: ACTIVATION_COLORS[3] }} /> Prioritaire</span>
          <span><i style={{ background: ACTIVATION_COLORS[2] }} /> Important</span>
          <span><i style={{ background: 'var(--performance)' }} /> Normal</span>
        </div>
        <p className="tiny faint" style={{ marginTop: 10 }}>
          ≈10 séries/semaine et plus sont associées à davantage d’hypertrophie (Schoenfeld 2017). Les muscles non prioritaires gardent au moins un volume d’entretien.
        </p>
      </div>

      {program && program.notes.length > 0 && (
        <>
          <SectionTitle>Notes du coach</SectionTitle>
          <div className="card steps">
            {program.notes.map((n, i) => (
              <div key={i} className="step">
                <span className="step-ico"><IconBulb width={18} height={18} /></span>
                <span className="small" style={{ flex: 1 }}>{n}</span>
              </div>
            ))}
          </div>
        </>
      )}

      <SectionTitle>Bibliothèque</SectionTitle>
      <button className="card clickable steps" style={{ width: '100%' }} onClick={() => setLibOpen(true)}>
        <Step icon={<IconBook width={20} height={20} />} title={`${EXERCISES.length} exercices`} detail="Fiches techniques, erreurs à éviter, variantes" action={<IconChevron width={18} height={18} />} />
      </button>

      <SectionTitle>Historique</SectionTitle>
      {s.sessions.length === 0 ? (
        <div className="card">
          <div className="empty small">Aucune séance enregistrée pour l’instant.</div>
        </div>
      ) : (
        <div className="card steps">
          {[...s.sessions]
            .reverse()
            .slice(0, 15)
            .map((x) => (
              <div key={x.id}>
                <Step
                  icon={<IconCheck width={18} height={18} />}
                  title={x.title}
                  detail={`${formatDate(x.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${x.durationMin ?? '?'} min · ${x.exercises.reduce((a, e) => a + e.sets.filter((z) => z.done).length, 0)} séries`}
                  action={
                    <button className="btn ghost sm" onClick={async () => (await confirmAction({ title: 'Supprimer cette séance ?', text: 'Elle disparaîtra de ton historique et de tes statistiques.', confirmLabel: 'Supprimer', danger: true })) && deleteSession(x.id)}>
                      Suppr.
                    </button>
                  }
                />
              </div>
            ))}
        </div>
      )}

      <Sheet open={!!sheetWorkout} onClose={() => setOpenWorkout(undefined)} title={sheetWorkout?.title}>
        {sheetWorkout && (
          <div>
            <p className="small muted">
              {sheetWorkout.focus.map(muscleLabel).join(' · ')} · ≈ {sheetWorkout.estimatedMinutes} min
            </p>
            <ExerciseRows w={sheetWorkout} onExercise={setDetail} />
            <button
              className="btn primary block"
              style={{ marginTop: 14 }}
              onClick={() => {
                const w = sheetWorkout;
                setOpenWorkout(undefined);
                start(w);
              }}
            >
              <IconPlay width={16} height={16} /> Démarrer cette séance
            </button>
          </div>
        )}
      </Sheet>

      <Sheet open={libOpen} onClose={() => setLibOpen(false)} title="Bibliothèque">
        <div className="stack">
          <input className="input" placeholder="Rechercher un exercice" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="chips" style={{ flexWrap: 'nowrap', overflowX: 'auto', paddingBottom: 4 }}>
            <button className={`chip ${muscle === 'all' ? 'on' : ''}`} onClick={() => setMuscle('all')}>
              Tous
            </button>
            {MUSCLE_GROUPS.map((m) => (
              <button key={m.id} className={`chip ${muscle === m.id ? 'on' : ''}`} style={{ flexShrink: 0 }} onClick={() => setMuscle(m.id)}>
                {m.label}
              </button>
            ))}
          </div>
          <button className={`chip ${onlyMine ? 'on' : ''}`} style={{ alignSelf: 'flex-start' }} onClick={() => setOnlyMine(!onlyMine)}>
            Avec mon matériel uniquement
          </button>
          <div className="list">
            {library.map((e) => (
              <button key={e.id} className="list-item" onClick={() => setDetail(e)}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{e.name}</div>
                  <div className="small faint">
                    {muscleLabel(e.primary)} · {'●'.repeat(e.difficulty)}
                  </div>
                </div>
                <IconChevron width={18} />
              </button>
            ))}
          </div>
        </div>
      </Sheet>

      <ExerciseDetail exercise={detail} onClose={() => setDetail(undefined)} />
      {cardioOpen && <CardioLogSheet open onClose={() => setCardioOpen(false)} workout={day?.cardio} />}
    </div>
  );
}
