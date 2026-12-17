import { useEffect, useRef, useState, type ComponentType, type SVGProps } from 'react';
import { useApp } from '../store/store';
import { challengeContext } from '../store/selectors';
import { challengeMetricReached, ensureDailyChallenge, MAX_CHALLENGE_SWAPS, reopenChallenge, skipChallenge, swapChallenge, validateChallenge } from '../store/actions';
import { CATEGORY_LABEL, CHALLENGES, getChallenge, INTENSITY_LABEL, objectiveFor, type ChallengeCategory } from '../data/challenges';
import { badgeTier, bestStreak, categoryCounts, challengeRules, currentStreak, JOKERS_PER_WEEK, jokersLeft, levelFromPoints, POINTS_PER_CHALLENGE, totalPoints } from '../engines/challengeEngine';
import { fmt, formatDate, today } from '../utils';
import { navigate } from '../hooks/useRoute';
import { Bar, PageHeader, Ring } from '../components/ui';
import { IconBack, IconBowl, IconCheck, IconDumbbell, IconFlame, IconGlove, IconMoon, IconPlay, IconRefresh, IconRun, IconSparkle, IconStretch, IconTarget } from '../components/Icons';
import { fmt as fmtClock } from '../components/GuidedTimer';

type IconC = ComponentType<SVGProps<SVGSVGElement>>;

export const CATEGORY_ICON: Record<ChallengeCategory, IconC> = {
  musculation: IconDumbbell,
  cardio: IconRun,
  mma: IconGlove,
  mobilite: IconStretch,
  souplesse: IconStretch,
  nutrition: IconBowl,
  recuperation: IconMoon,
};

/** Minuteur simple, robuste à la mise en veille (basé sur l'heure de fin). */
function ChallengeTimer({ seconds, onDone }: { seconds: number; onDone: () => void }) {
  const [remaining, setRemaining] = useState(seconds);
  const [running, setRunning] = useState(false);
  const endAt = useRef(0);
  const fired = useRef(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const left = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        setRunning(false);
        if (!fired.current) {
          fired.current = true;
          onDone();
        }
      }
    }, 250);
    return () => clearInterval(id);
  }, [running, onDone]);

  const start = () => {
    endAt.current = Date.now() + remaining * 1000;
    setRunning(true);
  };

  return (
    <div className="ch-timer">
      <Ring value={seconds - remaining} max={seconds} size={120} stroke={8} color="var(--brand-glacier)">
        <b className="ring-num" style={{ fontSize: 26 }}>{fmtClock(remaining)}</b>
        <small className="tiny">{remaining === 0 ? 'terminé' : running ? 'en cours' : 'prêt'}</small>
      </Ring>
      {remaining > 0 && (
        <button className="btn sm" onClick={running ? () => setRunning(false) : start}>
          {running ? 'Pause' : remaining < seconds ? 'Reprendre' : <>Lancer le minuteur <IconPlay width={12} height={12} /></>}
        </button>
      )}
    </div>
  );
}

