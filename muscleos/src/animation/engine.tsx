import { useEffect, useMemo, useRef, useState } from 'react';
import type { MuscleGroupId } from '../types/models';

/**
 * Mini moteur d'animation : un mannequin articulé (vue de côté ou de face) dont les poses clés
 * sont interpolées. Les angles sont en degrés, sens mathématique (0 = vers la droite, 90 = vers le haut).
 * Le personnage regarde vers la droite. Coordonnées « monde » : sol à y = 0, unité ≈ 1 cm.
 */

export const L = { shin: 44, thigh: 44, torso: 52, upper: 29, fore: 26, head: 17, foot: 14, hand: 8 };

type V = [number, number];

export interface Pose {
  /** articulation fixée en `at` (contact au sol, à la barre…) */
  root?: 'hip' | 'ankle' | 'knee' | 'shoulder';
  at: V;
  torso: number;
  /** courbure du dos (+ = dos rond, − = dos creusé) */
  spine?: number;
  /** vue de face : raccourcissement du buste quand on se penche vers l'avant (1 = aucun) */
  fs?: number;
  /** haussement d'épaules (cm) */
  shrug?: number;
  head?: number;
  thigh?: number;
  shin?: number;
  foot?: number;
  upper?: number;
  fore?: number;
  hand?: number;
  thigh2?: number;
  shin2?: number;
  foot2?: number;
  upper2?: number;
  fore2?: number;
  legIK?: V;
  legIK2?: V;
  armIK?: V;
  armIK2?: V;
  kneeBend?: number;
  kneeBend2?: number;
  elbowBend?: number;
  elbowBend2?: number;
}

export type Prop =
  | { kind: 'box'; x: number; w: number; h: number; y?: number }
  | { kind: 'table'; x: number; w: number; h: number }
  | { kind: 'bar'; x: number; y: number }
  | { kind: 'wall'; x: number; side?: 'left' }
  | { kind: 'post'; x: number; h: number };

export interface Anim {
  view?: 'side' | 'front';
  keys: Pose[];
  /** [pose de départ, pose d'arrivée, secondes, libellé] — départ = arrivée : position tenue */
  tl: [number, number, number, string][];
  props?: Prop[];
  /** charge tenue en main */
  weight?: 'db' | 'kb' | 'pack';
  /** sac sur le dos ou charge posée sur les hanches */
  load?: 'back' | 'hips' | 'chest';
  /** élastique / serviette : de la main vers un point fixe, ou entre les genoux */
  band?: V | 'knees' | 'foot';
  /** placement des mains (vue de dessus) pour les pompes */
  hands?: 'narrow' | 'diamond' | 'shoulder' | 'wide' | 'archer';
  note?: string;
}

export interface Joints {
  hip: V;
  shoulder: V;
  neck: V;
  head: V;
  knee: V;
  ankle: V;
  toe: V;
  elbow: V;
  wrist: V;
  handEnd?: V;
  knee2: V;
  ankle2: V;
  toe2: V;
  elbow2: V;
  wrist2: V;
  /** vue de face : points latéraux */
  hipL?: V;
  shoulderL?: V;
  spine: number;
}

const rad = (d: number) => (d * Math.PI) / 180;
const dir = (a: number): V => [Math.cos(rad(a)), Math.sin(rad(a))];
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k];

function ik(base: V, target: V, a: number, b: number, bend: number): [V, V] {
  const dx = target[0] - base[0];
  const dy = target[1] - base[1];
  const d = Math.min(a + b - 0.01, Math.max(Math.abs(a - b) + 0.01, Math.hypot(dx, dy)));
  const th = Math.atan2(dy, dx);
  const alpha = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))));
  const mid: V = [base[0] + a * Math.cos(th + bend * alpha), base[1] + a * Math.sin(th + bend * alpha)];
  const end: V = [base[0] + d * Math.cos(th), base[1] + d * Math.sin(th)];
  return [mid, end];
}

