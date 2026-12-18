import type { Exercise } from '../types/models';
import { lerpPose, type Anim, type Pose } from '../animation/engine';

/**
 * Bonne / mauvaise exécution, sourcée.
 *
 * Règle : chaque point affiché ici renvoie à au moins une référence de `sources.ts` (catégorie
 * « technique ») dont le contenu a été vérifié (DOI, résumé PubMed ou texte intégral). Le texte ne
 * dit rien de plus que ce que dit la source ; quand la preuve est indirecte ou limitée, il le précise.
 */

export interface GoodPoint {
  text: string;
  sources: string[];
}

export type FaultId = 'round_back' | 'knees_in' | 'elbows_flare' | 'short_rom' | 'momentum' | 'hips_sag';

export interface Fault {
  id: FaultId;
  label: string;
  /** ce qu'on voit sur le mannequin */
  see: string;
  /** pourquoi l'éviter, sans dépasser ce que disent les sources */
  why: string;
  /** nature de la preuve */
  evidence: string;
  sources: string[];
  /** angle de caméra le plus lisible pour voir l'erreur */
  view: 'side' | 'three' | 'front';
}

// ---------------- Bonne exécution ----------------

const TEMPO: GoodPoint = {
  text: 'Une répétition dure entre 2 et 8 s au total : la descente reste contrôlée par le muscle, sans te laisser tomber.',
  sources: ['androulakis-2023', 'wilk-2021'],
};
const STRETCH: GoodPoint = {
  text: 'Va jusqu’à la position où le muscle travaillé est étiré : c’est la partie de l’amplitude la plus utile pour la prise de muscle.',
  sources: ['androulakis-2023', 'schoenfeld-grgic-2020'],
};
const NO_MOMENTUM: GoodPoint = {
  text: 'Pas d’élan : limite l’aide des autres articulations pour que le muscle visé fasse le travail.',
  sources: ['androulakis-2023'],
};
const BRACE: GoodPoint = {
  text: 'Sur une série lourde, bloquer brièvement la respiration en gainant augmente la pression dans l’abdomen et aide à rigidifier le tronc. Ce blocage fait aussi monter la tension artérielle pendant l’effort.',
  sources: ['hackett-chow-2013'],
};
const NEUTRAL_SPINE: GoodPoint = {
  text: 'Dos neutre : le buste se penche parce que les hanches plient, pas parce que le bas du dos s’arrondit. Avec un dos neutre, la colonne contrôle mieux les forces de compression et de cisaillement.',
  sources: ['straub-powers-2024'],
};
const SQUAT_DEPTH: GoodPoint = {
  text: 'Descends aussi bas que tu peux en gardant le dos neutre : la limite, c’est le moment où le bassin commence à basculer.',
  sources: ['straub-powers-2024'],
};
const KNEES_FORWARD: GoodPoint = {
  text: 'Les genoux peuvent avancer un peu au-delà des orteils : les retenir reporte la charge vers les hanches et le bas du dos.',
  sources: ['fry-2003'],
};
const TOES_OUT: GoodPoint = {
  text: 'Pieds légèrement ouverts (jusqu’à 30° environ) : cela réduit nettement la contrainte qui pousse le genou vers l’intérieur.',
  sources: ['straub-powers-2024'],
};
const KNEE_AXIS: GoodPoint = {
  text: 'Genou dans l’axe du pied, sans rentrer vers l’intérieur : ce mouvement du genou est associé à davantage de ruptures du ligament croisé lors des réceptions de saut.',
  sources: ['hewett-2005'],
};
const ARMS_45: GoodPoint = {
  text: 'Bras en diagonale par rapport au buste, pas écartés à 90° : bras à l’horizontale, l’omoplate peut se retrouver en position de conflit.',
  sources: ['suprak-2013'],
};
const PLANK_TILT: GoodPoint = {
  text: 'Bassin légèrement rentré, fessiers serrés : cette version active davantage les abdominaux que la planche classique.',
  sources: ['schoenfeld-2014-plank'],
};
const CALF_STRETCH: GoodPoint = {
  text: 'Laisse descendre le talon pour étirer le mollet : travailler le mollet en position étirée a donné plus de prise de muscle.',
  sources: ['androulakis-2023'],
};

