import { useEffect, useId, useMemo, useRef, useState } from 'react';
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
  /** charge dans une seule main */
  oneHand?: boolean;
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

const W = 320;
const FLOOR = 226;
const X = (p: V) => p[0];
const Y = (p: V) => FLOOR - p[1];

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

/** Profil d'épaisseur d'un segment : [position le long de l'os (0 → 1), demi-largeur] de chaque côté. */
interface Profile {
  l: [number, number][];
  r: [number, number][];
}

// gauche/droite = côtés à gauche/droite de l'os orienté de l'articulation proche vers la lointaine
const PROF: Record<'thigh' | 'shin' | 'upper' | 'fore' | 'neck' | 'torso' | 'torsoFront', Profile> = {
  // cuisse : quadriceps devant (gauche), ischio-jambiers derrière (droite)
  thigh: {
    l: [[-0.06, 5.5], [0.04, 9.5], [0.3, 10.2], [0.6, 9.1], [0.86, 6.8], [1, 5.8], [1.07, 2.8]],
    r: [[-0.06, 5.5], [0.04, 9.5], [0.35, 9.6], [0.7, 7.7], [1, 5.6], [1.07, 2.8]],
  },
  // jambe : tibia devant, mollet derrière
  shin: {
    l: [[-0.05, 3.2], [0.02, 5.2], [0.2, 4.7], [0.6, 3.8], [0.92, 2.9], [1.05, 1.9]],
    r: [[-0.05, 3.2], [0.02, 5.5], [0.22, 7.2], [0.42, 6.5], [0.72, 3.9], [0.95, 2.9], [1.05, 1.9]],
  },
  // bras : biceps devant, triceps derrière
  upper: {
    l: [[-0.14, 3.9], [-0.02, 7.1], [0.22, 5.9], [0.55, 5.9], [0.85, 4.5], [1, 4.0], [1.08, 2.0]],
    r: [[-0.14, 3.9], [-0.02, 7.2], [0.25, 6.4], [0.6, 5.7], [0.9, 4.3], [1, 3.9], [1.08, 2.0]],
  },
  fore: {
    l: [[-0.05, 2.6], [0.02, 4.1], [0.25, 4.6], [0.6, 3.5], [1, 2.6], [1.05, 1.6]],
    r: [[-0.05, 2.6], [0.02, 3.9], [0.25, 4.4], [0.6, 3.2], [1, 2.5], [1.05, 1.6]],
  },
  neck: {
    l: [[0, 4.6], [1, 4]],
    r: [[0, 4.6], [1, 4]],
  },
  // buste de profil : dos à gauche (fessiers, lombaires, dorsaux, trapèzes), ventre à droite
  torso: {
    l: [[-0.24, 3.4], [-0.16, 10.3], [-0.03, 12.8], [0.12, 10.9], [0.3, 8.2], [0.5, 9.1], [0.72, 11.2], [0.9, 10.3], [1.02, 6.8], [1.1, 2.8]],
    r: [[-0.24, 3.4], [-0.16, 8.0], [0, 10.3], [0.15, 10.5], [0.35, 9.8], [0.55, 10.3], [0.72, 12.5], [0.86, 11.6], [0.97, 8.0], [1.08, 2.8]],
  },
  // buste de face (symétrique)
  torsoFront: {
    l: [[-0.2, 9.5], [-0.08, 17.5], [0.08, 17.0], [0.35, 13.8], [0.55, 15.1], [0.78, 18.6], [0.92, 20.7], [1.0, 17.0], [1.06, 6.4]],
    r: [[-0.2, 9.5], [-0.08, 17.5], [0.08, 17.0], [0.35, 13.8], [0.55, 15.1], [0.78, 18.6], [0.92, 20.7], [1.0, 17.0], [1.06, 6.4]],
  },
};

const widthAt = (pts: [number, number][], t: number): number => {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (t <= pts[i][0]) {
      const [t0, w0] = pts[i - 1];
      const [t1, w1] = pts[i];
      return w0 + ((w1 - w0) * (t - t0)) / (t1 - t0);
    }
  }
  return pts[pts.length - 1][1];
};