/** Calcule la position de chaque articulation pour une pose. */
export function solve(p: Pose, view: 'side' | 'front' = 'side'): Joints {
  const thigh = p.thigh ?? -90;
  const shin = p.shin ?? -90;
  const upper = p.upper ?? -90;
  const fore = p.fore ?? -90;
  const torsoLen = (L.torso + (p.shrug ?? 0)) * (p.fs ?? 1);
  let hip: V;
  switch (p.root) {
    case 'ankle': {
      const knee = add(p.at, dir(shin), -L.shin);
      hip = add(knee, dir(thigh), -L.thigh);
      break;
    }
    case 'knee':
      hip = add(p.at, dir(thigh), -L.thigh);
      break;
    case 'shoulder':
      hip = add(p.at, dir(p.torso), -torsoLen);
      break;
    default:
      hip = p.at;
  }
  const shoulder = add(hip, dir(p.torso), torsoLen);

  // côté proche (vue de côté) ou côté droit de l'image (vue de face)
  const side = view === 'front' ? dir(p.torso - 90) : ([0, 0] as V);
  const hipN = add(hip, side, 9);
  const shN = add(shoulder, side, 16);
  const hipF = add(hip, side, -9);
  const shF = add(shoulder, side, -16);

  const leg = (h: V, t: number, s: number, target: V | undefined, bend: number): [V, V] => {
    if (target) return ik(h, target, L.thigh, L.shin, bend);
    const k = add(h, dir(t), L.thigh);
    return [k, add(k, dir(s), L.shin)];
  };
  const arm = (sh: V, u: number, f: number, target: V | undefined, bend: number): [V, V] => {
    if (target) return ik(sh, target, L.upper, L.fore, bend);
    const e = add(sh, dir(u), L.upper);
    return [e, add(e, dir(f), L.fore)];
  };

  const [knee, ankle] = leg(view === 'front' ? hipN : hip, thigh, shin, p.legIK, p.kneeBend ?? 1);
  const [elbow, wrist] = arm(view === 'front' ? shN : shoulder, upper, fore, p.armIK, p.elbowBend ?? -1);

  let knee2: V, ankle2: V, elbow2: V, wrist2: V;
  const mirror = (pt: V): V => {
    // symétrie par rapport à l'axe du buste
    const ax = dir(p.torso);
    const rel: V = [pt[0] - hip[0], pt[1] - hip[1]];
    const along = rel[0] * ax[0] + rel[1] * ax[1];
    const proj: V = [hip[0] + ax[0] * along, hip[1] + ax[1] * along];
    return [2 * proj[0] - pt[0], 2 * proj[1] - pt[1]];
  };
  const hasFarLeg = p.thigh2 !== undefined || p.shin2 !== undefined || p.legIK2 !== undefined;
  const hasFarArm = p.upper2 !== undefined || p.fore2 !== undefined || p.armIK2 !== undefined;
  if (view === 'front' && !hasFarLeg) {
    knee2 = mirror(knee);
    ankle2 = mirror(ankle);
  } else {
    [knee2, ankle2] = leg(view === 'front' ? hipF : hip, p.thigh2 ?? thigh, p.shin2 ?? shin, p.legIK2 ?? (hasFarLeg ? undefined : p.legIK), p.kneeBend2 ?? p.kneeBend ?? (view === 'front' ? -1 : 1));
  }
  if (view === 'front' && !hasFarArm) {
    elbow2 = mirror(elbow);
    wrist2 = mirror(wrist);
  } else {
    [elbow2, wrist2] = arm(view === 'front' ? shF : shoulder, p.upper2 ?? upper, p.fore2 ?? fore, p.armIK2 ?? (hasFarArm ? undefined : p.armIK), p.elbowBend2 ?? p.elbowBend ?? (view === 'front' ? 1 : -1));
  }

  const footA = p.foot ?? (view === 'front' ? -60 : 0);
  const toe = add(ankle, dir(footA), view === 'front' ? 9 : L.foot);
  const toe2 = view === 'front' && p.foot2 === undefined ? mirror(toe) : add(ankle2, dir(p.foot2 ?? footA), view === 'front' ? 9 : L.foot);
  const neck = add(shoulder, dir(p.torso), view === 'front' ? 4 : 2);
  const head = add(shoulder, dir(p.head ?? p.torso), L.head);
  const handEnd = p.hand !== undefined ? add(wrist, dir(p.hand), L.hand) : undefined;
  return {
    hip: view === 'front' ? hipN : hip,
    shoulder: view === 'front' ? shN : shoulder,
    neck,
    head,
    knee,
    ankle,
    toe,
    elbow,
    wrist,
    handEnd,
    knee2,
    ankle2,
    toe2,
    elbow2,
    wrist2,
    hipL: view === 'front' ? hipF : undefined,
    shoulderL: view === 'front' ? shF : undefined,
    spine: p.spine ?? 0,
  };
}