const PLANKS = new Set(['plank', 'knee_plank', 'long_lever_plank', 'plank_shoulder_tap']);

/** Points de bonne exécution sourcés pour un exercice (liste vide = aucune recommandation sourcée spécifique). */
export function goodPoints(e: Exercise): GoodPoint[] {
  const dyn = e.mode === 'reps';
  const pts: GoodPoint[] = [];
  switch (e.pattern) {
    case 'squat':
      pts.push(NEUTRAL_SPINE, SQUAT_DEPTH, KNEES_FORWARD, TOES_OUT);
      break;
    case 'lunge':
      pts.push(KNEE_AXIS, STRETCH);
      break;
    case 'hinge':
      pts.push(NEUTRAL_SPINE, STRETCH);
      break;
    case 'push_h':
      pts.push(ARMS_45, STRETCH);
      break;
    case 'push_v':
    case 'pull_v':
    case 'pull_h':
      pts.push(STRETCH, NO_MOMENTUM);
      break;
    case 'isolation':
      if (dyn) pts.push(STRETCH, NO_MOMENTUM);
      break;
    case 'calf':
      pts.push(CALF_STRETCH);
      break;
    case 'core_flex':
      if (dyn) pts.push(NO_MOMENTUM);
      break;
    case 'core_anti':
      if (PLANKS.has(e.id)) pts.push(PLANK_TILT);
      break;
  }
  if (dyn) pts.push(TEMPO);
  if (e.loadable && e.compound) pts.push(BRACE);
  return pts;
}

// ---------------- Erreurs ----------------

export const FAULTS: Record<FaultId, Fault> = {
  round_back: {
    id: 'round_back',
    view: 'side',
    label: 'Dos rond',
    see: 'Le bas du dos s’arrondit pour descendre, au lieu que les hanches reculent.',
    why: 'Pencher le buste en arrondissant le dos plutôt qu’en pliant les hanches réduit la tolérance de la colonne aux charges de compression et augmente le cisaillement. Sur un modèle animal, des flexions-extensions répétées sous charge ont provoqué des hernies discales.',
    evidence: 'Revue biomécanique · étude en laboratoire sur modèle animal',
    sources: ['straub-powers-2024', 'callaghan-mcgill-2001'],
  },
  knees_in: {
    id: 'knees_in',
    view: 'front',
    label: 'Genoux qui rentrent',
    see: 'Pendant la descente, les genoux quittent l’axe des pieds et tombent vers l’intérieur.',
    why: 'Chez 205 sportives suivies une saison, un genou qui rentrait davantage à la réception de saut prédisait la rupture du ligament croisé antérieur. L’étude porte sur des sauts, pas sur des mouvements lents : la consigne prudente reste de garder le genou dans l’axe du pied. Ouvrir légèrement les pieds réduit cette contrainte.',
    evidence: 'Étude prospective (réception de saut) · revue biomécanique',
    sources: ['hewett-2005', 'straub-powers-2024'],
  },
  elbows_flare: {
    id: 'elbows_flare',
    view: 'front',
    label: 'Coudes à 90°',
    see: 'Les bras s’écartent à l’horizontale, coudes à hauteur des épaules.',
    why: 'Dans une étude sur la pompe, les bras écartés à environ 90° modifiaient le mouvement de l’omoplate ; les auteurs concluent que cette position peut placer l’omoplate en position de conflit (impingement).',
    evidence: 'Étude en laboratoire (16 personnes)',
    sources: ['suprak-2013'],
  },
  short_rom: {
    id: 'short_rom',
    view: 'side',
    label: 'Amplitude raccourcie',
    see: 'La répétition s’arrête avant la position étirée : demi-répétitions.',
    why: 'Les revues d’études trouvent en général plus de prise de muscle avec une amplitude complète, et la partie la plus utile est la position où le muscle est étiré. S’arrêter avant prive le muscle de cette partie.',
    evidence: 'Revue systématique · revue narrative',
    sources: ['schoenfeld-grgic-2020', 'androulakis-2023'],
  },
  momentum: {
    id: 'momentum',
    view: 'side',
    label: 'Élan',
    see: 'Le corps se balance pour lancer la charge, la montée est jetée.',
    why: 'La revue recommande de limiter l’élan quand c’est possible, pour que le muscle visé fasse le travail. Elle précise que l’effet de l’élan sur la prise de muscle n’a pas encore été mesuré directement.',
    evidence: 'Recommandation de revue (preuves directes limitées)',
    sources: ['androulakis-2023'],
  },
  hips_sag: {
    id: 'hips_sag',
    view: 'side',
    label: 'Bassin qui s’affaisse',
    see: 'Le ventre descend vers le sol et le bas du dos se creuse.',
    why: 'Une étude a mesuré davantage d’activité des abdominaux avec le bassin légèrement rentré qu’en planche classique. Laisser le bassin s’affaisser va dans le sens opposé.',
    evidence: 'Étude électromyographique (19 personnes)',
    sources: ['schoenfeld-2014-plank'],
  },
};

