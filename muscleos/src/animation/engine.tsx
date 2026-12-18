import { useEffect, useId, useMemo, useRef, useState, type ReactElement } from 'react';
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
  /** rotation des épaules autour de l'axe vertical (°, + = épaule droite vers l'avant) */
  twist?: number;
  /** rotation du bassin (°, + = hanche droite vers l'avant) */
  hipTwist?: number;
  /** inclinaison latérale du haut du corps (°, + = vers la droite) */
  lean?: number;
  /** plan du bras / de la jambe tourné vers l'extérieur (°) — côté droit (1) et gauche (2) */
  armPlane?: number;
  armPlane2?: number;
  legPlane?: number;
  legPlane2?: number;
  /** rotation de l'avant-bras autour du bras (°) : coude écarté, avant-bras vers l'avant (crochet) */
  foreRoll?: number;
  foreRoll2?: number;
  /** genou déporté autour de l'axe hanche-cheville, pied fixe (°, + = vers l'extérieur, − = genou qui rentre) */
  kneeOut?: number;
  kneeOut2?: number;
  /** coude déporté autour de l'axe épaule-poignet, main fixe (°, + = coude qui s'écarte du buste) */
  elbowOut?: number;
  elbowOut2?: number;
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

const KEYS: (keyof Pose)[] = ['torso', 'spine', 'fs', 'shrug', 'head', 'thigh', 'shin', 'foot', 'upper', 'fore', 'hand', 'thigh2', 'shin2', 'foot2', 'upper2', 'fore2', 'kneeBend', 'kneeBend2', 'elbowBend', 'elbowBend2', 'twist', 'hipTwist', 'lean', 'armPlane', 'armPlane2', 'legPlane', 'legPlane2', 'foreRoll', 'foreRoll2', 'kneeOut', 'kneeOut2', 'elbowOut', 'elbowOut2'];
const VKEYS: (keyof Pose)[] = ['at', 'legIK', 'legIK2', 'armIK', 'armIK2'];

const ANGLE_KEYS = new Set<keyof Pose>(['torso', 'head', 'thigh', 'shin', 'foot', 'upper', 'fore', 'hand', 'thigh2', 'shin2', 'foot2', 'upper2', 'fore2']);
const angleOf = (a: V, b: V) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
/** ramène un angle au plus près d'une référence (évite les tours complets pendant l'interpolation) */
const near = (ang: number, ref: number) => ang + 360 * Math.round((ref - ang) / 360);

/**
 * Valeur d'un champ absent d'une pose, déduite de la position réelle des articulations :
 * l'interpolation reste continue même quand une pose clé ne précise pas un membre.
 */
function derive(p: Pose, k: keyof Pose, view: 'side' | 'front', ref?: number): number | V | undefined {
  const j = solve(p, view);
  const hipF = j.hipL ?? j.hip;
  const shF = j.shoulderL ?? j.shoulder;
  const ang = (v: number) => (ref === undefined ? v : near(v, ref));
  switch (k) {
    case 'thigh':
      return ang(angleOf(j.hip, j.knee));
    case 'shin':
      return ang(angleOf(j.knee, j.ankle));
    case 'thigh2':
      return ang(angleOf(hipF, j.knee2));
    case 'shin2':
      return ang(angleOf(j.knee2, j.ankle2));
    case 'upper':
      return ang(angleOf(j.shoulder, j.elbow));
    case 'fore':
      return ang(angleOf(j.elbow, j.wrist));
    case 'upper2':
      return ang(angleOf(shF, j.elbow2));
    case 'fore2':
      return ang(angleOf(j.elbow2, j.wrist2));
    case 'foot':
      return ang(angleOf(j.ankle, j.toe));
    case 'foot2':
      return ang(angleOf(j.ankle2, j.toe2));
    case 'head':
      return ang(p.torso);
    case 'hand':
      return ang(angleOf(j.elbow, j.wrist));
    case 'spine':
    case 'shrug':
    case 'twist':
    case 'hipTwist':
    case 'lean':
    case 'armPlane':
    case 'armPlane2':
    case 'legPlane':
    case 'legPlane2':
    case 'foreRoll':
    case 'foreRoll2':
    case 'kneeOut':
    case 'kneeOut2':
    case 'elbowOut':
    case 'elbowOut2':
      return 0;
    case 'fs':
      return 1;
    case 'kneeBend':
    case 'kneeBend2':
      return (k === 'kneeBend2' ? p.kneeBend : undefined) ?? 1;
    case 'elbowBend':
    case 'elbowBend2':
      return (k === 'elbowBend2' ? p.elbowBend : undefined) ?? -1;
    case 'legIK':
      return j.ankle;
    case 'legIK2':
      return j.ankle2;
    case 'armIK':
      return j.wrist;
    case 'armIK2':
      return j.wrist2;
  }
  return undefined;
}

const IK_ANGLES: Partial<Record<keyof Pose, (keyof Pose)[]>> = {
  legIK: ['thigh', 'shin'],
  legIK2: ['thigh2', 'shin2'],
  armIK: ['upper', 'fore'],
  armIK2: ['upper2', 'fore2'],
};

export function lerpPose(a: Pose, b: Pose, t: number, view: 'side' | 'front' = 'side'): Pose {
  // un membre en cinématique inverse d'un côté et en angles de l'autre : on interpole en angles
  // (le coude ou le genou garde sa vraie configuration, ex. crochet coude plié)
  const mixed = (Object.keys(IK_ANGLES) as (keyof Pose)[]).filter((k) => !!a[k] !== !!b[k]);
  if (mixed.length) {
    a = { ...a };
    b = { ...b };
    for (const k of mixed) {
      for (const ang of IK_ANGLES[k]!) {
        const ra = a as unknown as Record<string, unknown>;
        const rb = b as unknown as Record<string, unknown>;
        if (ra[k]) ra[ang] = derive(a, ang, view, rb[ang] as number | undefined);
        if (rb[k]) rb[ang] = derive(b, ang, view, ra[ang] as number | undefined);
        if (ra[ang] === undefined) ra[ang] = derive(a, ang, view);
        if (rb[ang] === undefined) rb[ang] = derive(b, ang, view);
      }
      delete (a as unknown as Record<string, unknown>)[k];
      delete (b as unknown as Record<string, unknown>)[k];
    }
  }
  const out: Pose = { ...a };
  const rec = out as unknown as Record<string, unknown>;
  for (const k of KEYS) {
    let va = a[k] as number | undefined;
    let vb = b[k] as number | undefined;
    if (va === undefined && vb === undefined) continue;
    if (va === undefined) va = derive(a, k, view, vb) as number;
    if (vb === undefined) vb = derive(b, k, view, va) as number;
    // angles : toujours le plus court chemin (pas de tour complet dans le mauvais sens)
    if (ANGLE_KEYS.has(k)) vb = near(vb, va);
    rec[k] = va + (vb - va) * t;
  }
  for (const k of VKEYS) {
    let va = a[k] as V | undefined;
    let vb = b[k] as V | undefined;
    if (!va && !vb) continue;
    if (!va) va = derive(a, k, view) as V;
    if (!vb) vb = derive(b, k, view) as V;
    rec[k] = [va[0] + (vb[0] - va[0]) * t, va[1] + (vb[1] - va[1]) * t];
  }
  return out;
}

export function cycleLength(a: Anim): number {
  return a.tl.reduce((s, x) => s + x[2], 0);
}

/**
 * Courbe d'Hermite : vitesse nulle aux arrêts (pause ou demi-tour), vitesse continue quand un
 * mouvement s'enchaîne avec le suivant (cercles de bras, mountain climbers…) : pas d'à-coups.
 */
const hermite = (s: number, m0: number, m1: number) => {
  const s2 = s * s;
  const s3 = s2 * s;
  return -2 * s3 + 3 * s2 + (s3 - 2 * s2 + s) * m0 + (s3 - s2) * m1;
};

