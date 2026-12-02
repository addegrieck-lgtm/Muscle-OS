import type { Level, MuscleGroupId } from '../types/models';

/**
 * Souplesse & mobilité : mouvements documentés, routines guidées et tests d'auto-évaluation.
 *
 * Repères : étirements statiques 30-60 s par muscle et par jour pour gagner en amplitude
 * (ACSM, garber-2011 ; behm-2016), mobilité dynamique avant l'effort, étirements statiques
 * plutôt après la séance ou à distance. La régularité compte plus que l'intensité :
 * 10 minutes par jour valent mieux qu'une heure par semaine.
 */

export type MobilityKind = 'articulaire' | 'dynamique' | 'statique' | 'active';
export type MobilityArea = 'hanches' | 'colonne' | 'epaules' | 'jambes' | 'chevilles' | 'cou_poignets';

export const KIND_LABEL: Record<MobilityKind, string> = {
  articulaire: 'Mobilité articulaire',
  dynamique: 'Étirement dynamique',
  statique: 'Étirement statique',
  active: 'Souplesse active',
};

export const KIND_HINT: Record<MobilityKind, string> = {
  articulaire: 'Mouvements lents dans toute l’amplitude de l’articulation. Idéal au réveil et en échauffement.',
  dynamique: 'Mouvements contrôlés qui amènent progressivement en amplitude. Avant l’effort.',
  statique: 'Position tenue, muscle détendu. Après l’effort ou le soir : c’est ce qui fait gagner le plus d’amplitude.',
  active: 'Tu tiens l’amplitude avec tes propres muscles : la souplesse devient utilisable (kicks, garde basse, squat).',
};

export const AREA_LABEL: Record<MobilityArea, string> = {
  hanches: 'Hanches',
  colonne: 'Dos & colonne',
  epaules: 'Épaules & poitrine',
  jambes: 'Arrière des jambes',
  chevilles: 'Chevilles & mollets',
  cou_poignets: 'Cou & poignets',
};

export interface MobilityMove {
  id: string;
  name: string;
  kind: MobilityKind;
  area: MobilityArea;
  level: Level;
  /** muscles étirés (ou mobilisés) */
  stretched: MuscleGroupId[];
  /** muscles qui travaillent pour tenir la position (souplesse active) */
  active?: MuscleGroupId[];
  /** ce que ce mouvement te libère dans la vie et à l'entraînement */
  benefit: string;
  setup: string[];
  steps: string[];
  cues: string[];
  mistakes: [string, string][];
  breathing: string;
  dose: string;
  perSide?: boolean;
  easier: string;
  harder: string;
  safety?: string;
}