/** Index de la pose clé où le muscle travaillé est étiré (animations à 2 poses). */
const STRETCHED_KEY: Record<string, 0 | 1> = {
  // pompes / développés : en bas
  pushup: 1, wide_pushup: 1, close_pushup: 1, diamond_pushup: 1, knee_pushup: 1, incline_pushup: 1, decline_pushup: 1, backpack_pushup: 1, db_bench_press: 1,
  pike_pushup: 1, elevated_pike_pushup: 1,
  // squats / fentes / charnière : en bas
  bodyweight_squat: 1, chair_squat: 1, goblet_squat: 1, kb_goblet_squat: 1, backpack_squat: 1, cyclist_squat: 1,
  split_squat: 1, bulgarian_split_squat: 1, db_bulgarian_split_squat: 1,
  db_rdl: 1, backpack_rdl: 1, single_leg_rdl: 1, db_single_leg_rdl: 1, kb_deadlift: 1,
  // tirages : bras tendus au départ
  pullup: 0, chinup: 0, weighted_pullup: 0, assisted_pullup: 0, band_pulldown: 0, db_row: 0, kb_row: 0, backpack_row: 0, band_row: 0,
  // développé épaules : mains aux épaules au départ
  db_shoulder_press: 0, backpack_press: 0, kb_press: 0,
  // isolation
  db_curl: 0, hammer_curl: 0, band_curl: 0, backpack_curl: 0, kb_curl: 0, db_lateral_raise: 0, band_lateral_raise: 0,
  db_overhead_extension: 1, band_pushdown: 0,
};

const FAULTS_BY_EXERCISE: Record<string, FaultId[]> = {};
const add = (ids: string[], f: FaultId) => ids.forEach((id) => (FAULTS_BY_EXERCISE[id] ??= []).push(f));
add(['db_rdl', 'backpack_rdl', 'single_leg_rdl', 'db_single_leg_rdl', 'kb_deadlift', 'kb_swing', 'db_row', 'kb_row', 'backpack_row', 'goblet_squat', 'kb_goblet_squat', 'backpack_squat'], 'round_back');
add(['bodyweight_squat', 'chair_squat', 'goblet_squat', 'kb_goblet_squat', 'backpack_squat', 'cyclist_squat', 'jump_squat', 'split_squat', 'reverse_lunge', 'forward_lunge', 'bulgarian_split_squat', 'db_bulgarian_split_squat', 'step_up'], 'knees_in');
add(['pushup', 'wide_pushup', 'close_pushup', 'diamond_pushup', 'knee_pushup', 'incline_pushup', 'decline_pushup', 'backpack_pushup', 'wall_pushup', 'db_bench_press', 'db_floor_press'], 'elbows_flare');
add(['plank', 'knee_plank', 'long_lever_plank'], 'hips_sag');
add(['db_curl', 'hammer_curl', 'band_curl', 'backpack_curl', 'kb_curl', 'pullup', 'chinup', 'weighted_pullup', 'db_row', 'kb_row', 'backpack_row'], 'momentum');
add(Object.keys(STRETCHED_KEY), 'short_rom');

