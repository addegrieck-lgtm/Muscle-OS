import { useMemo, useState } from 'react';
import { useApp } from '../store/store';
import { deleteWeight } from '../store/actions';
import { LineChart, BarChart } from '../components/Charts';
import { PageHeader, Ring, SectionTitle, Segmented } from '../components/ui';
import { EmptyState , confirmAction } from '../design/components';
import { navigate } from '../hooks/useRoute';
import { levelFromPoints, totalPoints } from '../engines/challengeEngine';
import { WeightSheet } from '../components/Sheets';
import { IconChevron, IconDumbbell, IconHeart, IconPlus, IconRun, IconTrash, IconTrendUp } from '../components/Icons';
import { adherence, latestWeight, weeklyTonnage, weeklyWeightChangePct } from '../engines/analytics';
import { readinessScore } from '../engines/progressionEngine';
import { getExercise } from '../data/exercises';
import { addDays, daysBetween, fmt, formatDate, movingAverage, startOfWeek, today } from '../utils';

const RANGES = [
  { value: 7, label: '7 j' },
  { value: 30, label: '30 j' },
  { value: 90, label: '90 j' },
  { value: 182, label: '6 m' },
  { value: 365, label: '1 an' },
];

export function Progress() {
  const s = useApp((x) => x);
  const t = today();
  const [range, setRange] = useState(30);
  const [weightOpen, setWeightOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const user = s.user!;

  const inRange = s.weights.filter((w) => daysBetween(w.date, t) < range && daysBetween(w.date, t) >= 0);
  const pts = inRange.map((w) => ({ date: w.date, value: w.kg }));
  // moyenne glissante calculée sur tout l'historique (pour être juste en début de fenêtre)
  const ma = movingAverage(s.weights.map((w) => ({ date: w.date, value: w.kg })), 7).filter((p) => daysBetween(p.date, t) < range && daysBetween(p.date, t) >= 0);
  const trend = weeklyWeightChangePct(s.weights, t);
  const first = s.weights[0];
  const current = latestWeight(s.weights);
  const currentAvg = ma.at(-1)?.value;

  const weeks = useMemo(() => {
    const data = weeklyTonnage(s.sessions);
    const out: { label: string; value: number }[] = [];
    const ws = startOfWeek(t);
    for (let i = 7; i >= 0; i--) {
      const w = addDays(ws, -7 * i);
      out.push({ label: formatDate(w, { day: 'numeric', month: 'numeric' }), value: data.find((d) => d.week === w)?.sets ?? 0 });
    }
    return out;
  }, [s.sessions, t]);

  const cardioWeeks = useMemo(() => {
    const ws = startOfWeek(t);
    return Array.from({ length: 8 }, (_, k) => {
      const i = 7 - k;
      const w = addDays(ws, -7 * i);
      const end = addDays(w, 7);
      return { label: formatDate(w, { day: 'numeric', month: 'numeric' }), value: s.cardioSessions.filter((c) => c.date >= w && c.date < end).reduce((a, c) => a + c.minutes, 0) };
    });
  }, [s.cardioSessions, t]);

  const readiness = s.recovery
    .filter((r) => daysBetween(r.date, t) < 30)
    .map((r) => ({ date: r.date, value: readinessScore(r) }));

  const progressList = Object.values(s.progress)
    .filter((p) => p.updatedAt)
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));

  const adh = adherence(s.sessions, user.daysPerWeek, 4, t);
  const totalSessions = s.sessions.filter((x) => x.finishedAt).length;
  const totalCardio = s.cardioSessions.reduce((a, c) => a + c.minutes, 0);
  const chPoints = totalPoints(s.challenges ?? []);
  const lvl = levelFromPoints(chPoints);

  return (
    <div className="page">
      <PageHeader eyebrow="Tes données, ta progression" title={<><span className="thin">Ta</span> progression</>} />

      <div className="card hero pr-hero">
        <div className="pr-hero-top">
          <Ring value={adh} max={100} size={96} stroke={8} color="var(--brand-glacier)">
            <b className="ring-num">{adh}%</b>
            <small className="tiny">régularité</small>
          </Ring>
          <div className="pr-hero-stats">
            <div>
              <b>{totalSessions}</b>
              <span>séance{totalSessions > 1 ? 's' : ''}</span>
            </div>
            <div>
              <b>
                {fmt(totalCardio / 60, totalCardio > 0 && totalCardio < 600 ? 1 : 0)}
                <small> h</small>
              </b>
              <span>de cardio</span>
            </div>
          </div>
        </div>
        <p className="small muted" style={{ marginTop: 12 }}>Régularité : séances faites sur les 4 dernières semaines, par rapport à ton programme ({user.daysPerWeek} par semaine).</p>
        <button className="pr-challenge" onClick={() => navigate('challenge')}>
          <span className="ch-level-badge sm">
            <small>Niv.</small>
            <b>{lvl.level}</b>
          </span>
          <span style={{ flex: 1 }}>
            <b>MuscleOS Challenge</b>
            <small>
              {chPoints} points · {lvl.into}/{lvl.need} vers le niveau {lvl.level + 1}
            </small>
          </span>
          <IconChevron width={16} height={16} />
        </button>
      </div>

      <SectionTitle right={<button onClick={() => setWeightOpen(true)}><IconPlus width={14} className="ico-inline" /> Ajouter une pesée</button>}>Poids</SectionTitle>
      <div className="card">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <div>
            <div className="stat-value">
              {currentAvg ? fmt(currentAvg, 1) : current ? fmt(current, 1) : '—'}
              <small>kg (moy. 7 j)</small>
            </div>
            <div className="small muted">
              {first && current ? `${current - first.kg >= 0 ? '+' : ''}${fmt(current - first.kg, 1)} kg depuis le départ` : ''}
              {trend != null ? ` · ${trend > 0 ? '+' : ''}${fmt(trend, 2)} %/sem.` : ''}
            </div>
          </div>
        </div>
        <Segmented value={range} onChange={setRange} options={RANGES} />
        <div style={{ marginTop: 14 }}>
          <LineChart
            series={[
              { label: 'Moyenne glissante 7 j', color: 'var(--performance)', points: ma, width: 2.6 },
              { label: 'Pesées', color: 'var(--text-3)', points: pts, width: 1, dots: true, dashed: true },
            ]}
            unit="kg"
          />
        </div>
        <p className="tiny faint" style={{ marginTop: 10 }}>
          La moyenne glissante lisse les variations quotidiennes (eau, sel, digestion). Base tes décisions sur elle, pas sur une pesée isolée.
        </p>
        {s.weights.length > 0 && (
          <>
            <div className="divider" />
            <div className="list">
              {[...s.weights]
                .reverse()
                .slice(0, showAll ? 60 : 4)
                .map((w) => (
                  <div key={w.date} className="list-item" style={{ padding: '10px 0' }}>
                    <span style={{ flex: 1 }} className="small">
                      {formatDate(w.date, { weekday: 'short', day: 'numeric', month: 'short' })}
                    </span>
                    <strong>{fmt(w.kg, 1)} kg</strong>
                    <button className="btn ghost sm" onClick={async () => (await confirmAction({ title: 'Supprimer cette pesée ?', confirmLabel: 'Supprimer', danger: true })) && deleteWeight(w.date)} aria-label="Supprimer">
                      <IconTrash width={14} />
                    </button>
                  </div>
                ))}
            </div>
            {s.weights.length > 4 && (
              <button className="btn ghost sm" onClick={() => setShowAll(!showAll)}>
                {showAll ? 'Réduire' : 'Tout voir'}
              </button>
            )}
          </>
        )}
      </div>

      <SectionTitle right={<span>8 semaines</span>}>Séries de musculation</SectionTitle>
      <div className="card">
        {weeks.some((w) => w.value > 0) ? (
          <BarChart data={weeks} highlight={weeks.length - 1} color="var(--performance)" />
        ) : (
          <EmptyState icon={<IconDumbbell width={22} height={22} />} title="Pas encore de séance" text="Tes séries par semaine apparaîtront ici dès ta première séance terminée." />
        )}
      </div>

      <SectionTitle right={<span>minutes · 8 semaines</span>}>Cardio</SectionTitle>
      <div className="card">
        {cardioWeeks.some((w) => w.value > 0) ? (
          <BarChart data={cardioWeeks} highlight={cardioWeeks.length - 1} color="var(--performance)" />
        ) : (
          <EmptyState icon={<IconRun width={22} height={22} />} title="Pas encore de cardio" text="Note une sortie depuis l’Accueil ou l’Entraînement : tes minutes s’afficheront ici." />
        )}
      </div>

      <SectionTitle>Progression des exercices</SectionTitle>
      <div className={`card ${progressList.length ? 'steps' : ''}`}>
        {progressList.length === 0 ? (
          <EmptyState icon={<IconTrendUp width={22} height={22} />} title="Aucun exercice suivi" text="Termine une séance : l’app suivra chaque exercice et ajustera automatiquement tes objectifs." />
        ) : (
          <div>
            {progressList.slice(0, 20).map((p) => {
              const ex = getExercise(p.exerciseId);
              const base = getExercise(p.baseExerciseId);
              return (
                <div key={p.baseExerciseId} className="step" style={{ alignItems: 'flex-start' }}>
                  <span className="step-ico"><IconTrendUp width={18} height={18} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 650 }}>
                      {ex.name}
                      {ex.id !== base.id && <span className="tag accent" style={{ marginLeft: 6 }}>variante</span>}
                    </div>
                    <div className="small faint">
                      Objectif {p.repMin}-{p.repMax}
                      {ex.mode === 'time' ? ' s' : ' reps'}
                      {p.load ? ` · ${p.load} kg` : ''}
                      {p.tempo ? ` · tempo ${p.tempo}` : ''}
                    </div>
                    {p.lastMessage && <div className="small" style={{ color: 'var(--performance-ink)', marginTop: 2 }}>{p.lastMessage}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <SectionTitle right={<span>check-ins · 30 j</span>}>Forme</SectionTitle>
      <div className="card">
        {readiness.length ? (
          <LineChart series={[{ label: 'Forme', color: 'var(--performance)', points: readiness, dots: true, area: true }]} unit="/100" digits={0} />
        ) : (
          <EmptyState icon={<IconHeart width={22} height={22} />} title="Pas encore de check-in" text="30 secondes chaque matin depuis l’Accueil : ta courbe de forme se construira ici." />
        )}
      </div>

      {weightOpen && <WeightSheet open onClose={() => setWeightOpen(false)} initial={current ?? user.weightKg} />}
    </div>
  );
}