interface Frame {
  a: V;
  d: V;
  n: V; // normale gauche
  len: number;
  bend: number; // décalage latéral maximal (courbure du dos)
}
const frame = (a: V, b: V, bend = 0): Frame => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const d: V = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  return { a, d, n: [-d[1], d[0]], len, bend };
};
/** point à la position t le long de l'os, décalé de `off` vers la gauche (négatif = droite) */
const at = (f: Frame, t: number, off: number): V => {
  const b = f.bend * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
  return [f.a[0] + f.d[0] * f.len * t + f.n[0] * (off + b), f.a[1] + f.d[1] * f.len * t + f.n[1] * (off + b)];
};

/** Contour fermé lissé (Catmull-Rom → Bézier) en coordonnées SVG. */
function smooth(pts: V[]): string {
  const p = pts.map((v) => [X(v), Y(v)] as V);
  const n = p.length;
  if (n < 3) return '';
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n];
    const p1 = p[i];
    const p2 = p[(i + 1) % n];
    const p3 = p[(i + 2) % n];
    const c1: V = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: V = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}

function shape(f: Frame, prof: Profile, scale = 1): string {
  const left = prof.l.map(([t, w]) => at(f, t, w * scale));
  const right = [...prof.r].reverse().map(([t, w]) => at(f, t, -w * scale));
  return smooth([...left, ...right]);
}

/**
 * Zone musculaire : bande entre deux fractions de largeur (fo, fi) d'un côté du segment,
 * de t0 à t1. Une fraction négative passe de l'autre côté de l'axe.
 */
function band(f: Frame, prof: Profile, side: 'l' | 'r', t0: number, t1: number, fi: number, fo: number, scale = 1): string {
  const sgn = side === 'l' ? 1 : -1;
  const other = side === 'l' ? prof.r : prof.l;
  const own = prof[side];
  const off = (t: number, fr: number) => sgn * (fr >= 0 ? fr * widthAt(own, t) : fr * widthAt(other, t)) * scale;
  const steps = 6;
  const ts = Array.from({ length: steps + 1 }, (_, i) => t0 + ((t1 - t0) * i) / steps);
  const outer = ts.map((t) => at(f, t, off(t, fo * (0.92 + 0.08 * Math.sin((Math.PI * (t - t0)) / (t1 - t0 || 1))))));
  const inner = [...ts].reverse().map((t) => at(f, t, off(t, fi)));
  return smooth([...outer, ...inner]);
}

type Tint = 'p' | 's' | undefined;

