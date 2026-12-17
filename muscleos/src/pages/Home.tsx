import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useApp } from '../store/store';
import { dayPlan, emptyIntake, intakeTotals, nutritionPlan, workoutById } from '../store/selectors';
import { addWater, ensureDailyChallenge, startSession, toggleEaten } from '../store/actions';
import { CATEGORY_LABEL, getChallenge, objectiveFor } from '../data/challenges';
import { CATEGORY_ICON } from './Challenge';
import { computeAdjustment, adjustWorkout } from '../engines/recoveryAdjuster';
import { latestWeight } from '../engines/analytics';
import { MEAL_LABELS } from '../engines/mealGenerator';
import { DISCLAIMER } from '../engines/safety';
import { muscleLabel, WEEKDAYS_SHORT } from '../data/reference';
import { getExercise } from '../data/exercises';
import { ACTIVATION_COLORS } from '../data/anatomy';
import { addDays, daysBetween, fmt, formatDate, startOfWeek, today, weekdayIndex } from '../utils';
import { mobilityRoutine, routineMinutes } from '../data/mobility';
import { navigate } from '../hooks/useRoute';
import { Bar, Ring, Sheet } from '../components/ui';
import { IconBook, IconBowl, IconCheck, IconChevron, IconCoach, IconCore, IconDrop, IconDumbbell, IconHeart, IconMoon, IconPlay, IconRun, IconScale, IconSettings, IconStretch, IconTarget } from '../components/Icons';
import { CardioLogSheet, CheckInForm, WeightSheet } from '../components/Sheets';

type DayKind = 'active' | 'done' | 'training' | 'rest';

const HEADLINE: Record<DayKind, string> = {
  active: 'Séance en cours.',
  done: 'Séance validée.',
  training: 'Jour de séance.',
  rest: 'Jour de récupération.',
};

/** Une étape de « Ta journée » : icône, libellé, détail, et action ou coche à droite. */
function Step({ icon, title, detail, done, action, onClick }: { icon: ReactNode; title: ReactNode; detail?: ReactNode; done?: boolean; action?: ReactNode; onClick?: () => void }) {
  const body = (
    <>
      <span className="step-ico">{done ? <IconCheck width={18} height={18} /> : icon}</span>
      <span className="step-txt">
        <b>{title}</b>
        {detail && <small>{detail}</small>}
      </span>
      {action}
    </>
  );
  return onClick ? (
    <button type="button" className={`step ${done ? 'done' : ''}`} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={`step ${done ? 'done' : ''}`}>{body}</div>
  );
}

