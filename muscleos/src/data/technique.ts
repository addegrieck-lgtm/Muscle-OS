import type { MovementPattern, MuscleGroupId } from '../types/models';

/**
 * Guide technique commun à chaque famille de mouvements : posture, respiration, tempo, amplitude.
 * Complète les consignes propres à chaque exercice.
 */
export const PATTERN_GUIDE: Record<MovementPattern, { family: string; posture: string; breathing: string; tempo: string; range: string }> = {
  push_h: {
    family: 'Poussée horizontale (pompes, développé)',
    posture: 'Corps gainé et aligné, omoplates serrées et basses, coudes à environ 45° du buste.',
    breathing: 'Inspire en descendant, expire en poussant.',
    tempo: 'Descente contrôlée en 2 à 3 s, courte pause, poussée dynamique.',
    range: 'Descends jusqu’à ce que la poitrine frôle le support, sans perdre l’alignement.',
  },
  push_v: {
    family: 'Poussée verticale (développé au-dessus de la tête, pompes piquées)',
    posture: 'Côtes rentrées, fessiers serrés pour ne pas cambrer, tête qui passe sous les bras en fin de mouvement.',
    breathing: 'Inspire et gaine avant de pousser, expire en fin de poussée.',
    tempo: 'Descente en 2 s, montée dynamique.',
    range: 'Des mains à hauteur d’épaules jusqu’aux bras tendus au-dessus de la tête.',
  },
  pull_h: {
    family: 'Tirage horizontal (rowing)',
    posture: 'Dos plat, poitrine sortie ; commence le mouvement en serrant les omoplates, puis tire avec les coudes.',
    breathing: 'Expire en tirant, inspire en relâchant.',
    tempo: 'Tirage dynamique, 1 s de contraction en fin de mouvement, retour en 2 s.',
    range: 'Bras tendus en bas, coudes derrière le buste en haut.',
  },
  pull_v: {
    family: 'Tirage vertical (tractions)',
    posture: 'Épaules basses (loin des oreilles) avant de tirer, gainage pour éviter le balancement.',
    breathing: 'Expire en montant, inspire en descendant.',
    tempo: 'Montée dynamique, descente lente en 2 à 3 s.',
    range: 'Bras quasi tendus en bas, menton au-dessus de la barre (ou poitrine vers la barre) en haut.',
  },
  squat: {
    family: 'Squat',
    posture: 'Pieds à largeur d’épaules, genoux dans l’axe des pieds, poids réparti sur tout le pied, dos neutre.',
    breathing: 'Grande inspiration et gainage avant de descendre, expire en remontant (après le point le plus dur).',
    tempo: 'Descente en 2 à 3 s, remontée dynamique.',
    range: 'Cuisses au moins parallèles au sol si ta mobilité le permet, sans arrondir le bas du dos.',
  },
  hinge: {
    family: 'Charnière de hanche (soulevé de terre, good morning, pont)',
    posture: 'Le mouvement vient des hanches qui reculent ; dos plat du bassin à la nuque, genoux légèrement fléchis.',
    breathing: 'Inspire et gaine en bas ou avant de descendre, expire en remontant.',
    tempo: 'Descente contrôlée en 2 à 3 s, remontée en poussant les hanches vers l’avant.',
    range: 'Descends tant que le dos reste plat (étirement des ischio-jambiers), jamais au-delà.',
  },
  lunge: {
    family: 'Fente et travail unilatéral',
    posture: 'Buste droit ou légèrement penché, genou avant dans l’axe du pied, bassin de face.',
    breathing: 'Inspire en descendant, expire en remontant.',
    tempo: 'Descente en 2 s, remontée en poussant dans le talon avant.',
    range: 'Genou arrière près du sol, genou avant à environ 90°.',
  },
  isolation: {
    family: 'Isolation (un seul muscle)',
    posture: 'Seule l’articulation travaillée bouge ; le reste du corps est immobile.',
    breathing: 'Expire pendant l’effort, inspire au retour.',
    tempo: 'Mouvement lent et contrôlé, 1 s de contraction, retour en 2 à 3 s. Pas d’élan.',
    range: 'Amplitude complète, en gardant la tension sur le muscle.',
  },
  core_anti: {
    family: 'Gainage (anti-mouvement)',
    posture: 'Bassin légèrement basculé (rentre le nombril, serre les fessiers), corps aligné, nuque dans le prolongement.',
    breathing: 'Respire normalement en petites respirations, sans bloquer.',
    tempo: 'Position tenue ou mouvements très lents des membres.',
    range: 'Arrête dès que le bas du dos se creuse ou que les hanches tombent.',
  },
  core_flex: {
    family: 'Abdominaux en flexion / rotation',
    posture: 'Enroule la colonne vertèbre par vertèbre, menton légèrement rentré, sans tirer sur la nuque.',
    breathing: 'Expire en enroulant (contraction), inspire au retour.',
    tempo: 'Contraction de 1 s, retour lent en 2 s.',
    range: 'Petite amplitude bien contrôlée plutôt que grand mouvement avec élan.',
  },
  calf: {
    family: 'Mollets',
    posture: 'Jambes tendues (sans verrouiller), poids sur l’avant du pied, chevilles alignées.',
    breathing: 'Expire en montant, inspire en descendant.',
    tempo: '1 s en haut, descente en 2 à 3 s, 1 s d’étirement en bas.',
    range: 'Talon le plus bas possible puis le plus haut possible.',
  },
};

/** Rôle de chaque muscle : « ce que tu travailles ». */
export const MUSCLE_ROLE: Record<MuscleGroupId, string> = {
  chest: 'Rapproche les bras devant toi et pousse vers l’avant (pompes, coups droits).',
  shoulders: 'Lève et fait tourner les bras dans toutes les directions ; stabilise l’épaule.',
  traps: 'Hausse, serre et stabilise les omoplates ; protège la nuque.',
  lats: 'Tire les bras vers le bas et vers l’arrière (tractions, rowing) ; donne la largeur du dos.',
  biceps: 'Plie le coude et tourne l’avant-bras paume vers le haut.',
  triceps: 'Tend le coude : toutes les poussées et les coups de poing.',
  forearms: 'Ferme la main et stabilise le poignet (préhension).',
  abs: 'Enroule le tronc et empêche le bas du dos de se creuser.',
  obliques: 'Fait tourner et incliner le tronc ; transmet la force des jambes aux bras.',
  lower_back: 'Maintient la colonne droite et redresse le buste.',
  glutes: 'Tend et ouvre la hanche : se relever, sauter, sprinter, stabiliser le bassin.',
  quads: 'Tend le genou : squat, montée, saut.',
  hamstrings: 'Plie le genou et tend la hanche ; freine la course et protège le genou.',
  adductors: 'Rapproche les jambes et stabilise le bassin.',
  calves: 'Tend la cheville : marche, course, sauts, appuis sur l’avant du pied.',
};
