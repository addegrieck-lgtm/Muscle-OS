import type { CardioEquipment, GoalId, Level } from '../types/models';

/**
 * Catalogue des défis quotidiens « MuscleOS Challenge ».
 * Écrit à la main : chaque défi a un objectif mesurable, une durée réaliste et des consignes sûres.
 * Les défis de musculation sont au poids du corps (aucun matériel imposé).
 */

export type ChallengeCategory = 'musculation' | 'cardio' | 'mma' | 'mobilite' | 'souplesse' | 'nutrition' | 'recuperation';
export type ChallengeIntensity = 'low' | 'moderate' | 'high';

export type ChallengeValidation =
  /** l'utilisateur confirme l'avoir fait */
  | { kind: 'check' }
  /** minuteur guidé, puis confirmation */
  | { kind: 'timer'; seconds: number }
  /** mesuré automatiquement sur le suivi du jour */
  | { kind: 'metric'; metric: 'water' | 'protein' };

export interface Challenge {
  id: string;
  category: ChallengeCategory;
  title: string;
  description: string;
  /** objectif mesurable ; peut varier selon le niveau */
  objective: string | Record<Level, string>;
  durationMin: number;
  /** 1 = accessible, 3 = exigeant */
  difficulty: 1 | 2 | 3;
  intensity: ChallengeIntensity;
  instructions: string[];
  validation: ChallengeValidation;
  /** matériel cardio requis (sinon le défi n'est pas proposé) */
  requires?: CardioEquipment;
  /** niveau minimum */
  minLevel?: Level;
}

export const CATEGORY_LABEL: Record<ChallengeCategory, string> = {
  musculation: 'Musculation',
  cardio: 'Cardio',
  mma: 'MMA',
  mobilite: 'Mobilité',
  souplesse: 'Souplesse',
  nutrition: 'Nutrition',
  recuperation: 'Récupération',
};

export const INTENSITY_LABEL: Record<ChallengeIntensity, string> = { low: 'Douce', moderate: 'Modérée', high: 'Soutenue' };

/** Catégories favorisées par objectif (pondération du tirage, jamais exclusive). */
export const GOAL_AFFINITY: Record<GoalId, ChallengeCategory[]> = {
  muscle_gain: ['musculation', 'nutrition'],
  recomp: ['musculation', 'nutrition', 'cardio'],
  fat_loss: ['cardio', 'nutrition'],
  cardio: ['cardio', 'mma'],
  strength: ['musculation', 'recuperation'],
  general: ['mma', 'mobilite', 'cardio'],
  mobility: ['mobilite', 'souplesse'],
};