export const MOBILITY_MOVES: MobilityMove[] = [
  {
    id: 'joint_circles',
    name: 'Cercles articulaires',
    kind: 'articulaire',
    area: 'cou_poignets',
    level: 'beginner',
    stretched: ['traps', 'shoulders', 'forearms'],
    benefit: 'Réveille toutes les articulations, du cou aux chevilles : tu te sens moins « rouillé » dès le matin.',
    setup: ['Debout, pieds à largeur de hanches, genoux souples.'],
    steps: [
      'Cou : incline doucement l’oreille vers l’épaule, puis fais rouler le menton vers la poitrine et va de l’autre côté (demi-cercles, jamais la tête en arrière).',
      'Épaules : grands cercles vers l’arrière puis vers l’avant, bras détendus.',
      'Poignets : doigts entrelacés, fais des cercles dans les deux sens.',
      'Hanches : mains sur les hanches, grands cercles du bassin.',
      'Genoux et chevilles : pointe d’un pied au sol, cercles de la cheville ; puis de l’autre côté.',
    ],
    cues: ['Lent et le plus ample possible sans douleur', '5 à 8 cercles par sens', 'Respiration calme', 'Cou : demi-cercles uniquement'],
    mistakes: [
      ['Aller vite, en « secouant »', 'Ralentis : l’amplitude compte plus que la vitesse.'],
      ['Rouler la tête en arrière', 'Reste sur des demi-cercles vers l’avant.'],
      ['Bloquer la respiration', 'Respire par le nez tout au long.'],
    ],
    breathing: 'Respiration nasale lente et régulière.',
    dose: '1 à 2 min au total',
    easier: 'Assis sur une chaise pour le haut du corps.',
    harder: 'Ajoute des cercles de bras complets et des rotations du buste.',
  },
  {
    id: 'cat_cow',
    name: 'Chat-vache',
    kind: 'articulaire',
    area: 'colonne',
    level: 'beginner',
    stretched: ['lower_back', 'abs', 'traps'],
    benefit: 'Assouplit toute la colonne vertèbre par vertèbre : dos moins raide après une journée assise.',
    setup: ['À quatre pattes : mains sous les épaules, genoux sous les hanches, dos plat.'],
    steps: [
      'Vache : en inspirant, laisse le ventre descendre, sors la poitrine, regarde légèrement devant toi.',
      'Chat : en expirant, enroule le dos vers le plafond, rentre le nombril et le menton.',
      'Commence le mouvement par le bassin, puis laisse la vague remonter jusqu’à la tête.',
      'Enchaîne lentement, au rythme de ta respiration.',
    ],
    cues: ['Le bassin initie, la tête termine', 'Bras tendus, épaules loin des oreilles', 'Une respiration = un mouvement', 'Amplitude maximale confortable'],
    mistakes: [
      ['Bouger seulement la tête et les épaules', 'Pense à basculer le bassin d’abord.'],
      ['Aller trop vite', 'Calque le mouvement sur ta respiration.'],
      ['Creuser excessivement en vache', 'Cherche l’allongement, pas l’écrasement du bas du dos.'],
    ],
    breathing: 'Inspire en vache, expire en chat.',
    dose: '8 à 10 cycles lents',
    easier: 'Assis sur une chaise, mains sur les genoux.',
    harder: 'Ajoute un mouvement latéral (regarde ta hanche gauche puis droite).',
  },
  {
    id: 'thoracic_rotation',
    name: 'Rotation du haut du dos à quatre pattes',
    kind: 'articulaire',
    area: 'colonne',
    level: 'beginner',
    stretched: ['obliques', 'chest', 'lats'],
    benefit: 'Libère la rotation du buste : meilleure posture, coups de poing plus amples, moins de raideur entre les omoplates.',
    setup: ['À quatre pattes. Place une main derrière la tête, coude vers le sol.'],
    steps: [
      'Fais descendre le coude vers le bras d’appui (sous la poitrine).',
      'Ouvre ensuite le coude vers le plafond en tournant le buste, regard qui suit le coude.',
      'Les hanches restent immobiles au-dessus des genoux : seul le haut du dos tourne.',
      'Marque 1 s en haut, redescends lentement.',
    ],
    cues: ['Hanches immobiles', 'Le regard suit le coude', 'Expire en ouvrant', 'Mouvement lent'],
    mistakes: [
      ['Les hanches tournent avec le buste', 'Pense « bassin collé à un mur invisible ».'],
      ['Tirer sur la nuque avec la main', 'La main se pose simplement derrière la tête.'],
      ['Bras d’appui plié qui s’effondre', 'Pousse le sol avec la main d’appui.'],
    ],
    breathing: 'Expire en tournant vers le plafond, inspire en revenant.',
    dose: '8 rotations par côté',
    perSide: true,
    easier: 'Assis sur une chaise, bras croisés sur la poitrine, rotations du buste.',
    harder: 'Passe le bras sous le corps (« enfiler l’aiguille ») et tiens 20 s, épaule au sol.',
  },
  {
    id: 'worlds_greatest',
    name: 'Le grand étirement complet',
    kind: 'dynamique',
    area: 'hanches',
    level: 'beginner',
    stretched: ['quads', 'hamstrings', 'adductors', 'glutes', 'obliques'],
    benefit: 'Un seul mouvement pour hanches, aines, arrière des jambes et haut du dos. Le meilleur échauffement si tu as peu de temps.',
    setup: ['Debout, fais un grand pas en avant en fente, pied droit devant.'],
    steps: [
      'Pose les deux mains au sol à l’intérieur du pied droit, genou arrière tendu ou posé.',
      'Descends le coude droit vers le cou-de-pied droit, sans forcer.',
      'Tourne le buste et lève le bras droit vers le plafond, regard sur la main.',
      'Repose la main, puis tends la jambe avant en reculant les hanches (étirement de l’arrière de la cuisse).',
      'Reviens debout et change de côté.',
    ],
    cues: ['Grande fente, hanche basse', 'Dos long', 'Rotation complète vers le plafond', 'Fluide, sans à-coups'],
    mistakes: [
      ['Fente trop courte', 'Fais un vrai grand pas.'],
      ['Arrondir le dos pour atteindre le pied', 'Descends seulement jusqu’où le dos reste long.'],
      ['Genou avant qui rentre vers l’intérieur', 'Genou au-dessus du pied.'],
    ],
    breathing: 'Expire à chaque mise en amplitude.',
    dose: '4 à 5 répétitions par côté',
    perSide: true,
    easier: 'Genou arrière posé sur un coussin, mains sur des livres.',
    harder: 'Tiens chaque position 3 respirations.',
  },
  {
    id: 'hip_9090',
    name: 'Hanches 90/90',
    kind: 'articulaire',
    area: 'hanches',
    level: 'beginner',
    stretched: ['glutes', 'adductors'],
    active: ['glutes', 'obliques'],
    benefit: 'Travaille la rotation des hanches dans les deux sens : s’asseoir par terre facilement, garde basse plus confortable, kicks plus libres.',
    setup: ['Assis au sol, jambe droite devant pliée à 90° (tibia parallèle à toi), jambe gauche sur le côté pliée à 90° derrière.'],
    steps: [
      'Redresse le buste, mains au sol derrière toi si besoin.',
      'Penche-toi légèrement vers l’avant au-dessus du tibia avant, dos droit : 2 à 3 respirations.',
      'Lève les genoux et fais basculer les deux jambes de l’autre côté, comme des essuie-glaces.',
      'Retrouve la position 90/90 de l’autre côté et recommence.',
    ],
    cues: ['Buste grand, poitrine ouverte', 'Les deux genoux à 90°', 'Bascule lente et contrôlée', 'Penche-toi par les hanches, pas en arrondissant le dos'],
    mistakes: [
      ['Dos rond', 'Pose les mains derrière toi et pousse la poitrine en avant.'],
      ['Forcer sur un genou qui tire', 'Ouvre un peu plus l’angle du genou (moins de 90°).'],
      ['Basculer en se jetant d’un côté', 'Contrôle avec les mains au sol.'],
    ],
    breathing: 'Respiration lente ; expire en te penchant.',
    dose: '6 bascules, 3 respirations de chaque côté',
    easier: 'Assis sur un coussin, mains en appui derrière.',
    harder: 'Bascules sans les mains, puis relève le genou arrière du sol 3 s (souplesse active).',
  },
  {
    id: 'deep_squat',
    name: 'Squat profond tenu',
    kind: 'statique',
    area: 'hanches',
    level: 'beginner',
    stretched: ['adductors', 'glutes', 'calves', 'lower_back'],
    benefit: 'La position de repos naturelle du corps : hanches, chevilles et bas du dos plus libres, et ramasser un objet devient facile.',
    setup: ['Pieds un peu plus larges que les hanches, pointes légèrement ouvertes.'],
    steps: [
      'Descends le plus bas possible, talons au sol, en gardant le poids sur tout le pied.',
      'Mains jointes devant la poitrine, coudes à l’intérieur des genoux.',
      'Pousse doucement les genoux vers l’extérieur avec les coudes et grandis le buste.',
      'Reste détendu ; balance doucement le poids d’un pied à l’autre.',
      'Pour te relever, pose les mains sur les genoux et pousse dans le sol.',
    ],
    cues: ['Talons au sol', 'Genoux dans l’axe des pieds', 'Buste le plus droit possible', 'Détends-toi dans la position'],
    mistakes: [
      ['Talons qui décollent', 'Glisse un livre ou une serviette roulée sous les talons au début.'],
      ['Genoux qui rentrent', 'Pousse-les vers l’extérieur avec les coudes.'],
      ['Tout le poids sur les orteils', 'Tiens-toi à un montant de porte pour te reculer.'],
    ],
    breathing: 'Respiration ventrale lente ; chaque expiration te laisse descendre un peu plus.',
    dose: '3 × 30 à 60 s',
    easier: 'Tiens-toi à un montant de porte ou assieds-toi sur un livre épais.',
    harder: 'Accumule 5 min par jour en plusieurs fois ; ajoute des rotations du buste.',
    safety: 'Douleur dans le genou : remonte un peu et ouvre davantage les pieds.',
  },
  {
    id: 'low_lunge',
    name: 'Fente basse : avant de la hanche',
    kind: 'statique',
    area: 'hanches',
    level: 'beginner',
    stretched: ['quads', 'abs'],
    benefit: 'Étire l’avant de la hanche, raccourci par la position assise : bassin libéré, foulée plus ample, moins de tensions dans le bas du dos.',
    setup: ['Genou droit au sol sur un coussin, pied gauche devant, genou gauche au-dessus de la cheville.'],
    steps: [
      'Serre le fessier droit et rentre légèrement le bassin (comme pour remonter la ceinture).',
      'Avance doucement le bassin jusqu’à sentir l’étirement devant la hanche droite.',
      'Garde le buste droit, mains sur le genou avant.',
      'Pour aller plus loin, lève le bras droit et incline-toi légèrement vers la gauche.',
    ],
    cues: ['Fessier arrière serré', 'Bassin rentré, pas cambré', 'Buste droit', 'L’étirement se sent devant la hanche, pas dans le dos'],
    mistakes: [
      ['Cambrer le bas du dos', 'Rentre le bassin et serre le fessier.'],
      ['Genou avant qui dépasse beaucoup le pied', 'Avance le pied avant.'],
      ['Genou arrière douloureux', 'Coussin plié en deux sous le genou.'],
    ],
    breathing: 'Expire en avançant le bassin, puis respire calmement dans la position.',
    dose: '2 × 30 à 45 s par côté',
    perSide: true,
    easier: 'Mains sur une chaise pour l’équilibre.',
    harder: 'Attrape le pied arrière avec la main (étirement du quadriceps en plus).',
  },
  {
    id: 'pigeon',
    name: 'Pigeon',
    kind: 'statique',
    area: 'hanches',
    level: 'intermediate',
    stretched: ['glutes', 'lower_back'],
    benefit: 'Le grand étirement des fessiers et des rotateurs de hanche : hanches plus libres pour les kicks, moins de tensions lombaires.',
    setup: ['À quatre pattes. Avance le genou droit derrière le poignet droit, pied droit vers la hanche gauche.'],
    steps: [
      'Fais glisser la jambe gauche tendue loin derrière toi, dessus du pied au sol.',
      'Garde les hanches de face, à la même hauteur (glisse un coussin sous la fesse droite si elle ne touche pas).',
      'Buste droit d’abord, mains au sol de chaque côté.',
      'Puis penche-toi lentement vers l’avant, sur les avant-bras, dos long.',
    ],
    cues: ['Hanches de face et au même niveau', 'Pied avant fléchi pour protéger le genou', 'Penche-toi par les hanches', 'Relâche la tension à chaque expiration'],
    mistakes: [
      ['Bassin qui bascule sur le côté', 'Coussin sous la fesse avant.'],
      ['Douleur dans le genou avant', 'Ramène le pied plus près de toi ou fais la version allongée sur le dos.'],
      ['Forcer en descendant le buste', 'Reste droit tant que l’étirement est intense.'],
    ],
    breathing: 'Longues expirations par la bouche pour relâcher.',
    dose: '45 à 60 s par côté',
    perSide: true,
    easier: 'Version allongée sur le dos : cheville sur le genou opposé, tire la cuisse vers toi (« figure 4 »).',
    harder: 'Buste posé au sol devant le tibia, bras allongés.',
    safety: 'Toute douleur dans le genou : passe à la version allongée.',
  },
  {
    id: 'butterfly',
    name: 'Papillon',
    kind: 'statique',
    area: 'hanches',
    level: 'beginner',
    stretched: ['adductors'],
    benefit: 'Ouvre l’intérieur des cuisses : garde plus basse et plus stable, coups de pied latéraux plus hauts.',
    setup: ['Assis, plantes des pieds l’une contre l’autre, talons à une distance confortable du bassin.'],
    steps: [
      'Attrape tes chevilles (pas les pieds) et grandis le dos.',
      'Laisse les genoux descendre vers le sol par leur propre poids.',
      'Penche le buste vers l’avant en gardant le dos droit, nombril vers les pieds.',
      'Tu peux appuyer très doucement sur les genoux avec les coudes.',
    ],
    cues: ['Dos droit avant tout', 'Les genoux descendent seuls', 'Penche-toi par les hanches', 'Aucune douleur aux genoux'],
    mistakes: [
      ['Dos rond, tête vers les pieds', 'Amène le nombril, pas le front.'],
      ['Appuyer fort sur les genoux', 'Appui léger, le poids du corps suffit.'],
      ['Talons trop près au début', 'Éloigne-les un peu.'],
    ],
    breathing: 'Respiration lente, expire en te penchant.',
    dose: '2 × 45 à 60 s',
    easier: 'Assis sur un coussin, dos contre un mur.',
    harder: 'Rapproche les talons et pose le buste vers l’avant.',
  },
  {
    id: 'frog',
    name: 'Grenouille',
    kind: 'statique',
    area: 'hanches',
    level: 'intermediate',
    stretched: ['adductors', 'glutes'],
    benefit: 'Étirement profond des adducteurs, étape clé vers le grand écart latéral.',
    setup: ['À quatre pattes sur un tapis, genoux sur des coussins.'],
    steps: [
      'Écarte lentement les genoux de chaque côté, chevilles alignées avec les genoux, pieds tournés vers l’extérieur.',
      'Descends sur les avant-bras.',
      'Recule doucement les hanches vers les talons jusqu’à sentir l’étirement.',
      'Reste et relâche ; avance et recule légèrement les hanches pour explorer.',
    ],
    cues: ['Genoux et chevilles alignés', 'Dos plat', 'Recule les hanches, n’écarte pas plus de force', 'Genoux protégés par des coussins'],
    mistakes: [
      ['Écarter trop vite', 'Avance par petits écarts sur plusieurs semaines.'],
      ['Dos creusé', 'Rentre légèrement le ventre.'],
      ['Genoux à même le sol dur', 'Coussins obligatoires.'],
    ],
    breathing: 'Expirations longues, épaules détendues.',
    dose: '45 à 60 s, 2 fois',
    easier: 'Demi-grenouille : une seule jambe sur le côté.',
    harder: 'Poitrine vers le sol, écart plus large.',
  },
  {
    id: 'leg_swings',
    name: 'Balancements de jambe',
    kind: 'dynamique',
    area: 'hanches',
    level: 'beginner',
    stretched: ['hamstrings', 'quads', 'adductors', 'glutes'],
    active: ['abs', 'quads'],
    benefit: 'Prépare les hanches à une grande amplitude : indispensable avant les coups de pied et la course.',
    setup: ['Debout de profil, une main contre un mur.'],
    steps: [
      'Avant-arrière : balance la jambe extérieure devant puis derrière, genou presque tendu.',
      'Commence petit et augmente l’amplitude à chaque balancement.',
      'Latéral : face au mur, deux mains en appui, balance la jambe devant toi de gauche à droite.',
      'Garde le buste droit et immobile ; seule la jambe bouge.',
    ],
    cues: ['Amplitude progressive', 'Buste immobile', 'Mouvement contrôlé, pas lancé', 'Jambe d’appui légèrement fléchie'],
    mistakes: [
      ['Lancer la jambe au maximum dès le départ', 'Monte progressivement sur 10 balancements.'],
      ['Le dos s’arrondit pour monter plus haut', 'Garde le buste droit, accepte une amplitude plus faible.'],
      ['Pied d’appui qui tourne', 'Ancre le pied d’appui.'],
    ],
    breathing: 'Respiration naturelle, rythmée.',
    dose: '10 à 15 balancements dans chaque direction, par jambe',
    perSide: true,
    easier: 'Plus petite amplitude, genou plié.',
    harder: 'Sans appui au mur (équilibre).',
  },
  {
    id: 'hamstring_strap',
    name: 'Arrière des cuisses allongé (avec serviette)',
    kind: 'statique',
    area: 'jambes',
    level: 'beginner',
    stretched: ['hamstrings', 'calves'],
    benefit: 'Arrière des jambes moins raide : te pencher, lacer tes chaussures, monter les jambes plus haut, sans tirer sur le dos.',
    setup: ['Allongé sur le dos, une serviette ou une ceinture autour du pied droit.'],
    steps: [
      'Jambe gauche tendue au sol (ou pliée, pied à plat si le bas du dos se creuse).',
      'Monte la jambe droite tendue en tirant doucement la serviette.',
      'Arrête-toi à la première tension franche, sans douleur.',
      'Toutes les 2 respirations, gagne un peu d’amplitude. Fléchis le pied pour étirer aussi le mollet.',
    ],
    cues: ['Bas du dos au sol', 'Genou presque tendu', 'Tension, jamais douleur', 'Épaules détendues au sol'],
    mistakes: [
      ['Bassin qui décolle', 'Plie la jambe au sol, pied à plat.'],
      ['Tirer fort avec les bras', 'Tension douce et progressive.'],
      ['Plier beaucoup le genou étiré', 'Accepte une hauteur plus basse avec le genou tendu.'],
    ],
    breathing: 'Respiration ventrale lente.',
    dose: '2 × 30 à 45 s par jambe',
    perSide: true,
    easier: 'Genou légèrement fléchi.',
    harder: 'Ouvre la jambe vers le côté en fin d’étirement (adducteurs).',
  },
  {
    id: 'downward_dog',
    name: 'Chien tête en bas',
    kind: 'statique',
    area: 'jambes',
    level: 'beginner',
    stretched: ['hamstrings', 'calves', 'lats', 'shoulders'],
    active: ['shoulders', 'triceps'],
    benefit: 'Étire en même temps l’arrière des jambes, les mollets, le dos et les épaules.',
    setup: ['À quatre pattes, orteils retournés.'],
    steps: [
      'Pousse le sol avec les mains et monte les hanches vers le plafond.',
      'Garde les genoux pliés au début et allonge d’abord le dos (hanches hautes).',
      'Puis tends progressivement les jambes et descends les talons vers le sol.',
      'Bras tendus, oreilles entre les bras, regard vers les pieds.',
      'Pédale doucement en pliant un genou puis l’autre.',
    ],
    cues: ['Dos long avant jambes tendues', 'Pousse le sol loin de toi', 'Hanches hautes', 'Talons vers le sol, pas forcément au sol'],
    mistakes: [
      ['Dos rond pour garder les jambes tendues', 'Plie les genoux.'],
      ['Épaules remontées vers les oreilles', 'Pousse le sol, éloigne les épaules des oreilles.'],
      ['Mains trop près des pieds', 'Allonge la position.'],
    ],
    breathing: 'Respiration profonde ; expire en poussant les hanches vers l’arrière.',
    dose: '3 × 30 s',
    easier: 'Mains sur une chaise ou un plan de travail.',
    harder: 'Lève une jambe tendue vers le plafond 3 respirations.',
    safety: 'Évite en cas d’hypertension non contrôlée (tête en bas).',
  },
  {
    id: 'cobra',
    name: 'Sphinx et cobra',
    kind: 'statique',
    area: 'colonne',
    level: 'beginner',
    stretched: ['abs', 'chest'],
    active: ['lower_back'],
    benefit: 'Redresse la colonne après des heures penché en avant (bureau, téléphone) ; ouvre la poitrine.',
    setup: ['Allongé sur le ventre, jambes tendues, dessus des pieds au sol.'],
    steps: [
      'Sphinx : coudes sous les épaules, avant-bras au sol, poitrine soulevée.',
      'Serre légèrement les fessiers, éloigne les épaules des oreilles, nuque longue.',
      'Cobra (si confortable) : mains sous les épaules, tends progressivement les bras.',
      'Monte seulement jusqu’où le bas du dos est confortable ; les hanches restent au sol.',
    ],
    cues: ['Nuque longue, regard devant', 'Épaules basses', 'Hanches au sol', 'Monte par la poitrine, pas par le bas du dos'],
    mistakes: [
      ['Lancer la tête en arrière', 'Regarde devant, nuque dans le prolongement.'],
      ['Pincer le bas du dos', 'Reste en sphinx, plus doux.'],
      ['Épaules collées aux oreilles', 'Tire les épaules vers le bas.'],
    ],
    breathing: 'Inspire en montant, respire calmement en haut.',
    dose: '3 × 20 à 30 s',
    easier: 'Sphinx uniquement.',
    harder: 'Cobra bras tendus, puis regarde par-dessus une épaule puis l’autre.',
    safety: 'Douleur lombaire vive : arrête et reste en sphinx bas.',
  },
  {
    id: 'child_pose',
    name: 'Posture de l’enfant',
    kind: 'statique',
    area: 'colonne',
    level: 'beginner',
    stretched: ['lats', 'lower_back', 'glutes'],
    benefit: 'Relâche le dos, les dorsaux et les hanches ; calme la respiration après l’effort.',
    setup: ['À genoux, gros orteils qui se touchent, genoux écartés à largeur du tapis.'],
    steps: [
      'Assieds-toi sur les talons.',
      'Allonge le buste vers l’avant entre les cuisses, bras tendus loin devant.',
      'Front posé au sol (ou sur un coussin).',
      'Fais « marcher » les mains vers la droite puis vers la gauche pour étirer les flancs.',
    ],
    cues: ['Fesses vers les talons', 'Bras longs devant', 'Front posé, nuque relâchée', 'Respire dans le dos'],
    mistakes: [
      ['Fesses qui ne descendent pas', 'Coussin entre fesses et talons.'],
      ['Genoux douloureux', 'Coussin sous les genoux, ou écarte-les plus.'],
      ['Épaules crispées', 'Laisse le poids du buste descendre.'],
    ],
    breathing: 'Inspire en gonflant le dos, expire en relâchant vers le sol.',
    dose: '45 à 60 s',
    easier: 'Coussin sous le front et entre fesses et talons.',
    harder: 'Mains posées sur une chaise devant toi, coudes pliés (étirement des triceps et dorsaux).',
  },
  {
    id: 'doorway_chest',
    name: 'Poitrine dans l’encadrement de porte',
    kind: 'statique',
    area: 'epaules',
    level: 'beginner',
    stretched: ['chest', 'shoulders', 'biceps'],
    benefit: 'Ouvre la poitrine et ramène les épaules en arrière : meilleure posture, bras qui montent plus facilement au-dessus de la tête.',
    setup: ['Debout dans un encadrement de porte, avant-bras droit contre le montant, coude à hauteur d’épaule.'],
    steps: [
      'Avance le pied droit d’un petit pas.',
      'Tourne doucement le buste vers la gauche jusqu’à sentir l’étirement dans la poitrine.',
      'Garde l’épaule basse et le ventre légèrement rentré.',
      'Varie la hauteur du coude (plus haut ou plus bas) pour cibler différentes fibres.',
    ],
    cues: ['Épaule basse', 'Rotation douce du buste', 'Pas de cambrure', 'Aucune douleur dans l’épaule'],
    mistakes: [
      ['Épaule qui part en avant', 'Recule légèrement et rentre l’épaule.'],
      ['Cambrer le dos', 'Ventre légèrement rentré, fessiers serrés.'],
      ['Forcer en douleur', 'Tension modérée seulement.'],
    ],
    breathing: 'Respiration lente, expire en tournant le buste.',
    dose: '2 × 30 s par côté',
    perSide: true,
    easier: 'Main contre le montant, bras tendu bas.',
    harder: 'Coude plus haut que l’épaule.',
  },
  {
    id: 'shoulder_dislocates',
    name: 'Passages d’épaules avec serviette',
    kind: 'dynamique',
    area: 'epaules',
    level: 'beginner',
    stretched: ['chest', 'shoulders', 'biceps'],
    active: ['traps', 'shoulders'],
    benefit: 'Assouplit les épaules dans toute leur amplitude : bras au-dessus de la tête sans cambrer, garde moins fatigante.',
    setup: ['Debout, une serviette tenue à deux mains, prises très larges, bras tendus devant les hanches.'],
    steps: [
      'Monte lentement les bras tendus au-dessus de la tête.',
      'Continue derrière toi jusqu’aux fesses, si l’amplitude le permet, sans plier les coudes.',
      'Reviens par le même chemin.',
      'Resserre légèrement les mains au fil des séances.',
    ],
    cues: ['Bras tendus', 'Côtes rentrées, pas de cambrure', 'Lent et contrôlé', 'Prise large au début'],
    mistakes: [
      ['Plier les coudes pour passer', 'Élargis la prise.'],
      ['Cambrer le dos', 'Rentre les côtes et serre les fessiers.'],
      ['Mouvement brusque', 'Lent, surtout derrière la tête.'],
    ],
    breathing: 'Inspire en montant, expire en passant derrière.',
    dose: '2 × 10 passages',
    easier: 'Va seulement jusqu’au-dessus de la tête et reviens.',
    harder: 'Prise plus étroite, 3 s par passage.',
    safety: 'Épaule déjà blessée ou instable : demande l’avis d’un kiné.',
  },
  {
    id: 'ankle_wall',
    name: 'Cheville genou au mur',
    kind: 'articulaire',
    area: 'chevilles',
    level: 'beginner',
    stretched: ['calves'],
    benefit: 'Une cheville plus mobile permet de squatter plus bas, talons au sol, et protège les genoux.',
    setup: ['Face à un mur, en fente, pied avant à une dizaine de centimètres du mur.'],
    steps: [
      'Avance le genou vers le mur, au-dessus du deuxième orteil.',
      'Le talon avant reste collé au sol.',
      'Touche le mur avec le genou, reviens, recommence.',
      'Recule le pied d’un centimètre quand c’est facile.',
    ],
    cues: ['Talon collé au sol', 'Genou dans l’axe du pied', 'Mouvement de va-et-vient', 'Pas de douleur à l’avant de la cheville'],
    mistakes: [
      ['Talon qui décolle', 'Rapproche le pied du mur.'],
      ['Genou qui part vers l’intérieur', 'Vise le deuxième orteil.'],
      ['Tenir longtemps en force', 'Va-et-vient rythmé.'],
    ],
    breathing: 'Respiration naturelle.',
    dose: '15 répétitions par cheville',
    perSide: true,
    easier: 'Pied plus près du mur.',
    harder: 'Tiens 3 s genou au mur à chaque répétition.',
  },
  {
    id: 'cossack',
    name: 'Fente latérale profonde',
    kind: 'active',
    area: 'hanches',
    level: 'intermediate',
    stretched: ['adductors', 'hamstrings'],
    active: ['quads', 'glutes'],
    benefit: 'Souplesse et force en même temps sur le côté : déplacements latéraux, garde basse et changements de niveau plus fluides.',
    setup: ['Debout, pieds très écartés (environ deux largeurs d’épaules), pointes légèrement ouvertes.'],
    steps: [
      'Fléchis la jambe droite et descends sur le côté droit, fesses vers l’arrière.',
      'La jambe gauche reste tendue, pointe du pied qui peut se relever vers le plafond.',
      'Buste aussi droit que possible, mains devant toi pour l’équilibre.',
      'Pousse sur le pied droit pour passer de l’autre côté.',
    ],
    cues: ['Talon de la jambe pliée au sol', 'Jambe tendue vraiment tendue', 'Buste haut', 'Passage contrôlé'],
    mistakes: [
      ['Talon qui décolle', 'Descends moins bas ou tiens-toi à un support.'],
      ['Genou plié qui rentre', 'Genou au-dessus du pied.'],
      ['Buste qui s’effondre en avant', 'Mains jointes devant la poitrine.'],
    ],
    breathing: 'Inspire en descendant, expire en remontant.',
    dose: '2 × 6 par côté',
    easier: 'Mains sur une chaise devant toi.',
    harder: 'Tiens 3 s en bas, ou tiens un poids léger devant la poitrine.',
  },
  {
    id: 'supine_twist',
    name: 'Torsion allongée',
    kind: 'statique',
    area: 'colonne',
    level: 'beginner',
    stretched: ['obliques', 'glutes', 'lower_back', 'chest'],
    benefit: 'Relâche le bas du dos et les fessiers ; parfait le soir pour décompresser.',
    setup: ['Allongé sur le dos, bras en croix.'],
    steps: [
      'Plie le genou droit et amène-le au-dessus de la jambe gauche.',
      'Laisse-le descendre vers le sol à gauche, aidé de la main gauche.',
      'Les deux épaules restent au sol ; tourne la tête vers la droite si c’est confortable.',
      'Relâche à chaque expiration.',
    ],
    cues: ['Épaules au sol', 'Laisse la gravité travailler', 'Respire dans le flanc', 'Aucune douleur dans le dos'],
    mistakes: [
      ['Épaule opposée qui décolle', 'Garde le genou plus haut, sur un coussin.'],
      ['Forcer le genou au sol', 'La main guide sans appuyer.'],
      ['Retenir sa respiration', 'Longues expirations.'],
    ],
    breathing: 'Respiration lente, expirations longues.',
    dose: '45 s par côté',
    perSide: true,
    easier: 'Les deux genoux pliés ensemble d’un côté.',
    harder: 'Jambe supérieure tendue, main qui tient le pied.',
  },
  {
    id: 'quad_side',
    name: 'Quadriceps allongé sur le côté',
    kind: 'statique',
    area: 'jambes',
    level: 'beginner',
    stretched: ['quads'],
    benefit: 'Assouplit l’avant des cuisses, souvent très raide chez les sportifs : genoux et hanches plus à l’aise.',
    setup: ['Allongé sur le côté gauche, tête posée sur le bras gauche, genoux pliés.'],
    steps: [
      'Attrape la cheville droite avec la main droite.',
      'Ramène le talon vers la fesse en gardant les genoux l’un contre l’autre.',
      'Pousse légèrement la hanche droite vers l’avant pour augmenter l’étirement.',
      'Garde le dos neutre, sans cambrer.',
    ],
    cues: ['Genoux alignés', 'Hanche poussée vers l’avant', 'Pas de cambrure', 'Tension modérée'],
    mistakes: [
      ['Cambrer pour ramener le talon', 'Rentre le ventre et pousse la hanche.'],
      ['Genou qui part vers l’avant', 'Aligne-le avec l’autre genou.'],
      ['Tirer sur le pied (cheville tordue)', 'Tiens la cheville, pas les orteils.'],
    ],
    breathing: 'Respiration calme.',
    dose: '2 × 30 s par côté',
    perSide: true,
    easier: 'Serviette autour de la cheville si tu ne l’atteins pas.',
    harder: 'Debout en équilibre, puis version à genoux (genou contre un mur).',
  },
  {
    id: 'active_leg_raise',
    name: 'Élévations de jambe tendue actives',
    kind: 'active',
    area: 'jambes',
    level: 'intermediate',
    stretched: ['hamstrings', 'adductors'],
    active: ['quads', 'abs', 'glutes'],
    benefit: 'Transforme ta souplesse en souplesse utilisable : tu montes la jambe haut avec tes propres muscles (coups de pied, escaliers, mobilité au sol).',
    setup: ['Debout de profil, une main contre un mur.'],
    steps: [
      'Jambe extérieure tendue, pied fléchi.',
      'Monte la jambe devant toi le plus haut possible sans l’élancer, uniquement avec la force de la cuisse.',
      'Tiens 2 s en haut, redescends lentement.',
      'Puis la même chose sur le côté, et vers l’arrière (fessier serré, buste droit).',
    ],
    cues: ['Pas d’élan', 'Buste droit et immobile', 'Tiens 2 s en haut', 'Redescente lente'],
    mistakes: [
      ['Lancer la jambe', 'Monte lentement : c’est la force qui compte.'],
      ['Se pencher en arrière', 'Accepte une hauteur plus faible.'],
      ['Plier le genou', 'Pied fléchi, genou tendu.'],
    ],
    breathing: 'Expire en montant la jambe.',
    dose: '2 × 8 par direction et par jambe',
    perSide: true,
    easier: 'Allongé sur le dos : monte une jambe tendue, l’autre pliée.',
    harder: 'Sans appui au mur, ou bande élastique autour des chevilles.',
  },
];

