import type { Anim, Pose } from './engine';
import type { MuscleGroupId } from '../types/models';
import { L } from './engine';

/**
 * Bibliothèque d'animations : une animation par famille de mouvements, déclinée par exercice.
 * Le tempo suit les consignes de l'app : descente contrôlée (2-3 s), courte pause, remontée dynamique.
 */

type V = [number, number];
const deg = (r: number) => (r * 180) / Math.PI;
const P = (base: Pose, over: Partial<Pose>): Pose => ({ ...base, ...over });

const DOWN_UP = (down: string, up: string, d = 2.2, u = 1.1): Anim['tl'] => [
  [0, 0, 0.5, 'Départ'],
  [0, 1, d, down],
  [1, 1, 0.4, 'Pause'],
  [1, 0, u, up],
];
const UP_DOWN = (up: string, down: string, u = 1.1, d = 2.2): Anim['tl'] => [
  [0, 0, 0.5, 'Départ'],
  [0, 1, u, up],
  [1, 1, 0.5, 'Contraction'],
  [1, 0, d, down],
];
const HOLD = (label = 'Position tenue — respire calmement'): Anim['tl'] => [
  [0, 1, 1.6, label],
  [1, 0, 1.6, label],
];

// ---------- Postures de base ----------

const HIP_STAND = 94;
const STAND: Pose = { root: 'hip', at: [160, HIP_STAND], torso: 90, legIK: [161, 7], upper: -92, fore: -90, foot: 0 };
const FRONT_STAND: Pose = { root: 'hip', at: [160, HIP_STAND], torso: 90, thigh: -92, shin: -90, upper: -96, fore: -92 };
/** quadrupédie : mains sous les épaules, genoux sous les hanches */
const QUAD: Pose = { root: 'hip', at: [128, 55], torso: 0, thigh: -90, shin: 180, foot: 180, upper: -90, fore: -90, head: 0 };
/** allongé sur le dos, tête à gauche, genoux pliés */
const SUPINE: Pose = { root: 'hip', at: [152, 10], torso: 180, head: 180, legIK: [194, 7], upper: -2, fore: 0, foot: 10 };
/** allongé sur le ventre, tête à gauche */
const PRONE: Pose = { root: 'hip', at: [160, 11], torso: 180, head: 175, thigh: 0, shin: 0, foot: -70, upper: 180, fore: 180 };

/** Ligne du corps gainée depuis un point d'appui (chevilles ou genoux) jusqu'aux épaules à une hauteur donnée. */
function bodyLine(root: 'ankle' | 'knee', at: V, shoulderY: number): { pose: Pose; shoulder: V } {
  const len = root === 'ankle' ? L.shin + L.thigh + L.torso : L.thigh + L.torso;
  const phi = deg(Math.asin(Math.max(-1, Math.min(1, (shoulderY - at[1]) / len))));
  const shoulder: V = [at[0] + len * Math.cos((phi * Math.PI) / 180), shoulderY];
  const pose: Pose =
    root === 'ankle'
      ? { root, at, torso: phi, thigh: phi + 180, shin: phi + 180, foot: 205, head: phi }
      : { root, at, torso: phi, thigh: phi + 180, shin: 165, foot: 150, head: phi };
  return { pose, shoulder };
}

// ---------- Pompes ----------

function pushup(o: { handY?: number; ankle?: V; knee?: boolean; topClear?: number; bottomClear?: number; props?: Anim['props']; hands?: Anim['hands']; note?: string; load?: Anim['load'] } = {}): Anim {
  const handY = o.handY ?? 2;
  const root = o.knee ? 'knee' : 'ankle';
  const at: V = o.ankle ?? (o.knee ? [104, 5] : [64, 7]);
  const armLen = L.upper + L.fore;
  const top = bodyLine(root, at, handY + armLen - 1 - (o.topClear ?? 0));
  const bottom = bodyLine(root, at, handY + (o.bottomClear ?? 14));
  const handX = top.shoulder[0] + 4;
  const arm = { armIK: [handX, handY] as V, elbowBend: -1 };
  return {
    keys: [P(top.pose, arm), P(bottom.pose, arm)],
    tl: DOWN_UP('Descente (2-3 s) — inspire', 'Remontée — expire'),
    props: o.props,
    hands: o.hands ?? 'shoulder',
    note: o.note,
    load: o.load,
  };
}

const PUSHUP = pushup();

// ---------- Squats / fentes ----------

function squat(o: { depth?: number; back?: number; torso?: number; arms?: 'forward' | 'goblet' | 'hang'; props?: Anim['props']; heel?: boolean } = {}): Anim {
  const footX = 166;
  const ankleY = o.heel ? 13 : 7;
  const armsTop = o.arms === 'goblet' ? { upper: -55, fore: 105 } : o.arms === 'hang' ? { upper: -92, fore: -90 } : { upper: -88, fore: -88 };
  const armsBottom = o.arms === 'goblet' ? { upper: -40, fore: 110 } : o.arms === 'hang' ? { upper: -92, fore: -90 } : { upper: 0, fore: 0 };
  const foot = o.heel ? -20 : 0;
  return {
    keys: [
      P(STAND, { at: [footX - 4, HIP_STAND], legIK: [footX, ankleY], foot, ...armsTop }),
      P(STAND, { at: [footX - (o.back ?? 30), o.depth ?? 48], torso: o.torso ?? 58, head: (o.torso ?? 58) + 15, legIK: [footX, ankleY], foot, ...armsBottom }),
    ],
    tl: DOWN_UP('Descente (2-3 s) — inspire', 'Remontée — expire'),
    props: o.props,
  };
}

function lunge(o: { rearFoot?: V; rearOnBox?: boolean; props?: Anim['props']; arms?: Partial<Pose> } = {}): Anim {
  const front: V = [196, 7];
  const rear: V = o.rearFoot ?? [116, 13];
  const base: Partial<Pose> = { legIK: front, legIK2: rear, foot: 0, foot2: o.rearOnBox ? 175 : -55, kneeBend2: 1, upper: -92, fore: -90, ...o.arms };
  return {
    keys: [P(STAND, { ...base, at: [158, 90] }), P(STAND, { ...base, at: [156, o.rearOnBox ? 56 : 52] })],
    tl: DOWN_UP('Descente (2-3 s) — inspire', 'Remontée — expire'),
    props: o.props,
  };
}

// ---------- Charnière de hanche ----------

function hinge(o: { singleLeg?: boolean; deep?: boolean; weight?: Anim['weight'] } = {}): Anim {
  const legs = o.singleLeg ? { thigh2: -90, shin2: -90, foot2: 0 } : {};
  const legsDown = o.singleLeg ? { thigh2: 198, shin2: 195, foot2: 110 } : {};
  return {
    keys: [
      P(STAND, { at: [158, HIP_STAND], legIK: [163, 7], ...legs }),
      P(STAND, { at: [o.deep ? 138 : 142, o.deep ? 66 : 84], torso: o.singleLeg ? 15 : o.deep ? 35 : 22, head: o.deep ? 40 : 28, legIK: [163, 7], ...legsDown }),
    ],
    tl: DOWN_UP('Hanches vers l’arrière (2-3 s) — inspire', 'Remontée en poussant les hanches — expire', 2.4, 1.2),
    weight: o.weight,
  };
}

// ---------- Rowing / tirages ----------

function bentRow(weight: Anim['weight'], support = false): Anim {
  const base: Partial<Pose> = { at: [142, 84], torso: 25, head: 35, legIK: [164, 7] };
  const far = support ? { armIK2: [205, 45] as V } : {};
  return {
    keys: [P(STAND, { ...base, upper: -90, fore: -90, ...far }), P(STAND, { ...base, upper: -125, fore: -88, ...far })],
    tl: UP_DOWN('Tirage, coude vers la hanche — expire', 'Descente contrôlée — inspire'),
    weight,
    oneHand: support,
    props: support ? [{ kind: 'box', x: 188, w: 46, h: 45 }] : undefined,
  };
}

function pullup(o: { chin?: boolean; negative?: boolean; band?: boolean; weightPack?: boolean } = {}): Anim {
  const bar: V = [162, 216];
  const base: Partial<Pose> = { root: 'shoulder', torso: 93, legIK: undefined, thigh: -100, shin: -112, foot: -40, armIK: [bar[0], bar[1] - 2], elbowBend: 1 };
  const low = P(STAND, { ...base, at: [161, 162] });
  const high = P(STAND, { ...base, at: [156, 200], torso: 98, head: 95 });
  return {
    keys: [low, high],
    tl: o.negative
      ? [
          [1, 1, 0.6, 'Départ en haut (saute ou monte sur une chaise)'],
          [1, 0, 4, 'Descente très lente (4-5 s) — inspire'],
          [0, 0, 0.5, 'Bras tendus'],
          [0, 1, 0.8, 'Remise en haut'],
        ]
      : UP_DOWN('Montée, poitrine vers la barre — expire', 'Descente contrôlée — inspire', 1.2, 2.2),
    props: [{ kind: 'bar', x: bar[0], y: bar[1] }],
    load: o.weightPack ? 'back' : undefined,
    band: o.band ? [bar[0], bar[1]] : undefined,
    note: o.chin ? 'Paumes vers toi, mains à largeur d’épaules.' : 'Paumes vers l’avant, mains un peu plus larges que les épaules.',
  };
}

// ---------- Dips ----------