export const CHALLENGES: Challenge[] = [
  // ---------- Musculation (poids du corps) ----------
  {
    id: 'mu-pushups-day',
    category: 'musculation',
    title: 'Pompes réparties',
    description: 'Accumule des pompes propres au fil de la journée, en petites séries sans aller à l’échec.',
    objective: { beginner: '30 pompes (sur les genoux possible)', intermediate: '60 pompes', advanced: '100 pompes' },
    durationMin: 10,
    difficulty: 2,
    intensity: 'moderate',
    instructions: [
      'Fais des séries de 5 à 15 répétitions, en gardant 2-3 répétitions en réserve.',
      'Corps gainé de la tête aux talons, coudes à environ 45° du buste.',
      'Espace les séries d’au moins 30 minutes.',
      'Arrête au premier signe de douleur à l’épaule ou au poignet.',
    ],
    validation: { kind: 'check' },
  },
  {
    id: 'mu-wall-sit',
    category: 'musculation',
    title: 'Chaise contre le mur',
    description: 'Un classique pour les cuisses, sans matériel et sans impact.',
    objective: { beginner: '3 × 30 s', intermediate: '3 × 45 s', advanced: '3 × 60 s' },
    durationMin: 6,
    difficulty: 2,
    intensity: 'moderate',
    instructions: ['Dos plaqué au mur, genoux à 90° au-dessus des chevilles.', 'Respire calmement, ne bloque pas ta respiration.', '1 minute de repos entre les séries.'],
    validation: { kind: 'check' },
  },
  {
    id: 'mu-plank',
    category: 'musculation',
    title: 'Gainage du jour',
    description: 'Planche frontale et latérale pour un tronc solide.',
    objective: { beginner: '3 × 20 s par position', intermediate: '3 × 40 s par position', advanced: '3 × 60 s par position' },
    durationMin: 8,
    difficulty: 2,
    intensity: 'moderate',
    instructions: ['Planche sur les avant-bras, bassin aligné (ni creusé, ni relevé).', 'Puis planche latérale de chaque côté.', 'Arrête la série dès que la position se dégrade.'],
    validation: { kind: 'check' },
  },
  {
    id: 'mu-squat-ladder',
    category: 'musculation',
    title: 'Échelle de squats',
    description: 'Monte en répétitions puis redescends, avec une technique irréprochable.',
    objective: { beginner: '1-2-3-4-5-4-3-2-1 squats (25)', intermediate: '2-4-6-8-10-8-6-4-2 (50)', advanced: '3-6-9-12-15-12-9-6-3 (75)' },
    durationMin: 10,
    difficulty: 3,
    intensity: 'high',
    instructions: ['Pieds largeur d’épaules, genoux dans l’axe des pieds.', 'Descends au moins à la parallèle si ta mobilité le permet.', 'Repos libre entre les paliers : la qualité avant la vitesse.'],
    validation: { kind: 'check' },
    minLevel: 'intermediate',
  },
  {
    id: 'mu-tempo-pushups',
    category: 'musculation',
    title: 'Pompes au ralenti',
    description: 'Descente en 3 secondes : moins de répétitions, plus de contrôle.',
    objective: { beginner: '3 × 5 (genoux possible)', intermediate: '3 × 8', advanced: '4 × 10' },
    durationMin: 8,
    difficulty: 2,
    intensity: 'moderate',
    instructions: ['Descends en comptant 3 secondes, remonte en 1 seconde.', 'Pause d’une seconde en bas sans te relâcher.', '90 s de repos entre les séries.'],
    validation: { kind: 'check' },
  },

  // ---------- Cardio ----------
  {
    id: 'ca-walk-30',
    category: 'cardio',
    title: 'Marche active',
    description: 'Une marche à allure soutenue mais confortable : tu peux parler sans être essoufflé.',
    objective: '30 minutes de marche continue',
    durationMin: 30,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Allure où tu peux tenir une conversation.', 'Grandis-toi, balance les bras.', 'Fractionne en 2 × 15 min si besoin.'],
    validation: { kind: 'check' },
  },
  {
    id: 'ca-steps',
    category: 'cardio',
    title: 'Journée en mouvement',
    description: 'Ajoute du mouvement sans séance : escaliers, trajets à pied, pauses actives.',
    objective: '3 pauses actives de 5 minutes',
    durationMin: 15,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Toutes les 2 heures, lève-toi et marche 5 minutes.', 'Prends les escaliers quand c’est possible.', 'Coche chaque pause dans les consignes.'],
    validation: { kind: 'check' },
  },
  {
    id: 'ca-knees',
    category: 'cardio',
    title: 'Montées de genoux',
    description: 'Un court bloc d’intervalles sans matériel pour monter le cardio.',
    objective: { beginner: '6 × 20 s, 40 s de repos', intermediate: '8 × 30 s, 30 s de repos', advanced: '10 × 30 s, 20 s de repos' },
    durationMin: 10,
    difficulty: 2,
    intensity: 'high',
    instructions: ['Échauffe-toi 3 minutes en marchant sur place.', 'Genoux à hauteur de hanches, appuis légers sur l’avant du pied.', 'Ralentis si tu ne peux plus dire une phrase courte.'],
    validation: { kind: 'timer', seconds: 8 * 60 },
    minLevel: 'intermediate',
  },
  {
    id: 'ca-rope',
    category: 'cardio',
    title: 'Corde à sauter',
    description: 'Coordination et cardio en quelques minutes.',
    objective: { beginner: '8 × 30 s', intermediate: '10 × 45 s', advanced: '10 × 1 min' },
    durationMin: 12,
    difficulty: 3,
    intensity: 'high',
    instructions: ['Sauts bas, sur l’avant du pied, poignets qui tournent.', 'Repos égal au temps d’effort.', 'Sol souple de préférence.'],
    validation: { kind: 'check' },
    requires: 'jump_rope',
  },
  {
    id: 'ca-easy-spin',
    category: 'cardio',
    title: 'Cardio très facile',
    description: 'Une zone 1 qui aide à récupérer : vélo, marche ou footing très lent.',
    objective: '20 minutes en aisance respiratoire',
    durationMin: 20,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Respiration nasale possible pendant tout l’effort.', 'Aucune accélération.', 'Termine plus frais qu’au départ.'],
    validation: { kind: 'check' },
  },

  // ---------- MMA ----------
  {
    id: 'mm-shadow',
    category: 'mma',
    title: 'Shadow boxing',
    description: 'Rounds d’enchaînements dans le vide : garde, déplacements, jab-cross.',
    objective: { beginner: '3 rounds de 1 min 30', intermediate: '3 rounds de 2 min', advanced: '5 rounds de 2 min' },
    durationMin: 10,
    difficulty: 2,
    intensity: 'moderate',
    instructions: ['Garde haute, menton rentré, coudes près du corps.', 'Expire à chaque frappe, ne verrouille pas les coudes.', '1 minute de repos entre les rounds.'],
    validation: { kind: 'timer', seconds: 6 * 60 },
  },
  {
    id: 'mm-footwork',
    category: 'mma',
    title: 'Déplacements en garde',
    description: 'Technique pure à faible intensité : pas chassés, pivots, retours en garde.',
    objective: '5 minutes de déplacements continus',
    durationMin: 6,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Le pied qui part en premier est celui de la direction visée.', 'Ne croise jamais les pieds.', 'Reste léger, genoux souples.'],
    validation: { kind: 'timer', seconds: 5 * 60 },
  },
  {
    id: 'mm-slow-tech',
    category: 'mma',
    title: 'Technique au ralenti',
    description: 'Frappes lentes et parfaites, devant un miroir si possible.',
    objective: '50 jab-cross au ralenti, 20 par côté en low kick contrôlé',
    durationMin: 10,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Décompose : rotation du pied, de la hanche, puis du poing.', 'Reviens en garde à chaque frappe.', 'Vitesse lente : la qualité est l’objectif.'],
    validation: { kind: 'check' },
  },
  {
    id: 'mm-sprawl',
    category: 'mma',
    title: 'Sprawls',
    description: 'La défense de lutte la plus utile, aussi un excellent travail cardio.',
    objective: { beginner: '4 × 4', intermediate: '5 × 6', advanced: '6 × 8' },
    durationMin: 10,
    difficulty: 3,
    intensity: 'high',
    instructions: ['Jambes projetées en arrière, hanches plaquées vers le sol.', 'Reviens aussitôt en garde.', '45 s de repos entre les séries.'],
    validation: { kind: 'check' },
    minLevel: 'intermediate',
  },

  // ---------- Mobilité ----------
  {
    id: 'mo-hips',
    category: 'mobilite',
    title: 'Hanches libres',
    description: 'Ouvre les hanches avec le 90/90 et le squat profond.',
    objective: '8 minutes : 90/90, squat profond, fente basse',
    durationMin: 8,
    difficulty: 1,
    intensity: 'low',
    instructions: ['90/90 : 6 transitions lentes de chaque côté.', 'Squat profond tenu 2 × 45 s, talons au sol si possible.', 'Fente basse 45 s par côté, bassin rentré.'],
    validation: { kind: 'timer', seconds: 8 * 60 },
  },
  {
    id: 'mo-thoracic',
    category: 'mobilite',
    title: 'Haut du dos mobile',
    description: 'Rotations et extensions thoraciques contre la posture assise.',
    objective: '3 exercices × 10 répétitions lentes',
    durationMin: 6,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Rotations à quatre pattes, main derrière la tête : 10 par côté.', 'Chat-vache : 10 cycles respirés.', 'Ouvertures de livre allongé sur le côté : 10 par côté.'],
    validation: { kind: 'check' },
  },
  {
    id: 'mo-ankles',
    category: 'mobilite',
    title: 'Chevilles et genoux',
    description: 'Une meilleure flexion de cheville améliore squat, course et appuis.',
    objective: '3 × 10 avancées de genou par cheville',
    durationMin: 5,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Face au mur, pied à une main de distance.', 'Pousse le genou vers le mur sans décoller le talon.', 'Mouvement lent et contrôlé.'],
    validation: { kind: 'check' },
  },
  {
    id: 'mo-shoulders',
    category: 'mobilite',
    title: 'Épaules fluides',
    description: 'Cercles, glissés au mur et rotations pour des épaules plus libres.',
    objective: '6 minutes de routine épaules',
    durationMin: 6,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Cercles de bras lents : 10 dans chaque sens.', 'Glissés au mur (wall slides) : 2 × 10.', 'Rotations externes coude au corps : 2 × 12.'],
    validation: { kind: 'timer', seconds: 6 * 60 },
  },

  // ---------- Souplesse ----------
  {
    id: 'so-hamstrings',
    category: 'souplesse',
    title: 'Ischios détendus',
    description: 'Étirements doux de l’arrière des cuisses, sans rebond.',
    objective: '3 × 40 s par jambe',
    durationMin: 6,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Allongé, jambe tendue vers le plafond avec une sangle ou une serviette.', 'Tension légère (3/10), jamais de douleur.', 'Expire longuement pour relâcher.'],
    validation: { kind: 'timer', seconds: 5 * 60 },
  },
  {
    id: 'so-hipflexors',
    category: 'souplesse',
    title: 'Fléchisseurs de hanche',
    description: 'L’étirement idéal après une journée assise.',
    objective: '3 × 45 s par côté',
    durationMin: 6,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Fente un genou au sol, bassin rentré (rétroversion).', 'Serre le fessier de la jambe arrière.', 'Bras du côté étiré levé pour accentuer.'],
    validation: { kind: 'timer', seconds: 5 * 60 },
  },
  {
    id: 'so-full',
    category: 'souplesse',
    title: 'Étirements du soir',
    description: 'Une séquence calme du haut et du bas du corps avant de dormir.',
    objective: '10 minutes, 6 positions de 1 min 30',
    durationMin: 10,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Posture de l’enfant, pigeon de chaque côté, papillon.', 'Torsion allongée de chaque côté.', 'Respiration lente, épaules relâchées.'],
    validation: { kind: 'timer', seconds: 9 * 60 },
  },

  // ---------- Nutrition ----------
  {
    id: 'nu-water',
    category: 'nutrition',
    title: 'Hydratation complète',
    description: 'Atteins ton objectif d’eau du jour, réparti sur la journée.',
    objective: 'Atteindre ton objectif d’eau',
    durationMin: 0,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Un grand verre au réveil.', 'Un verre à chaque repas.', 'Note chaque verre avec le bouton +25 cl.'],
    validation: { kind: 'metric', metric: 'water' },
  },
  {
    id: 'nu-protein',
    category: 'nutrition',
    title: 'Protéines au rendez-vous',
    description: 'Atteins ta cible de protéines en les répartissant sur 3 à 4 repas.',
    objective: 'Atteindre ta cible de protéines',
    durationMin: 0,
    difficulty: 2,
    intensity: 'low',
    instructions: ['Une source de protéines à chaque repas.', 'Coche tes repas dans Nutrition au fil de la journée.', 'Une collation (skyr, œufs, fromage blanc) si tu es en retard.'],
    validation: { kind: 'metric', metric: 'protein' },
  },
  {
    id: 'nu-veggies',
    category: 'nutrition',
    title: 'Légumes à deux repas',
    description: 'Une demi-assiette de légumes au déjeuner et au dîner.',
    objective: '2 repas avec une demi-assiette de légumes',
    durationMin: 0,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Crus ou cuits, frais ou surgelés : tout compte.', 'Commence le repas par les légumes.'],
    validation: { kind: 'check' },
  },
  {
    id: 'nu-nosugar',
    category: 'nutrition',
    title: 'Boissons sans sucre',
    description: 'Eau, café, thé, infusions : aucune boisson sucrée aujourd’hui.',
    objective: '0 boisson sucrée sur la journée',
    durationMin: 0,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Garde une bouteille d’eau à portée de main.', 'Eau pétillante + citron si tu as envie de goût.'],
    validation: { kind: 'check' },
  },

  // ---------- Récupération ----------
  {
    id: 're-breath',
    category: 'recuperation',
    title: 'Respiration lente',
    description: 'Respiration 4 s inspiration / 6 s expiration pour faire redescendre le système nerveux.',
    objective: '5 minutes de respiration 4-6',
    durationMin: 5,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Assis ou allongé, une main sur le ventre.', 'Inspire 4 s par le nez, expire 6 s par la bouche.', 'Si tu as la tête qui tourne, reprends une respiration normale.'],
    validation: { kind: 'timer', seconds: 5 * 60 },
  },
  {
    id: 're-sleep',
    category: 'recuperation',
    title: 'Coucher plus tôt',
    description: 'Le sommeil est ton premier outil de progression.',
    objective: 'Au lit 30 minutes plus tôt que d’habitude',
    durationMin: 0,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Programme un rappel 45 minutes avant.', 'Lumière tamisée, pas d’écran au lit.', 'Valide le lendemain matin si tu préfères, ce défi compte pour aujourd’hui.'],
    validation: { kind: 'check' },
  },
  {
    id: 're-walk',
    category: 'recuperation',
    title: 'Marche digestive',
    description: 'Une marche tranquille après un repas aide la récupération et la digestion.',
    objective: '10 minutes après le déjeuner ou le dîner',
    durationMin: 10,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Allure très tranquille.', 'Profites-en pour couper les écrans.'],
    validation: { kind: 'check' },
  },
  {
    id: 're-selfmassage',
    category: 'recuperation',
    title: 'Auto-massage',
    description: 'Rouleau ou balle sur les zones tendues, en douceur.',
    objective: '8 minutes, 1 minute par zone',
    durationMin: 8,
    difficulty: 1,
    intensity: 'low',
    instructions: ['Mollets, quadriceps, fessiers, haut du dos.', 'Pression modérée, jamais sur une articulation ou une zone douloureuse.', 'Sans rouleau : une balle de tennis ou les mains suffisent.'],
    validation: { kind: 'timer', seconds: 8 * 60 },
  },
  {
    id: 're-screens',
    category: 'recuperation',
    title: 'Soirée sans écran',
    description: 'Coupe les écrans avant de dormir pour un sommeil plus profond.',
    objective: '45 minutes sans écran avant le coucher',
    durationMin: 0,
    difficulty: 2,
    intensity: 'low',
    instructions: ['Mets ton téléphone en mode avion à l’heure prévue.', 'Lecture, étirements, respiration : à toi de choisir.'],
    validation: { kind: 'check' },
  },
];

export const getChallenge = (id: string): Challenge | undefined => CHALLENGES.find((c) => c.id === id);

export function objectiveFor(c: Challenge, level: Level): string {
  return typeof c.objective === 'string' ? c.objective : c.objective[level];
}