/** Pose et libellé de phase à l'instant `time` (secondes, bouclé). */
export function poseAt(a: Anim, time: number): { pose: Pose; label: string; index: number } {
  const total = cycleLength(a);
  const n = a.tl.length;
  let t = ((time % total) + total) % total;
  for (let i = 0; i < n; i++) {
    const [from, to, dur, label] = a.tl[i];
    if (t <= dur || i === n - 1) {
      if (from === to) return { pose: a.keys[from], label, index: i };
      const prev = a.tl[(i - 1 + n) % n];
      const next = a.tl[(i + 1) % n];
      const restStart = prev[0] === prev[1] || prev[1] !== from || prev[0] === to;
      const restEnd = next[0] === next[1] || next[0] !== to || next[1] === from;
      const s = Math.min(1, Math.max(0, t / dur));
      const k = hermite(s, restStart ? 0 : 1, restEnd ? 0 : 1);
      return { pose: lerpPose(a.keys[from], a.keys[to], k, a.view ?? 'side'), label, index: i };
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

// ============================================================================
// Rendu 3D
// Le squelette est calculé dans un plan (vue de côté = plan sagittal, vue de face = plan frontal),
// puis placé en 3D (bras et jambes de chaque côté du corps) et projeté selon l'angle de caméra.
// Chaque segment est un volume à section elliptique (profil avant / arrière / latéral) :
// la silhouette et les zones musculaires visibles sont calculées pour l'angle de vue.
// ============================================================================

export type V3 = [number, number, number];
const FLOOR = 226;
const X = (p: V) => p[0];
const Y = (p: V) => FLOOR - p[1];

const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm3 = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross3 = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** composante de `ref` perpendiculaire à l'os `d` (normalisée) */
const perp3 = (ref: V3, d: V3): V3 => {
  const k = dot3(ref, d);
  return norm3([ref[0] - d[0] * k, ref[1] - d[1] * k, ref[2] - d[2] * k]);
};

/** Profil d'épaisseur : [position le long de l'os (0 → 1), rayon]. */
type Prof = [number, number][];
export const widthAt = (pts: Prof, t: number): number => {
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

export type SegKind = 'thigh' | 'shin' | 'upper' | 'fore' | 'torso' | 'neck';
/** rayons avant (f), arrière (b), latéral (l) */
export const SECTION: Record<SegKind, { f: Prof; b: Prof; l: Prof; ts: number[] }> = {
  thigh: {
    f: [[-0.06, 5.5], [0.04, 9.5], [0.3, 10.2], [0.6, 9.1], [0.86, 6.8], [1, 5.8], [1.07, 2.8]],
    b: [[-0.06, 5.5], [0.04, 9.5], [0.35, 9.6], [0.7, 7.7], [1, 5.6], [1.07, 2.8]],
    l: [[-0.06, 5], [0.04, 8.6], [0.35, 8.8], [0.7, 7], [1, 5.2], [1.07, 2.6]],
    ts: [-0.06, 0.04, 0.18, 0.32, 0.5, 0.68, 0.86, 1, 1.07],
  },
  shin: {
    f: [[-0.05, 3.2], [0.02, 5.2], [0.2, 4.7], [0.6, 3.8], [0.92, 2.9], [1.05, 1.9]],
    b: [[-0.05, 3.2], [0.02, 5.5], [0.22, 7.2], [0.42, 6.5], [0.72, 3.9], [0.95, 2.9], [1.05, 1.9]],
    l: [[-0.05, 3], [0.02, 5], [0.25, 5.4], [0.6, 4], [0.95, 2.7], [1.05, 1.8]],
    ts: [-0.05, 0.02, 0.12, 0.22, 0.32, 0.45, 0.6, 0.75, 0.9, 1, 1.05],
  },
  upper: {
    f: [[-0.14, 3.9], [-0.02, 7.1], [0.22, 5.9], [0.55, 5.9], [0.85, 4.5], [1, 4.0], [1.08, 2.0]],
    b: [[-0.14, 3.9], [-0.02, 7.2], [0.25, 6.4], [0.6, 5.7], [0.9, 4.3], [1, 3.9], [1.08, 2.0]],
    l: [[-0.14, 3.9], [-0.02, 7.4], [0.22, 5.6], [0.55, 5.2], [0.85, 4.2], [1, 3.8], [1.08, 2.0]],
    ts: [-0.14, -0.02, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1, 1.08],
  },
  fore: {
    f: [[-0.05, 2.6], [0.02, 4.1], [0.25, 4.6], [0.6, 3.5], [1, 2.6], [1.05, 1.6]],
    b: [[-0.05, 2.6], [0.02, 3.9], [0.25, 4.4], [0.6, 3.2], [1, 2.5], [1.05, 1.6]],
    l: [[-0.05, 2.6], [0.02, 4.3], [0.25, 4.8], [0.6, 3.6], [1, 2.8], [1.05, 1.7]],
    ts: [-0.05, 0.02, 0.15, 0.3, 0.45, 0.6, 0.8, 1, 1.05],
  },
  // buste : ventre/poitrine devant, dos et fessiers derrière, largeur d'épaules sur les côtés
  torso: {
    f: [[-0.24, 3.4], [-0.16, 8.0], [0, 10.3], [0.15, 10.5], [0.35, 9.8], [0.55, 10.3], [0.72, 12.5], [0.86, 11.6], [0.97, 8.0], [1.08, 2.8]],
    b: [[-0.24, 3.4], [-0.16, 10.3], [-0.03, 12.8], [0.12, 10.9], [0.3, 8.2], [0.5, 9.1], [0.72, 11.2], [0.9, 10.3], [1.02, 6.8], [1.1, 2.8]],
    l: [[-0.24, 8], [-0.12, 16.5], [0.05, 17], [0.35, 13.8], [0.55, 15.1], [0.78, 18.6], [0.92, 20.2], [1.0, 16.5], [1.08, 5.5]],
    ts: [-0.24, -0.16, -0.06, 0.04, 0.15, 0.28, 0.4, 0.55, 0.68, 0.8, 0.9, 0.98, 1.05, 1.1],
  },
  neck: {
    f: [[0, 4.6], [1, 4]],
    b: [[0, 4.6], [1, 4]],
    l: [[0, 4.8], [1, 4.2]],
    ts: [0, 0.5, 1],
  },
};

const PSI = Array.from({ length: 36 }, (_, i) => (i * Math.PI * 2) / 36);
const COS = PSI.map(Math.cos);
const SIN = PSI.map(Math.sin);

export interface Seg3 {
  id: string;
  kind: SegKind;
  a: V3;
  b: V3;
  /** direction « avant » du segment (perpendiculaire à l'os) */
  front: V3;
  /** côté du corps : +1 proche, -1 éloigné (vue de côté), 0 = axe du corps */
  side: number;
  bend?: number;
}

export interface Body3 {
  segs: Seg3[];
  head: V3;
  neckBase: V3;
  face: V3;
  pelvis: V3;
  hands: { wrist: V3; elbow: V3; end?: V3; side: number }[];
  feet: { ankle: V3; toe: V3; side: number }[];
  wristN: V3;
  wristF: V3;
  kneeN: V3;
  kneeF: V3;
  toeN: V3;
  torsoFront: V3;
  torsoA: V3;
  torsoB: V3;
  spine: number;
}

const pivotCache = new WeakMap<Anim, number>();
function pivotOf(anim: Anim): number {
  const c = pivotCache.get(anim);
  if (c !== undefined) return c;
  const xs = anim.keys.map((k) => {
    const j = solve(k, anim.view ?? 'side');
    return anim.view === 'front' && j.hipL ? (j.hip[0] + j.hipL[0]) / 2 : (j.hip[0] + j.shoulder[0]) / 2;
  });
  const p = xs.reduce((a, b) => a + b, 0) / xs.length;
  pivotCache.set(anim, p);
  return p;
}

/** Place le squelette en 3D (x = avant, y = haut, z = côté). */
export function body3(anim: Anim, pose: Pose): Body3 {
  const view = anim.view ?? 'side';
  const j = solve(pose, view);
  const px = pivotOf(anim);
  if (view === 'side') {
    const P = (v: V, z: number): V3 => [v[0], v[1], z];
    const zl = 8.5;
    const za = 16.5;
    const pelvis = P(j.hip, 0);
    const shoulderMid0 = P(j.shoulder, 0);
    // rotations 3D (le squelette est calculé dans le plan sagittal)
    const rotY = (p: V3, c: V3, deg: number): V3 => {
      if (!deg) return p;
      const r = (deg * Math.PI) / 180;
      const cs = Math.cos(r);
      const sn = Math.sin(r);
      const dx = p[0] - c[0];
      const dz = p[2] - c[2];
      return [c[0] + dx * cs - dz * sn, p[1], c[2] + dx * sn + dz * cs];
    };
    const rotX = (p: V3, c: V3, deg: number): V3 => {
      if (!deg) return p;
      const r = (deg * Math.PI) / 180;
      const cs = Math.cos(r);
      const sn = Math.sin(r);
      const dy = p[1] - c[1];
      const dz = p[2] - c[2];
      return [p[0], c[1] + dy * cs - dz * sn, c[2] + dy * sn + dz * cs];
    };
    /** rotation autour d'un axe quelconque (Rodrigues) */
    const rotAxis = (p: V3, c: V3, axis: V3, deg: number): V3 => {
      if (!deg) return p;
      const k = norm3(axis);
      const r = (deg * Math.PI) / 180;
      const v = sub3(p, c);
      const cs = Math.cos(r);
      const sn = Math.sin(r);
      const kv = cross3(k, v);
      const kd = dot3(k, v) * (1 - cs);
      return [c[0] + v[0] * cs + kv[0] * sn + k[0] * kd, c[1] + v[1] * cs + kv[1] * sn + k[1] * kd, c[2] + v[2] * cs + kv[2] * sn + k[2] * kd];
    };
    const O: V3 = [0, 0, 0];
    // membres : points dans leur plan, puis rotation du plan autour de l'épaule / de la hanche
    const inPlane2 = (a: V, b: V): V3 => {
      const d = norm3([b[0] - a[0], b[1] - a[1], 0]);
      return [-d[1], d[0], 0];
    };
    const limb = (root: V, mid: V, end: V, tip: V | undefined, z: number, plane: number, roll: number, swing = 0) => {
      const r = P(root, z);
      let m = P(mid, z);
      let e = P(end, z);
      let t = tip ? P(tip, z) : undefined;
      let f1 = inPlane2(root, mid);
      let f2 = inPlane2(mid, end);
      const sgn = z >= 0 ? 1 : -1; // vers l'extérieur du corps
      m = rotY(m, r, plane * sgn);
      e = rotY(e, r, plane * sgn);
      if (t) t = rotY(t, r, plane * sgn);
      f1 = rotY(f1, O, plane * sgn);
      f2 = rotY(f2, O, plane * sgn);
      if (roll) {
        const ax = sub3(m, r);
        e = rotAxis(e, m, ax, roll * -sgn);
        if (t) t = rotAxis(t, m, ax, roll * -sgn);
        f2 = rotAxis(f2, O, ax, roll * -sgn);
      }
      if (swing) {
        // articulation du milieu (genou, coude) qui pivote autour de l'axe racine-extrémité : pied / main immobiles
        const ax = sub3(e, r);
        const a = rotAxis(m, r, ax, swing);
        const b = rotAxis(m, r, ax, -swing);
        const outward = (a[2] - b[2]) * sgn > 0;
        const m2 = outward === swing > 0 ? a : b;
        const ang = swing > 0 === outward ? swing : -swing;
        f1 = rotAxis(f1, O, ax, ang);
        f2 = rotAxis(f2, O, ax, ang);
        m = m2;
      }
      return { r, m, e, t, f1, f2 };
    };
    const legN = limb(j.hip, j.knee, j.ankle, j.toe, zl, pose.legPlane ?? 0, 0, pose.kneeOut ?? 0);
    const legF = limb(j.hip, j.knee2, j.ankle2, j.toe2, -zl, pose.legPlane2 ?? 0, 0, pose.kneeOut2 ?? pose.kneeOut ?? 0);
    const armN = limb(j.shoulder, j.elbow, j.wrist, j.handEnd, za, pose.armPlane ?? 0, pose.foreRoll ?? 0, pose.elbowOut ?? 0);
    const armF = limb(j.shoulder, j.elbow2, j.wrist2, undefined, -za, pose.armPlane2 ?? 0, pose.foreRoll2 ?? 0, pose.elbowOut2 ?? pose.elbowOut ?? 0);
    // bassin : rotation des jambes ; épaules : rotation et inclinaison du haut du corps
    const hipT = -(pose.hipTwist ?? 0);
    const shT = -(pose.twist ?? 0);
    const leanD = pose.lean ?? 0;
    const hipPts = (o: ReturnType<typeof limb>) => ({ r: rotY(o.r, pelvis, hipT), m: rotY(o.m, pelvis, hipT), e: rotY(o.e, pelvis, hipT), t: o.t && rotY(o.t, pelvis, hipT), f1: rotY(o.f1, O, hipT), f2: rotY(o.f2, O, hipT) });
    const upper = (p: V3) => rotX(rotY(p, shoulderMid0, shT), pelvis, leanD);
    const upperDir = (v: V3) => rotX(rotY(v, O, shT), O, leanD);
    const shPts = (o: ReturnType<typeof limb>) => ({ r: upper(o.r), m: upper(o.m), e: upper(o.e), t: o.t && upper(o.t), f1: upperDir(o.f1), f2: upperDir(o.f2) });
    const lN = hipPts(legN);
    const lF = hipPts(legF);
    const aN = shPts(armN);
    const aF = shPts(armF);
    const shoulderMid = rotX(shoulderMid0, pelvis, leanD);
    const turn = (v: V3, deg: number): V3 => rotY(v, O, deg);
    const torsoFront = rotX(turn(norm3([j.shoulder[1] - j.hip[1], -(j.shoulder[0] - j.hip[0]), 0]), (shT + hipT) / 2), O, leanD);
    // la tête reste tournée vers l'avant (vers l'adversaire)
    const headP = rotX(rotY(P(j.head, 0), shoulderMid0, shT * 0.25), pelvis, leanD);
    const headAxis = norm3(sub3(headP, shoulderMid));
    const neckBase: V3 = [shoulderMid[0] + headAxis[0] * 2 - torsoFront[0] * 2, shoulderMid[1] + headAxis[1] * 2 - torsoFront[1] * 2, shoulderMid[2] + headAxis[2] * 2 - torsoFront[2] * 2];
    const fr = (f: V3, a: V3, b: V3) => perp3(f, norm3(sub3(b, a)));
    const segs: Seg3[] = [
      { id: 'thighF', kind: 'thigh', a: lF.r, b: lF.m, front: fr(lF.f1, lF.r, lF.m), side: -1 },
      { id: 'shinF', kind: 'shin', a: lF.m, b: lF.e, front: fr(lF.f2, lF.m, lF.e), side: -1 },
      { id: 'upperF', kind: 'upper', a: aF.r, b: aF.m, front: fr(aF.f1, aF.r, aF.m), side: -1 },
      { id: 'foreF', kind: 'fore', a: aF.m, b: aF.e, front: fr(aF.f2, aF.m, aF.e), side: -1 },
      { id: 'torso', kind: 'torso', a: pelvis, b: shoulderMid, front: perp3(torsoFront, norm3(sub3(shoulderMid, pelvis))), side: 0, bend: j.spine },
      { id: 'neck', kind: 'neck', a: neckBase, b: [headP[0] - headAxis[0] * 6, headP[1] - headAxis[1] * 6, headP[2] - headAxis[2] * 6], front: perp3(torsoFront, headAxis), side: 0 },
      { id: 'thighN', kind: 'thigh', a: lN.r, b: lN.m, front: fr(lN.f1, lN.r, lN.m), side: 1 },
      { id: 'shinN', kind: 'shin', a: lN.m, b: lN.e, front: fr(lN.f2, lN.m, lN.e), side: 1 },
      { id: 'upperN', kind: 'upper', a: aN.r, b: aN.m, front: fr(aN.f1, aN.r, aN.m), side: 1 },
      { id: 'foreN', kind: 'fore', a: aN.m, b: aN.e, front: fr(aN.f2, aN.m, aN.e), side: 1 },
    ];
    const face = perp3(rotY(torsoFront, O, -shT * 0.75), headAxis);
    return {
      segs,
      head: headP,
      neckBase,
      face,
      pelvis,
      hands: [
        { wrist: aF.e, elbow: aF.m, side: -1 },
        { wrist: aN.e, elbow: aN.m, end: aN.t, side: 1 },
      ],
      feet: [
        { ankle: lF.e, toe: lF.t!, side: -1 },
        { ankle: lN.e, toe: lN.t!, side: 1 },
      ],
      wristN: aN.e,
      wristF: aF.e,
      kneeN: lN.m,
      kneeF: lF.m,
      toeN: lN.t!,
      torsoFront,
      torsoA: pelvis,
      torsoB: shoulderMid,
      spine: j.spine,
    };
  }
  // vue de face : x image → côté (z), avancée éventuelle du buste penché (fs < 1)
  const lean = L.torso * Math.sqrt(Math.max(0, 1 - (pose.fs ?? 1) ** 2));
  const hipY = j.hip[1];
  const F = (v: V, fwd = 0): V3 => {
    const up = Math.max(0, Math.min(1, (v[1] - hipY) / L.torso));
    return [px + fwd + lean * up, v[1], px - v[0]];
  };
  const fwdArm = 3;
  const hipN = F(j.hip);
  const hipF = F(j.hipL ?? j.hip);
  const shN = F(j.shoulder, fwdArm);
  const shF = F(j.shoulderL ?? j.shoulder, fwdArm);
  const pelvis: V3 = [(hipN[0] + hipF[0]) / 2, (hipN[1] + hipF[1]) / 2, (hipN[2] + hipF[2]) / 2];
  const shoulderMid: V3 = [(shN[0] + shF[0]) / 2 - fwdArm, (shN[1] + shF[1]) / 2, (shN[2] + shF[2]) / 2];
  const fwd: V3 = [1, 0, 0];
  const tDir = norm3(sub3(shoulderMid, pelvis));
  const torsoFront = perp3(fwd, tDir);
  const head = F(j.head);
  const headAxis = norm3(sub3(head, shoulderMid));
  const neckBase: V3 = [shoulderMid[0] + headAxis[0] * 3, shoulderMid[1] + headAxis[1] * 3, shoulderMid[2] + headAxis[2] * 3];
  const seg = (id: string, kind: SegKind, a: V3, b: V3, side: number): Seg3 => ({ id, kind, a, b, front: perp3(fwd, norm3(sub3(b, a))), side });
  const kneeN = F(j.knee);
  const kneeF = F(j.knee2);
  const ankleN = F(j.ankle);
  const ankleF = F(j.ankle2);
  const elN = F(j.elbow, fwdArm);
  const elF = F(j.elbow2, fwdArm);
  const wrN = F(j.wrist, fwdArm);
  const wrF = F(j.wrist2, fwdArm);
  const footFwd = (a: V3, t: V): V3 => [a[0] + 11, t[1], a[2] + (px - t[0] - a[2]) * 0.4];
  return {
    segs: [
      seg('thighF', 'thigh', hipF, kneeF, -1),
      seg('shinF', 'shin', kneeF, ankleF, -1),
      seg('upperF', 'upper', shF, elF, -1),
      seg('foreF', 'fore', elF, wrF, -1),
      { id: 'torso', kind: 'torso', a: pelvis, b: shoulderMid, front: torsoFront, side: 0 },
      { id: 'neck', kind: 'neck', a: neckBase, b: [head[0] - headAxis[0] * 6, head[1] - headAxis[1] * 6, head[2] - headAxis[2] * 6], front: perp3(fwd, headAxis), side: 0 },
      seg('thighN', 'thigh', hipN, kneeN, 1),
      seg('shinN', 'shin', kneeN, ankleN, 1),
      seg('upperN', 'upper', shN, elN, 1),
      seg('foreN', 'fore', elN, wrN, 1),
    ],
    head,
    neckBase,
    face: perp3(fwd, headAxis),
    pelvis,
    hands: [
      { wrist: wrF, elbow: elF, side: -1 },
      { wrist: wrN, elbow: elN, end: j.handEnd ? F(j.handEnd, fwdArm) : undefined, side: 1 },
    ],
    feet: [
      { ankle: ankleF, toe: footFwd(ankleF, j.toe2), side: -1 },
      { ankle: ankleN, toe: footFwd(ankleN, j.toe), side: 1 },
    ],
    wristN: wrN,
    wristF: wrF,
    kneeN,
    kneeF,
    toeN: footFwd(ankleN, j.toe),
    torsoFront,
    torsoA: pelvis,
    torsoB: shoulderMid,
    spine: j.spine,
  };
}

interface Cam {
  c: number;
  s: number;
  px: number;
  dir: V3;
}
const camera = (anim: Anim, yawDeg: number): Cam => {
  const r = (yawDeg * Math.PI) / 180;
  return { c: Math.cos(r), s: Math.sin(r), px: pivotOf(anim), dir: [Math.sin(r), 0, Math.cos(r)] };
};
/** projection orthographique : rotation autour de l'axe vertical passant par le pivot */
const proj = (cam: Cam, p: V3): V => [cam.px + (p[0] - cam.px) * cam.c - p[2] * cam.s, p[1]];
const depthOf = (cam: Cam, p: V3) => (p[0] - cam.px) * cam.s + p[2] * cam.c;
const projDir = (cam: Cam, v: V3): V => [v[0] * cam.c - v[2] * cam.s, v[1]];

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

/** Géométrie projetée d'un segment : contour et fonction de décalage pour les muscles. */
interface SegGeo {
  seg: Seg3;
  path: string;
  depth: number;
  /** point écran à la position t avec un décalage o (cm) le long de la normale gauche */
  pointAt: (t: number, o: number) => V;
  /** décalage écran et visibilité d'un point de surface d'angle ψ (indice dans PSI) à la position t */
  surface: (t: number, k: number) => { o: number; vis: number };
  len: number;
}

function segGeo(cam: Cam, seg: Seg3): SegGeo {
  const sec = SECTION[seg.kind];
  const A = proj(cam, seg.a);
  const B = proj(cam, seg.b);
  let dx = B[0] - A[0];
  let dy = B[1] - A[1];
  let len = Math.hypot(dx, dy);
  const bone3 = norm3(sub3(seg.b, seg.a));
  if (len < 1.5) {
    // segment pointé vers la caméra : on garde une direction stable
    const pd = projDir(cam, bone3);
    const l2 = Math.hypot(pd[0], pd[1]) || 1;
    dx = pd[0] / l2;
    dy = pd[1] / l2;
    len = Math.max(len, 1.5);
  } else {
    dx /= len;
    dy /= len;
  }
  const nL: V = [-dy, dx];
  const front = seg.front;
  const lat = norm3(cross3(bone3, front));
  const pf = projDir(cam, front);
  const pl = projDir(cam, lat);
  const af = pf[0] * nL[0] + pf[1] * nL[1];
  const al = pl[0] * nL[0] + pl[1] * nL[1];
  const cf = dot3(front, cam.dir);
  const cl = dot3(lat, cam.dir);
  const bend = (seg.bend ?? 0) * -af; // dos rond = vers l'arrière
  const pointAt = (t: number, o: number): V => {
    const b = bend * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
    return [A[0] + dx * len * t + nL[0] * (o + b), A[1] + dy * len * t + nL[1] * (o + b)];
  };
  const surface = (t: number, k: number) => {
    const c = COS[k];
    const s = SIN[k];
    const rf = c >= 0 ? widthAt(sec.f, t) : widthAt(sec.b, t);
    const rl = widthAt(sec.l, t);
    return { o: rf * c * af + rl * s * al, vis: c * cf + s * cl };
  };
  const left: V[] = [];
  const right: V[] = [];
  for (const t of sec.ts) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let k = 0; k < 36; k++) {
      const { o } = surface(t, k);
      if (o > hi) hi = o;
      if (o < lo) lo = o;
    }
    left.push(pointAt(t, hi));
    right.push(pointAt(t, lo));
  }
  const path = smooth([...left, ...right.reverse()]);
  const depth = (depthOf(cam, seg.a) + depthOf(cam, seg.b)) / 2;
  return { seg, path, depth, pointAt, surface, len };
}

/** Zone musculaire visible sur un segment : angle central (rad) et demi-ouverture. */
function muscleBand(g: SegGeo, t0: number, t1: number, psi0: number, span: number): { path: string; center: V; area: number } | null {
  const steps = 7;
  const ks: number[] = [];
  for (let k = 0; k < 36; k++) {
    let d = PSI[k] - psi0;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) <= span) ks.push(k);
  }
  const top: V[] = [];
  const bot: V[] = [];
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i <= steps; i++) {
    const t = t0 + ((t1 - t0) * i) / steps;
    let hi = -Infinity;
    let lo = Infinity;
    for (const k of ks) {
      const { o, vis } = g.surface(t, k);
      if (vis <= 0.04) continue;
      if (o > hi) hi = o;
      if (o < lo) lo = o;
    }
    if (hi === -Infinity) {
      if (top.length) break; // on garde la première portion continue
      continue;
    }
    if (hi - lo < 0.6) {
      const m = (hi + lo) / 2;
      hi = m + 0.3;
      lo = m - 0.3;
    }
    top.push(g.pointAt(t, hi));
    bot.push(g.pointAt(t, lo));
    area += (hi - lo) * ((t1 - t0) / steps) * g.len;
    const c = g.pointAt(t, (hi + lo) / 2);
    cx += c[0];
    cy += c[1];
  }
  if (top.length < 2 || area < 6) return null;
  return { path: smooth([...top, ...bot.reverse()]), center: [cx / top.length, cy / top.length], area };
}