// ---------- Interpolation ----------

const KEYS: (keyof Pose)[] = ['torso', 'spine', 'fs', 'shrug', 'head', 'thigh', 'shin', 'foot', 'upper', 'fore', 'hand', 'thigh2', 'shin2', 'foot2', 'upper2', 'fore2', 'kneeBend', 'kneeBend2', 'elbowBend', 'elbowBend2'];
const VKEYS: (keyof Pose)[] = ['at', 'legIK', 'legIK2', 'armIK', 'armIK2'];

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const out: Pose = { ...a };
  const rec = out as unknown as Record<string, unknown>;
  for (const k of KEYS) {
    const va = a[k] as number | undefined;
    const vb = b[k] as number | undefined;
    if (va !== undefined && vb !== undefined) rec[k] = va + (vb - va) * t;
    else if (vb !== undefined && t > 0.5) rec[k] = vb;
  }
  for (const k of VKEYS) {
    const va = a[k] as V | undefined;
    const vb = b[k] as V | undefined;
    if (va && vb) rec[k] = [va[0] + (vb[0] - va[0]) * t, va[1] + (vb[1] - va[1]) * t];
    else if (vb && t > 0.5) rec[k] = vb;
  }
  return out;
}

const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;

export function cycleLength(a: Anim): number {
  return a.tl.reduce((s, x) => s + x[2], 0);
}

/** Pose et libellé de phase à l'instant `time` (secondes, bouclé). */
export function poseAt(a: Anim, time: number): { pose: Pose; label: string; index: number } {
  const total = cycleLength(a);
  let t = ((time % total) + total) % total;
  for (let i = 0; i < a.tl.length; i++) {
    const [from, to, dur, label] = a.tl[i];
    if (t <= dur || i === a.tl.length - 1) {
      const k = from === to ? 0 : ease(Math.min(1, t / dur));
      return { pose: lerpPose(a.keys[from], a.keys[to], k), label, index: i };
    }
    t -= dur;
  }
  return { pose: a.keys[0], label: '', index: 0 };
}