function dip(): Anim {
  const hand: V = [136, 47];
  const base: Partial<Pose> = { root: 'shoulder', legIK: [222, 7], armIK: hand, elbowBend: -1, kneeBend: 1, foot: 0 };
  return {
    keys: [P(STAND, { ...base, at: [142, 101], torso: 92, head: 88 }), P(STAND, { ...base, at: [146, 72], torso: 95, head: 88 })],
    tl: DOWN_UP('Descente, coudes vers l’arrière — inspire', 'Poussée — expire'),
    props: [{ kind: 'box', x: 92, w: 46, h: 45 }],
  };
}

// ---------- Allongé : pont, abdos ----------

function bridge(o: { single?: boolean; feetOnBox?: boolean; thrust?: boolean; slide?: boolean; load?: Anim['load']; band?: Anim['band'] } = {}): Anim {
  if (o.thrust) {
    const s: V = [108, 44];
    const legs: Partial<Pose> = o.single ? { thigh2: 70, shin2: 20, foot2: 20 } : {};
    const legsUp: Partial<Pose> = o.single ? { thigh2: 20, shin2: 15, foot2: 15 } : {};
    return {
      keys: [
        { root: 'shoulder', at: s, torso: 146, head: 120, legIK: [196, 7], upper: -40, fore: 0, foot: 0, ...legs },
        { root: 'shoulder', at: s, torso: 182, head: 150, legIK: [196, 7], upper: -40, fore: 0, foot: 0, ...legsUp },
      ],
      tl: UP_DOWN('Poussée des hanches — expire', 'Descente contrôlée — inspire'),
      props: [{ kind: 'box', x: 60, w: 52, h: 40 }],
      load: o.load,
    };
  }
  const s: V = [100, 12];
  const feet: V = o.feetOnBox ? [206, 52] : o.slide ? [230, 7] : [192, 7];
  const legs: Partial<Pose> = o.single ? { thigh2: 55, shin2: 30, foot2: 30 } : {};
  const legsUp: Partial<Pose> = o.single ? { thigh2: 34, shin2: 30, foot2: 30 } : {};
  const up = o.feetOnBox ? 222 : o.slide ? 205 : 214;
  return {
    keys: [
      { root: 'shoulder', at: s, torso: 180, head: 180, legIK: feet, upper: -2, fore: 0, foot: o.feetOnBox ? 60 : 10, ...legs },
      { root: 'shoulder', at: s, torso: up, head: 180, legIK: o.slide ? [196, 7] : feet, upper: -2, fore: 0, foot: o.feetOnBox ? 60 : 10, ...legsUp },
    ],
    tl: o.slide
      ? [
          [0, 0, 0.5, 'Départ : pont, jambes tendues'],
          [0, 1, 1.4, 'Ramène les talons — expire'],
          [1, 1, 0.4, 'Contraction'],
          [1, 0, 2.2, 'Allonge lentement — inspire'],
        ]
      : UP_DOWN('Monte les hanches — expire', 'Descente contrôlée — inspire'),
    props: o.feetOnBox ? [{ kind: 'box', x: 186, w: 46, h: 45 }] : undefined,
    load: o.load,
    band: o.band,
  };
}

const PLANK_FOREARM = (() => {
  const b = bodyLine('ankle', [64, 7], 33);
  return P(b.pose, { upper: -90, fore: 0 });
})();
/** même planche haute, mais ancrée aux épaules : les jambes peuvent bouger sans déplacer le buste */
const PLANK_HIGH_S: Pose = (() => {
  const b = bodyLine('ankle', [64, 7], 58);
  return P(b.pose, { root: 'shoulder', at: b.shoulder, armIK: [b.shoulder[0] + 2, 2] as V, elbowBend: -1 });
})();

// ---------- Bibliothèque ----------