export interface MuscleDef {
  m: MuscleGroupId;
  kind: SegKind;
  t: [number, number];
  /** angle autour de l'os (0 = avant, π = arrière) ou côté intérieur/latéral */
  psi: number | 'inner';
  span: number;
}
const D = Math.PI / 180;
export const MUSCLE_DEFS: MuscleDef[] = [
  { m: 'chest', kind: 'torso', t: [0.6, 0.95], psi: 0, span: 62 * D },
  { m: 'abs', kind: 'torso', t: [0.06, 0.56], psi: 0, span: 32 * D },
  { m: 'obliques', kind: 'torso', t: [0.16, 0.54], psi: 78 * D, span: 26 * D },
  { m: 'obliques', kind: 'torso', t: [0.16, 0.54], psi: -78 * D, span: 26 * D },
  { m: 'lats', kind: 'torso', t: [0.42, 0.86], psi: 128 * D, span: 30 * D },
  { m: 'lats', kind: 'torso', t: [0.42, 0.86], psi: -128 * D, span: 30 * D },
  { m: 'traps', kind: 'torso', t: [0.8, 1.07], psi: Math.PI, span: 70 * D },
  { m: 'lower_back', kind: 'torso', t: [0.12, 0.46], psi: Math.PI, span: 30 * D },
  { m: 'glutes', kind: 'torso', t: [-0.18, 0.14], psi: Math.PI, span: 72 * D },
  { m: 'quads', kind: 'thigh', t: [0.08, 0.9], psi: 0, span: 78 * D },
  { m: 'hamstrings', kind: 'thigh', t: [0.1, 0.92], psi: Math.PI, span: 62 * D },
  { m: 'adductors', kind: 'thigh', t: [0.05, 0.62], psi: 'inner', span: 40 * D },
  { m: 'calves', kind: 'shin', t: [0.06, 0.66], psi: Math.PI, span: 74 * D },
  { m: 'biceps', kind: 'upper', t: [0.3, 0.88], psi: 0, span: 58 * D },
  { m: 'triceps', kind: 'upper', t: [0.22, 0.9], psi: Math.PI, span: 74 * D },
  { m: 'shoulders', kind: 'upper', t: [-0.13, 0.36], psi: 0, span: Math.PI },
  { m: 'forearms', kind: 'fore', t: [0.02, 0.72], psi: 0, span: Math.PI },
];