/** Instants représentatifs pour la bande d'images : départ, milieu et fin de chaque mouvement. */
export function filmstripTimes(a: Anim): { time: number; label: string }[] {
  const out: { time: number; label: string }[] = [];
  let acc = 0;
  for (const [from, to, dur, label] of a.tl) {
    const short = label.split(' —')[0].split(' (')[0];
    if (from !== to) {
      if (!out.length) out.push({ time: acc, label: 'Départ' });
      out.push({ time: acc + dur * 0.5, label: `Milieu : ${short.toLowerCase()}` });
      out.push({ time: acc + dur, label: short });
    }
    acc += dur;
  }
  if (!out.length) out.push({ time: 0, label: a.tl[0]?.[3] ?? 'Position' });
  // dédoublonnage et limite à 5 images
  const seen = new Set<number>();
  const uniq = out.filter((x) => {
    const k = Math.round(x.time * 10);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  if (uniq.length <= 5) return uniq;
  const step = (uniq.length - 1) / 4;
  return [0, 1, 2, 3, 4].map((i) => uniq[Math.round(i * step)]);
}

// ---------- Rendu ----------

type Seg = 'torso' | 'upper' | 'fore' | 'thigh' | 'shin';
const MUSCLE_SEG: Record<MuscleGroupId, Seg> = {
  chest: 'torso',
  abs: 'torso',
  obliques: 'torso',
  lats: 'torso',
  traps: 'torso',
  lower_back: 'torso',
  shoulders: 'upper',
  biceps: 'upper',
  triceps: 'upper',
  forearms: 'fore',
  glutes: 'thigh',
  quads: 'thigh',
  hamstrings: 'thigh',
  adductors: 'thigh',
  calves: 'shin',
};

const W = 320;
const FLOOR = 226;
const X = (p: V) => p[0];
const Y = (p: V) => FLOOR - p[1];
const pt = (p: V) => `${X(p).toFixed(1)},${Y(p).toFixed(1)}`;

const boxCache = new WeakMap<Anim, string>();
/** Cadrage automatique : boîte englobant toutes les positions du mouvement et le matériel (ratio 4:3). */
export function animViewBox(anim: Anim): string {
  const cached = boxCache.get(anim);
  if (cached) return cached;
  const xs: number[] = [];
  const ys: number[] = [];
  const total = cycleLength(anim);
  for (let i = 0; i <= 16; i++) {
    const j = solve(poseAt(anim, (total * i) / 16).pose, anim.view ?? 'side');
    for (const v of [j.hip, j.shoulder, j.head, j.knee, j.ankle, j.toe, j.elbow, j.wrist, j.knee2, j.ankle2, j.toe2, j.elbow2, j.wrist2, j.hipL, j.shoulderL, j.handEnd]) {
      if (!v) continue;
      xs.push(X(v));
      ys.push(Y(v));
    }
  }
  ys.push(Y(j0head(anim)) - 12);
  for (const pr of anim.props ?? []) {
    if (pr.kind === 'box' || pr.kind === 'table') {
      xs.push(pr.x, pr.x + pr.w);
      ys.push(FLOOR - pr.h - ('y' in pr && pr.y ? pr.y : 0));
    } else if (pr.kind === 'bar') ys.push(FLOOR - pr.y - 6);
  }
  ys.push(FLOOR + 6);
  const pad = 20;
  let x0 = Math.min(...xs) - pad;
  let y0 = Math.min(...ys) - pad;
  const y1 = Math.max(...ys);
  let w = Math.max(150, Math.max(...xs) + pad - x0);
  let h = y1 - y0;
  // format large (16:9) pour les mouvements allongés, sinon 4:3
  const ratio = w / h > 1.6 ? 16 / 9 : 4 / 3;
  if (w / h < ratio) {
    const nw = h * ratio;
    x0 -= (nw - w) / 2;
    w = nw;
  } else {
    const nh = w / ratio;
    y0 -= nh - h;
    h = nh;
  }
  const vb = `${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
  boxCache.set(anim, vb);
  return vb;
}
const j0head = (anim: Anim) => solve(anim.keys[0], anim.view ?? 'side').head;

export function Figure({ anim, pose, primary = [], secondary = [], small }: { anim: Anim; pose: Pose; primary?: MuscleGroupId[]; secondary?: MuscleGroupId[]; small?: boolean }) {
  const view = anim.view ?? 'side';
  const j = solve(pose, view);
  const hi = (s: Seg) => (primary.some((m) => MUSCLE_SEG[m] === s) ? 'var(--accent)' : secondary.some((m) => MUSCLE_SEG[m] === s) ? 'var(--accent-soft)' : '#d4d4d8');
  const far = (s: Seg) => (view === 'front' ? hi(s) : primary.some((m) => MUSCLE_SEG[m] === s) ? '#a8432c' : secondary.some((m) => MUSCLE_SEG[m] === s) ? '#9a6a4c' : '#6b6b74');
  const shouldersHi = primary.includes('shoulders') ? 'var(--accent)' : secondary.includes('shoulders') ? 'var(--accent-soft)' : undefined;
  const glutesHi = primary.includes('glutes') ? 'var(--accent)' : secondary.includes('glutes') ? 'var(--accent-soft)' : undefined;
  const line = (a: V, b: V, color: string, w: number, key: string) => <line key={key} x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} stroke={color} strokeWidth={w} strokeLinecap="round" />;

  // buste : courbe (vue de côté) ou trapèze (vue de face)
  const perp = dir(Math.atan2(j.shoulder[1] - j.hip[1], j.shoulder[0] - j.hip[0]) * (180 / Math.PI) + 90);
  const mid: V = add([(j.hip[0] + j.shoulder[0]) / 2, (j.hip[1] + j.shoulder[1]) / 2], perp, j.spine);
  const torsoEl =
    view === 'front' && j.hipL && j.shoulderL ? (
      <polygon points={[j.shoulder, j.shoulderL, j.hipL, j.hip].map(pt).join(' ')} fill={hi('torso')} stroke={hi('torso')} strokeWidth={10} strokeLinejoin="round" />
    ) : (
      <path d={`M${pt(j.hip)} Q${pt(mid)} ${pt(j.shoulder)}`} fill="none" stroke={hi('torso')} strokeWidth={15} strokeLinecap="round" />
    );

  const weightAt = (p: V, key: string) => {
    if (!anim.weight) return null;
    if (anim.weight === 'kb')
      return <g key={key}><circle cx={X(p)} cy={Y(p) + 8} r={7} fill="#a1a1aa" /><path d={`M${X(p) - 5},${Y(p) + 2} Q${X(p)},${Y(p) - 6} ${X(p) + 5},${Y(p) + 2}`} stroke="#a1a1aa" strokeWidth={2.5} fill="none" /></g>;
    if (anim.weight === 'pack') return <rect key={key} x={X(p) - 8} y={Y(p) - 2} width={16} height={18} rx={4} fill="#71717a" />;
    return <g key={key}><line x1={X(p) - 7} y1={Y(p)} x2={X(p) + 7} y2={Y(p)} stroke="#a1a1aa" strokeWidth={3} /><rect x={X(p) - 10} y={Y(p) - 5} width={5} height={10} rx={1.5} fill="#a1a1aa" /><rect x={X(p) + 5} y={Y(p) - 5} width={5} height={10} rx={1.5} fill="#a1a1aa" /></g>;
  };
  const gripPoint = j.handEnd ?? j.wrist;

  const props = (anim.props ?? []).map((pr, i) => {
    switch (pr.kind) {
      case 'box':
        return <rect key={i} x={pr.x} y={FLOOR - (pr.y ?? 0) - pr.h} width={pr.w} height={pr.h} rx={3} fill="#2a2a31" stroke="#3f3f46" />;
      case 'table':
        return (
          <g key={i} stroke="#3f3f46" strokeWidth={4} strokeLinecap="round">
            <line x1={pr.x} y1={FLOOR - pr.h} x2={pr.x + pr.w} y2={FLOOR - pr.h} strokeWidth={6} />
            <line x1={pr.x + 4} y1={FLOOR - pr.h} x2={pr.x + 4} y2={FLOOR} />
            <line x1={pr.x + pr.w - 4} y1={FLOOR - pr.h} x2={pr.x + pr.w - 4} y2={FLOOR} />
          </g>
        );
      case 'bar':
        return (
          <g key={i}>
            <line x1={pr.x - 50} y1={FLOOR - pr.y} x2={pr.x + 50} y2={FLOOR - pr.y} stroke="#71717a" strokeWidth={4} strokeLinecap="round" />
          </g>
        );
      case 'wall':
        return pr.side === 'left' ? <rect key={i} x={-200} y={-100} width={pr.x + 200} height={FLOOR + 100} fill="#1c1c21" /> : <rect key={i} x={pr.x} y={-100} width={W + 200 - pr.x} height={FLOOR + 100} fill="#1c1c21" />;
      case 'post':
        return <line key={i} x1={pr.x} y1={FLOOR} x2={pr.x} y2={FLOOR - pr.h} stroke="#3f3f46" strokeWidth={6} strokeLinecap="round" />;
    }
  });

  let bandEl = null;
  if (anim.band === 'knees') bandEl = <line x1={X(j.knee)} y1={Y(j.knee)} x2={X(j.knee2)} y2={Y(j.knee2)} stroke="#4caf6e" strokeWidth={view === 'front' ? 3 : 7} strokeLinecap="round" />;
  else if (anim.band === 'foot') bandEl = <line x1={X(j.wrist)} y1={Y(j.wrist)} x2={X(j.toe)} y2={Y(j.toe)} stroke="#4caf6e" strokeWidth={2.5} />;
  else if (anim.band) bandEl = <line x1={X(j.wrist)} y1={Y(j.wrist)} x2={X(anim.band)} y2={Y(anim.band)} stroke="#4caf6e" strokeWidth={2.5} />;

  const loadEl =
    anim.load === 'back' ? (
      <circle cx={X(add(mid, perp, 9))} cy={Y(add(mid, perp, 9))} r={10} fill="#71717a" />
    ) : anim.load === 'hips' ? (
      <rect x={X(j.hip) - 9} y={Y(j.hip) - 16} width={18} height={10} rx={3} fill="#a1a1aa" />
    ) : anim.load === 'chest' ? (
      <circle cx={X(j.wrist)} cy={Y(j.wrist)} r={7} fill="#a1a1aa" />
    ) : null;

  return (
    <svg viewBox={animViewBox(anim)} width="100%" style={{ display: 'block' }} role="img" aria-label="Démonstration du mouvement">
      {props}
      <line x1={-200} y1={FLOOR + 1} x2={W + 200} y2={FLOOR + 1} stroke="#3a3a42" strokeWidth={2} />
      {!small && <ellipse cx={X(j.hip)} cy={FLOOR + 3} rx={50} ry={3} fill="rgba(255,255,255,0.04)" />}
      {/* membres éloignés */}
      <g opacity={view === 'front' ? 1 : 0.9}>
        {line(view === 'front' && j.hipL ? j.hipL : j.hip, j.knee2, far('thigh'), 11, 't2')}
        {line(j.knee2, j.ankle2, far('shin'), 9, 's2')}
        {line(j.ankle2, j.toe2, far('shin'), 6, 'f2')}
        {line(view === 'front' && j.shoulderL ? j.shoulderL : j.shoulder, j.elbow2, far('upper'), 9, 'u2')}
        {line(j.elbow2, j.wrist2, far('fore'), 7.5, 'a2')}
        {anim.weight === 'db' && weightAt(j.wrist2, 'w2')}
      </g>
      {torsoEl}
      {glutesHi && view === 'side' && <circle cx={X(j.hip)} cy={Y(j.hip)} r={8} fill={glutesHi} />}
      {line(j.neck, j.head, '#d4d4d8', 7, 'neck')}
      <circle cx={X(j.head)} cy={Y(j.head)} r={10} fill="#d4d4d8" />
      {loadEl}
      {line(j.hip, j.knee, hi('thigh'), 12, 't')}
      {line(j.knee, j.ankle, hi('shin'), 10, 's')}
      {line(j.ankle, j.toe, hi('shin'), 7, 'f')}
      {bandEl}
      {line(j.shoulder, j.elbow, hi('upper'), 10, 'u')}
      {shouldersHi && <circle cx={X(j.shoulder)} cy={Y(j.shoulder)} r={7} fill={shouldersHi} />}
      {line(j.elbow, j.wrist, hi('fore'), 8, 'a')}
      {j.handEnd && line(j.wrist, j.handEnd, hi('fore'), 6, 'h')}
      {weightAt(gripPoint, 'w1')}
    </svg>
  );
}

/** Placement des mains vu de dessus (pompes). */
function HandsDiagram({ hands }: { hands: NonNullable<Anim['hands']> }) {
  const sx = 40;
  const pos: Record<string, [number, number]> = { narrow: [12, 12], diamond: [4, 4], shoulder: [20, 20], wide: [34, 34], archer: [20, 46] };
  const [l, r] = pos[hands];
  const label = { narrow: 'Mains sous la poitrine, plus serrées que les épaules', diamond: 'Index et pouces qui se touchent (losange)', shoulder: 'Mains à l’aplomb des épaules', wide: 'Mains nettement plus larges que les épaules', archer: 'Une main sous l’épaule, l’autre très loin sur le côté' }[hands];
  return (
    <div className="row" style={{ gap: 10, alignItems: 'center' }}>
      <svg viewBox="0 0 80 50" width={80} height={50} aria-hidden>
        <rect x={sx - 14} y={6} width={28} height={40} rx={8} fill="#2a2a31" />
        <circle cx={sx - 16} cy={14} r={3} fill="#71717a" />
        <circle cx={sx + 16} cy={14} r={3} fill="#71717a" />
        <ellipse cx={sx - l} cy={20} rx={4} ry={6} fill="var(--accent)" />
        <ellipse cx={sx + r} cy={20} rx={4} ry={6} fill="var(--accent)" />
      </svg>
      <span className="tiny muted">Vue de dessus : {label.toLowerCase()}.</span>
    </div>
  );
}

/** Animation complète : lecture en boucle, ralenti, pause, curseur et bande d'images. */
export function ExerciseAnimation({ anim, primary, secondary }: { anim: Anim; primary?: MuscleGroupId[]; secondary?: MuscleGroupId[] }) {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [playing, setPlaying] = useState(!reduce);
  const [speed, setSpeed] = useState(1);
  const [time, setTime] = useState(0);
  const last = useRef<number | null>(null);
  const total = cycleLength(anim);
  const film = useMemo(() => filmstripTimes(anim), [anim]);

  useEffect(() => {
    if (!playing) {
      last.current = null;
      return;
    }
    let raf = 0;
    const tick = (now: number) => {
      if (last.current !== null) setTime((t) => (t + ((now - last.current!) / 1000) * speed) % total);
      last.current = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, total]);

  const { pose, label, index } = poseAt(anim, time);
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div style={{ background: '#101013', borderRadius: 16, overflow: 'hidden', position: 'relative' }}>
        <Figure anim={anim} pose={pose} primary={primary} secondary={secondary} />
        <div style={{ position: 'absolute', left: 10, top: 8, right: 10 }} className="row-between">
          <span className="tag accent" style={{ maxWidth: '75%' }}>
            {label}
          </span>
          <span className="tiny faint">{anim.view === 'front' ? 'Vue de face' : 'Vue de côté'}</span>
        </div>
      </div>
      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        <button className="btn sm" onClick={() => setPlaying(!playing)} style={{ minWidth: 76 }}>
          {playing ? 'Pause' : 'Lecture'}
        </button>
        <button className={`btn sm ${speed === 0.5 ? 'primary' : ''}`} onClick={() => setSpeed(speed === 0.5 ? 1 : 0.5)}>
          Ralenti
        </button>
        <input
          type="range"
          min={0}
          max={total}
          step={0.01}
          value={time}
          aria-label="Position dans le mouvement"
          onChange={(e) => {
            setPlaying(false);
            setTime(Number(e.target.value));
          }}
          style={{ flex: 1, accentColor: 'var(--accent)' }}
        />
      </div>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        {anim.tl.map(([, , dur, l], i) => (
          <span key={i} className="tiny" style={{ flex: `${dur} 1 0`, minWidth: 0, borderTop: `3px solid ${i === index ? 'var(--accent)' : '#33333a'}`, paddingTop: 3, color: i === index ? 'var(--text)' : 'var(--text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {l.split(' —')[0]}
          </span>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${film.length}, minmax(0, 1fr))`, gap: 6 }}>
        {film.map((f, i) => (
          <button
            key={i}
            onClick={() => {
              setPlaying(false);
              setTime(f.time);
            }}
            style={{ background: '#101013', borderRadius: 10, padding: 2, textAlign: 'center' }}
            aria-label={`Image ${i + 1} : ${f.label}`}
          >
            <Figure anim={anim} pose={poseAt(anim, f.time).pose} primary={primary} secondary={secondary} small />
            <div className="tiny faint" style={{ padding: '0 2px 3px', lineHeight: 1.2, fontSize: 10 }}>
              {f.label}
            </div>
          </button>
        ))}
      </div>
      {anim.hands && <HandsDiagram hands={anim.hands} />}
      {anim.note && <div className="tiny muted">{anim.note}</div>}
    </div>
  );
}

/** Animation en boucle sans commandes (minuteur guidé). */
export function LoopAnimation({ anim, primary, secondary }: { anim: Anim; primary?: MuscleGroupId[]; secondary?: MuscleGroupId[] }) {
  const [time, setTime] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let last: number | null = null;
    const total = cycleLength(anim);
    const tick = (now: number) => {
      if (last !== null) setTime((t) => (t + (now - last!) / 1000) % total);
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [anim]);
  return <Figure anim={anim} pose={poseAt(anim, time).pose} primary={primary} secondary={secondary} />;
}