export const ANIMATIONS: Record<string, Anim> = {
  // ===== Pompes =====
  pushup: PUSHUP,
  wide_pushup: { ...PUSHUP, hands: 'wide', note: 'Coudes plus ouverts : davantage de pectoraux, amplitude plus courte.' },
  close_pushup: { ...PUSHUP, hands: 'narrow', note: 'Coudes collés au corps : pendant la descente, ils glissent le long des côtes vers l’arrière.' },
  diamond_pushup: { ...PUSHUP, hands: 'diamond', note: 'Mains en losange sous la poitrine, coudes serrés vers l’arrière.' },
  archer_pushup: { ...PUSHUP, hands: 'archer', note: 'Descends vers la main pliée ; le bras tendu sur le côté ne fait que soutenir.' },
  backpack_pushup: { ...PUSHUP, load: 'back' },
  knee_pushup: pushup({ knee: true, note: 'Genoux au sol, mais corps aligné des genoux à la tête.' }),
  incline_pushup: pushup({ handY: 47, props: [{ kind: 'box', x: 170, w: 50, h: 45 }] }),
  wall_pushup: (() => {
    const at: V = [118, 7];
    const len = L.shin + L.thigh + L.torso;
    const mk = (a: number): Pose => ({ root: 'ankle', at, torso: a, thigh: a + 180, shin: a + 180, foot: 0, head: a, armIK: [230, 137], elbowBend: -1 });
    void len;
    return { keys: [mk(70), mk(60)], tl: DOWN_UP('Poitrine vers le mur — inspire', 'Repousse le mur — expire'), props: [{ kind: 'wall', x: 232 }] };
  })(),
  decline_pushup: pushup({ ankle: [52, 52], handY: 2, bottomClear: 24, props: [{ kind: 'box', x: 28, w: 46, h: 45 }] }),

  // ===== Développés =====
  db_floor_press: {
    keys: [P(SUPINE, { upper: 90, fore: 90 }), P(SUPINE, { upper: -12, fore: 88 })],
    tl: DOWN_UP('Descente jusqu’aux coudes au sol — inspire', 'Poussée — expire'),
    weight: 'db',
  },
  db_bench_press: {
    keys: [P(SUPINE, { at: [152, 52], legIK: [205, 7], upper: 90, fore: 90 }), P(SUPINE, { at: [152, 52], legIK: [205, 7], upper: -40, fore: 85 })],
    tl: DOWN_UP('Descente contrôlée — inspire', 'Poussée — expire'),
    weight: 'db',
    props: [{ kind: 'box', x: 70, w: 110, h: 42 }],
  },
  db_fly: {
    view: 'front',
    keys: [P(FRONT_STAND, { upper: 82, fore: 88 }), P(FRONT_STAND, { upper: 8, fore: 18 })],
    tl: DOWN_UP('Ouverture, coudes légèrement fléchis — inspire', 'Rapproche les bras en arc — expire'),
    weight: 'db',
    note: 'Vue de dessus, allongé sur le dos : les bras s’ouvrent en arc de cercle, coudes légèrement fléchis.',
  },
  band_chest_press: {
    keys: [P(STAND, { upper: 195, fore: 5 }), P(STAND, { upper: 2, fore: 2 })],
    tl: UP_DOWN('Pousse devant toi — expire', 'Retour contrôlé — inspire'),
    band: [40, 140],
  },

  // ===== Tirages =====
  db_row: bentRow('db', true),
  kb_row: bentRow('kb'),
  backpack_row: bentRow('pack'),
  band_row: { keys: [P(STAND, { upper: 0, fore: 0 }), P(STAND, { upper: 205, fore: 0 })], tl: UP_DOWN('Tire, omoplates serrées — expire', 'Retour contrôlé — inspire'), band: [300, 134] },
  towel_row_iso: {
    keys: [
      { root: 'hip', at: [130, 10], torso: 96, thigh: 0, shin: 0, foot: 70, upper: 215, fore: 2 },
      { root: 'hip', at: [130, 10], torso: 98, thigh: 0, shin: 0, foot: 70, upper: 218, fore: 2 },
    ],
    tl: HOLD('Tire fort sur la serviette — respire'),
    band: 'foot',
    note: 'Serviette autour des pieds : tire comme pour un rowing, sans bouger, 20 à 40 s.',
  },
  table_row: (() => {
    const at: V = [58, 7];
    const lo = bodyLine('ankle', at, 20);
    const hi = bodyLine('ankle', at, 60);
    const grip = { armIK: [lo.shoulder[0], 74] as V, elbowBend: 1 };
    return { keys: [P(lo.pose, grip), P(hi.pose, grip)], tl: UP_DOWN('Poitrine vers le bord — expire', 'Descente contrôlée — inspire'), props: [{ kind: 'table', x: 150, w: 90, h: 76 }] };
  })(),
  door_frame_row: (() => {
    const at: V = [196, 7];
    const mk = (a: number): Pose => ({ root: 'ankle', at, torso: a, thigh: a + 180, shin: a + 180, foot: 0, head: a - 8, armIK: [222, 132], elbowBend: 1 });
    return { keys: [mk(108), mk(96)], tl: UP_DOWN('Tire ta poitrine vers le cadre — expire', 'Redescends lentement — inspire'), props: [{ kind: 'post', x: 224, h: 210 }] };
  })(),
  band_pulldown: { keys: [P(STAND, { upper: 82, fore: 86 }), P(STAND, { upper: 230, fore: 95 })], tl: UP_DOWN('Tire les coudes vers les hanches — expire', 'Remonte lentement — inspire'), band: [200, 228] },
  pullup: pullup(),
  chinup: pullup({ chin: true }),
  negative_pullup: pullup({ negative: true }),
  assisted_pullup: pullup({ band: true }),
  weighted_pullup: pullup({ weightPack: true }),
  dead_hang: { ...pullup(), keys: [pullup().keys[0], P(pullup().keys[0], { at: [161, 160] })], tl: HOLD('Suspendu, épaules engagées — respire') },
  db_pullover: {
    keys: [P(SUPINE, { at: [152, 52], legIK: [205, 7], upper: 85, fore: 88 }), P(SUPINE, { at: [152, 52], legIK: [205, 7], upper: 185, fore: 190 })],
    tl: DOWN_UP('Bras derrière la tête (2-3 s) — inspire', 'Ramène au-dessus de la poitrine — expire'),
    weight: 'db',
    props: [{ kind: 'box', x: 70, w: 110, h: 42 }],
  },

  // ===== Épaules =====
  pike_pushup: (() => {
    const at: V = [100, 7];
    const legs: Partial<Pose> = { root: 'ankle', at, thigh: 244, shin: 244, foot: 205, armIK: [176, 2], elbowBend: -1 };
    return { keys: [P(STAND, { ...legs, legIK: undefined, torso: -40, head: -55 }), P(STAND, { ...legs, legIK: undefined, torso: -63, head: -75 })], tl: DOWN_UP('Tête vers le sol devant les mains — inspire', 'Poussée — expire') };
  })(),
  elevated_pike_pushup: (() => {
    const at: V = [96, 52];
    const legs: Partial<Pose> = { root: 'ankle', at, thigh: 225, shin: 225, foot: 180, armIK: [168, 2], elbowBend: -1 };
    return { keys: [P(STAND, { ...legs, legIK: undefined, torso: -62, head: -75 }), P(STAND, { ...legs, legIK: undefined, torso: -78, head: -85 })], tl: DOWN_UP('Tête vers le sol — inspire', 'Poussée — expire'), props: [{ kind: 'box', x: 70, w: 46, h: 45 }] };
  })(),
  wall_hspu: {
    keys: [
      { root: 'shoulder', at: [196, 57], torso: -90, head: -90, thigh: 82, shin: 88, foot: 30, armIK: [190, 2], elbowBend: 1 },
      { root: 'shoulder', at: [194, 30], torso: -90, head: -90, thigh: 82, shin: 88, foot: 30, armIK: [190, 2], elbowBend: 1 },
    ],
    tl: DOWN_UP('Descente lente, tête vers le sol — inspire', 'Poussée — expire', 2.6, 1.3),
    props: [{ kind: 'wall', x: 214 }],
  },
  db_shoulder_press: { keys: [P(STAND, { upper: -78, fore: 92 }), P(STAND, { upper: 88, fore: 90 })], tl: UP_DOWN('Poussée au-dessus de la tête — expire', 'Descente contrôlée — inspire'), weight: 'db' },
  db_lateral_raise: { view: 'front', keys: [P(FRONT_STAND, { upper: -80, fore: -78 }), P(FRONT_STAND, { upper: -2, fore: -8 })], tl: UP_DOWN('Montée jusqu’aux épaules — expire', 'Descente lente — inspire'), weight: 'db' },
  db_rear_delt_fly: {
    view: 'front',
    keys: [P(FRONT_STAND, { upper: -85, fore: -85, fs: 0.75, head: 90 }), P(FRONT_STAND, { upper: -8, fore: -10, fs: 0.75 })],
    tl: UP_DOWN('Ouvre les bras, omoplates serrées — expire', 'Descente lente — inspire'),
    weight: 'db',
    note: 'Buste penché à environ 45°, dos plat : les bras s’ouvrent sur les côtés.',
  },
  band_face_pull: { keys: [P(STAND, { upper: 0, fore: 0 }), P(STAND, { upper: 160, fore: 32 })], tl: UP_DOWN('Tire vers le visage, coudes hauts — expire', 'Retour contrôlé — inspire'), band: [300, 150] },
  prone_ytw: { keys: [PRONE, P(PRONE, { upper: 166, fore: 166, torso: 176 })], tl: UP_DOWN('Lève les bras, pouces vers le haut — expire', 'Repose lentement — inspire'), note: 'Enchaîne trois positions de bras : en Y, en T, puis en W (coudes pliés).' },
  db_shrug: { keys: [P(STAND, {}), P(STAND, { shrug: 6 })], tl: UP_DOWN('Épaules vers les oreilles — expire', 'Descente lente — inspire', 0.8, 1.6), weight: 'db' },

  // ===== Bras =====
  db_curl: { keys: [P(STAND, { upper: -94, fore: -88 }), P(STAND, { upper: -86, fore: 78 })], tl: UP_DOWN('Flexion, coudes fixes — expire', 'Descente lente (2-3 s) — inspire'), weight: 'db' },
  towel_curl: {
    keys: [P(STAND, { upper: -92, fore: 0 }), P(STAND, { upper: -92, fore: 2 })],
    tl: HOLD('Tire vers le haut sans bouger — respire'),
    band: 'foot',
    note: 'Serviette sous le pied, coude à 90° : tire 20 à 40 s sans bouger.',
  },
  db_overhead_extension: { keys: [P(STAND, { upper: 96, fore: 94 }), P(STAND, { upper: 100, fore: 250 })], tl: DOWN_UP('Descente derrière la tête — inspire', 'Extension — expire'), weight: 'db' },
  db_kickback: {
    keys: [P(STAND, { at: [142, 84], torso: 30, head: 38, legIK: [164, 7], upper: 208, fore: -90 }), P(STAND, { at: [142, 84], torso: 30, head: 38, legIK: [164, 7], upper: 208, fore: 205 })],
    tl: UP_DOWN('Tends le bras vers l’arrière — expire', 'Retour contrôlé — inspire'),
    weight: 'db',
  },
  band_pushdown: { keys: [P(STAND, { upper: -96, fore: 25 }), P(STAND, { upper: -96, fore: -90 })], tl: UP_DOWN('Pousse vers le bas — expire', 'Remonte lentement — inspire'), band: [190, 228] },
  db_farmer_hold: { keys: [P(STAND, {}), P(STAND, { shrug: 0.5 })], tl: HOLD('Tiens, épaules basses, buste droit — respire'), weight: 'db' },
  db_wrist_curl: {
    keys: [
      { root: 'hip', at: [138, 50], torso: 70, head: 60, thigh: 0, shin: -90, foot: 0, upper: -60, fore: 2, hand: -40 },
      { root: 'hip', at: [138, 50], torso: 70, head: 60, thigh: 0, shin: -90, foot: 0, upper: -60, fore: 2, hand: 40 },
    ],
    tl: UP_DOWN('Enroule le poignet — expire', 'Descente lente — inspire', 0.8, 1.6),
    weight: 'db',
    props: [{ kind: 'box', x: 100, w: 46, h: 44 }],
    note: 'Avant-bras posé sur la cuisse : seul le poignet bouge.',
  },
  towel_squeeze: { keys: [P(STAND, { upper: -30, fore: 0 }), P(STAND, { upper: -30, fore: 3 })], tl: HOLD('Essore la serviette — respire') },

  // ===== Abdos / gainage =====
  crunch: { keys: [P(SUPINE, { upper: -2, fore: 0 }), P(SUPINE, { torso: 152, head: 140, spine: 5, upper: 8, fore: 8 })], tl: UP_DOWN('Enroule le buste — expire', 'Redescends lentement — inspire', 1, 1.8) },
  reverse_crunch: {
    keys: [
      { root: 'shoulder', at: [100, 10], torso: 180, head: 180, thigh: 90, shin: 0, foot: 0, upper: -5, fore: 0 },
      { root: 'shoulder', at: [100, 10], torso: 196, head: 180, spine: 4, thigh: 125, shin: 30, foot: 30, upper: -5, fore: 0 },
    ],
    tl: UP_DOWN('Enroule le bassin — expire', 'Redescends lentement — inspire', 1, 1.8),
  },
  dead_bug: {
    keys: [P(SUPINE, { legIK: undefined, thigh: 90, shin: 0, foot: 0, upper: 90, fore: 90, upper2: 90, fore2: 90, thigh2: 90, shin2: 0 }), P(SUPINE, { legIK: undefined, thigh: 90, shin: 0, foot: 0, upper: 172, fore: 175, upper2: 90, fore2: 90, thigh2: 12, shin2: 10 })],
    tl: UP_DOWN('Allonge bras et jambe opposés — expire', 'Retour — inspire', 1.6, 1.4),
    note: 'Le bas du dos reste plaqué au sol. Alterne les côtés.',
  },
  plank: { keys: [PLANK_FOREARM, P(PLANK_FOREARM, { spine: 1 })], tl: HOLD() },
  knee_plank: (() => {
    const b = bodyLine('knee', [102, 5], 33);
    const p = P(b.pose, { upper: -90, fore: 0 });
    return { keys: [p, P(p, { spine: 1 })], tl: HOLD() };
  })(),
  long_lever_plank: { keys: [P(PLANK_FOREARM, { upper: -62, fore: 0 }), P(PLANK_FOREARM, { upper: -62, fore: 0, spine: 1 })], tl: HOLD('Coudes en avant des épaules — respire'), note: 'Coudes placés devant les épaules : bras de levier plus long, plus difficile.' },
  plank_shoulder_tap: {
    keys: [P(PLANK_HIGH_S, { armIK: undefined, upper: -88, fore: -90, armIK2: PLANK_HIGH_S.armIK }), P(PLANK_HIGH_S, { armIK: undefined, upper: -150, fore: 55, armIK2: PLANK_HIGH_S.armIK })],
    tl: UP_DOWN('Touche l’épaule opposée — bassin immobile', 'Repose la main', 0.6, 0.6),
  },
  hollow_hold: { keys: [P(SUPINE, { legIK: undefined, torso: 166, head: 160, spine: 3, thigh: 14, shin: 14, upper: 168, fore: 170 }), P(SUPINE, { legIK: undefined, torso: 166, head: 160, spine: 3, thigh: 15, shin: 15, upper: 168, fore: 170 })], tl: HOLD('Dos plaqué au sol — respire') },
  leg_raise: { keys: [P(SUPINE, { legIK: undefined, thigh: 8, shin: 8, foot: 20 }), P(SUPINE, { legIK: undefined, thigh: 86, shin: 86, foot: 100 })], tl: UP_DOWN('Monte les jambes tendues — expire', 'Descente lente sans toucher le sol — inspire', 1.2, 2.4) },
  v_up: { keys: [P(SUPINE, { legIK: undefined, thigh: 4, shin: 4, foot: 20, upper: 178, fore: 180 }), P(SUPINE, { legIK: undefined, torso: 132, head: 125, thigh: 50, shin: 50, foot: 60, upper: 52, fore: 50 })], tl: UP_DOWN('Mains vers les pieds — expire', 'Redescends lentement — inspire', 1, 1.8) },
  hanging_knee_raise: { ...pullup(), keys: [pullup().keys[0], P(pullup().keys[0], { torso: 96, thigh: 5, shin: -85, foot: -10 })], tl: UP_DOWN('Genoux vers la poitrine — expire', 'Descente contrôlée — inspire', 1, 1.8), note: undefined },
  hanging_leg_raise: { ...pullup(), keys: [pullup().keys[0], P(pullup().keys[0], { torso: 98, thigh: 5, shin: 5, foot: 60 })], tl: UP_DOWN('Jambes tendues jusqu’à l’horizontale — expire', 'Descente lente — inspire', 1.2, 2), note: undefined },
  mountain_climber: {
    keys: [P(PLANK_HIGH_S, { thigh2: PLANK_HIGH_S.thigh, shin2: PLANK_HIGH_S.shin }), P(PLANK_HIGH_S, { torso: 10, head: 5, thigh: -30, shin: 172, foot: 165, thigh2: PLANK_HIGH_S.thigh, shin2: PLANK_HIGH_S.shin }), P(PLANK_HIGH_S, { torso: 10, head: 5, thigh2: -30, shin2: 172, foot2: 165 })],
    tl: [
      [0, 1, 0.35, 'Genou droit vers la poitrine'],
      [1, 0, 0.35, 'Retour'],
      [0, 2, 0.35, 'Genou gauche vers la poitrine'],
      [2, 0, 0.35, 'Retour'],
    ],
  },
  side_plank: (() => {
    const b = bodyLine('ankle', [64, 7], 33);
    const p = P(b.pose, { upper: -90, fore: 0, upper2: 90, fore2: 90 });
    return { keys: [p, P(p, { spine: -1 })], tl: HOLD('Corps aligné, hanches hautes — respire'), note: 'Vu de face : appui sur l’avant-bras et le bord du pied, l’autre bras vers le plafond.' };
  })(),
  knee_side_plank: (() => {
    const b = bodyLine('knee', [102, 5], 33);
    const p = P(b.pose, { upper: -90, fore: 0, upper2: 90, fore2: 90 });
    return { keys: [p, P(p, { spine: -1 })], tl: HOLD('Hanches hautes — respire'), note: 'Vu de face : appui sur l’avant-bras et le genou.' };
  })(),
  side_plank_hip_dip: (() => {
    const b = bodyLine('ankle', [64, 7], 33);
    const p = P(b.pose, { upper: -90, fore: 0, upper2: 90, fore2: 90 });
    return { keys: [p, P(p, { spine: -12 })], tl: DOWN_UP('Descends la hanche — inspire', 'Remonte haut — expire', 1.2, 1), note: 'Vu de face : la hanche descend vers le sol puis remonte au-delà de l’alignement.' };
  })(),
  bicycle_crunch: {
    keys: [
      P(SUPINE, { legIK: undefined, torso: 156, head: 148, spine: 3, thigh: 112, shin: 10, thigh2: 18, shin2: 18, upper: 120, fore: -40 }),
      P(SUPINE, { legIK: undefined, torso: 156, head: 148, spine: 3, thigh: 18, shin: 18, thigh2: 112, shin2: 10, upper: 120, fore: -40 }),
    ],
    tl: [
      [0, 0, 0.4, 'Coude vers le genou opposé — expire'],
      [0, 1, 0.8, 'Change de côté'],
      [1, 1, 0.4, 'Coude vers l’autre genou — expire'],
      [1, 0, 0.8, 'Change de côté'],
    ],
  },
  russian_twist: {
    view: 'front',
    keys: [
      { root: 'hip', at: [160, 30], torso: 86, fs: 0.8, thigh: 35, shin: -80, upper: -40, fore: -10, upper2: -30, fore2: -5 },
      { root: 'hip', at: [160, 30], torso: 94, fs: 0.8, thigh: 35, shin: -80, upper: -150, fore: -175, upper2: -140, fore2: -170 },
    ],
    tl: [
      [0, 0, 0.3, 'Mains d’un côté'],
      [0, 1, 0.9, 'Rotation du buste — expire'],
      [1, 1, 0.3, 'Mains de l’autre côté'],
      [1, 0, 0.9, 'Rotation — expire'],
    ],
    note: 'Assis, buste incliné vers l’arrière, pieds au sol ou décollés : c’est le buste qui tourne, pas seulement les bras.',
  },
  pallof_press: { keys: [P(STAND, { upper: 195, fore: 5 }), P(STAND, { upper: 2, fore: 2 })], tl: UP_DOWN('Pousse devant toi sans tourner — expire', 'Ramène à la poitrine — inspire'), band: [160, 140], note: 'L’élastique tire sur le côté : ton buste résiste à la rotation.' },
  bird_dog: { keys: [QUAD, P(QUAD, { upper: 0, fore: 0, thigh2: 180, shin2: 180, foot2: 180 })], tl: UP_DOWN('Allonge bras et jambe opposés — expire', 'Retour — inspire', 1.4, 1.2), note: 'Bassin immobile et dos plat. Alterne les côtés.' },
  superman: { keys: [PRONE, P(PRONE, { torso: 172, head: 168, thigh: 8, shin: 8, upper: 166, fore: 166 })], tl: UP_DOWN('Lève bras, buste et jambes — expire', 'Repose lentement — inspire', 1, 1.6) },
  prone_hold: { keys: [P(PRONE, { torso: 172, head: 168, thigh: 8, shin: 8, upper: 166, fore: 166 }), P(PRONE, { torso: 171, head: 168, thigh: 8, shin: 8, upper: 166, fore: 166 })], tl: HOLD() },

  // ===== Fessiers / ischios =====
  glute_bridge: bridge(),
  single_leg_glute_bridge: bridge({ single: true }),
  hip_thrust: bridge({ thrust: true }),
  single_leg_hip_thrust: bridge({ thrust: true, single: true }),
  db_hip_thrust: bridge({ thrust: true, load: 'hips' }),
  hamstring_bridge: bridge({ feetOnBox: true }),
  sliding_leg_curl: bridge({ slide: true }),
  adductor_squeeze: { ...bridge({ band: 'knees' }), note: 'Coussin serré entre les genoux pendant tout le mouvement.' },
  kb_swing: {
    keys: [
      P(STAND, { at: [140, 80], torso: 28, head: 35, legIK: [164, 7], upper: -112, fore: -110 }),
      P(STAND, { at: [160, HIP_STAND], torso: 92, legIK: [164, 7], upper: 0, fore: 0 }),
    ],
    tl: [
      [0, 1, 0.6, 'Extension explosive des hanches — expire'],
      [1, 1, 0.2, 'Haut : corps gainé'],
      [1, 0, 0.7, 'Laisse redescendre, hanches en arrière — inspire'],
    ],
    weight: 'kb',
  },
  band_lateral_walk: {
    view: 'front',
    keys: [
      P(FRONT_STAND, { at: [160, 84], thigh: undefined, shin: undefined, legIK: [176, 7], legIK2: [144, 7], kneeBend: 1, kneeBend2: -1, upper: -60, fore: -20 }),
      P(FRONT_STAND, { at: [170, 84], thigh: undefined, shin: undefined, legIK: [198, 7], legIK2: [144, 7], kneeBend: 1, kneeBend2: -1, upper: -60, fore: -20 }),
      P(FRONT_STAND, { at: [182, 84], thigh: undefined, shin: undefined, legIK: [198, 7], legIK2: [166, 7], kneeBend: 1, kneeBend2: -1, upper: -60, fore: -20 }),
    ],
    tl: [
      [0, 0, 0.3, 'Demi-squat, élastique tendu'],
      [0, 1, 0.7, 'Pas sur le côté'],
      [1, 2, 0.7, 'Le pied suit sans relâcher'],
      [2, 2, 0.3, 'Élastique toujours tendu'],
      [2, 1, 0.7, 'Pas dans l’autre sens'],
      [1, 0, 0.7, 'Le pied suit'],
    ],
    band: 'knees',
  },
  donkey_kick: { keys: [QUAD, P(QUAD, { thigh: 150, shin: 65, foot: 160 })], tl: UP_DOWN('Talon vers le plafond — expire', 'Retour contrôlé — inspire'), note: 'Le genou reste plié à 90°, le dos ne se creuse pas.' },
  band_leg_curl: { keys: [P(PRONE, { upper: 200, fore: -20 }), P(PRONE, { upper: 200, fore: -20, shin: 100, foot: 10 })], tl: UP_DOWN('Talon vers les fesses — expire', 'Retour lent — inspire'), band: [300, 8] },
  single_leg_rdl: hinge({ singleLeg: true }),
  db_rdl: hinge({ weight: 'db' }),
  db_single_leg_rdl: hinge({ singleLeg: true, weight: 'db' }),
  backpack_rdl: hinge({ weight: 'pack' }),
  kb_deadlift: hinge({ deep: true, weight: 'kb' }),

  // ===== Cuisses =====
  bodyweight_squat: squat(),
  chair_squat: squat({ depth: 52, back: 36, props: [{ kind: 'box', x: 92, w: 46, h: 45 }] }),
  goblet_squat: { ...squat({ arms: 'goblet', torso: 68 }), weight: 'db' },
  kb_goblet_squat: { ...squat({ arms: 'goblet', torso: 68 }), weight: 'kb' },
  backpack_squat: { ...squat(), load: 'back' },
  cyclist_squat: { ...squat({ heel: true, torso: 76, back: 16 }), props: [{ kind: 'box', x: 150, w: 14, h: 6 }], note: 'Talons surélevés (livre, cale) : genoux qui avancent, buste très droit.' },
  jump_squat: (() => {
    const s = squat();
    return {
      keys: [s.keys[1], P(STAND, { at: [164, 112], legIK: [166, 24], foot: -55, upper: -100, fore: -100 })],
      tl: [
        [0, 0, 0.4, 'Squat'],
        [0, 1, 0.35, 'Saut explosif — expire'],
        [1, 0, 0.55, 'Réception souple, genoux fléchis'],
      ],
    } as Anim;
  })(),
  wall_sit: {
    keys: [P(STAND, { at: [128, 50], torso: 90, head: 90, legIK: [172, 7], upper: -60, fore: 0 }), P(STAND, { at: [128, 50], torso: 90, head: 90, legIK: [172, 7], upper: -60, fore: 2 })],
    tl: HOLD('Cuisses parallèles au sol — respire'),
    props: [{ kind: 'wall', x: 114, side: 'left' }],
  },
  assisted_pistol: {
    keys: [
      P(STAND, { legIK: [164, 7], thigh2: -70, shin2: -82, foot2: 10, upper: 0, fore: 0 }),
      P(STAND, { at: [136, 40], torso: 58, head: 70, legIK: [164, 7], thigh2: -4, shin2: -4, foot2: 70, upper: 5, fore: 5 }),
    ],
    tl: DOWN_UP('Descente sur une jambe (3 s) — inspire', 'Remontée, aide légère des mains — expire', 2.6, 1.4),
    props: [{ kind: 'post', x: 222, h: 200 }],
  },
  split_squat: lunge(),
  reverse_lunge: (() => {
    const base: Partial<Pose> = { legIK: [196, 7], foot: 0, upper: -92, fore: -90, kneeBend2: 1 };
    return {
      keys: [P(STAND, { at: [190, HIP_STAND], legIK: [196, 7], legIK2: [192, 7], foot2: 0 }), P(STAND, { ...base, at: [176, 70], legIK2: [140, 26], foot2: -40 }), P(STAND, { ...base, at: [156, 52], legIK2: [116, 13], foot2: -55 })],
      tl: [
        [0, 0, 0.4, 'Départ'],
        [0, 1, 0.6, 'Grand pas en arrière'],
        [1, 2, 1.4, 'Descente — inspire'],
        [2, 2, 0.3, 'Pause'],
        [2, 0, 1.3, 'Retour en poussant sur le talon avant — expire'],
      ],
    } as Anim;
  })(),
  forward_lunge: (() => {
    const base: Partial<Pose> = { legIK2: [116, 13], foot2: -55, upper: -92, fore: -90, kneeBend2: 1 };
    return {
      keys: [P(STAND, { at: [120, HIP_STAND], legIK: [122, 7], legIK2: [118, 7], foot2: 0 }), P(STAND, { ...base, at: [138, 80], legIK: [172, 28] }), P(STAND, { ...base, at: [156, 52], legIK: [196, 7] })],
      tl: [
        [0, 0, 0.4, 'Départ'],
        [0, 1, 0.6, 'Grand pas en avant'],
        [1, 2, 1.4, 'Descente — inspire'],
        [2, 2, 0.3, 'Pause'],
        [2, 0, 1.3, 'Repousse pour revenir — expire'],
      ],
    } as Anim;
  })(),
  bulgarian_split_squat: lunge({ rearFoot: [112, 50], rearOnBox: true, props: [{ kind: 'box', x: 80, w: 46, h: 45 }] }),
  db_bulgarian_split_squat: { ...lunge({ rearFoot: [112, 50], rearOnBox: true, props: [{ kind: 'box', x: 80, w: 46, h: 45 }] }), weight: 'db' },
  step_up: {
    keys: [P(STAND, { at: [160, HIP_STAND], legIK: [196, 52], legIK2: [150, 7], foot2: 0 }), P(STAND, { at: [190, 138], legIK: [196, 52], legIK2: [184, 56], foot2: 0 })],
    tl: UP_DOWN('Monte en poussant sur le pied posé — expire', 'Redescends lentement — inspire', 1.2, 1.8),
    props: [{ kind: 'box', x: 170, w: 60, h: 45 }],
  },
  sumo_squat: {
    view: 'front',
    keys: [P(FRONT_STAND, { at: [160, 92], thigh: undefined, shin: undefined, legIK: [192, 7], upper: -125, fore: 150 }), P(FRONT_STAND, { at: [160, 54], thigh: undefined, shin: undefined, legIK: [192, 7], upper: -125, fore: 150 })],
    tl: DOWN_UP('Descente, genoux vers l’extérieur — inspire', 'Remontée — expire'),
  },
  side_lunge: {
    view: 'front',
    keys: [
      P(FRONT_STAND, { at: [160, 90], thigh: undefined, shin: undefined, legIK: [196, 7], legIK2: [124, 7], kneeBend: 1, kneeBend2: -1, upper: -110, fore: -60 }),
      P(FRONT_STAND, { at: [182, 54], thigh: undefined, shin: undefined, legIK: [196, 7], legIK2: [124, 7], kneeBend: 1, kneeBend2: -1, upper: -110, fore: -60 }),
    ],
    tl: DOWN_UP('Descends sur la jambe fléchie — inspire', 'Repousse au centre — expire'),
  },
  copenhagen_short: (() => {
    const b = bodyLine('ankle', [70, 52], 33);
    const p = P(b.pose, { upper: -90, fore: 0, upper2: 80, fore2: 85, foot: 180 });
    return { keys: [p, P(p, { spine: -1 })], tl: HOLD('Hanches hautes, corps aligné — respire'), props: [{ kind: 'box', x: 40, w: 50, h: 45 }], note: 'Vu de face : jambe du dessus sur la chaise, l’autre libre sous la chaise.' };
  })(),

  // ===== Mollets =====
  calf_raise: { keys: [P(STAND, {}), P(STAND, { at: [161, HIP_STAND + 9], legIK: [161, 16], foot: -40 })], tl: UP_DOWN('Monte sur la pointe des pieds — expire', 'Descente lente (2-3 s) — inspire', 0.9, 2) },
  single_leg_calf_raise: { keys: [P(STAND, { thigh2: -100, shin2: -150, foot2: -60 }), P(STAND, { at: [161, HIP_STAND + 9], legIK: [161, 16], foot: -40, thigh2: -100, shin2: -150, foot2: -60 })], tl: UP_DOWN('Monte sur la pointe — expire', 'Descente lente — inspire', 0.9, 2) },
};