export const mobilityMove = (id: string): MobilityMove | undefined => MOBILITY_MOVES.find((m) => m.id === id);

// ================= ROUTINES =================

export interface MobilityStep {
  moveId: string;
  /** secondes par côté si le mouvement est unilatéral */
  seconds: number;
}

export interface MobilityRoutine {
  id: string;
  title: string;
  when: string;
  goal: string;
  level: Level;
  steps: MobilityStep[];
}

export const MOBILITY_ROUTINES: MobilityRoutine[] = [
  {
    id: 'wake',
    title: 'Réveil articulaire',
    when: 'Le matin ou avant une séance',
    goal: 'Dérouiller tout le corps en quelques minutes, sans échauffement préalable.',
    level: 'beginner',
    steps: [
      { moveId: 'joint_circles', seconds: 90 },
      { moveId: 'cat_cow', seconds: 60 },
      { moveId: 'thoracic_rotation', seconds: 30 },
      { moveId: 'leg_swings', seconds: 30 },
      { moveId: 'worlds_greatest', seconds: 40 },
      { moveId: 'deep_squat', seconds: 45 },
    ],
  },
  {
    id: 'hips',
    title: 'Hanches libres',
    when: 'Jours de repos, ou avant le MMA',
    goal: 'Hanches plus ouvertes et plus mobiles : garde basse confortable, coups de pied plus hauts, squat plus profond.',
    level: 'beginner',
    steps: [
      { moveId: 'leg_swings', seconds: 40 },
      { moveId: 'hip_9090', seconds: 90 },
      { moveId: 'low_lunge', seconds: 45 },
      { moveId: 'pigeon', seconds: 50 },
      { moveId: 'butterfly', seconds: 60 },
      { moveId: 'deep_squat', seconds: 60 },
      { moveId: 'cossack', seconds: 60 },
      { moveId: 'active_leg_raise', seconds: 40 },
    ],
  },
  {
    id: 'upper',
    title: 'Dos & épaules libérés',
    when: 'Après le travail, jours de repos',
    goal: 'Défaire la posture « bureau » : épaules ouvertes, haut du dos qui tourne, colonne souple.',
    level: 'beginner',
    steps: [
      { moveId: 'joint_circles', seconds: 60 },
      { moveId: 'cat_cow', seconds: 60 },
      { moveId: 'thoracic_rotation', seconds: 40 },
      { moveId: 'shoulder_dislocates', seconds: 60 },
      { moveId: 'doorway_chest', seconds: 35 },
      { moveId: 'cobra', seconds: 45 },
      { moveId: 'downward_dog', seconds: 45 },
      { moveId: 'child_pose', seconds: 60 },
    ],
  },
  {
    id: 'after',
    title: 'Retour au calme après la séance',
    when: 'Juste après la musculation, le cardio ou le MMA',
    goal: 'Étirements statiques des muscles qui viennent de travailler ; retour au calme du rythme cardiaque.',
    level: 'beginner',
    steps: [
      { moveId: 'quad_side', seconds: 30 },
      { moveId: 'hamstring_strap', seconds: 30 },
      { moveId: 'pigeon', seconds: 30 },
      { moveId: 'doorway_chest', seconds: 30 },
      { moveId: 'child_pose', seconds: 45 },
      { moveId: 'supine_twist', seconds: 30 },
    ],
  },
  {
    id: 'evening',
    title: 'Détente du soir',
    when: 'Avant de dormir',
    goal: 'Relâcher les tensions de la journée, respiration lente : aide à bien dormir.',
    level: 'beginner',
    steps: [
      { moveId: 'child_pose', seconds: 60 },
      { moveId: 'cobra', seconds: 40 },
      { moveId: 'butterfly', seconds: 60 },
      { moveId: 'hamstring_strap', seconds: 40 },
      { moveId: 'supine_twist', seconds: 45 },
      { moveId: 'child_pose', seconds: 60 },
    ],
  },
  {
    id: 'full',
    title: 'Souplesse complète',
    when: '1 à 2 fois par semaine, jour de repos',
    goal: 'La séance la plus complète : tout le corps, de la mobilité articulaire aux étirements profonds et à la souplesse active.',
    level: 'beginner',
    steps: [
      { moveId: 'joint_circles', seconds: 60 },
      { moveId: 'cat_cow', seconds: 60 },
      { moveId: 'worlds_greatest', seconds: 45 },
      { moveId: 'ankle_wall', seconds: 40 },
      { moveId: 'deep_squat', seconds: 60 },
      { moveId: 'hip_9090', seconds: 90 },
      { moveId: 'low_lunge', seconds: 45 },
      { moveId: 'pigeon', seconds: 60 },
      { moveId: 'frog', seconds: 60 },
      { moveId: 'hamstring_strap', seconds: 45 },
      { moveId: 'downward_dog', seconds: 45 },
      { moveId: 'shoulder_dislocates', seconds: 60 },
      { moveId: 'doorway_chest', seconds: 35 },
      { moveId: 'active_leg_raise', seconds: 40 },
      { moveId: 'supine_twist', seconds: 40 },
    ],
  },
  {
    id: 'splits',
    title: 'Vers le grand écart',
    when: '3 fois par semaine, muscles chauds',
    goal: 'Progression vers le grand écart latéral et facial : adducteurs, arrière des cuisses et avant de la hanche.',
    level: 'intermediate',
    steps: [
      { moveId: 'leg_swings', seconds: 45 },
      { moveId: 'cossack', seconds: 60 },
      { moveId: 'low_lunge', seconds: 60 },
      { moveId: 'hamstring_strap', seconds: 60 },
      { moveId: 'butterfly', seconds: 60 },
      { moveId: 'frog', seconds: 90 },
      { moveId: 'pigeon', seconds: 60 },
      { moveId: 'active_leg_raise', seconds: 45 },
    ],
  },
];