export function Figure({ anim, pose, primary = [], secondary = [], small }: { anim: Anim; pose: Pose; primary?: MuscleGroupId[]; secondary?: MuscleGroupId[]; small?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const view = anim.view ?? 'side';
  const front = view === 'front';
  const j = solve(pose, view);
  const tint = (m: MuscleGroupId): Tint => (primary.includes(m) ? 'p' : secondary.includes(m) ? 's' : undefined);
  const muscleFill = (t: Tint) => (t === 'p' ? `url(#mp-${uid})` : `url(#ms-${uid})`);

  // ----- repères des segments -----
  const pelvis: V = front && j.hipL ? [(j.hip[0] + j.hipL[0]) / 2, (j.hip[1] + j.hipL[1]) / 2] : j.hip;
  const shoulderMid: V = front && j.shoulderL ? [(j.shoulder[0] + j.shoulderL[0]) / 2, (j.shoulder[1] + j.shoulderL[1]) / 2] : j.shoulder;
  // le haut du buste dépasse un peu l'articulation de l'épaule
  const torsoF = frame(pelvis, shoulderMid, front ? 0 : -j.spine);
  const tProf = front ? PROF.torsoFront : PROF.torso;
  const hipN = j.hip;
  const hipF = front && j.hipL ? j.hipL : j.hip;
  const shN = j.shoulder;
  const shF = front && j.shoulderL ? j.shoulderL : j.shoulder;
  const thighN = frame(hipN, j.knee);
  const shinN = frame(j.knee, j.ankle);
  const thighF = frame(hipF, j.knee2);
  const shinF = frame(j.knee2, j.ankle2);
  const upperN = frame(shN, j.elbow);
  const foreN = frame(j.elbow, j.wrist);
  const upperF = frame(shF, j.elbow2);
  const foreF = frame(j.elbow2, j.wrist2);
  const headAxis = frame(shoulderMid, j.head);
  const neckBase = at(torsoF, front ? 1.0 : 1.02, front ? 0 : 2.5);
  const neckF = frame(neckBase, at(headAxis, 0.62, 0));

  // ----- muscles -----
  type Part = { d: string; t: Tint; key: string };
  const torsoMuscles = (): Part[] => {
    const out: Part[] = [];
    const add = (m: MuscleGroupId, d: string, k: string) => {
      const t = tint(m);
      if (t) out.push({ d, t, key: k });
    };
    if (!front) {
      add('glutes', band(torsoF, tProf, 'l', -0.17, 0.14, 0.3, 1), 'glu');
      add('lower_back', band(torsoF, tProf, 'l', 0.12, 0.46, 0.5, 0.98), 'lb');
      add('lats', band(torsoF, tProf, 'l', 0.42, 0.86, 0.35, 0.98), 'lat');
      add('traps', band(torsoF, tProf, 'l', 0.8, 1.07, 0.35, 0.98), 'trap');
      add('abs', band(torsoF, tProf, 'r', 0.06, 0.56, 0.5, 0.98), 'abs');
      add('chest', band(torsoF, tProf, 'r', 0.58, 0.95, 0.4, 0.98), 'pec');
      add('obliques', band(torsoF, tProf, 'r', 0.16, 0.52, -0.2, 0.45), 'obl');
    } else {
      for (const s of ['l', 'r'] as const) {
        add('chest', band(torsoF, tProf, s, 0.62, 0.93, 0.07, 0.82), `pec${s}`);
        add('obliques', band(torsoF, tProf, s, 0.14, 0.55, 0.62, 0.97), `obl${s}`);
        add('lats', band(torsoF, tProf, s, 0.5, 0.8, 0.82, 1), `lat${s}`);
        add('traps', band(torsoF, tProf, s, 0.94, 1.06, 0.15, 0.62), `trap${s}`);
        add('glutes', band(torsoF, tProf, s, -0.18, 0.06, 0.62, 1), `glu${s}`);
      }
      add('abs', band(torsoF, tProf, 'l', 0.12, 0.58, -0.32, 0.32), 'abs');
    }
    return out;
  };
  const legMuscles = (th: Frame, sh: Frame, inner: 'l' | 'r', far: boolean): Part[] => {
    const out: Part[] = [];
    const add = (m: MuscleGroupId, d: string, k: string) => {
      const t = tint(m);
      if (t) out.push({ d, t, key: k + (far ? 'f' : 'n') });
    };
    if (!front) {
      add('quads', band(th, PROF.thigh, 'l', 0.08, 0.9, -0.15, 0.98), 'q');
      add('hamstrings', band(th, PROF.thigh, 'r', 0.1, 0.92, 0.05, 0.98), 'h');
      add('adductors', band(th, PROF.thigh, 'r', 0.05, 0.55, -0.25, 0.25), 'ad');
      add('calves', band(sh, PROF.shin, 'r', 0.06, 0.66, 0.1, 0.98), 'c');
    } else {
      const outer = inner === 'l' ? 'r' : 'l';
      add('quads', band(th, PROF.thigh, outer, 0.08, 0.88, -0.55, 0.9), 'q');
      add('adductors', band(th, PROF.thigh, inner, 0.04, 0.6, 0.35, 0.98), 'ad');
      add('hamstrings', band(th, PROF.thigh, inner, 0.6, 0.9, 0.2, 0.9), 'h');
      add('calves', band(sh, PROF.shin, outer, 0.06, 0.6, -0.1, 0.95), 'c');
      add('calves', band(sh, PROF.shin, inner, 0.06, 0.6, 0.2, 0.95), 'c2');
    }
    return out;
  };
  const armMuscles = (up: Frame, fo: Frame, far: boolean): Part[] => {
    const out: Part[] = [];
    const add = (m: MuscleGroupId, d: string, k: string) => {
      const t = tint(m);
      if (t) out.push({ d, t, key: k + (far ? 'f' : 'n') });
    };
    add('biceps', band(up, PROF.upper, 'l', 0.3, 0.88, front ? -0.5 : 0, 0.98), 'bi');
    if (!front) add('triceps', band(up, PROF.upper, 'r', 0.22, 0.9, 0, 0.98), 'tri');
    add('shoulders', band(up, PROF.upper, 'l', -0.13, 0.38, -0.98, 0.99), 'del');
    add('forearms', band(fo, PROF.fore, 'l', 0.02, 0.72, -0.95, 0.98), 'fa');
    return out;
  };

  // ----- pieds, mains, tête -----
  const footPath = (ankle: V, toe: V): string => {
    const f = frame(ankle, toe);
    if (front) return smooth([at(f, -0.3, 3.2), at(f, 0.5, 4.2), at(f, 1.1, 3.4), at(f, 1.15, -3.4), at(f, 0.5, -4.2), at(f, -0.3, -3.2)]);
    // f.n pointe vers le dessus du pied quand le pied est à plat vers la droite
    return smooth([at(f, -0.32, -2.6), at(f, -0.28, 2.6), at(f, 0.05, 4.4), at(f, 0.45, 3.2), at(f, 0.9, 1.8), at(f, 1.04, 0), at(f, 1.0, -2.6), at(f, 0.5, -3)]);
  };
  const handPath = (wrist: V, dirFrom: V, grip: boolean): string => {
    const f = frame(dirFrom, wrist);
    const g = frame(wrist, [wrist[0] + f.d[0], wrist[1] + f.d[1]]);
    g.len = 1;
    return grip
      ? smooth([at(g, -0.5, 3.2), at(g, 2.5, 4.2), at(g, 5.5, 3.2), at(g, 6, -1), at(g, 4, -3.6), at(g, 0, -3)])
      : smooth([at(g, -0.5, 3), at(g, 4, 3.6), at(g, 8.5, 2.4), at(g, 9.5, 0), at(g, 8.5, -2.6), at(g, 4, -3.4), at(g, -0.5, -2.8)]);
  };
  const hu = headAxis.d; // axe cou → tête
  const face: V = [hu[1], -hu[0]]; // à droite de l'axe = direction du regard
  const hp = (u: number, f: number): V => [j.head[0] + hu[0] * u + face[0] * f, j.head[1] + hu[1] * u + face[1] * f];
  const headPath = front
    ? smooth([hp(-9, 0), hp(-7, 6), hp(0, 8.6), hp(7, 7.6), hp(11, 0), hp(7, -7.6), hp(0, -8.6), hp(-7, -6)])
    : smooth([hp(-8.5, 1), hp(-6, 6.5), hp(-1.5, 8.6), hp(1, 10.6), hp(3, 8.8), hp(7.5, 7.2), hp(11, 1), hp(9, -6.5), hp(2, -9.5), hp(-5, -7)]);

  const grip = !!anim.weight;
  const skinN = `url(#sk-${uid})`;
  const skinF = `url(#skf-${uid})`;
  const OUT = '#08080a';
  const outline = (d: string, k: string) => <path key={k} d={d} fill={OUT} stroke={OUT} strokeWidth={2.6} strokeLinejoin="round" />;
  const fill = (d: string, f: string, k: string) => <path key={k} d={d} fill={f} />;

  // groupes de profondeur : éloigné → proche
  const farLeg = [shape(thighF, PROF.thigh), shape(shinF, PROF.shin)];
  const farArm = [shape(upperF, PROF.upper), shape(foreF, PROF.fore), handPath(j.wrist2, j.elbow2, grip)];
  const farFoot = footPath(j.ankle2, j.toe2);
  const torsoD = shape(torsoF, tProf);
  const neckD = shape(neckF, PROF.neck);
  const nearLeg = [shape(thighN, PROF.thigh), shape(shinN, PROF.shin)];
  const nearArm = [shape(upperN, PROF.upper), shape(foreN, PROF.fore), handPath(j.wrist, j.elbow, grip)];
  const nearFoot = footPath(j.ankle, j.toe);
  const farSkin = front ? skinN : skinF;

  const group = (shapes: string[], skin: string, muscles: Part[], key: string, shade?: string[]) => (
    <g key={key}>
      {shapes.map((d, i) => outline(d, `o${i}`))}
      {shapes.map((d, i) => fill(d, skin, `f${i}`))}
      {shade?.map((d, i) => <path key={`sh${i}`} d={d} fill="#000" opacity={0.13} />)}
      {muscles.map((m) => (
        <g key={m.key}>
          <path d={m.d} fill={muscleFill(m.t)} />
          <path d={m.d} fill={`url(#fib-${uid})`} opacity={0.35} />
        </g>
      ))}
    </g>
  );
  const shoe = (d: string, k: string, far: boolean) => (
    <g key={k}>
      {outline(d, 'o')}
      <path d={d} fill={far && !front ? '#26262c' : '#3b3b44'} />
    </g>
  );

  // ombres de volume : côté droit de chaque segment
  const shadeLimb = (f: Frame, p: Profile) => band(f, p, 'r', 0.02, 0.98, 0.35, 1);
  const innerFar: 'l' | 'r' = 'l';
  const innerNear: 'l' | 'r' = 'r';

  // ----- matériel -----
  const props = (anim.props ?? []).map((pr, i) => {
    switch (pr.kind) {
      case 'box': {
        const top = FLOOR - (pr.y ?? 0) - pr.h;
        if (pr.h < 15) return <rect key={i} x={pr.x} y={top} width={pr.w} height={pr.h} rx={2} fill="#3f3f46" />;
        return (
          <g key={i}>
            <rect x={pr.x + 4} y={top + 6} width={5} height={pr.h - 6} fill="#2a2a31" />
            <rect x={pr.x + pr.w - 9} y={top + 6} width={5} height={pr.h - 6} fill="#2a2a31" />
            <rect x={pr.x + 6} y={top + pr.h * 0.62} width={pr.w - 12} height={3} fill="#24242a" />
            <rect x={pr.x} y={top} width={pr.w} height={8} rx={3.5} fill={`url(#pad-${uid})`} stroke="#18181b" />
          </g>
        );
      }
      case 'table':
        return (
          <g key={i}>
            <rect x={pr.x + 4} y={FLOOR - pr.h + 4} width={5} height={pr.h - 4} fill="#2a2a31" />
            <rect x={pr.x + pr.w - 9} y={FLOOR - pr.h + 4} width={5} height={pr.h - 4} fill="#2a2a31" />
            <rect x={pr.x - 4} y={FLOOR - pr.h - 2} width={pr.w + 8} height={6} rx={2} fill="#4a3a2c" stroke="#1c1612" />
          </g>
        );
      case 'bar':
        return (
          <g key={i}>
            <rect x={pr.x - 70} y={FLOOR - pr.y - 2.5} width={140} height={5} rx={2.5} fill={`url(#metal-${uid})`} stroke="#18181b" strokeWidth={0.6} />
          </g>
        );
      case 'wall':
        return pr.side === 'left' ? (
          <g key={i}>
            <rect x={-300} y={-200} width={pr.x + 300} height={FLOOR + 200} fill="#1a1a1f" />
            <rect x={pr.x - 3} y={-200} width={3} height={FLOOR + 200} fill="#26262c" />
          </g>
        ) : (
          <g key={i}>
            <rect x={pr.x} y={-200} width={W + 300 - pr.x} height={FLOOR + 200} fill="#1a1a1f" />
            <rect x={pr.x} y={-200} width={3} height={FLOOR + 200} fill="#26262c" />
          </g>
        );
      case 'post':
        return <rect key={i} x={pr.x - 4} y={FLOOR - pr.h} width={8} height={pr.h} fill="#4a3a2c" stroke="#1c1612" />;
    }
  });

  const weightAt = (p: V, key: string, far = false) => {
    if (!anim.weight) return null;
    const c = far && !front ? '#55555e' : '#9a9aa4';
    const dk = far && !front ? '#3a3a42' : '#5d5d66';
    if (anim.weight === 'kb')
      return (
        <g key={key}>
          <path d={`M${X(p) - 5},${Y(p) + 3} Q${X(p)},${Y(p) - 7} ${X(p) + 5},${Y(p) + 3}`} stroke={dk} strokeWidth={3} fill="none" />
          <circle cx={X(p)} cy={Y(p) + 10} r={8} fill={c} stroke={OUT} strokeWidth={1.2} />
        </g>
      );
    if (anim.weight === 'pack')
      return (
        <g key={key}>
          <rect x={X(p) - 8} y={Y(p) - 1} width={16} height={19} rx={5} fill="#52525b" stroke={OUT} strokeWidth={1.2} />
          <rect x={X(p) - 5} y={Y(p) + 9} width={10} height={6} rx={2} fill="#3f3f46" />
        </g>
      );
    return (
      <g key={key}>
        <rect x={X(p) - 7} y={Y(p) - 1.5} width={14} height={3} fill={dk} />
        <rect x={X(p) - 11} y={Y(p) - 6} width={5} height={12} rx={1.5} fill={c} stroke={OUT} strokeWidth={1} />
        <rect x={X(p) + 6} y={Y(p) - 6} width={5} height={12} rx={1.5} fill={c} stroke={OUT} strokeWidth={1} />
      </g>
    );
  };
  const gripPoint = j.handEnd ?? j.wrist;

  let bandEl = null;
  const bandStyle = { stroke: '#3fb26b', strokeWidth: 2.4, strokeLinecap: 'round' as const };
  if (anim.band === 'knees') bandEl = <line x1={X(j.knee)} y1={Y(j.knee)} x2={X(j.knee2)} y2={Y(j.knee2)} {...bandStyle} strokeWidth={front ? 3 : 6} />;
  else if (anim.band === 'foot') bandEl = <line x1={X(j.wrist)} y1={Y(j.wrist)} x2={X(j.toe)} y2={Y(j.toe)} {...bandStyle} />;
  else if (anim.band) bandEl = <line x1={X(j.wrist)} y1={Y(j.wrist)} x2={X(anim.band)} y2={Y(anim.band)} {...bandStyle} />;

  const backPt = at(torsoF, 0.62, widthAt(tProf.l, 0.62) + 6);
  const loadEl =
    anim.load === 'back' ? (
      <g>
        <ellipse cx={X(backPt)} cy={Y(backPt)} rx={9} ry={12} transform={`rotate(${(-Math.atan2(torsoF.d[1], torsoF.d[0]) * 180) / Math.PI + 90} ${X(backPt)} ${Y(backPt)})`} fill="#52525b" stroke={OUT} strokeWidth={1.2} />
      </g>
    ) : anim.load === 'hips' ? (
      <g>{weightAt([pelvis[0], pelvis[1] + 12], 'hipw')}</g>
    ) : null;

  const shadowX = (Math.min(j.ankle[0], j.ankle2[0], j.hip[0], j.shoulder[0]) + Math.max(j.ankle[0], j.ankle2[0], j.hip[0], j.shoulder[0])) / 2;
  const shadowW = Math.max(30, Math.abs(Math.max(j.ankle[0], j.toe[0], j.shoulder[0], j.head[0]) - Math.min(j.ankle[0], j.toe2[0], j.hip[0], j.head[0])) / 2 + 12);

  return (
    <svg viewBox={animViewBox(anim)} width="100%" style={{ display: 'block' }} role="img" aria-label="Démonstration du mouvement">
      <defs>
        <radialGradient id={`bg-${uid}`} cx="50%" cy="35%" r="75%">
          <stop offset="0%" stopColor="#1d1d22" />
          <stop offset="100%" stopColor="#0c0c0e" />
        </radialGradient>
        <linearGradient id={`sk-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f1f1f3" />
          <stop offset="100%" stopColor="#b9b9c1" />
        </linearGradient>
        <linearGradient id={`skf-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8c8c96" />
          <stop offset="100%" stopColor="#5f5f69" />
        </linearGradient>
        <linearGradient id={`mp-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff8a5c" />
          <stop offset="100%" stopColor="#e2401f" />
        </linearGradient>
        <linearGradient id={`ms-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffc29a" />
          <stop offset="100%" stopColor="#f0905c" />
        </linearGradient>
        <linearGradient id={`pad-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#52525b" />
          <stop offset="100%" stopColor="#2f2f36" />
        </linearGradient>
        <linearGradient id={`metal-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d4d4d8" />
          <stop offset="100%" stopColor="#6b6b74" />
        </linearGradient>
        <pattern id={`fib-${uid}`} width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(70)">
          <line x1="0" y1="0" x2="0" y2="2.6" stroke="#7a1d08" strokeWidth="0.7" />
        </pattern>
      </defs>
      <rect x={-400} y={-400} width={1200} height={1200} fill={`url(#bg-${uid})`} />
      {props}
      <rect x={-400} y={FLOOR + 1} width={1200} height={200} fill="#141418" />
      <line x1={-400} y1={FLOOR + 1} x2={W + 400} y2={FLOOR + 1} stroke="#34343b" strokeWidth={1.5} />
      {!small && <ellipse cx={shadowX} cy={FLOOR + 3} rx={shadowW} ry={3.5} fill="#000" opacity={0.45} />}

      {/* côté éloigné */}
      {group(farLeg, farSkin, legMuscles(thighF, shinF, innerFar, true), 'farLeg', front ? undefined : [])}
      {shoe(farFoot, 'farFoot', true)}
      {group(farArm, farSkin, armMuscles(upperF, foreF, true), 'farArm')}
      {anim.weight === 'db' && !anim.oneHand && weightAt(j.wrist2, 'w2', true)}

      {/* buste, cou, tête */}
      {group([neckD], skinN, [], 'neck')}
      {group([torsoD], skinN, torsoMuscles(), 'torso', [band(torsoF, tProf, front ? 'l' : 'r', -0.2, 1.05, 0.55, 1)])}
      {loadEl}
      <g>
        {outline(headPath, 'ho')}
        <path d={headPath} fill={skinN} />
        {!front && <ellipse cx={X(hp(0.5, -1))} cy={Y(hp(0.5, -1))} rx={2} ry={2.8} fill="#a1a1aa" />}
        {front ? (
          <>
            <circle cx={X(hp(2.5, 3.2))} cy={Y(hp(2.5, 3.2))} r={1.1} fill="#27272a" />
            <circle cx={X(hp(2.5, -3.2))} cy={Y(hp(2.5, -3.2))} r={1.1} fill="#27272a" />
          </>
        ) : (
          <circle cx={X(hp(2.8, 6.2))} cy={Y(hp(2.8, 6.2))} r={1.1} fill="#27272a" />
        )}
      </g>

      {/* côté proche */}
      {group(nearLeg, skinN, legMuscles(thighN, shinN, innerNear, false), 'nearLeg', [shadeLimb(thighN, PROF.thigh), shadeLimb(shinN, PROF.shin)])}
      {shoe(nearFoot, 'nearFoot', false)}
      {bandEl}
      {group(nearArm, skinN, armMuscles(upperN, foreN, false), 'nearArm', [shadeLimb(upperN, PROF.upper), shadeLimb(foreN, PROF.fore)])}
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