export interface MuscleLabel {
  m: MuscleGroupId;
  tint: 'p' | 's';
  /** position dans le cadre (0-1) */
  x: number;
  y: number;
}

interface ViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

const vbCache = new WeakMap<Anim, Map<string, ViewBox>>();
const aspectCache = new WeakMap<Anim, number>();

function rawBox(anim: Anim, yaw: number): ViewBox {
  const cam = camera(anim, yaw);
  const xs: number[] = [];
  const ys: number[] = [];
  const total = cycleLength(anim);
  for (let i = 0; i <= 12; i++) {
    const b = body3(anim, poseAt(anim, (total * i) / 12).pose);
    for (const s of b.segs) {
      for (const p of [s.a, s.b]) {
        const q = proj(cam, p);
        xs.push(X(q));
        ys.push(Y(q));
      }
    }
    const h = proj(cam, b.head);
    xs.push(X(h) - 11, X(h) + 11);
    ys.push(Y(h) - 13);
    for (const f of b.feet) xs.push(X(proj(cam, f.toe)));
  }
  for (const pr of anim.props ?? []) {
    if (pr.kind === 'box' || pr.kind === 'table') {
      for (const x of [pr.x, pr.x + pr.w]) for (const z of [-20, 20]) xs.push(X(proj(cam, [x, 0, z])));
      ys.push(FLOOR - pr.h - ('y' in pr && pr.y ? pr.y : 0));
    } else if (pr.kind === 'bar') ys.push(FLOOR - pr.y - 6);
  }
  ys.push(FLOOR + 6);
  const pad = 16;
  const x0 = Math.min(...xs) - pad;
  const y0 = Math.min(...ys) - pad;
  return { x: x0, y: y0, w: Math.max(120, Math.max(...xs) + pad - x0), h: Math.max(...ys) - y0 };
}