export const mobilityRoutine = (id: string): MobilityRoutine | undefined => MOBILITY_ROUTINES.find((r) => r.id === id);

/** Durée d'une routine en minutes (côtés doublés + 8 s de transition entre mouvements). */
export function routineMinutes(r: MobilityRoutine): number {
  const sec = r.steps.reduce((a, s) => a + s.seconds * (mobilityMove(s.moveId)?.perSide ? 2 : 1), 0) + Math.max(0, r.steps.length - 1) * 8;
  return Math.round(sec / 60);
}

export function routineMuscles(r: MobilityRoutine): MuscleGroupId[] {
  return [...new Set(r.steps.flatMap((s) => mobilityMove(s.moveId)?.stretched ?? []))];
}

// ================= TESTS =================

export interface MobilityTest {
  id: string;
  name: string;
  how: string;
  /** libellés des niveaux 1 à 4 */
  levels: [string, string, string, string];
  routineId: string;
}

export const MOBILITY_TESTS: MobilityTest[] = [
  {
    id: 'forward_fold',
    name: 'Flexion avant debout',
    how: 'Debout, pieds joints, jambes tendues. Penche-toi lentement en avant, bras relâchés, sans élan. Où vont tes doigts ?',
    levels: ['Aux genoux', 'Aux tibias', 'Aux chevilles ou orteils', 'Paumes au sol'],
    routineId: 'evening',
  },
  {
    id: 'deep_squat',
    name: 'Squat profond',
    how: 'Pieds à largeur d’épaules, descends le plus bas possible, talons au sol, sans te tenir.',
    levels: ['Impossible talons au sol', 'Possible en me tenant', 'Tenu 30 s talons au sol', 'Tenu 1 min, à l’aise'],
    routineId: 'hips',
  },
  {
    id: 'back_hands',
    name: 'Mains dans le dos',
    how: 'Une main passe par-dessus l’épaule, l’autre par le bas du dos ; essaie de rapprocher les doigts. Note le côté le moins bon.',
    levels: ['Plus de 15 cm d’écart', '5 à 15 cm', 'Les doigts se touchent', 'Les mains se chevauchent'],
    routineId: 'upper',
  },
  {
    id: 'leg_raise',
    name: 'Jambe tendue levée',
    how: 'Allongé sur le dos, jambes tendues. Monte une jambe tendue le plus haut possible sans l’aide des mains, l’autre reste au sol.',
    levels: ['Moins de 45°', '45 à 70°', '70 à 90° (verticale)', 'Au-delà de la verticale'],
    routineId: 'splits',
  },
];

export const MOBILITY_PRINCIPLES = [
  'La régularité avant tout : 10 minutes par jour font plus de progrès qu’une longue séance par semaine.',
  'Mobilité dynamique avant l’effort, étirements statiques après la séance ou le soir.',
  'Tiens chaque étirement statique 30 à 60 s, sans à-coups : tension franche, jamais de douleur.',
  'Expire longuement pour relâcher : le muscle se détend quand tu respires calmement.',
  'Une souplesse se garde en l’utilisant : termine par de la souplesse active (tenir l’amplitude avec tes muscles).',
  'Les progrès se voient en 4 à 8 semaines : refais les tests une fois par mois.',
];