// variantes qui partagent un mouvement
const ALIAS: Record<string, string> = {
  hammer_curl: 'db_curl',
  band_curl: 'db_curl',
  backpack_curl: 'db_curl',
  kb_curl: 'db_curl',
  backpack_press: 'db_shoulder_press',
  kb_press: 'db_shoulder_press',
  band_lateral_raise: 'db_lateral_raise',
  backpack_shrug: 'db_shrug',
  backpack_farmer_hold: 'db_farmer_hold',
  bench_dip: 'chair_dip',
  db_sumo_squat: 'sumo_squat',
  db_calf_raise: 'calf_raise',
  backpack_calf_raise: 'calf_raise',
};

const VARIANT: Record<string, Partial<Anim>> = {
  hammer_curl: { note: 'Pouces vers le haut (prise marteau) pendant tout le mouvement.' },
  band_curl: { weight: undefined, band: 'foot', note: 'Élastique bloqué sous les pieds.' },
  backpack_curl: { weight: 'pack' },
  kb_curl: { weight: 'kb' },
  backpack_press: { weight: 'pack' },
  kb_press: { weight: 'kb' },
  band_lateral_raise: { weight: undefined, note: 'Élastique bloqué sous les pieds.' },
  backpack_shrug: { weight: 'pack' },
  backpack_farmer_hold: { weight: 'pack' },
  bench_dip: { note: 'Mains sur le bord du banc, doigts vers l’avant.' },
  db_sumo_squat: { weight: 'db', keys: [P(FRONT_STAND, { at: [160, 92], thigh: undefined, shin: undefined, legIK: [192, 7], upper: -104, fore: -97 }), P(FRONT_STAND, { at: [160, 54], thigh: undefined, shin: undefined, legIK: [192, 7], upper: -104, fore: -97 })] },
  db_calf_raise: { weight: 'db' },
  backpack_calf_raise: { load: 'back' },
};

