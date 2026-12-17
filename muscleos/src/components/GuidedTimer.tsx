import { IconBook } from './Icons';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Feedback } from '../types/models';
import { PageHeader } from './ui';

/** Phase d'un minuteur guidé (rounds MMA, routines de souplesse…). */
export interface TimerPhase {
  kind: 'work' | 'rest' | 'prep';
  label: string;
  instruction: string;
  seconds: number;
  chips: { id: string; label: string }[];
  roundInfo: string;
  /** libellé affiché au-dessus du chrono en phase d'effort (défaut : « Effort ») */
  workLabel?: string;
  /** illustration (animation du mouvement) affichée pendant la phase */
  visual?: ReactNode;
}

export const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function GuidedTimer({ title, phases, onExit, onChip, onSave, doneTitle }: { title: string; phases: TimerPhase[]; onExit: () => void; onChip?: (id: string) => void; onSave: (minutes: number, feedback: Feedback) => void; doneTitle: string }) {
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
    onSave(Math.max(1, Math.round((Date.now() - startedAt.current) / 60000)), feedback);
    setSaved(true);
  };

  const phase = phases[idx];
  const color = phase.kind === 'work' ? 'var(--accent)' : phase.kind === 'prep' ? 'var(--blue)' : '#4caf6e';
  const totalLeft = phases.slice(idx + 1).reduce((a, p) => a + p.seconds, 0) + remaining;

  if (done) {
    return (
      <div className="page">
        <PageHeader eyebrow={title} title={doneTitle} />
        <div className="card stack">
          {saved ? (
            <>
              <div style={{ fontWeight: 700 }}>Séance enregistrée dans ton historique.</div>
              <button className="btn primary block" onClick={onExit}>
                Retour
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
          {phase.kind === 'work' ? (phase.workLabel ?? 'Effort') : phase.label}
          {phase.roundInfo ? ` · ${phase.roundInfo}` : ''}
        </div>
        {phase.kind === 'work' && <div className="title-md" style={{ marginTop: 6 }}>{phase.label}</div>}
        {phase.visual && <div style={{ maxWidth: 300, margin: '10px auto 0', borderRadius: 16, overflow: 'hidden', background: '#101013' }}>{phase.visual}</div>}
        <div style={{ fontSize: phase.visual ? 'clamp(56px, 16vw, 88px)' : 'clamp(72px, 24vw, 128px)', fontWeight: 800, fontVariantNumeric: 'tabular-nums', color, lineHeight: 1.1, margin: '12px 0' }}>{fmt(remaining)}</div>
        <p style={{ fontSize: 18, lineHeight: 1.45, maxWidth: 520, margin: '0 auto' }}>{phase.instruction}</p>
      </div>
      {phase.chips.length > 0 && (
        <div className="chips" style={{ justifyContent: 'center', marginTop: 16 }}>
          {phase.chips.map((c) => (
            <button key={c.id} className="chip" onClick={() => onChip?.(c.id)}>
              <IconBook className="ico-inline" aria-hidden="true" />{c.label}
            </button>
          ))}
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