export function Challenge() {
  const s = useApp((x) => x);
  const t = today();
  const user = s.user!;
  const history = s.challenges ?? [];
  const entry = history.find((h) => h.date === t);
  const checkin = s.recovery.find((r) => r.date === t);
  const sessionsToday = s.sessions.filter((x) => x.date === t && x.finishedAt).length;
  const cardioToday = s.cardioSessions.filter((c) => c.date === t).length;

  // Le défi est figé une fois par jour, et remplacé seulement si le contexte le rend inadapté (douleur, séance exigeante…).
  useEffect(() => {
    ensureDailyChallenge(t);
  }, [t, checkin?.pain, checkin?.energy, checkin?.sleep, sessionsToday, cardioToday, s.program?.week]);

  const [ticks, setTicks] = useState<number[]>([]);
  const [timerDone, setTimerDone] = useState(false);
  useEffect(() => {
    setTicks([]);
    setTimerDone(false);
  }, [entry?.challengeId]);

  const ctx = challengeContext(s, t);
  const rules = ctx ? challengeRules(ctx) : undefined;
  const c = entry ? getChallenge(entry.challengeId) : undefined;
  const points = totalPoints(history);
  const lvl = levelFromPoints(points);
  const streak = currentStreak(history, t);
  const best = bestStreak(history);
  const jokers = jokersLeft(history, t);
  const counts = categoryCounts(history);
  const metric = c?.validation.kind === 'metric' ? challengeMetricReached(s, t, c.validation.metric) : undefined;
  const past = [...history].filter((h) => h.date < t).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
  const Icon = c ? CATEGORY_ICON[c.category] : IconTarget;

  return (
    <div className="page challenge">
      <button className="icon-btn" onClick={() => navigate('home')} aria-label="Retour à l’accueil" style={{ marginBottom: 8 }}>
        <IconBack />
      </button>
      <PageHeader eyebrow="MuscleOS Challenge" title={<><span className="thin">Défi</span> du jour</>} />

      {/* Défi du jour */}
      {c && entry ? (
        <div className="card hero ch-hero">
          <div className="row-between">
            <span className="eyebrow">
              <Icon className="ico-inline" aria-hidden="true" />
              {CATEGORY_LABEL[c.category]}
            </span>
            <span className="ch-pill">
              {INTENSITY_LABEL[c.intensity]}
              {c.durationMin > 0 ? ` · ${c.durationMin} min` : ' · sur la journée'}
            </span>
          </div>
          <h2 className="home-hero-title" style={{ marginTop: 10 }}>{c.title}</h2>
          <p className="small muted" style={{ marginTop: 6 }}>{c.description}</p>

          <div className="ch-objective">
            <IconTarget width={18} height={18} aria-hidden="true" />
            <div>
              <small>Objectif</small>
              <b>{objectiveFor(c, user.level)}</b>
            </div>
          </div>

          <div className="ch-diff" aria-label={`Difficulté ${c.difficulty} sur 3`}>
            {[1, 2, 3].map((d) => (
              <i key={d} className={d <= c.difficulty ? 'on' : ''} />
            ))}
            <span>Difficulté</span>
          </div>

          {entry.swappedForSafety && entry.status === 'proposed' && <p className="ch-note">Défi adapté automatiquement : {rules?.reason.toLowerCase()}</p>}

          {entry.status === 'done' ? (
            <div className="ch-done">
              <span className="ch-done-ico">
                <IconCheck width={22} height={22} />
              </span>
              <div>
                <b>Défi validé, +{entry.points ?? POINTS_PER_CHALLENGE} points</b>
                <small>Rendez-vous demain pour un nouveau défi.</small>
              </div>
            </div>
          ) : entry.status === 'skipped' ? (
            <div className="ch-done skipped">
              <div>
                <b>{entry.joker ? 'Défi passé avec un joker' : 'Défi passé'}</b>
                <small>{entry.joker ? 'Ta série est conservée. Repose-toi bien.' : 'Aucun souci : demain est un autre jour.'}</small>
              </div>
              <button className="btn sm" onClick={() => reopenChallenge(t)}>
                Finalement je le fais
              </button>
            </div>
          ) : (
            <>
              <ol className="ch-steps">
                {c.instructions.map((ins, i) => {
                  const on = ticks.includes(i);
                  return (
                    <li key={i}>
                      <button type="button" className={on ? 'on' : ''} onClick={() => setTicks(on ? ticks.filter((x) => x !== i) : [...ticks, i])} aria-pressed={on}>
                        <span className="ch-tick">{on ? <IconCheck width={14} height={14} /> : i + 1}</span>
                        <span>{ins}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              {c.validation.kind === 'check' && (
                <div className="ch-progress">
                  <Bar value={ticks.length} max={c.instructions.length} variant="accent" />
                  <small>
                    {ticks.length}/{c.instructions.length} consignes
                  </small>
                </div>
              )}
              {c.validation.kind === 'timer' && <ChallengeTimer key={c.id} seconds={c.validation.seconds} onDone={() => setTimerDone(true)} />}
              {metric && (
                <div className="ch-progress">
                  <Bar value={metric.value} max={metric.target} variant="accent" />
                  <small>
                    {c.validation.kind === 'metric' && c.validation.metric === 'water' ? `${fmt(metric.value, 1)} / ${fmt(metric.target, 1)} L` : `${fmt(metric.value)} / ${fmt(metric.target)} g de protéines`}
                  </small>
                </div>
              )}

              {metric && !metric.reached ? (
                <button className="btn accent block home-cta" onClick={() => navigate('nutrition')}>
                  Suivre dans Nutrition
                </button>
              ) : (
                <button className="btn accent block home-cta" onClick={() => validateChallenge(t)}>
                  {c.validation.kind === 'timer' && !timerDone ? 'Déjà fait, je valide' : 'Valider le défi'} <IconCheck width={16} height={16} />
                </button>
              )}
              <div className="ch-actions">
                <button className="btn sm ghost" onClick={() => swapChallenge(t)} disabled={(entry.swaps ?? 0) >= MAX_CHALLENGE_SWAPS}>
                  <IconRefresh width={14} height={14} /> Une autre idée {(entry.swaps ?? 0) < MAX_CHALLENGE_SWAPS ? `(${MAX_CHALLENGE_SWAPS - (entry.swaps ?? 0)})` : ''}
                </button>
                <button className="btn sm ghost" onClick={() => skipChallenge(t)}>
                  {jokers > 0 ? `Passer avec un joker (${jokers})` : 'Passer aujourd’hui'}
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="card hero ch-hero">
          <p className="small muted">Préparation de ton défi…</p>
        </div>
      )}

      {rules && entry?.status === 'proposed' && !entry.swappedForSafety && <p className="ch-why">{rules.reason}</p>}

      {/* Progression */}
      <div className="home-h">
        <b>Ta progression</b>
        <span>{points} points</span>
      </div>
      <div className="card ch-level">
        <div className="ch-level-badge">
          <small>Niveau</small>
          <b>{lvl.level}</b>
        </div>
        <div style={{ flex: 1 }}>
          <div className="row-between small" style={{ fontWeight: 700 }}>
            <span>Vers le niveau {lvl.level + 1}</span>
            <span className="muted">
              {lvl.into}/{lvl.need}
            </span>
          </div>
          <div style={{ marginTop: 8 }}>
            <Bar value={lvl.into} max={lvl.need} variant="accent" />
          </div>
          <p className="tiny muted" style={{ marginTop: 8 }}>
            {POINTS_PER_CHALLENGE} points par défi validé, qu’il soit doux ou soutenu. Les points ne se perdent jamais.
          </p>
        </div>
      </div>

      <div className="grid-3 ch-stats">
        <div className="card tight">
          <IconFlame width={18} height={18} aria-hidden="true" />
          <b>{streak}</b>
          <small>jour{streak > 1 ? 's' : ''} de suite</small>
        </div>
        <div className="card tight">
          <IconSparkle width={18} height={18} aria-hidden="true" />
          <b>{best}</b>
          <small>meilleure série</small>
        </div>
        <div className="card tight">
          <IconCheck width={18} height={18} aria-hidden="true" />
          <b>
            {jokers}/{JOKERS_PER_WEEK}
          </b>
          <small>jokers cette semaine</small>
        </div>
      </div>

      {/* Badges par discipline */}
      <div className="home-h">
        <b>Badges</b>
        <span>5 · 15 · 30 défis</span>
      </div>
      <div className="ch-badges">
        {(Object.keys(CATEGORY_LABEL) as ChallengeCategory[])
          .filter((cat) => CHALLENGES.some((x) => x.category === cat))
          .map((cat) => {
            const n = counts[cat];
            const tier = badgeTier(n);
            const BIcon = CATEGORY_ICON[cat];
            const next = tier ? tier.next : 5;
            return (
              <div key={cat} className={`ch-badge ${tier ? `tier-${tier.label.toLowerCase()}` : ''}`}>
                <span className="ch-badge-ico">
                  <BIcon width={20} height={20} />
                </span>
                <b>{CATEGORY_LABEL[cat]}</b>
                <small>{tier ? tier.label : `${n}/5`}</small>
                {tier && next && <small className="faint">prochain : {next}</small>}
              </div>
            );
          })}
      </div>

      {/* Historique */}
      <div className="home-h">
        <b>Historique</b>
        <span>30 derniers jours</span>
      </div>
      {past.length ? (
        <div className="card steps ch-history">
          {past.map((h) => {
            const hc = getChallenge(h.challengeId);
            const HIcon = hc ? CATEGORY_ICON[hc.category] : IconTarget;
            return (
              <div key={h.date} className={`step ${h.status === 'done' ? 'done' : ''}`}>
                <span className="step-ico">{h.status === 'done' ? <IconCheck width={18} height={18} /> : <HIcon width={18} height={18} />}</span>
                <span className="step-txt">
                  <b>{hc?.title ?? 'Défi'}</b>
                  <small>
                    {formatDate(h.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {h.status === 'done' ? `validé, +${h.points ?? POINTS_PER_CHALLENGE} pts` : h.status === 'skipped' ? (h.joker ? 'joker' : 'passé') : 'non réalisé'}
                  </small>
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <p className="small muted">Ton historique apparaîtra ici dès demain. Un défi par jour, à ton rythme.</p>
        </div>
      )}

      <p className="disclaimer">
        Les défis sont adaptés à ton programme et à ton check-in : jamais d’effort intense en plus d’une séance exigeante, jamais en cas de douleur. Écoute ton corps : passer un défi est toujours une option.
      </p>
    </div>
  );
}