/** Rapport largeur/hauteur fixe pour une animation (le cadre ne saute pas pendant la rotation). */
export function animAspect(anim: Anim): number {
  const c = aspectCache.get(anim);
  if (c) return c;
  const b = rawBox(anim, defaultYaw(anim));
  const a = b.w / b.h > 1.6 ? 16 / 9 : 4 / 3;
  aspectCache.set(anim, a);
  return a;
}

/** Cadrage pour un angle de vue (cache par tranche de 15°, interpolé entre deux tranches). */
export function animViewBox(anim: Anim, yaw = defaultYaw(anim), margin = 0): ViewBox {
  let m = vbCache.get(anim);
  if (!m) {
    m = new Map();
    vbCache.set(anim, m);
  }
  const wide = labelsOnTop(anim);
  // étiquettes : colonnes à gauche et à droite (corps vertical) ou rangée au-dessus (corps allongé)
  const ratio = wide ? animAspect(anim) / (1 + margin) : animAspect(anim);
  const fit = (yy: number): ViewBox => {
    const key = `${yy}`;
    let b = m!.get(key);
    if (!b) {
      b = rawBox(anim, yy);
      m!.set(key, b);
    }
    let { x, y, w, h } = b;
    if (wide && margin) {
      y -= h * margin;
      h *= 1 + margin;
    } else if (margin) {
      // colonnes d'étiquettes : place libre de chaque côté du corps
      const nw = w * (1 + margin * 2.2);
      x -= (nw - w) / 2;
      w = nw;
    }
    if (w / h < ratio) {
      const nw = h * ratio;
      x -= (nw - w) / 2;
      w = nw;
    } else {
      const nh = w / ratio;
      y -= nh - h;
      h = nh;
    }
    return { x, y, w, h };
  };
  const lo = Math.floor(yaw / 15) * 15;
  const k = (yaw - lo) / 15;
  const a = fit(((lo % 360) + 360) % 360);
  const b = fit((((lo + 15) % 360) + 360) % 360);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k };
}

export const labelsOnTop = (anim: Anim) => animAspect(anim) > 1.6;

export const defaultYaw = (anim: Anim) => (anim.view === 'front' ? 70 : 25);

export const viewName = (yaw: number) => {
  const y = ((yaw % 360) + 360) % 360;
  if (y < 12 || y > 348) return 'Vue de côté';
  if (Math.abs(y - 90) < 15) return 'Vue de face';
  if (Math.abs(y - 270) < 15) return 'Vue de dos';
  if (Math.abs(y - 180) < 12) return 'Vue de côté (gauche)';
  return y < 180 ? 'Vue de trois quarts avant' : 'Vue de trois quarts arrière';
};

interface Built {
  svg: ReactElement;
  labels: MuscleLabel[];
  vb: ViewBox;
}