export const chair_dip = dip();
ANIMATIONS.chair_dip = chair_dip;

/** Animation d'un exercice de musculation (ou undefined si non disponible). */
export function exerciseAnimation(id: string): Anim | undefined {
  const base = ANIMATIONS[id] ?? ANIMATIONS[ALIAS[id] ?? ''];
  if (!base) return undefined;
  return VARIANT[id] ? { ...base, ...VARIANT[id] } : base;
}

// ================= SOUPLESSE =================

const STRETCH = (label = 'Tiens et respire — relâche à chaque expiration'): Anim['tl'] => [
  [0, 1, 2.5, label],
  [1, 1, 1.5, label],
  [1, 0, 2.5, label],
];

const KNEEL_LUNGE: Pose = { root: 'hip', at: [150, 46], torso: 92, head: 92, legIK: [196, 7], thigh2: 250, shin2: 180, foot2: 180, upper: -80, fore: -70 };

export const MOBILITY_ANIMATIONS: Record<string, Anim> = {
  joint_circles: {
    keys: [P(STAND, { upper: -92, fore: -90 }), P(STAND, { upper: 0, fore: 0 }), P(STAND, { upper: 90, fore: 90 }), P(STAND, { upper: 180, fore: 180 }), P(STAND, { upper: 268, fore: 270 })],
    tl: [
      [0, 1, 0.7, 'Grands cercles de bras, lents'],
      [1, 2, 0.7, 'Grands cercles de bras, lents'],
      [2, 3, 0.7, 'Grands cercles de bras, lents'],
      [3, 4, 0.7, 'Grands cercles de bras, lents'],
    ],
    note: 'Même principe pour le cou (demi-cercles), les poignets, les hanches et les chevilles.',
  },
  cat_cow: {
    keys: [P(QUAD, { spine: -7, head: 25 }), P(QUAD, { spine: 9, head: -45 })],
    tl: [
      [0, 0, 0.6, 'Vache : ventre vers le sol — inspire'],
      [0, 1, 1.8, 'Enroule le dos — expire'],
      [1, 1, 0.6, 'Chat : dos rond'],
      [1, 0, 1.8, 'Creuse doucement — inspire'],
    ],
  },
  thoracic_rotation: {
    keys: [P(QUAD, { armIK2: [182, 0], upper: -135, fore: 20 }), P(QUAD, { armIK2: [182, 0], upper: 80, fore: 190, head: 40 })],
    tl: UP_DOWN('Ouvre le coude vers le plafond — expire', 'Coude vers le sol — inspire', 1.6, 1.6),
    note: 'Main derrière la tête : les hanches ne bougent pas, seul le haut du dos tourne.',
  },
  worlds_greatest: {
    keys: [
      { root: 'hip', at: [148, 44], torso: 22, head: 30, legIK: [196, 7], legIK2: [96, 10], foot2: -30, kneeBend2: 1, upper: -82, fore: -86, armIK2: [186, 2] },
      { root: 'hip', at: [148, 46], torso: 35, head: 80, legIK: [196, 7], legIK2: [96, 10], foot2: -30, kneeBend2: 1, upper: 92, fore: 94, armIK2: [186, 2] },
    ],
    tl: UP_DOWN('Rotation, bras vers le plafond — expire', 'Main au sol — inspire', 1.6, 1.4),
  },
  hip_9090: {
    view: 'front',
    keys: [
      { root: 'hip', at: [160, 14], torso: 90, thigh: -8, shin: 190, foot: 180, thigh2: 178, shin2: 205, foot2: 200, upper: -120, fore: -100 },
      { root: 'hip', at: [160, 14], torso: 98, fs: 0.85, thigh: -8, shin: 190, foot: 180, thigh2: 178, shin2: 205, foot2: 200, upper: -60, fore: -80 },
    ],
    tl: STRETCH('Penche-toi au-dessus du tibia avant, dos droit'),
    note: 'Assis, une jambe pliée devant à 90°, l’autre pliée sur le côté à 90°. Puis bascule les genoux de l’autre côté.',
  },
  deep_squat: {
    keys: [P(STAND, { at: [148, 30], torso: 72, head: 85, legIK: [166, 7], upper: -50, fore: 110 }), P(STAND, { at: [148, 28], torso: 76, head: 85, legIK: [166, 7], upper: -50, fore: 110 })],
    tl: STRETCH('Talons au sol, buste grand — respire'),
  },
  low_lunge: {
    keys: [KNEEL_LUNGE, P(KNEEL_LUNGE, { at: [164, 42], torso: 96, upper: 95, fore: 95 })],
    tl: STRETCH('Avance le bassin, fessier arrière serré'),
  },
  pigeon: {
    keys: [
      { root: 'hip', at: [150, 20], torso: 90, head: 90, thigh: -22, shin: 182, foot: 182, thigh2: 192, shin2: 180, foot2: 180, upper: -70, fore: -90 },
      { root: 'hip', at: [150, 20], torso: 18, head: 10, thigh: -22, shin: 182, foot: 182, thigh2: 192, shin2: 180, foot2: 180, upper: -60, fore: 2 },
    ],
    tl: STRETCH('Penche-toi vers l’avant, hanches de face'),
  },
  butterfly: {
    view: 'front',
    keys: [
      { root: 'hip', at: [160, 14], torso: 90, thigh: -10, shin: 188, foot: 188, upper: -105, fore: -120 },
      { root: 'hip', at: [160, 14], torso: 90, fs: 0.7, head: 90, thigh: -4, shin: 186, foot: 186, upper: -105, fore: -120 },
    ],
    tl: STRETCH('Penche-toi dos droit, genoux vers le sol'),
  },
  frog: {
    keys: [P(QUAD, { at: [128, 48], upper: -90, fore: 0 }), P(QUAD, { at: [118, 42], torso: 5, upper: -70, fore: 0 })],
    tl: STRETCH('Recule doucement les hanches vers les talons'),
    note: 'Genoux écartés de chaque côté, chevilles alignées avec les genoux.',
  },
  leg_swings: {
    keys: [P(STAND, { thigh: -48, shin: -52, legIK: undefined, legIK2: [161, 7], armIK2: [200, 150] }), P(STAND, { thigh: -130, shin: -128, legIK: undefined, legIK2: [161, 7], armIK2: [200, 150] })],
    tl: [
      [0, 1, 0.8, 'Jambe vers l’arrière'],
      [1, 0, 0.8, 'Jambe vers l’avant — amplitude progressive'],
    ],
    props: [{ kind: 'wall', x: 205 }],
  },
  hamstring_strap: {
    keys: [P(SUPINE, { legIK: undefined, thigh: 62, shin: 62, foot: 150, thigh2: 0, shin2: 0, foot2: 80, upper: 55, fore: 60 }), P(SUPINE, { legIK: undefined, thigh: 82, shin: 82, foot: 170, thigh2: 0, shin2: 0, foot2: 80, upper: 65, fore: 75 })],
    tl: STRETCH('Monte la jambe tendue, sans douleur'),
    band: 'foot',
  },
  downward_dog: {
    keys: [
      { root: 'ankle', at: [96, 7], thigh: 240, shin: 240, foot: 180, torso: -42, head: -50, armIK: [178, 2], elbowBend: -1 },
      { root: 'ankle', at: [96, 7], thigh: 236, shin: 250, foot: 200, torso: -40, head: -50, armIK: [178, 2], elbowBend: -1 },
    ],
    tl: STRETCH('Hanches hautes, talons vers le sol'),
  },
  cobra: {
    keys: [P(PRONE, { torso: 165, head: 160, armIK: [82, 3], elbowBend: 1 }), P(PRONE, { torso: 148, head: 140, armIK: [106, 3], elbowBend: 1 })],
    tl: STRETCH('Monte par la poitrine, épaules basses'),
  },
  child_pose: {
    keys: [
      { root: 'hip', at: [140, 30], torso: -24, head: -30, thigh: -27, shin: 180, foot: 180, upper: -6, fore: -4 },
      { root: 'hip', at: [138, 28], torso: -24, head: -30, spine: 3, thigh: -29, shin: 180, foot: 180, upper: -6, fore: -4 },
    ],
    tl: STRETCH('Respire dans le dos, fesses vers les talons'),
  },
  doorway_chest: {
    keys: [P(STAND, { upper: 182, fore: 92 }), P(STAND, { torso: 86, head: 86, upper: 186, fore: 96, at: [164, HIP_STAND] })],
    tl: STRETCH('Tourne doucement le buste, épaule basse'),
    props: [{ kind: 'post', x: 128, h: 210 }],
  },
  shoulder_dislocates: {
    keys: [P(STAND, { upper: -60, fore: -60 }), P(STAND, { upper: 90, fore: 90 }), P(STAND, { upper: 215, fore: 215 })],
    tl: [
      [0, 1, 1.2, 'Monte les bras tendus — inspire'],
      [1, 2, 1.2, 'Passe derrière — expire'],
      [2, 1, 1.2, 'Reviens au-dessus de la tête'],
      [1, 0, 1.2, 'Redescends devant'],
    ],
    note: 'Serviette tenue à deux mains, prise très large, bras toujours tendus.',
  },
  ankle_wall: {
    keys: [
      { ...STAND, at: [168, 90], legIK: [204, 7], legIK2: [136, 7], foot2: -10, kneeBend2: 1 },
      { ...STAND, at: [178, 84], legIK: [204, 7], legIK2: [136, 7], foot2: -30, kneeBend2: 1, upper: 0, fore: 10 },
    ],
    tl: UP_DOWN('Genou vers le mur, talon au sol', 'Reviens', 1, 1),
    props: [{ kind: 'wall', x: 228 }],
  },
  cossack: {
    view: 'front',
    keys: [
      P(FRONT_STAND, { at: [190, 46], thigh: undefined, shin: undefined, legIK: [206, 7], legIK2: [112, 7], kneeBend: 1, kneeBend2: -1, upper: -110, fore: 40 }),
      P(FRONT_STAND, { at: [130, 46], thigh: undefined, shin: undefined, legIK: [206, 7], legIK2: [112, 7], kneeBend: 1, kneeBend2: -1, upper: -110, fore: 40 }),
    ],
    tl: [
      [0, 0, 0.8, 'Descends sur une jambe — l’autre tendue'],
      [0, 1, 1.6, 'Passe de l’autre côté sans te relever'],
      [1, 1, 0.8, 'Descends sur l’autre jambe'],
      [1, 0, 1.6, 'Reviens'],
    ],
  },
  supine_twist: {
    keys: [P(SUPINE, { legIK: undefined, thigh: 70, shin: -20, foot: -20, thigh2: 0, shin2: 0, foot2: 80, upper: 180, fore: 180 }), P(SUPINE, { legIK: undefined, thigh: 40, shin: -40, foot: -40, thigh2: 0, shin2: 0, foot2: 80, upper: 180, fore: 180 })],
    tl: STRETCH('Le genou descend vers le sol, épaules au sol'),
    note: 'Le genou plié passe au-dessus de l’autre jambe et descend de l’autre côté.',
  },
  quad_side: {
    keys: [
      { root: 'hip', at: [152, 12], torso: 180, head: 180, thigh: 0, shin: 120, foot: 120, thigh2: -5, shin2: -5, upper: -10, fore: 30 },
      { root: 'hip', at: [152, 12], torso: 180, head: 180, thigh: 5, shin: 172, foot: 172, thigh2: -5, shin2: -5, upper: -2, fore: 10 },
    ],
    tl: STRETCH('Talon vers la fesse, hanche poussée vers l’avant'),
    note: 'Allongé sur le côté : la main attrape la cheville du dessus.',
  },
  active_leg_raise: {
    keys: [P(STAND, { legIK: undefined, thigh: -90, shin: -90, legIK2: [161, 7], armIK2: [205, 150] }), P(STAND, { legIK: undefined, thigh: -8, shin: -8, foot: 70, legIK2: [161, 7], armIK2: [205, 150] })],
    tl: [
      [0, 1, 1.2, 'Monte la jambe sans élan — expire'],
      [1, 1, 2, 'Tiens 2 s'],
      [1, 0, 1.6, 'Redescends lentement'],
    ],
    props: [{ kind: 'wall', x: 210 }],
  },
};