/** Erreurs démontrables (sourcées) pour un exercice et son animation. */
export function exerciseFaults(e: Exercise, anim: Anim | undefined): Fault[] {
  if (!anim) return [];
  return (FAULTS_BY_EXERCISE[e.id] ?? []).filter((f) => applyFault(e.id, anim, f) !== null).slice(0, 3).map((f) => FAULTS[f]);
}

// ---------------- Transformations du mouvement ----------------

const relabel = (tl: Anim['tl'], label: string): Anim['tl'] => tl.map(([a, b, d]) => [a, b, d, label]);

function sagPose(k: Pose): Pose {
  if ((k.root !== 'ankle' && k.root !== 'knee') || k.thigh === undefined) return k;
  const legLen = k.root === 'ankle' ? 88 : 44;
  const legA = k.thigh - 180;
  const rad = (d: number) => (d * Math.PI) / 180;
  const shoulderY = k.at[1] + legLen * Math.sin(rad(legA)) + 52 * Math.sin(rad(k.torso));
  const newLeg = legA * 0.25;
  const hipY = k.at[1] + legLen * Math.sin(rad(newLeg));
  const torso = (Math.asin(Math.max(-1, Math.min(1, (shoulderY - hipY) / 52))) * 180) / Math.PI;
  return { ...k, thigh: newLeg + 180, shin: k.root === 'ankle' ? newLeg + 180 : k.shin, torso, head: torso - 6, spine: -10 };
}

/**
 * Version fautive d'une animation, ou null si l'erreur ne peut pas être montrée fidèlement sur ce mouvement.
 */
export function applyFault(id: string, anim: Anim, f: FaultId): Anim | null {
  const side = (anim.view ?? 'side') === 'side';
  const label = `À éviter : ${FAULTS[f].label.toLowerCase()}`;
  switch (f) {
    case 'round_back': {
      if (!side || !anim.keys.some((k) => k.torso < 75)) return null;
      return { ...anim, keys: anim.keys.map((k) => (k.torso < 75 ? { ...k, spine: (k.spine ?? 0) + 14, head: (k.head ?? k.torso) - 18 } : k)), tl: relabel(anim.tl, label) };
    }
    case 'knees_in':
      if (!side) return null;
      return { ...anim, keys: anim.keys.map((k) => ({ ...k, kneeOut: -22 })), tl: relabel(anim.tl, label) };
    case 'elbows_flare':
      if (!side) return null;
      return { ...anim, keys: anim.keys.map((k) => ({ ...k, elbowOut: 70 })), tl: relabel(anim.tl, label) };
    case 'short_rom': {
      const s = STRETCHED_KEY[id];
      if (s === undefined || anim.keys.length !== 2) return null;
      const keys = [...anim.keys];
      keys[s] = lerpPose(anim.keys[s], anim.keys[1 - s], 0.5, anim.view ?? 'side');
      return { ...anim, keys, tl: relabel(anim.tl, label) };
    }
    case 'momentum': {
      if (!side || anim.keys.length !== 2) return null;
      const [a, b] = anim.keys;
      const pull = id.includes('pullup') || id === 'chinup';
      const keys: Pose[] = pull
        ? [{ ...a, torso: a.torso - 10, thigh: (a.thigh ?? -100) - 25, shin: (a.shin ?? -112) - 25 }, { ...b, torso: b.torso + 18, thigh: (b.thigh ?? -100) + 75, shin: (b.shin ?? -112) + 20 }]
        : a.torso < 60
          ? [a, { ...b, torso: b.torso + 28 }]
          : [{ ...a, torso: a.torso - 16, head: (a.head ?? a.torso) - 16 }, { ...b, torso: b.torso + 22, head: (b.head ?? b.torso) + 22 }];
      // montée jetée : la phase concentrique dure deux fois moins longtemps
      const tl = anim.tl.map(([x, y, d]) => [x, y, x === 0 && y === 1 ? d * 0.45 : d, label] as [number, number, number, string]);
      return { ...anim, keys, tl };
    }
    case 'hips_sag': {
      if (!side || !anim.keys.every((k) => k.root === 'ankle' || k.root === 'knee')) return null;
      return { ...anim, keys: anim.keys.map(sagPose), tl: relabel(anim.tl, label) };
    }
  }
}