export function Home() {
  const s = useApp((x) => x);
  const t = today();
  const user = s.user!;
  const plan = nutritionPlan(s);
  const day = dayPlan(s, t);
  const workout = workoutById(s, day?.workoutId);
  const checkin = s.recovery.find((r) => r.date === t);
  const adj = computeAdjustment(checkin);
  const intake = s.intake[t] ?? emptyIntake(t);
  const eaten = intakeTotals(s, t);
  const meals = s.mealPlan?.days.find((d) => d.date === t)?.meals ?? [];
  const weight = latestWeight(s.weights) ?? user.weightKg;
  const doneToday = s.sessions.filter((x) => x.date === t && x.finishedAt);
  const cardioToday = s.cardioSessions.filter((c) => c.date === t);
  const mobilityDone = s.mobilitySessions.some((m) => m.date === t);
  const [weightOpen, setWeightOpen] = useState(false);
  const [cardioOpen, setCardioOpen] = useState(false);
  const [checkinOpen, setCheckinOpen] = useState(false);
  const sessionsToday = doneToday.length;

  // Défi du jour : créé une fois par jour, sécurisé si le contexte change (douleur, séance faite…)
  useEffect(() => {
    ensureDailyChallenge(t);
  }, [t, checkin?.pain, checkin?.energy, checkin?.sleep, sessionsToday, cardioToday.length, s.program?.week]);
  const chEntry = s.challenges?.find((c) => c.date === t);
  const challenge = chEntry ? getChallenge(chEntry.challengeId) : undefined;
  const ChIcon = challenge ? CATEGORY_ICON[challenge.category] : IconTarget;

  const weekStart = startOfWeek(t);
  const weekSessions = s.sessions.filter((x) => x.finishedAt && x.date >= weekStart && x.workoutId !== 'w-core').length;
  const plannedWeek = s.program?.workouts.filter((w) => w.kind !== 'core').length ?? user.daysPerWeek;
  const adjusted = useMemo(() => (workout ? adjustWorkout(workout, adj) : undefined), [workout, adj.volumeFactor, adj.extraRir]);
  const workoutDone = !!workout && doneToday.some((d) => d.workoutId === workout.id);
  const kind: DayKind = s.activeSession ? 'active' : workoutDone ? 'done' : workout ? 'training' : 'rest';
  const routine = day?.mobility ? mobilityRoutine(day.mobility) : undefined;
  const coreWorkout = workoutById(s, 'w-core');
  const dayNumber = daysBetween(user.startDate, t) + 1;
  const programLine = (
    <p className="small muted home-prog">
      Jour {dayNumber} · semaine {s.program?.week ?? 1}
      {s.program?.splitName ? ` · ${s.program.splitName}` : ''}
      {s.program?.deload && <span className="tag accent" style={{ marginLeft: 6 }}>Décharge</span>}
    </p>
  );

  const startWorkout = () => {
    if (!adjusted) return;
    startSession(adjusted, adj.volumeFactor < 1 ? adj.message : undefined);
    navigate('session');
  };

  // Étapes de la journée (seulement ce qui est réellement prévu aujourd'hui)
  const steps: { key: string; done: boolean; node: ReactNode }[] = [];
  steps.push({
    key: 'checkin',
    done: !!checkin,
    node: (
      <Step
        icon={<IconHeart width={20} height={20} />}
        title="Check-in du matin"
        detail={checkin ? `Forme ${adj.score}/100 · ${adj.message}` : '30 secondes pour adapter ta séance'}
        done={!!checkin}
        onClick={() => setCheckinOpen(true)}
        action={!checkin && <span className="btn sm primary">Faire</span>}
      />
    ),
  });
  if (workout && adjusted)
    steps.push({
      key: 'workout',
      done: workoutDone,
      node: (
        <Step
          icon={<IconDumbbell width={20} height={20} />}
          title={workout.title}
          detail={`${adjusted.exercises.length} exercices · ≈ ${adjusted.estimatedMinutes} min`}
          done={workoutDone}
          onClick={workoutDone ? undefined : s.activeSession ? () => navigate('session') : startWorkout}
        />
      ),
    });
  if (day?.cardio)
    steps.push({
      key: 'cardio',
      done: cardioToday.length > 0,
      node: (
        <Step
          icon={<IconRun width={20} height={20} />}
          title={day.cardio.title}
          detail={day.cardio.hard && adj.replaceHardCardio ? 'À remplacer par du facile aujourd’hui (récupération)' : `${Math.round(day.cardio.totalMinutes)} min · ${day.cardio.description.split('.')[0]}`}
          done={cardioToday.length > 0}
          action={!cardioToday.length && <span className="btn sm">Fait</span>}
          onClick={cardioToday.length ? undefined : () => setCardioOpen(true)}
        />
      ),
    });
  if (routine)
    steps.push({
      key: 'mobility',
      done: mobilityDone,
      node: (
        <Step
          icon={<IconStretch width={20} height={20} />}
          title={routine.title}
          detail={`Souplesse · ≈ ${routineMinutes(routine)} min`}
          done={mobilityDone}
          onClick={mobilityDone ? undefined : () => navigate(`mobility/${day!.mobility}`)}
        />
      ),
    });
  if (day?.core)
    steps.push({
      key: 'core',
      done: doneToday.some((d) => d.workoutId === 'w-core'),
      node: (
        <Step
          icon={<IconCore width={20} height={20} />}
          title="Gainage & abdos"
          detail={`Mini-séance ≈ ${coreWorkout?.estimatedMinutes ?? 12} min`}
          done={doneToday.some((d) => d.workoutId === 'w-core')}
          onClick={
            doneToday.some((d) => d.workoutId === 'w-core') || !coreWorkout
              ? undefined
              : () => {
                  startSession(adjustWorkout(coreWorkout, adj));
                  navigate('session');
                }
          }
        />
      ),
    });
  if (challenge && chEntry)
    steps.push({
      key: 'challenge',
      done: chEntry.status === 'done',
      node: (
        <Step
          icon={<ChIcon width={20} height={20} />}
          title={`Défi : ${challenge.title}`}
          detail={chEntry.status === 'skipped' ? (chEntry.joker ? 'Passé avec un joker' : 'Passé aujourd’hui') : objectiveFor(challenge, user.level)}
          done={chEntry.status === 'done'}
          onClick={() => navigate('challenge')}
        />
      ),
    });
  for (const m of meals) {
    const on = intake.eatenMealIds.includes(m.id);
    steps.push({
      key: m.id,
      done: on,
      node: <Step icon={<IconBowl width={20} height={20} />} title={m.name} detail={`${MEAL_LABELS[m.type]} · ${m.macros.kcal} kcal · ${m.macros.protein} g P`} done={on} onClick={() => toggleEaten(t, m.id)} />,
    });
  }
  const stepsDone = steps.filter((x) => x.done).length;

  // Semaine : jours faits (séance terminée), aujourd'hui, jours prévus
  const week = WEEKDAYS_SHORT.map((d, i) => {
    const date = addDays(weekStart, i);
    const dp = s.program?.schedule[i];
    const trained = s.sessions.some((x) => x.date === date && x.finishedAt) || s.cardioSessions.some((c) => c.date === date) || s.mobilitySessions.some((m) => m.date === date);
    return { d, date, isToday: i === weekdayIndex(t), trained, planned: !!(dp?.workoutId || dp?.cardio || dp?.core) };
  });

  return (
    <div className="page home">
      <div className="home-top">
        <div className="brand">
          Muscle<span>OS</span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span className="glass-chip">{formatDate(t, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
          <button className="icon-btn" onClick={() => navigate('sources')} aria-label="Sources & méthode">
            <IconBook width={20} height={20} />
          </button>
          <button className="icon-btn" onClick={() => navigate('settings')} aria-label="Profil & réglages">
            <IconSettings width={20} height={20} />
          </button>
        </div>
      </div>

      <h1 className="home-title">
        <span className="thin">{user.name ? `Bonjour ${user.name}.` : 'Bonjour.'}</span>
        <span>{HEADLINE[kind]}</span>
      </h1>
      <p className="home-lead">
        {checkin
          ? adj.message
          : kind === 'rest'
            ? 'Le muscle se construit aussi au repos. Une marche active ou un peu de mobilité suffit.'
            : 'Fais ton check-in : ta séance s’adapte à ta forme du jour.'}
      </p>

      <div className="home-week" aria-label="Ta semaine">
        {week.map((w) => (
          <div key={w.date} className={`${w.trained ? 'done' : ''} ${w.isToday ? 'today' : ''}`}>
            <span>{w.d}</span>
            <i aria-label={w.trained ? 'Fait' : w.planned ? 'Prévu' : 'Libre'}>
              {w.trained ? <IconCheck width={14} height={14} /> : w.isToday ? Number(w.date.slice(8)) : w.planned ? <b className="planned-dot" /> : null}
            </i>
          </div>
        ))}
      </div>

      {/* Carte principale : la séance du jour (ou la récupération) */}
      <div className="card hero home-hero">
        <div className="home-ring">
          <Ring value={weekSessions} max={plannedWeek} size={92} stroke={8} color="var(--brand-glacier)">
            <b>
              {weekSessions}/{plannedWeek}
            </b>
            <small>semaine</small>
          </Ring>
        </div>
        {workout && adjusted ? (
          <>
            <div className="eyebrow">{workoutDone ? 'Séance terminée' : 'Séance du jour'}</div>
            <h2 className="home-hero-title">{workout.title}</h2>
            {programLine}
            <div className="home-stats">
              <div>
                <b>{adjusted.estimatedMinutes}</b>
                <span>minutes</span>
              </div>
              <div>
                <b>{adjusted.exercises.length}</b>
                <span>exercices</span>
              </div>
              <div>
                <b>{adjusted.exercises.reduce((a, p) => a + p.sets, 0)}</b>
                <span>séries</span>
              </div>
            </div>
            {workout.focus.length > 0 && (
              <div className="muscle-chips">
                {workout.focus.map((m, i) => (
                  <span key={m} style={{ background: ACTIVATION_COLORS[i < 2 ? 3 : i < 4 ? 2 : 1], color: i < 4 ? '#fff' : '#0b3b1d' }}>
                    {muscleLabel(m)}
                  </span>
                ))}
              </div>
            )}
            {adj.volumeFactor < 1 && !workoutDone && <p className="small" style={{ color: 'var(--brand-glacier)', marginTop: 10 }}>Séance allégée selon ton check-in.</p>}
            {!workoutDone && (
              <div className="home-ex">
                {adjusted.exercises.slice(0, 3).map((p) => {
                  const ex = getExercise(p.exerciseId);
                  const reps = p.repMin === p.repMax ? `${p.repMin}` : `${p.repMin}-${p.repMax}`;
                  return (
                    <div key={p.exerciseId}>
                      <b>{ex.name}</b>
                      <span>
                        {p.sets} × {reps}
                        {ex.mode === 'time' ? ' s' : ''}
                        {p.load ? ` · ${fmt(p.load, 1)} kg` : ''}
                      </span>
                    </div>
                  );
                })}
                {adjusted.exercises.length > 3 && (
                  <div>
                    <span>+ {adjusted.exercises.length - 3} exercices</span>
                  </div>
                )}
              </div>
            )}
            {workoutDone ? (
              <button className="btn block" style={{ marginTop: 16 }} onClick={() => navigate('progress')}>
                Voir ma progression
              </button>
            ) : s.activeSession ? (
              <button className="btn accent block home-cta" onClick={() => navigate('session')}>
                Reprendre la séance
              </button>
            ) : (
              <button className="btn accent block home-cta" onClick={startWorkout}>
                Commencer la séance <IconPlay width={14} height={14} />
              </button>
            )}
          </>
        ) : (
          <>
            <div className="eyebrow">
              <IconMoon className="ico-inline" aria-hidden="true" />
              Récupération
            </div>
            <h2 className="home-hero-title">Repos actif</h2>
            {programLine}
            <p className="small muted" style={{ marginTop: 8, maxWidth: 230 }}>
              Pas de musculation aujourd’hui. Marche, mobilité douce, sommeil : c’est là que tu progresses.
            </p>
            {routine && !mobilityDone && (
              <button className="btn accent block home-cta" onClick={() => navigate(`mobility/${day!.mobility}`)}>
                {routine.title} · {routineMinutes(routine)} min
              </button>
            )}
            {!routine && (
              <button className="btn accent block home-cta" onClick={() => navigate('mobility')}>
                Une routine de mobilité
              </button>
            )}
          </>
        )}
      </div>

      {/* Défi du jour + protéines */}
      <div className="home-duo">
        <button className={`card tight clickable home-challenge ${chEntry?.status === 'done' ? 'done' : ''}`} onClick={() => navigate('challenge')}>
          <div className="eyebrow">Défi du jour</div>
          <span className="ch-mini-ico">{chEntry?.status === 'done' ? <IconCheck width={20} height={20} /> : <ChIcon width={20} height={20} />}</span>
          <b>{challenge?.title ?? 'Préparation…'}</b>
          {challenge && <small>{chEntry?.status === 'done' ? 'Validé, bravo.' : chEntry?.status === 'skipped' ? 'Passé aujourd’hui' : `${CATEGORY_LABEL[challenge.category]} · ${objectiveFor(challenge, user.level)}`}</small>}
          <span className="ch-mini-foot">
            {chEntry?.status === 'proposed' ? 'Relever le défi' : 'Voir mes points'} <IconChevron width={14} height={14} />
          </span>
        </button>
        {plan && (
          <button className="card tight clickable" style={{ textAlign: 'center' }} onClick={() => navigate('nutrition')}>
            <div className="eyebrow">Protéines</div>
            <div style={{ display: 'grid', placeItems: 'center', marginTop: 8 }}>
              <Ring value={eaten.protein} max={plan.protein} size={86} stroke={7}>
                <b className="ring-num">{fmt(eaten.protein)}</b>
                <small className="tiny faint">/ {plan.protein} g</small>
              </Ring>
            </div>
          </button>
        )}
      </div>

      {/* Ta journée */}
      <div className="home-h">
        <b>Ta journée</b>
        <span>
          {stepsDone} sur {steps.length}
        </span>
      </div>
      <div className="card steps">{steps.map((x) => <div key={x.key}>{x.node}</div>)}</div>

      {/* Nutrition */}
      <div className="home-h">
        <b>Nutrition</b>
        <button onClick={() => navigate('nutrition')}>Détails</button>
      </div>
      {plan && (
        <div className="grid-2">
          <div className="card tight">
            <div className="small muted" style={{ fontWeight: 700 }}>
              Calories
            </div>
            <div className="stat-value" style={{ marginTop: 4 }}>
              {fmt(eaten.kcal)}
              <small>/ {fmt(plan.targetKcal)}</small>
            </div>
            <div style={{ marginTop: 10 }}>
              <Bar value={eaten.kcal} max={plan.targetKcal} variant="accent" />
            </div>
          </div>
          <div className="card tight">
            <div className="small muted" style={{ fontWeight: 700 }}>
              Eau
            </div>
            <div className="stat-value" style={{ marginTop: 4 }}>
              {fmt(intake.waterMl / 1000, 1)}
              <small>/ {fmt(plan.waterL, 1)} L</small>
            </div>
            <div style={{ marginTop: 10 }}>
              <Bar value={intake.waterMl / 1000} max={plan.waterL} variant="accent" />
            </div>
            <div className="row" style={{ marginTop: 10, gap: 6 }}>
              <button className="btn sm" style={{ flex: 1, padding: 0 }} onClick={() => addWater(t, 250)}>
                <IconDrop width={14} height={14} /> +25 cl
              </button>
              <button className="btn sm ghost" style={{ padding: '0 10px' }} onClick={() => addWater(t, -250)} aria-label="Retirer 25 cl">
                −
              </button>
            </div>
          </div>
        </div>
      )}
      <button className="card tight clickable row-between" style={{ width: '100%', marginTop: 10, textAlign: 'left' }} onClick={() => setWeightOpen(true)}>
        <div>
          <div className="small muted" style={{ fontWeight: 700 }}>
            Poids
          </div>
          <div className="stat-value" style={{ marginTop: 4 }}>
            {fmt(weight, 1)}
            <small>kg</small>
          </div>
        </div>
        <span className="small row" style={{ gap: 4, color: 'var(--performance-ink)', fontWeight: 700 }}>
          <IconScale width={14} height={14} /> {s.weights.some((w) => w.date === t) ? 'Pesé aujourd’hui' : 'Me peser'}
        </span>
      </button>

      <button className="card clickable row-between" style={{ width: '100%', marginTop: 12, textAlign: 'left' }} onClick={() => navigate('coach')}>
        <div className="row" style={{ gap: 12 }}>
          <span className="step-ico">
            <IconCoach width={20} height={20} />
          </span>
          <div>
            <div style={{ fontWeight: 750 }}>Une question ?</div>
            <div className="small muted">« Je n’ai que 20 minutes », « Que manger ce soir ? »…</div>
          </div>
        </div>
        <IconChevron />
      </button>

      <p className="disclaimer">{DISCLAIMER}</p>

      {weightOpen && <WeightSheet open onClose={() => setWeightOpen(false)} initial={weight} />}
      {cardioOpen && <CardioLogSheet open onClose={() => setCardioOpen(false)} workout={day?.cardio} />}
      <Sheet open={checkinOpen} onClose={() => setCheckinOpen(false)} title="Comment te sens-tu ?">
        <CheckInForm initial={checkin} onDone={() => setCheckinOpen(false)} />
      </Sheet>
    </div>
  );
}