/** Construit l'image du mannequin pour une pose et un angle de vue. */
export function buildFigure(opts: { anim: Anim; pose: Pose; yaw: number; primary?: MuscleGroupId[]; secondary?: MuscleGroupId[]; small?: boolean; uid: string; margin?: number }): Built {
  const { anim, pose, yaw, primary = [], secondary = [], small, uid, margin = 0 } = opts;
  const cam = camera(anim, yaw);
  const body = body3(anim, pose);
  const vb = animViewBox(anim, yaw, margin);
  const tint = (m: MuscleGroupId): 'p' | 's' | undefined => (primary.includes(m) ? 'p' : secondary.includes(m) ? 's' : undefined);
  const OUT = '#08080a';

  const geos = body.segs.map((s) => segGeo(cam, s));
  const geo = (id: string) => geos.find((g) => g.seg.id === id)!;

  // ----- muscles par segment -----
  const best = new Map<MuscleGroupId, { center: V; area: number }>();
  const musclesOf = (g: SegGeo) => {
    const out: { d: string; t: 'p' | 's'; key: string }[] = [];
    for (const def of MUSCLE_DEFS) {
      if (def.kind !== g.seg.kind) continue;
      const t = tint(def.m);
      if (!t) continue;
      let psi: number;
      if (def.psi === 'inner') {
        // côté intérieur de la cuisse : vers l'axe du corps
        const inner: V3 = [0, 0, -Math.sign(g.seg.side || 1)];
        const lat = norm3(cross3(norm3(sub3(g.seg.b, g.seg.a)), g.seg.front));
        psi = Math.atan2(dot3(inner, lat), dot3(inner, g.seg.front));
      } else psi = def.psi;
      const band = muscleBand(g, def.t[0], def.t[1], psi, def.span);
      if (!band) continue;
      out.push({ d: band.path, t, key: `${def.m}-${psi.toFixed(2)}` });
      const prev = best.get(def.m);
      // l'étiquette se place sur la zone la plus visible (côté proche de préférence)
      const score = band.area * (1 + 0.4 * Math.sign(g.depth));
      if (!prev || score > prev.area) best.set(def.m, { center: band.center, area: score });
    }
    return out;
  };

  // ----- éléments par profondeur -----
  type Item = { depth: number; order: number; el: ReactElement };
  const items: Item[] = [];
  const maxDepth = Math.max(...geos.map((g) => g.depth), depthOf(cam, body.head));
  // ombrage selon l'éloignement par rapport à la partie la plus proche de la caméra
  const shadeFor = (depth: number) => Math.max(0, Math.min(0.4, (maxDepth - depth - 14) / 44));

  const limbGroup = (ids: string[], extra: string[], key: string, order: number) => {
    const gs = ids.map(geo);
    const depth = gs.reduce((a, g) => a + g.depth, 0) / gs.length;
    const shade = shadeFor(depth);
    const muscles = gs.flatMap(musclesOf);
    const shapes = [...gs.map((g) => g.path), ...extra];
    items.push({
      depth,
      order,
      el: (
        <g key={key}>
          {shapes.map((d, i) => (
            <path key={`o${i}`} d={d} fill={OUT} stroke={OUT} strokeWidth={2.6} strokeLinejoin="round" />
          ))}
          {shapes.map((d, i) => (
            <path key={`f${i}`} d={d} fill={`url(#sk-${uid})`} />
          ))}
          {muscles.map((m) => (
            <g key={m.key}>
              <path d={m.d} fill={m.t === 'p' ? `url(#mp-${uid})` : `url(#ms-${uid})`} />
              <path d={m.d} fill={`url(#fib-${uid})`} opacity={0.3} />
            </g>
          ))}
          {shade > 0.01 && shapes.map((d, i) => <path key={`s${i}`} d={d} fill="#000" opacity={shade} />)}
        </g>
      ),
    });
  };

  // mains et pieds (formes simples orientées)
  const handPath = (h: Body3['hands'][number]) => {
    const w = proj(cam, h.wrist);
    const e = proj(cam, h.end ?? h.elbow);
    let dx = h.end ? e[0] - w[0] : w[0] - e[0];
    let dy = h.end ? e[1] - w[1] : w[1] - e[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const n: V = [-dy, dx];
    const P = (a: number, b: number): V => [w[0] + dx * a + n[0] * b, w[1] + dy * a + n[1] * b];
    return anim.weight
      ? smooth([P(-0.5, 3.4), P(2.5, 4.4), P(5.5, 3.4), P(6, -1), P(4, -3.8), P(0, -3.2)])
      : smooth([P(-0.5, 3.1), P(4, 3.7), P(8.5, 2.5), P(9.5, 0), P(8.5, -2.7), P(4, -3.5), P(-0.5, -2.9)]);
  };
  const footPath = (f: Body3['feet'][number]) => {
    const dir3 = norm3(sub3(f.toe, f.ankle));
    const heel3: V3 = [f.ankle[0] - dir3[0] * 4.5, f.ankle[1] - dir3[1] * 4.5, f.ankle[2] - dir3[2] * 4.5];
    const toe3: V3 = [f.ankle[0] + dir3[0] * 14, f.ankle[1] + dir3[1] * 14, f.ankle[2] + dir3[2] * 14];
    const H = proj(cam, heel3);
    const T = proj(cam, toe3);
    let dx = T[0] - H[0];
    let dy = T[1] - H[1];
    let l = Math.hypot(dx, dy);
    if (l < 7) {
      // pied vu de face : forme ovale
      const c: V = [(H[0] + T[0]) / 2, (H[1] + T[1]) / 2 - 1];
      return smooth([0, 1, 2, 3, 4, 5, 6, 7].map((i) => [c[0] + Math.cos((i * Math.PI) / 4) * 4.4, c[1] + Math.sin((i * Math.PI) / 4) * 3.2] as V));
    }
    dx /= l;
    dy /= l;
    l = Math.max(l, 8);
    let n: V = [-dy, dx];
    if (n[1] < 0) n = [-n[0], -n[1]]; // dessus du pied vers le haut
    const P = (a: number, b: number): V => [H[0] + dx * l * a + n[0] * b, H[1] + dy * l * a + n[1] * b];
    return smooth([P(0, -2.4), P(0.02, 2.6), P(0.3, 4.6), P(0.6, 3.2), P(0.9, 1.8), P(1.0, 0), P(0.98, -2.6), P(0.5, -3)]);
  };

  // jambes (cuisse + jambe + chaussure), bras (bras + avant-bras + main)
  const legGroup = (side: 'F' | 'N', order: number) => {
    const f = body.feet[side === 'F' ? 0 : 1];
    const fp = footPath(f);
    const ids = [`thigh${side}`, `shin${side}`];
    limbGroup(ids, [], `leg${side}`, order);
    const depth = depthOf(cam, f.ankle);
    const shade = shadeFor(depth);
    items.push({
      depth: (geo(ids[1]).depth + depth) / 2 + 0.01,
      order: order + 0.5,
      el: (
        <g key={`foot${side}`}>
          <path d={fp} fill={OUT} stroke={OUT} strokeWidth={2.6} strokeLinejoin="round" />
          <path d={fp} fill="#3b3b44" />
          {shade > 0.01 && <path d={fp} fill="#000" opacity={shade} />}
        </g>
      ),
    });
  };
  const armGroup = (side: 'F' | 'N', order: number) => {
    const h = body.hands[side === 'F' ? 0 : 1];
    limbGroup([`upper${side}`, `fore${side}`], [handPath(h)], `arm${side}`, order);
  };
  legGroup('F', 1);
  legGroup('N', 1);
  armGroup('F', 3);
  armGroup('N', 3);
  limbGroup(['torso'], [], 'torso', 2);
  limbGroup(['neck'], [], 'neck', 2.1);

  // tête : forme orientée selon l'axe du cou et le regard
  {
    const hc = proj(cam, body.head);
    const nb = proj(cam, body.neckBase);
    let ux = hc[0] - nb[0];
    let uy = hc[1] - nb[1];
    const ul = Math.hypot(ux, uy) || 1;
    ux /= ul;
    uy /= ul;
    const rgt: V = [uy, -ux];
    const fp = projDir(cam, body.face);
    const side = fp[0] * rgt[0] + fp[1] * rgt[1]; // regard vers la droite de l'axe (−1 → 1)
    const toward = dot3(body.face, cam.dir); // regard vers la caméra
    const P = (u: number, r: number): V => [hc[0] + ux * u + rgt[0] * r, hc[1] + uy * u + rgt[1] * r];
    const sg = side >= 0 ? 1 : -1;
    const prof = Math.min(1, Math.abs(side) * 1.4);
    const path = smooth([
      P(-8.5, -sg * 1),
      P(-6, -sg * 6.8),
      P(1, -sg * 9.2),
      P(7.5, -sg * 7.6),
      P(11, 0),
      P(7.5, sg * (7.6 + 0.4 * prof)),
      P(3, sg * (8.8 + 0.3 * prof)),
      P(1, sg * (8.8 + 1.8 * prof)),
      P(-1.5, sg * (8.6 + 0.2 * prof)),
      P(-6, sg * (6.6 - 0.3 * prof)),
    ]);
    const depth = depthOf(cam, body.head);
    const shade = shadeFor(depth);
    const eyes: V[] = toward > 0.55 ? [P(2.6, 3.2 + side * 2), P(2.6, -3.2 + side * 2)] : toward > -0.3 ? [P(2.8, sg * 6.2 * prof)] : [];
    items.push({
      depth,
      order: 2.2,
      el: (
        <g key="head">
          <path d={path} fill={OUT} stroke={OUT} strokeWidth={2.6} strokeLinejoin="round" />
          <path d={path} fill={`url(#sk-${uid})`} />
          {Math.abs(side) > 0.35 && toward > -0.6 && <ellipse cx={X(P(0.5, -sg * 1.5))} cy={Y(P(0.5, -sg * 1.5))} rx={2} ry={2.8} fill="#a1a1aa" />}
          {eyes.map((e, i) => (
            <circle key={i} cx={X(e)} cy={Y(e)} r={1.15} fill="#27272a" />
          ))}
          {shade > 0.01 && <path d={path} fill="#000" opacity={shade} />}
        </g>
      ),
    });
  }

  // ----- charges -----
  const plate = (p: V3, key: string) => {
    const q = proj(cam, p);
    const rx = Math.max(1.6, 6 * Math.abs(cam.c));
    return <ellipse key={key} cx={X(q)} cy={Y(q)} rx={rx} ry={6} fill="#9a9aa4" stroke={OUT} strokeWidth={1} />;
  };
  const weightAt = (w: V3, key: string, depth: number) => {
    if (!anim.weight) return;
    if (anim.weight === 'db') {
      const pA: V3 = [w[0], w[1], w[2] - 7];
      const pB: V3 = [w[0], w[1], w[2] + 7];
      const [far, near] = depthOf(cam, pA) < depthOf(cam, pB) ? [pA, pB] : [pB, pA];
      const qa = proj(cam, far);
      const qb = proj(cam, near);
      items.push({
        depth: depth + 0.5,
        order: 4,
        el: (
          <g key={key}>
            {plate(far, 'a')}
            <line x1={X(qa)} y1={Y(qa)} x2={X(qb)} y2={Y(qb)} stroke="#5d5d66" strokeWidth={3} />
            {plate(near, 'b')}
          </g>
        ),
      });
    } else if (anim.weight === 'kb') {
      const q = proj(cam, w);
      items.push({
        depth: depth + 0.5,
        order: 4,
        el: (
          <g key={key}>
            <path d={`M${X(q) - 5},${Y(q) + 3} Q${X(q)},${Y(q) - 7} ${X(q) + 5},${Y(q) + 3}`} stroke="#5d5d66" strokeWidth={3} fill="none" />
            <circle cx={X(q)} cy={Y(q) + 10} r={8} fill="#9a9aa4" stroke={OUT} strokeWidth={1.2} />
          </g>
        ),
      });
    } else {
      const q = proj(cam, w);
      items.push({
        depth: depth + 0.5,
        order: 4,
        el: (
          <g key={key}>
            <rect x={X(q) - 8} y={Y(q) - 1} width={16} height={19} rx={5} fill="#52525b" stroke={OUT} strokeWidth={1.2} />
            <rect x={X(q) - 5} y={Y(q) + 9} width={10} height={6} rx={2} fill="#3f3f46" />
          </g>
        ),
      });
    }
  };
  const nearHand = body.hands[1];
  weightAt(nearHand.end ?? nearHand.wrist, 'wN', depthOf(cam, nearHand.wrist));
  if (anim.weight === 'db' && !anim.oneHand) weightAt(body.hands[0].wrist, 'wF', depthOf(cam, body.hands[0].wrist));

  if (anim.load === 'back' || anim.load === 'hips') {
    const tA = body.torsoA;
    const tB = body.torsoB;
    const f = body.torsoFront;
    const p3: V3 =
      anim.load === 'back'
        ? [tA[0] + (tB[0] - tA[0]) * 0.62 - f[0] * 16, tA[1] + (tB[1] - tA[1]) * 0.62 - f[1] * 16, tA[2] + (tB[2] - tA[2]) * 0.62]
        : [tA[0] + f[0] * 4 - (tB[0] - tA[0]) * 0.05, tA[1] + f[1] * 12, tA[2]];
    const q = proj(cam, p3);
    items.push({
      depth: depthOf(cam, p3),
      order: anim.load === 'back' ? 2.05 : 2.3,
      el:
        anim.load === 'back' ? (
          <ellipse key="load" cx={X(q)} cy={Y(q)} rx={9 + 3 * Math.abs(cam.s)} ry={12} fill="#52525b" stroke={OUT} strokeWidth={1.2} />
        ) : (
          <g key="load">
            <rect x={X(q) - 12} y={Y(q) - 5} width={24} height={9} rx={3} fill="#9a9aa4" stroke={OUT} strokeWidth={1} />
          </g>
        ),
    });
  }

  // élastique
  let bandEl: ReactElement | null = null;
  const bandStyle = { stroke: '#3fb26b', strokeWidth: 2.4, strokeLinecap: 'round' as const };
  const pt = (p: V3) => proj(cam, p);
  if (anim.band === 'knees') {
    const a = pt(body.kneeN);
    const b = pt(body.kneeF);
    bandEl = <line x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} {...bandStyle} strokeWidth={4} />;
  } else if (anim.band === 'foot') {
    const a = pt(body.wristN);
    const b = pt(body.toeN);
    bandEl = <line x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} {...bandStyle} />;
  } else if (anim.band) {
    const anchor: V3 = anim.view === 'front' ? [cam.px, anim.band[1], cam.px - anim.band[0]] : [anim.band[0], anim.band[1], 0];
    const a = pt(body.wristN);
    const b = pt(anchor);
    bandEl = <line x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} {...bandStyle} />;
  }
  if (bandEl) items.push({ depth: 100, order: 9, el: <g key="band">{bandEl}</g> });

  items.sort((a, b) => a.depth - b.depth || a.order - b.order);

  // ----- matériel (en 3D simple) -----
  const P3 = (x: number, y: number, z: number) => proj(cam, [x, y, z]);
  const poly = (pts: V[]) => pts.map((p) => `${X(p).toFixed(1)},${Y(p).toFixed(1)}`).join(' ');
  const props = (anim.props ?? []).map((pr, i) => {
    switch (pr.kind) {
      case 'box': {
        const y0 = pr.y ?? 0;
        const top = y0 + pr.h;
        const zd = 18;
        if (pr.h < 15)
          return <polygon key={i} points={poly([P3(pr.x, top, -zd), P3(pr.x + pr.w, top, -zd), P3(pr.x + pr.w, top, zd), P3(pr.x, top, zd)])} fill="#3f3f46" stroke="#18181b" />;
        const legs: [number, number][] = [
          [pr.x + 4, -zd + 4],
          [pr.x + pr.w - 4, -zd + 4],
          [pr.x + 4, zd - 4],
          [pr.x + pr.w - 4, zd - 4],
        ];
        return (
          <g key={i}>
            {legs.map(([x, z], k) => {
              const a = P3(x, y0, z);
              const b = P3(x, top, z);
              return <line key={k} x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} stroke="#2a2a31" strokeWidth={4.5} strokeLinecap="round" />;
            })}
            <polygon points={poly([P3(pr.x, top, -zd), P3(pr.x + pr.w, top, -zd), P3(pr.x + pr.w, top, zd), P3(pr.x, top, zd)])} fill="#3a3a42" stroke="#18181b" strokeWidth={1} />
            <polygon points={poly([P3(pr.x, top - 6, zd), P3(pr.x + pr.w, top - 6, zd), P3(pr.x + pr.w, top, zd), P3(pr.x, top, zd)])} fill="#2c2c33" stroke="#18181b" strokeWidth={1} />
          </g>
        );
      }
      case 'table': {
        const zd = 40;
        const legs: [number, number][] = [
          [pr.x + 4, -zd + 4],
          [pr.x + pr.w - 4, -zd + 4],
          [pr.x + 4, zd - 4],
          [pr.x + pr.w - 4, zd - 4],
        ];
        return (
          <g key={i}>
            {legs.map(([x, z], k) => {
              const a = P3(x, 0, z);
              const b = P3(x, pr.h, z);
              return <line key={k} x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} stroke="#2a2a31" strokeWidth={4} strokeLinecap="round" />;
            })}
            <polygon points={poly([P3(pr.x - 4, pr.h, -zd), P3(pr.x + pr.w + 4, pr.h, -zd), P3(pr.x + pr.w + 4, pr.h, zd), P3(pr.x - 4, pr.h, zd)])} fill="#4a3a2c" stroke="#1c1612" strokeWidth={1.2} />
          </g>
        );
      }
      case 'bar': {
        const a = P3(pr.x, pr.y, -60);
        const b = P3(pr.x, pr.y, 60);
        return (
          <g key={i}>
            <circle cx={X(a)} cy={Y(a)} r={3.2} fill="#71717a" />
            <line x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} stroke="#71717a" strokeWidth={5} strokeLinecap="round" />
            <line x1={X(a)} y1={Y(a) - 1} x2={X(b)} y2={Y(b) - 1} stroke="#d4d4d8" strokeWidth={1.2} strokeLinecap="round" />
          </g>
        );
      }
      case 'wall': {
        // mur perpendiculaire à l'axe avant : vu de côté c'est un aplat, de face il est derrière ou devant
        const behind = pr.side === 'left' ? cam.s < 0 : cam.s > 0;
        if (Math.abs(cam.c) < 0.35) return behind ? null : <rect key={i} x={vb.x} y={vb.y} width={vb.w} height={FLOOR - vb.y} fill="#17171c" opacity={0.6} />;
        const edge = P3(pr.x, 0, 0);
        const dirRight = (pr.side === 'left' ? -1 : 1) * Math.sign(cam.c);
        const x0 = dirRight > 0 ? X(edge) : vb.x - 50;
        const x1 = dirRight > 0 ? vb.x + vb.w + 50 : X(edge);
        return (
          <g key={i}>
            <rect x={x0} y={vb.y - 50} width={Math.max(0, x1 - x0)} height={FLOOR - vb.y + 50} fill="#1a1a1f" />
            <rect x={X(edge) - 1.5} y={vb.y - 50} width={3} height={FLOOR - vb.y + 50} fill="#26262c" />
          </g>
        );
      }
      case 'post': {
        const a = P3(pr.x, 0, -24);
        const b = P3(pr.x, pr.h, -24);
        return <line key={i} x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} stroke="#4a3a2c" strokeWidth={7} />;
      }
    }
  });

  // ombre au sol
  const pts2 = body.segs.flatMap((s) => [proj(cam, s.a), proj(cam, s.b)]);
  const minX = Math.min(...pts2.map((p) => p[0]));
  const maxX = Math.max(...pts2.map((p) => p[0]));

  // étiquettes : positions dans le cadre (0-1)
  const labels: MuscleLabel[] = [...best.entries()].map(([m, v]) => ({
    m,
    tint: tint(m)!,
    x: (X(v.center) - vb.x) / vb.w,
    y: (Y(v.center) - vb.y) / vb.h,
  }));

  const svg = (
    <svg viewBox={`${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}`} width="100%" style={{ display: 'block', aspectRatio: `${vb.w} / ${vb.h}` }} role="img" aria-label="Démonstration du mouvement">
      <defs>
        <radialGradient id={`bg-${uid}`} cx="50%" cy="35%" r="75%">
          <stop offset="0%" stopColor="#1d1d22" />
          <stop offset="100%" stopColor="#0c0c0e" />
        </radialGradient>
        <linearGradient id={`sk-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f1f1f3" />
          <stop offset="100%" stopColor="#b9b9c1" />
        </linearGradient>
        <linearGradient id={`mp-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff8a5c" />
          <stop offset="100%" stopColor="#e2401f" />
        </linearGradient>
        <linearGradient id={`ms-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffc29a" />
          <stop offset="100%" stopColor="#f0905c" />
        </linearGradient>
        <pattern id={`fib-${uid}`} width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(70)">
          <line x1="0" y1="0" x2="0" y2="2.6" stroke="#7a1d08" strokeWidth="0.7" />
        </pattern>
      </defs>
      <rect x={vb.x - 50} y={vb.y - 50} width={vb.w + 100} height={vb.h + 100} fill={`url(#bg-${uid})`} />
      {props}
      <rect x={vb.x - 50} y={FLOOR + 1} width={vb.w + 100} height={200} fill="#141418" />
      <line x1={vb.x - 50} y1={FLOOR + 1} x2={vb.x + vb.w + 50} y2={FLOOR + 1} stroke="#34343b" strokeWidth={1.5} />
      {!small && <ellipse cx={(minX + maxX) / 2} cy={FLOOR + 3} rx={Math.max(26, (maxX - minX) / 2 + 8)} ry={3.5} fill="#000" opacity={0.45} />}
      {items.map((it) => it.el)}
    </svg>
  );
  return { svg, labels, vb };
}

export function Figure({ anim, pose, primary, secondary, small, yaw }: { anim: Anim; pose: Pose; primary?: MuscleGroupId[]; secondary?: MuscleGroupId[]; small?: boolean; yaw?: number }) {
  const uid = useId().replace(/:/g, '');
  return buildFigure({ anim, pose, yaw: yaw ?? defaultYaw(anim), primary, secondary, small, uid }).svg;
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

export const MUSCLE_NAMES: Record<MuscleGroupId, string> = {
  chest: 'Pectoraux',
  shoulders: 'Épaules',
  traps: 'Trapèzes',
  lats: 'Dorsaux',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Avant-bras',
  abs: 'Abdominaux',
  obliques: 'Obliques',
  lower_back: 'Lombaires',
  glutes: 'Fessiers',
  quads: 'Quadriceps',
  hamstrings: 'Ischio-jambiers',
  adductors: 'Adducteurs',
  calves: 'Mollets',
};

/** Étiquettes réparties à gauche et à droite, sans chevauchement. */
export type Placed = MuscleLabel & { side: 'l' | 'r' | 't'; ly: number; lx: number };
export function layoutLabels(labels: MuscleLabel[], top: boolean): Placed[] {
  const out: Placed[] = [];
  if (top) {
    // rangée(s) au-dessus du corps, espacées horizontalement
    const list = [...labels].sort((a, b) => a.x - b.x);
    const gap = 0.25;
    const xs = list.map((l) => Math.min(0.86, Math.max(0.14, l.x)));
    for (let i = 1; i < xs.length; i++) xs[i] = Math.max(xs[i], xs[i - 1] + gap);
    const over = xs.length ? xs[xs.length - 1] - 0.86 : 0;
    if (over > 0) for (let i = 0; i < xs.length; i++) xs[i] -= over;
    list.forEach((l, i) => out.push({ ...l, side: 't', lx: Math.max(0.12, xs[i]), ly: i % 2 && list.length > 3 ? 0.25 : 0.16 }));
    return out;
  }
  for (const side of ['l', 'r'] as const) {
    const list = labels.filter((l) => (side === 'l' ? l.x < 0.5 : l.x >= 0.5)).sort((a, b) => a.y - b.y);
    const gap = 0.13;
    const ys = list.map((l) => Math.min(0.92, Math.max(0.08, l.y)));
    for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + gap);
    const over = ys.length ? ys[ys.length - 1] - 0.92 : 0;
    if (over > 0) for (let i = 0; i < ys.length; i++) ys[i] = Math.max(0.08, ys[i] - over);
    list.forEach((l, i) => out.push({ ...l, side, ly: ys[i], lx: side === 'l' ? 0.21 : 0.79 }));
  }
  return out;
}

const LABEL_MARGIN = 0.32;
const LABEL_MARGIN_TOP = 0.3;

/** Animation complète : lecture, ralenti, rotation 3D, étiquettes des muscles et bande d'images. */
export function ExerciseAnimation({ anim, primary, secondary, roles }: { anim: Anim; primary?: MuscleGroupId[]; secondary?: MuscleGroupId[]; roles?: Partial<Record<MuscleGroupId, string>> }) {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const uid = useId().replace(/:/g, '');
  const [playing, setPlaying] = useState(!reduce);
  const [speed, setSpeed] = useState(1);
  const [time, setTime] = useState(0);
  const [yaw, setYaw] = useState(defaultYaw(anim));
  const [target, setTarget] = useState<number | null>(null);
  const [spin, setSpin] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [selected, setSelected] = useState<MuscleGroupId | null>(null);
  const drag = useRef<{ x: number; yaw: number } | null>(null);
  const last = useRef<number | null>(null);
  const total = cycleLength(anim);
  const film = useMemo(() => filmstripTimes(anim), [anim]);

  useEffect(() => {
    if (!playing && target === null && !spin) {
      last.current = null;
      return;
    }
    let raf = 0;
    const tick = (now: number) => {
      const dt = last.current !== null ? (now - last.current) / 1000 : 0;
      last.current = now;
      if (playing) setTime((t) => (t + dt * speed) % total);
      if (spin) setYaw((y) => (y + dt * 40) % 360);
      else if (target !== null)
        setYaw((y) => {
          let d = target - y;
          d = ((d + 540) % 360) - 180;
          if (Math.abs(d) < 0.5) {
            setTarget(null);
            return target;
          }
          return y + d * Math.min(1, dt * 7);
        });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, total, target, spin]);

  const { pose, label, index } = poseAt(anim, time);
  const yawN = ((yaw % 360) + 360) % 360;
  const top = labelsOnTop(anim);
  const margin = showLabels && (primary?.length || secondary?.length) ? (top ? LABEL_MARGIN_TOP : LABEL_MARGIN) : 0;
  const built = buildFigure({ anim, pose, yaw: yawN, primary, secondary, uid, margin });
  const placed = showLabels ? layoutLabels(built.labels, top) : [];
  const views: [string, number][] = [
    ['Côté', 0],
    ['3/4', anim.view === 'front' ? 45 : 35],
    ['Face', 90],
    ['Dos', 270],
  ];

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div
        style={{ background: '#101013', borderRadius: 16, overflow: 'hidden', position: 'relative', touchAction: 'pan-y', cursor: 'grab' }}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, yaw };
          setTarget(null);
          setSpin(false);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          setYaw(drag.current.yaw + (e.clientX - drag.current.x) * 0.7);
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerLeave={() => (drag.current = null)}
      >
        {built.svg}
        {placed.length > 0 && (
          <>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
              {placed.map((l) => (
                <line
                  key={l.m}
                  x1={l.x * 100}
                  y1={l.y * 100}
                  x2={l.lx * 100}
                  y2={l.side === 't' ? l.ly * 100 + 4 : l.ly * 100}
                  stroke={l.tint === 'p' ? '#ff7a4d' : '#ffb488'}
                  strokeWidth={1.2}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            {placed.map((l) => (
              <span key={`d${l.m}`} style={{ position: 'absolute', left: `${l.x * 100}%`, top: `${l.y * 100}%`, width: 7, height: 7, marginLeft: -3.5, marginTop: -3.5, borderRadius: 4, background: '#fff', border: `2px solid ${l.tint === 'p' ? '#ff5a36' : '#ff9f6b'}`, pointerEvents: 'none' }} />
            ))}
            {placed.map((l) => (
              <button
                key={`b${l.m}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setSelected(selected === l.m ? null : l.m)}
                style={{
                  position: 'absolute',
                  top: `${l.ly * 100}%`,
                  ...(l.side === 't' ? { left: `${l.lx * 100}%`, transform: 'translate(-50%, -50%)', maxWidth: '24%' } : { [l.side === 'l' ? 'left' : 'right']: 4, transform: 'translateY(-50%)', maxWidth: '21%' }),
                  padding: '3px 7px',
                  borderRadius: 8,
                  fontSize: 11,
                  fontWeight: 700,
                  lineHeight: 1.15,
                  textAlign: l.side === 'l' ? 'left' : l.side === 'r' ? 'right' : 'center',
                  background: l.tint === 'p' ? '#ff5a36' : 'rgba(255,159,107,0.22)',
                  color: l.tint === 'p' ? '#fff' : '#ffc9a6',
                  border: selected === l.m ? '1.5px solid #fff' : '1.5px solid transparent',
                  whiteSpace: 'normal',
                }}
              >
                {MUSCLE_NAMES[l.m]}
              </button>
            ))}
          </>
        )}
        <div style={{ position: 'absolute', left: 10, top: 8, right: 10, pointerEvents: 'none' }} className="row-between">
          <span className="tag accent" style={{ maxWidth: '62%' }}>
            {label}
          </span>
          <span className="tiny faint">{viewName(yawN)}</span>
        </div>
      </div>

      {selected && (
        <div className="card tight small">
          <b>{MUSCLE_NAMES[selected]}</b> {primary?.includes(selected) ? '· muscle principal' : '· muscle secondaire'}
          {roles?.[selected] && <div className="muted">{roles[selected]}</div>}
        </div>
      )}

      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {views.map(([n, y]) => (
          <button
            key={n}
            className={`btn sm ${Math.abs((((yawN - y) % 360) + 540) % 360 - 180) < 8 && !spin ? 'primary' : ''}`}
            onClick={() => {
              setSpin(false);
              setTarget(y);
            }}
          >
            {n}
          </button>
        ))}
        <button className={`btn sm ${spin ? 'primary' : ''}`} onClick={() => setSpin(!spin)}>
          360°
        </button>
        <button className={`btn sm ${showLabels ? 'primary' : ''}`} onClick={() => setShowLabels(!showLabels)}>
          Muscles
        </button>
      </div>
      <div className="tiny faint" style={{ marginTop: -2 }}>
        Fais glisser l’image pour tourner autour du mannequin · touche un muscle pour savoir à quoi il sert.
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
            <Figure anim={anim} pose={poseAt(anim, f.time).pose} primary={primary} secondary={secondary} small yaw={yawN} />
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