// ================= MMA =================
// Garde orthodoxe, personnage tourné vers la droite : côté proche = droit (arrière), côté éloigné = gauche (avant).

const GUARD_ARMS: Partial<Pose> = { armIK: [167, 141], armIK2: [175, 140], elbowBend: -1, elbowBend2: -1, armPlane: -26, armPlane2: -24 };
const FIGHT: Pose = {
  root: 'hip',
  at: [150, 84],
  torso: 84,
  head: 80,
  spine: 2,
  legIK: [122, 10],
  legIK2: [181, 7],
  kneeBend: 1,
  kneeBend2: 1,
  foot: -18,
  foot2: 0,
  hipTwist: -20,
  twist: -24,
  ...GUARD_ARMS,
};
const F = (over: Partial<Pose>): Pose => ({ ...FIGHT, ...over });
const STRIKE = (out: string, back: string, o = 0.2, b = 0.3): Anim['tl'] => [
  [0, 0, 0.5, 'Garde'],
  [0, 1, o, out],
  [1, 1, 0.15, 'Impact'],
  [1, 0, b, back],
];

export const MMA_ANIMATIONS: Record<string, Anim> = {
  stance: {
    keys: [FIGHT, F({ at: [150, 82], legIK: [122, 11] })],
    tl: [
      [0, 1, 0.6, 'Garde : genoux souples, mains aux pommettes'],
      [1, 0, 0.6, 'Garde : genoux souples, mains aux pommettes'],
    ],
    note: 'Garde orthodoxe : pied gauche devant. Gaucher : tout est inversé.',
  },
  footwork: {
    keys: [FIGHT, F({ at: [158, 84], legIK2: [197, 7] }), F({ at: [166, 84], legIK: [138, 10], legIK2: [197, 7] }), F({ at: [158, 84], legIK: [122, 10], legIK2: [197, 7] })],
    tl: [
      [0, 0, 0.3, 'Garde'],
      [0, 1, 0.35, 'Pied avant d’abord'],
      [1, 2, 0.35, 'Le pied arrière suit'],
      [2, 2, 0.3, 'Garde retrouvée'],
      [2, 3, 0.35, 'Recul : pied arrière d’abord'],
      [3, 0, 0.35, 'Le pied avant suit'],
    ],
  },
  jab: {
    keys: [FIGHT, F({ armIK2: [214, 146], armPlane2: -8, twist: -42, hipTwist: -26, at: [153, 84] })],
    tl: STRIKE('Jab : bras avant en ligne droite — expire', 'Retour en garde, même chemin', 0.18, 0.25),
  },
  cross: {
    keys: [FIGHT, F({ armIK: [216, 147], armPlane: -10, armIK2: [170, 150], twist: 28, hipTwist: 12, foot: -45, legIK: [125, 13], at: [155, 84] })],
    tl: STRIKE('Direct : pivot du pied arrière, hanche, épaule — expire', 'Retour en garde', 0.22, 0.3),
  },
  lead_hook: {
    keys: [FIGHT, F({ armIK2: undefined, upper2: -4, fore2: 92, armPlane2: 72, foreRoll2: 88, twist: 18, hipTwist: 8, foot2: -30 })],
    tl: STRIKE('Crochet : coude à hauteur du poing, rotation du buste — expire', 'Retour en garde', 0.24, 0.3),
  },
  rear_uppercut: {
    keys: [FIGHT, F({ at: [150, 76], torso: 80, legIK: [122, 10] }), F({ at: [153, 86], armIK: [180, 150], armPlane: -22, twist: 26, hipTwist: 10, foot: -42 })],
    tl: [
      [0, 0, 0.4, 'Garde'],
      [0, 1, 0.25, 'Fléchis les genoux, pas la main'],
      [1, 2, 0.22, 'Uppercut : poussée des jambes, poing qui monte — expire'],
      [2, 2, 0.15, 'Impact'],
      [2, 0, 0.35, 'Retour en garde'],
    ],
  },
  low_kick: {
    keys: [
      FIGHT,
      F({ legIK: undefined, thigh: 25, shin: -95, foot: -60, hipTwist: 35, twist: 20, torso: 92 }),
      F({ legIK: undefined, thigh: -18, shin: -30, foot: -40, hipTwist: 78, twist: 45, torso: 100, armIK: undefined, upper: -135, fore: -120, at: [150, 86] }),
    ],
    tl: [
      [0, 0, 0.4, 'Garde'],
      [0, 1, 0.25, 'Pas d’ouverture, pivot du pied d’appui'],
      [1, 2, 0.22, 'Le tibia frappe la cuisse — expire'],
      [2, 0, 0.5, 'Retour en garde'],
    ],
  },
  body_kick: {
    keys: [
      FIGHT,
      F({ legIK: undefined, thigh: 40, shin: -70, foot: -40, hipTwist: 45, twist: 25, torso: 95 }),
      F({ legIK: undefined, thigh: 12, shin: 6, foot: 0, hipTwist: 88, twist: 50, torso: 108, armIK: undefined, upper: -140, fore: -125, at: [148, 86] }),
    ],
    tl: [
      [0, 0, 0.4, 'Garde'],
      [0, 1, 0.25, 'Pivot sur la pointe du pied d’appui'],
      [1, 2, 0.25, 'La hanche passe par-dessus, tibia aux côtes — expire'],
      [2, 0, 0.55, 'Retour en garde'],
    ],
  },
  teep: {
    keys: [FIGHT, F({ legIK: undefined, thigh: 50, shin: -70, foot: -10, torso: 92, hipTwist: 0 }), F({ legIK: undefined, thigh: 6, shin: 4, foot: 75, torso: 104, hipTwist: 10, at: [146, 86] })],
    tl: [
      [0, 0, 0.4, 'Garde'],
      [0, 1, 0.25, 'Genou haut'],
      [1, 2, 0.22, 'Pousse avec la plante du pied — expire'],
      [2, 1, 0.25, 'Ramène le genou'],
      [1, 0, 0.3, 'Pied reposé en garde'],
    ],
  },
  knee: {
    keys: [FIGHT, F({ armIK: [203, 150], armIK2: [203, 152], armPlane: -32, armPlane2: -32, twist: 0, hipTwist: 0 }), F({ legIK: undefined, thigh: 62, shin: -98, foot: -70, at: [160, 88], torso: 76, armIK: [193, 124], armIK2: [193, 126], armPlane: -32, armPlane2: -32, twist: 5, hipTwist: 10 })],
    tl: [
      [0, 0, 0.4, 'Garde'],
      [0, 1, 0.3, 'Mains sur la nuque (contrôle)'],
      [1, 2, 0.22, 'Tire vers le bas, genou qui monte, hanche en avant — expire'],
      [2, 1, 0.3, 'Repose la jambe'],
      [1, 0, 0.35, 'Garde'],
    ],
  },
  slip_roll: {
    keys: [FIGHT, F({ at: [150, 78], lean: 14, twist: 0 }), F({ at: [150, 64], torso: 72, head: 72 }), F({ at: [150, 78], lean: -14, twist: -36 })],
    tl: [
      [0, 0, 0.3, 'Garde'],
      [0, 1, 0.3, 'Esquive : le genou plie, la tête sort de l’axe'],
      [1, 2, 0.3, 'Passage sous le coup (en U)'],
      [2, 3, 0.3, 'Remontée de l’autre côté'],
      [3, 0, 0.35, 'Garde, prêt à contrer'],
    ],
  },
  check_block: {
    keys: [
      FIGHT,
      F({ armIK: [157, 168], armPlane: -40 }),
      F({ legIK2: undefined, thigh2: 38, shin2: -96, foot2: -20, legPlane2: 28, armIK: [160, 166], armIK2: [167, 165], armPlane2: -40, at: [146, 86] }),
    ],
    tl: [
      [0, 0, 0.4, 'Garde'],
      [0, 1, 0.25, 'Blocage haut : avant-bras contre la tempe'],
      [1, 0, 0.3, 'Garde'],
      [0, 2, 0.25, 'Blocage de jambe : genou vers le coude'],
      [2, 2, 0.3, 'Tibia face au coup'],
      [2, 0, 0.3, 'Garde'],
    ],
  },
  sprawl: {
    keys: [
      FIGHT,
      { root: 'hip', at: [138, 20], torso: 14, head: 30, spine: -4, legIK: [52, 11], legIK2: [52, 11], foot: 195, foot2: 195, legPlane: 14, legPlane2: 14, armIK: [192, 2], armIK2: [192, 2], elbowBend: -1, elbowBend2: -1, armPlane: -4, armPlane2: -4, twist: 0, hipTwist: 0 },
    ],
    tl: [
      [0, 0, 0.5, 'Garde'],
      [0, 1, 0.35, 'Jambes projetées en arrière, hanches au sol — expire'],
      [1, 1, 0.5, 'Hanches lourdes, tête haute'],
      [1, 0, 0.55, 'Retour en garde'],
    ],
  },
  double_leg: {
    keys: [
      FIGHT,
      F({ at: [150, 62], torso: 62, head: 72, armIK: [190, 108], armIK2: [196, 110], twist: -10, hipTwist: -10 }),
      { root: 'hip', at: [190, 52], torso: 55, head: 62, spine: 3, legIK2: [218, 7], kneeBend2: 1, foot2: 0, legIK: [144, 6], kneeBend: 1, foot: 185, armIK: [232, 46], armIK2: [232, 48], elbowBend: -1, elbowBend2: -1, armPlane: 12, armPlane2: 12, twist: 0, hipTwist: 0 },
    ],
    tl: [
      [0, 0, 0.5, 'Garde'],
      [0, 1, 0.4, 'Changement de niveau : les hanches descendent, dos droit'],
      [1, 2, 0.4, 'Pas de pénétration, genou arrière au sol'],
      [2, 2, 0.5, 'Tête à l’extérieur, bras derrière les genoux'],
      [2, 0, 0.8, 'Retour en garde'],
    ],
  },
  clinch_pummel: {
    keys: [
      F({ legIK: [146, 7], legIK2: [168, 7], hipTwist: 0, twist: 0, torso: 80, armIK: [198, 160], armIK2: [198, 160], armPlane: -32, armPlane2: -32 }),
      F({ legIK: [146, 7], legIK2: [168, 7], hipTwist: 0, twist: 10, torso: 80, armIK: [196, 130], armIK2: [198, 162], armPlane: -10, armPlane2: -32 }),
      F({ legIK: [146, 7], legIK2: [168, 7], hipTwist: 0, twist: -10, torso: 80, armIK: [198, 162], armIK2: [196, 130], armPlane: -32, armPlane2: -10 }),
    ],
    tl: [
      [0, 0, 0.5, 'Contrôle de nuque : mains l’une sur l’autre, coudes serrés'],
      [0, 1, 0.45, 'Pummeling : un bras passe dessous'],
      [1, 2, 0.6, 'L’autre bras « nage » à son tour'],
      [2, 0, 0.45, 'Retour au contrôle'],
    ],
  },
  shrimp: {
    keys: [
      { root: 'shoulder', at: [100, 12], torso: 180, head: 180, legIK: [190, 7], legIK2: [190, 7], foot: 10, foot2: 10, armIK: [118, 44], armIK2: [118, 44], elbowBend: 1, elbowBend2: 1 },
      { root: 'shoulder', at: [104, 12], torso: 172, head: 180, lean: 55, legIK: [182, 7], legIK2: undefined, thigh2: 20, shin2: 2, foot2: 20, foot: 10, armIK: [126, 36], armIK2: [126, 36], elbowBend: 1, elbowBend2: 1 },
    ],
    tl: [
      [0, 0, 0.4, 'Sur le dos, pieds à plat'],
      [0, 1, 0.5, 'Pousse sur un pied, tourne sur l’épaule, hanches en arrière'],
      [1, 1, 0.3, 'Corps en « C »'],
      [1, 0, 0.6, 'Retour sur le dos'],
    ],
  },
  bridge: {
    keys: [
      { root: 'shoulder', at: [100, 12], torso: 180, head: 180, legIK: [176, 7], foot: 10, upper: -5, fore: 0 },
      { root: 'shoulder', at: [100, 12], torso: 214, head: 180, lean: 30, twist: 18, legIK: [176, 7], foot: 10, upper: -5, fore: 0 },
    ],
    tl: [
      [0, 0, 0.5, 'Talons près des fesses'],
      [0, 1, 0.35, 'Pont explosif vers l’épaule — expire'],
      [1, 1, 0.3, 'Regard par-dessus l’épaule'],
      [1, 0, 0.6, 'Retour au sol'],
    ],
  },
  technical_standup: {
    keys: [
      { root: 'hip', at: [140, 12], torso: 118, head: 105, armIK: [110, 2], elbowBend: 1, armIK2: [168, 70], elbowBend2: -1, legIK2: [184, 7], kneeBend2: 1, foot2: 0, legIK: [150, 10], kneeBend: 1, foot: 0 },
      { root: 'hip', at: [140, 40], torso: 108, head: 100, armIK: [110, 2], elbowBend: 1, armIK2: [168, 92], elbowBend2: -1, legIK2: [184, 7], kneeBend2: 1, foot2: 0, legIK: [116, 9], foot: -10, kneeBend: 1 },
      F({ at: [134, 84], legIK: [104, 10], legIK2: [164, 7] }),
    ],
    tl: [
      [0, 0, 0.5, 'Assis : main derrière, pied à plat, bras qui protège'],
      [0, 1, 0.5, 'Hanches en l’air sur la main et le pied'],
      [1, 2, 0.6, 'La jambe passe en arrière, relevé en garde'],
      [2, 2, 0.5, 'En garde, à distance'],
      [2, 0, 0.8, 'Retour au sol'],
    ],
  },
};

// ================= BONNE / MAUVAISE EXÉCUTION =================

export interface Comparison {
  /** version fautive du mouvement */
  bad: Anim;
  /** zones exposées par l'erreur (en rouge) */
  risk: MuscleGroupId[];
  badPoints: string[];
  goodPoints: string[];
}

/** Pompe mal exécutée : bassin qui s'affaisse, coudes écartés à 90°, tête qui tombe, descente incomplète. */
const PUSHUP_BAD: Anim = (() => {
  const at: V = [64, 7];
  const legs = (a: number) => ({ thigh: a + 180, shin: a + 180 });
  const pose = (legA: number, hipY: number, shoulderY: number, handX: number): Pose => {
    const hip: V = [at[0] + 88 * Math.cos((legA * Math.PI) / 180), hipY];
    const torso = (Math.asin(Math.max(-1, Math.min(1, (shoulderY - hip[1]) / L.torso))) * 180) / Math.PI;
    return { root: 'ankle', at, torso, ...legs(legA), foot: 205, head: torso - 38, armIK: [handX, 2], elbowBend: -1, armPlane: 52, armPlane2: 52, twist: 0, hipTwist: 0 };
  };
  const top = pose(10, 22.3, 58, 190);
  const bottom = pose(3, 11.6, 31, 190);
  return {
    keys: [top, bottom],
    tl: [
      [0, 0, 0.5, 'Départ : bassin déjà affaissé'],
      [0, 1, 1.0, 'Descente rapide, coudes écartés'],
      [1, 1, 0.15, 'Descente incomplète'],
      [1, 0, 0.9, 'Remontée en cambrant'],
    ],
  };
})();

export const COMPARISONS: Record<string, Comparison> = {
  pushup: {
    bad: PUSHUP_BAD,
    risk: ['lower_back', 'shoulders'],
    badPoints: ['Bassin qui s’affaisse : les lombaires encaissent', 'Coudes écartés à 90° : l’avant des épaules en danger', 'Tête qui tombe, descente incomplète'],
    goodPoints: ['Corps gainé de la tête aux talons', 'Coudes à environ 45° du buste', 'Poitrine jusqu’à frôler le sol, descente en 2-3 s'],
  },
};
