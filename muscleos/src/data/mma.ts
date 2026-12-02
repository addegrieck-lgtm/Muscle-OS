import type { Level, MuscleGroupId } from '../types/models';

/**
 * MMA à la maison : bibliothèque de techniques et séances en solo (sans partenaire).
 * Toutes les descriptions sont écrites pour une garde orthodoxe (droitier : pied gauche devant).
 * Gaucher (fausse garde) : inverser gauche et droite.
 *
 * Ces fiches servent à apprendre les bases en sécurité. Pour les sparrings, les projections
 * avec partenaire et les clés, un club encadré par un entraîneur diplômé reste indispensable.
 */

export type MmaCategory = 'base' | 'poings' | 'jambes' | 'defense' | 'lutte' | 'sol';

export const MMA_CATEGORIES: { id: MmaCategory; label: string }[] = [
  { id: 'base', label: 'Bases' },
  { id: 'poings', label: 'Poings' },
  { id: 'jambes', label: 'Jambes & genoux' },
  { id: 'defense', label: 'Défense' },
  { id: 'lutte', label: 'Lutte' },
  { id: 'sol', label: 'Sol' },
];

export interface MmaTechnique {
  id: string;
  name: string;
  /** nom anglais courant dans les clubs */
  alias?: string;
  category: MmaCategory;
  level: Level;
  /** à quoi sert la technique en combat */
  purpose: string;
  primary: MuscleGroupId[];
  secondary: MuscleGroupId[];
  /** qualités physiques et techniques développées */
  qualities: string[];
  /** position de départ */
  setup: string[];
  /** exécution, phase par phase */
  steps: string[];
  /** points clés à garder en tête */
  cues: string[];
  /** erreur → correction */
  mistakes: [string, string][];
  breathing: string;
  /** exercice solo pour la travailler à la maison */
  drill: string;
  safety?: string;
}

export const MMA_TECHNIQUES: MmaTechnique[] = [
  // ================= BASES =================
  {
    id: 'stance',
    name: 'Garde de combat',
    alias: 'Fighting stance',
    category: 'base',
    level: 'beginner',
    purpose: 'La position d’où partent toutes les attaques et défenses. En MMA, elle est un peu plus basse et plus large qu’en boxe pour pouvoir défendre les amenées au sol.',
    primary: ['quads', 'glutes'],
    secondary: ['calves', 'shoulders', 'abs', 'obliques'],
    qualities: ['Équilibre', 'Gainage', 'Endurance des épaules'],
    setup: [
      'Pieds écartés d’une largeur d’épaules, pied gauche devant.',
      'Le talon avant est aligné avec les orteils du pied arrière (comme sur deux rails, pas sur une ligne).',
      'Pied avant légèrement tourné vers l’intérieur, pied arrière tourné à environ 45°.',
    ],
    steps: [
      'Fléchis légèrement les genoux, poids réparti à 50/50 ou 60 % sur la jambe arrière.',
      'Talon arrière légèrement décollé, prêt à pousser.',
      'Bassin et épaules tournés de trois quarts : tu présentes moins de surface à l’adversaire.',
      'Mains à hauteur des pommettes, poings fermés sans crispation, coudes près des côtes.',
      'Menton rentré, regard par-dessus les poings, épaule avant légèrement remontée pour protéger la mâchoire.',
    ],
    cues: ['Genoux souples, jamais verrouillés', 'Coudes « collés » aux flancs', 'Menton dans la poitrine', 'Tu dois pouvoir bouger dans toutes les directions sans te réorganiser'],
    mistakes: [
      ['Pieds sur une seule ligne → perte d’équilibre latéral', 'Garde les pieds sur deux rails, écartés à largeur d’épaules.'],
      ['Mains qui descendent avec la fatigue', 'Pense « gants contre les joues » entre chaque coup.'],
      ['Jambes tendues', 'Garde une petite flexion : c’est ce qui te permet de défendre une amenée.'],
      ['Garde trop de face', 'Tourne le bassin de trois quarts.'],
    ],
    breathing: 'Respire par le nez, calmement. Ne bloque pas ta respiration en garde.',
    drill: 'Devant un miroir : prends ta garde, ferme les yeux 5 s, rouvre et vérifie chaque point (pieds, genoux, mains, menton). 10 répétitions.',
  },
  {
    id: 'footwork',
    name: 'Déplacements et pivot',
    alias: 'Footwork',
    category: 'base',
    level: 'beginner',
    purpose: 'Garder la bonne distance, sortir de l’axe d’attaque et créer des angles sans jamais croiser les pieds.',
    primary: ['calves', 'quads'],
    secondary: ['glutes', 'adductors', 'abs'],
    qualities: ['Coordination', 'Explosivité des chevilles', 'Cardio'],
    setup: ['Pars de ta garde de combat.'],
    steps: [
      'Avancer : pousse sur le pied arrière, le pied avant avance de 10 à 20 cm, puis le pied arrière le rejoint de la même distance.',
      'Reculer : pousse sur le pied avant, le pied arrière recule en premier, le pied avant suit.',
      'Latéral gauche : le pied gauche part en premier, le droit suit. Latéral droit : le pied droit part en premier.',
      'Pivot : en appui sur l’avant du pied gauche, fais tourner le pied arrière d’un quart de cercle vers la gauche ; ton corps tourne autour du pied avant.',
      'Après chaque pas, tu retrouves exactement ta garde de départ.',
    ],
    cues: ['Le pied le plus proche de la direction part en premier', 'Petits pas, jamais de pieds croisés', 'Reste sur l’avant des pieds', 'La tête ne monte pas et ne descend pas'],
    mistakes: [
      ['Croiser les pieds → déséquilibre', 'Applique la règle : le pied du côté où tu vas bouge en premier.'],
      ['Sauter au lieu de glisser', 'Les pieds frôlent le sol.'],
      ['Grands pas qui ouvrent la garde', 'Des pas courts, plus nombreux.'],
    ],
    breathing: 'Respiration régulière ; souffle court par le nez si tu enchaînes vite.',
    drill: 'Trace une croix au sol (ruban adhésif). 3 rounds de 2 min : avant, arrière, gauche, droite, pivots, en revenant toujours au centre.',
  },
  // ================= POINGS =================
  {
    id: 'jab',
    name: 'Jab (direct du bras avant)',
    alias: 'Jab',
    category: 'poings',
    level: 'beginner',
    purpose: 'Le coup le plus utilisé : il mesure la distance, gêne l’adversaire et ouvre les combinaisons.',
    primary: ['shoulders', 'triceps'],
    secondary: ['chest', 'obliques', 'calves', 'forearms'],
    qualities: ['Vitesse', 'Précision', 'Endurance des épaules'],
    setup: ['Garde de combat, mains hautes.'],
    steps: [
      'Pousse légèrement sur le pied arrière : le mouvement part du sol.',
      'Le poing gauche part en ligne droite depuis le menton, sans armer vers l’arrière.',
      'En fin de trajectoire, tourne le poing (paume vers le sol) et touche avec les deux premières jointures.',
      'L’épaule avant monte pour protéger le menton ; la main droite reste collée à la joue.',
      'Ramène le poing par le même chemin, aussi vite qu’il est parti.',
    ],
    cues: ['Ligne droite aller, ligne droite retour', 'Épaule contre le menton', 'Bras presque tendu, coude jamais verrouillé', 'Expire au moment de l’impact'],
    mistakes: [
      ['Armer le bras en arrière (on te voit venir)', 'Le poing part directement de la garde.'],
      ['Main arrière qui descend', 'Garde la main droite collée à la joue pendant tout le coup.'],
      ['Coude qui s’écarte (coup « en balai »)', 'Le coude reste sous le poing.'],
      ['Verrouiller le coude en hyperextension', 'Arrête juste avant l’extension complète.'],
    ],
    breathing: 'Expiration brève et sonore (« tss ») à chaque coup : elle gaine le tronc.',
    drill: 'Shadow devant un miroir : 3 × 1 min de jab seul (simple, double, en avançant), lent puis rapide.',
    safety: 'Sur un sac : bandes de boxe et gants obligatoires pour protéger les poignets et les métacarpes.',
  },
  {
    id: 'cross',
    name: 'Direct du bras arrière',
    alias: 'Cross',
    category: 'poings',
    level: 'beginner',
    purpose: 'Le coup puissant de base, souvent lancé juste après le jab (enchaînement « 1-2 »).',
    primary: ['shoulders', 'chest', 'obliques'],
    secondary: ['triceps', 'glutes', 'calves', 'quads'],
    qualities: ['Puissance', 'Rotation du tronc', 'Transfert de force jambes → bras'],
    setup: ['Garde de combat.'],
    steps: [
      'Pivote le pied arrière sur sa pointe, talon vers l’extérieur, comme pour écraser un insecte.',
      'La hanche droite tourne vers l’avant, suivie des épaules : la puissance vient de cette rotation.',
      'Le poing droit part en ligne droite depuis le menton, et tourne paume vers le sol à l’impact.',
      'Le poids passe légèrement sur la jambe avant, mais la tête ne dépasse pas le genou avant.',
      'La main gauche revient protéger le visage ; ramène vite le poing droit et retrouve ta garde.',
    ],
    cues: ['Pied, hanche, épaule, poing : dans cet ordre', 'Talon arrière tourné vers l’extérieur', 'Menton caché derrière l’épaule droite', 'Retour en garde immédiat'],
    mistakes: [
      ['Frapper seulement avec le bras', 'Lance le mouvement par le pivot du pied arrière.'],
      ['Se pencher trop en avant', 'Ta tête reste derrière ton genou avant.'],
      ['Main gauche qui tombe pendant le coup', 'Pense « main gauche à la joue ».'],
    ],
    breathing: 'Expire fort à l’impact, inspire en revenant en garde.',
    drill: 'Enchaînement 1-2 (jab-direct) en shadow : 4 rounds de 1 min, en cherchant la fluidité plus que la force.',
    safety: 'Échauffe épaules et poignets avant. Pas de coups à pleine vitesse dans le vide en tendant complètement le coude.',
  },
  {
    id: 'lead_hook',
    name: 'Crochet du bras avant',
    alias: 'Lead hook',
    category: 'poings',
    level: 'intermediate',
    purpose: 'Coup circulaire court qui contourne la garde ; très efficace après un direct.',
    primary: ['obliques', 'shoulders'],
    secondary: ['chest', 'biceps', 'lats', 'calves'],
    qualities: ['Rotation explosive', 'Gainage', 'Coordination'],
    setup: ['Garde de combat, à courte distance.'],
    steps: [
      'Lève le coude gauche pour que l’avant-bras soit à l’horizontale, coude plié à environ 90°.',
      'Pivote le pied avant sur sa pointe, talon vers l’extérieur : la hanche et les épaules tournent vers la droite.',
      'Le poing décrit un arc court, à hauteur de menton ; le bras reste « verrouillé » à 90°, c’est le tronc qui le porte.',
      'Le poing peut être pouce vers le haut ou paume vers le sol, mais le poignet reste aligné.',
      'La main droite protège le visage ; reviens en garde par le même chemin.',
    ],
    cues: ['Coude et poing à la même hauteur', 'Le pied avant pivote', 'Le bras ne bouge pas : c’est le corps qui tourne', 'Trajectoire courte'],
    mistakes: [
      ['Coup trop large, armé en arrière', 'Le crochet part de la garde et reste compact.'],
      ['Pied avant qui ne pivote pas → tension au genou', 'Fais pivoter le pied avec la hanche.'],
      ['Poignet cassé', 'Aligne poing et avant-bras ; serre le poing à l’impact seulement.'],
    ],
    breathing: 'Expiration courte à l’impact.',
    drill: 'Enchaînement 1-2-3 (jab, direct, crochet avant) : 4 rounds de 1 min 30, lentement les 30 premières secondes.',
    safety: 'Sur sac, le crochet sollicite beaucoup le poignet : bandes obligatoires.',
  },
  {
    id: 'rear_uppercut',
    name: 'Uppercut du bras arrière',
    alias: 'Rear uppercut',
    category: 'poings',
    level: 'intermediate',
    purpose: 'Coup remontant qui passe entre les bras de l’adversaire, idéal à courte distance et au corps-à-corps.',
    primary: ['quads', 'obliques', 'shoulders'],
    secondary: ['glutes', 'biceps', 'abs', 'calves'],
    qualities: ['Explosivité des jambes', 'Rotation', 'Gainage'],
    setup: ['Garde de combat, courte distance.'],
    steps: [
      'Fléchis un peu plus les genoux et laisse ton épaule droite descendre légèrement (sans baisser la main).',
      'Pousse sur la jambe arrière et pivote le pied droit : la hanche droite tourne et monte.',
      'Le poing droit monte en ligne verticale, paume vers toi, coude plié à environ 90°.',
      'Le poing s’arrête à hauteur de menton : on frappe à travers la cible, pas vers le plafond.',
      'Ramène vite le poing contre la joue ; la main gauche n’a pas bougé.',
    ],
    cues: ['La force vient des jambes', 'Coude plié et fixe', 'Ne baisse pas la main avant de frapper', 'Mouvement court'],
    mistakes: [
      ['Descendre la main pour « armer » → visage découvert', 'Descends les genoux, pas la main.'],
      ['Bras tendu, coup en cuillère', 'Garde le coude plié à 90°.'],
      ['Se redresser complètement', 'Reste fléchi, prêt à enchaîner.'],
    ],
    breathing: 'Expiration au moment où le poing monte.',
    drill: 'Enchaînement jab – uppercut arrière – crochet avant : 3 rounds de 1 min 30.',
  },
  // ================= JAMBES =================
  {
    id: 'low_kick',
    name: 'Coup de pied circulaire bas',
    alias: 'Low kick',
    category: 'jambes',
    level: 'intermediate',
    purpose: 'Frappe la cuisse de l’adversaire avec le tibia ; use ses jambes et sa mobilité au fil du combat.',
    primary: ['glutes', 'obliques', 'hamstrings'],
    secondary: ['quads', 'adductors', 'abs', 'calves'],
    qualities: ['Rotation des hanches', 'Équilibre sur une jambe', 'Puissance'],
    setup: ['Garde de combat, à distance de jab.'],
    steps: [
      'Fais un petit pas en diagonale avec le pied avant, vers l’extérieur, orteils tournés vers l’extérieur (ça ouvre la hanche).',
      'Pivote sur la pointe du pied d’appui : le talon se tourne vers la cible.',
      'La jambe arrière part comme une batte de base-ball, genou légèrement fléchi puis tendu à l’impact.',
      'Frappe avec le bas du tibia, sur l’extérieur ou l’intérieur de la cuisse adverse, vers le bas en diagonale.',
      'Le bras droit balance vers l’arrière pour l’équilibre, la main gauche protège le visage. Repose la jambe en garde.',
    ],
    cues: ['On frappe avec le tibia, jamais avec le pied', 'Pivot complet du pied d’appui', 'La hanche passe à travers la cible', 'Une main toujours au visage'],
    mistakes: [
      ['Frapper avec le cou-de-pied → blessure', 'Vise avec le tiers bas du tibia.'],
      ['Pied d’appui qui ne pivote pas → genou en torsion', 'Tourne le talon d’appui vers la cible avant de frapper.'],
      ['Les deux mains qui tombent', 'Une main au visage, l’autre fait contrepoids.'],
    ],
    breathing: 'Expiration forte à l’impact.',
    drill: 'Sans sac : 3 × 10 coups lents par jambe, en t’arrêtant à l’impact 1 s pour vérifier ton équilibre. Avec sac : 3 rounds de 1 min.',
    safety: 'Endurcir le tibia se fait progressivement sur un sac, jamais sur une surface dure.',
  },
  {
    id: 'body_kick',
    name: 'Coup de pied circulaire au corps',
    alias: 'Roundhouse kick',
    category: 'jambes',
    level: 'intermediate',
    purpose: 'Coup très puissant au niveau des côtes ou du bras ; garde l’adversaire à distance.',
    primary: ['glutes', 'obliques', 'adductors'],
    secondary: ['hamstrings', 'quads', 'abs', 'shoulders', 'calves'],
    qualities: ['Mobilité des hanches', 'Puissance de rotation', 'Équilibre'],
    setup: ['Garde de combat, à distance de jab ou un peu plus loin.'],
    steps: [
      'Petit pas du pied avant vers l’extérieur, orteils ouverts à 45°.',
      'Monte sur la pointe du pied d’appui et pivote jusqu’à ce que le talon pointe vers la cible.',
      'La jambe arrière monte en arc, hanche « par-dessus », genou légèrement fléchi qui se tend juste avant l’impact.',
      'Frappe avec le tibia au niveau des côtes ; le corps tourne avec la jambe, le bras droit balance vers le bas et l’arrière.',
      'Laisse la jambe redescendre en suivant la rotation ou ramène-la directement en garde.',
    ],
    cues: ['Ouvre le pied d’appui avant de frapper', 'La hanche tourne par-dessus', 'Frappe à travers la cible', 'Retour en garde, mains hautes'],
    mistakes: [
      ['Lever la jambe sans tourner la hanche → coup faible', 'Le pivot du pied d’appui entraîne la hanche.'],
      ['Se pencher en arrière à l’excès', 'Contrebalance avec le bras, garde le menton protégé.'],
      ['Monter trop haut avant d’être mobile', 'Commence bas (cuisse), puis monte avec la souplesse.'],
    ],
    breathing: 'Expire pendant toute la rotation.',
    drill: 'Main posée sur un mur ou un dossier de chaise : 3 × 8 coups lents par jambe pour le pivot, puis 3 × 8 sans appui.',
    safety: 'Échauffe longuement hanches et adducteurs ; pas de coup haut à froid.',
  },
  {
    id: 'teep',
    name: 'Coup de pied direct poussé',
    alias: 'Teep / push kick',
    category: 'jambes',
    level: 'beginner',
    purpose: 'Repousse l’adversaire, l’empêche d’avancer et casse son rythme ; se fait avec la plante du pied.',
    primary: ['quads', 'abs'],
    secondary: ['glutes', 'hamstrings', 'calves'],
    qualities: ['Gestion de la distance', 'Équilibre', 'Gainage'],
    setup: ['Garde de combat.'],
    steps: [
      'Monte le genou (avant ou arrière) à hauteur de hanche, pied armé, orteils relevés.',
      'Pousse le pied droit devant toi en tendant la jambe et en avançant légèrement la hanche.',
      'Le contact se fait avec la plante du pied (le « coussinet » sous les orteils) ou le talon, au niveau du ventre.',
      'Le buste se recule à peine pour l’équilibre ; les mains restent hautes.',
      'Ramène le genou puis repose le pied en garde.',
    ],
    cues: ['Genou haut d’abord, puis on pousse', 'La hanche pousse vers l’avant', 'Mains hautes', 'C’est une poussée, pas un fouetté'],
    mistakes: [
      ['Pied qui fouette vers le haut', 'Arme le genou et pousse droit devant.'],
      ['Se pencher trop en arrière', 'Juste assez pour l’équilibre, menton rentré.'],
      ['Reposer le pied loin devant', 'Ramène le genou avant de reposer.'],
    ],
    breathing: 'Expire pendant la poussée.',
    drill: 'Contre un mur (doucement) : 3 × 10 par jambe en poussant le mur avec la plante du pied, en contrôlant le retour.',
  },
  {
    id: 'knee',
    name: 'Coup de genou direct',
    alias: 'Straight knee',
    category: 'jambes',
    level: 'beginner',
    purpose: 'Arme redoutable à courte distance et au corps-à-corps, notamment contre un adversaire qui baisse la tête.',
    primary: ['abs', 'quads'],
    secondary: ['glutes', 'calves', 'lats'],
    qualities: ['Gainage', 'Explosivité', 'Équilibre'],
    setup: ['Garde de combat, courte distance ; les mains peuvent saisir une nuque ou un sac imaginaire.'],
    steps: [
      'Avance légèrement le pied avant et monte sur la pointe du pied d’appui.',
      'Les mains tirent vers le bas (imagine la nuque de l’adversaire).',
      'Le genou arrière monte en ligne droite, pointe du pied tendue vers le sol.',
      'Projette la hanche vers l’avant au moment de l’impact, buste légèrement en arrière.',
      'Repose la jambe en arrière et reprends ta garde.',
    ],
    cues: ['La hanche avance, pas seulement le genou', 'Mains qui tirent, genou qui monte', 'Monte sur la pointe du pied d’appui', 'Tronc gainé'],
    mistakes: [
      ['Genou qui monte sans poussée de hanche', 'Projette le bassin vers l’avant.'],
      ['Buste penché en avant → manque de puissance', 'Recule légèrement le buste.'],
      ['Mains basses', 'Mains au visage ou en contrôle de nuque.'],
    ],
    breathing: 'Expiration forte à chaque genou.',
    drill: 'Genoux alternés en shadow : 4 × 30 s rapides / 30 s de repos. Excellent en conditionnement.',
  },
  // ================= DÉFENSE =================
  {
    id: 'slip_roll',
    name: 'Esquives : rotation et passage sous',
    alias: 'Slip & roll',
    category: 'defense',
    level: 'intermediate',
    purpose: 'Éviter un coup sans reculer, en restant à distance pour contre-attaquer.',
    primary: ['obliques', 'quads'],
    secondary: ['glutes', 'abs', 'lower_back'],
    qualities: ['Réflexes', 'Mobilité du tronc', 'Endurance des jambes'],
    setup: ['Garde de combat, mains hautes.'],
    steps: [
      'Esquive rotative (slip) : tourne légèrement le buste et fléchis le genou du même côté pour faire passer ta tête à quelques centimètres de l’axe du coup.',
      'Contre un direct droit, esquive vers l’extérieur gauche ; contre un jab, vers la droite.',
      'Passage sous (roll) : fléchis les genoux pour descendre la tête, puis décris un « U » en passant sous un crochet imaginaire, de l’autre côté.',
      'Le dos reste droit : ce sont les jambes qui descendent, pas le buste qui se plie.',
      'Remonte en garde et contre-attaque immédiatement.',
    ],
    cues: ['Petits mouvements : quelques centimètres suffisent', 'Les jambes descendent, le dos reste droit', 'Regard toujours vers l’adversaire', 'Mains hautes pendant l’esquive'],
    mistakes: [
      ['Se pencher en avant en regardant le sol', 'Plie les genoux, garde les yeux devant.'],
      ['Esquives trop grandes → déséquilibre', 'Juste assez pour sortir de l’axe.'],
      ['Mains qui tombent', 'La garde ne bouge pas pendant l’esquive.'],
    ],
    breathing: 'Expire en esquivant, comme si tu encaissais.',
    drill: 'Tends une ficelle à hauteur d’épaule et avance le long de la ficelle en passant sous elle d’un côté puis de l’autre : 3 rounds de 1 min.',
  },
  {
    id: 'check_block',
    name: 'Blocage haut et blocage de jambe',
    alias: 'High guard & check',
    category: 'defense',
    level: 'beginner',
    purpose: 'Absorber un coup de poing circulaire ou un coup de pied quand on ne peut pas l’éviter.',
    primary: ['shoulders', 'abs'],
    secondary: ['forearms', 'obliques', 'glutes', 'adductors'],
    qualities: ['Gainage', 'Équilibre sur une jambe', 'Réaction'],
    setup: ['Garde de combat.'],
    steps: [
      'Blocage haut : colle l’avant-bras contre la tempe, comme pour te coiffer, coude vers le bas et serré.',
      'Le menton reste rentré, les abdos sont contractés.',
      'Blocage de jambe (check) contre un low kick : lève le genou de la jambe visée, tibia vers l’extérieur, en direction du coude du même côté.',
      'Le genou et le coude se rapprochent pour former un bouclier ; la jambe d’appui reste fléchie.',
      'Repose immédiatement le pied et contre-attaque.',
    ],
    cues: ['Bras contre la tête, pas devant', 'Genou vers l’extérieur, tibia face au coup', 'Gainage maximal', 'Retour en garde aussitôt'],
    mistakes: [
      ['Bras décollé de la tête → le coup te fait taper ton propre gant', 'Colle l’avant-bras contre la tempe.'],
      ['Lever la jambe trop tard', 'Le check se lève dès que la hanche adverse tourne.'],
      ['Jambe d’appui tendue', 'Garde-la fléchie pour l’équilibre.'],
    ],
    breathing: 'Expiration forte et courte au moment du blocage.',
    drill: 'Shadow défensif : 3 rounds de 1 min — sur ta propre annonce (« gauche », « droite », « jambe »), réalise le blocage correspondant.',
  },
  // ================= LUTTE =================
  {
    id: 'sprawl',
    name: 'Sprawl (défense d’amenée)',
    alias: 'Sprawl',
    category: 'lutte',
    level: 'beginner',
    purpose: 'Défense de base contre une saisie des jambes : on projette les jambes en arrière et on écrase l’adversaire avec ses hanches.',
    primary: ['glutes', 'abs', 'chest'],
    secondary: ['quads', 'hamstrings', 'shoulders', 'triceps', 'lower_back'],
    qualities: ['Explosivité', 'Réaction', 'Cardio'],
    setup: ['Garde de combat.'],
    steps: [
      'Dès que tu sens l’attaque, projette les deux jambes en arrière, écartées, en même temps.',
      'Plaque tes hanches au sol (ou vers le sol), comme pour écraser quelque chose sous ton ventre.',
      'Les mains se posent devant (ou repoussent la tête et les épaules adverses), bras fléchis.',
      'Le bassin reste bas et lourd ; tu atterris sur l’avant des pieds, jambes larges.',
      'Ramène immédiatement les jambes sous toi et remonte en garde.',
    ],
    cues: ['Les jambes partent en arrière, larges', 'Les hanches vers le sol', 'Tête haute, regard devant', 'Retour en garde en une seconde'],
    mistakes: [
      ['Genoux qui tombent au sol → la saisie réussit', 'Les jambes tendues loin derrière, sur la pointe des pieds.'],
      ['Hanches hautes (en pompe)', 'Plaque le bassin vers le sol.'],
      ['Rester au sol', 'Remonte en garde immédiatement.'],
    ],
    breathing: 'Expire fort en projetant les jambes.',
    drill: 'Shadow + sprawl : 30 s de déplacements, sprawl au signal (ou toutes les 5 s), 4 rounds.',
    safety: 'À la maison, sur un tapis : amortis avec les bras pour ne pas chuter sur la poitrine.',
  },
  {
    id: 'double_leg',
    name: 'Amenée aux deux jambes : changement de niveau et pénétration',
    alias: 'Double leg (level change & penetration step)',
    category: 'lutte',
    level: 'intermediate',
    purpose: 'Amenée au sol la plus utilisée en MMA. En solo, on travaille ses deux fondamentaux : descendre (changement de niveau) et entrer (pas de pénétration).',
    primary: ['quads', 'glutes'],
    secondary: ['hamstrings', 'lower_back', 'abs', 'lats', 'adductors'],
    qualities: ['Explosivité des jambes', 'Gainage', 'Mobilité'],
    setup: ['Garde de combat un peu plus basse.'],
    steps: [
      'Changement de niveau : plie les genoux pour descendre les hanches d’un coup, sans pencher le dos. La tête reste haute.',
      'Pénétration : avance le pied avant en un grand pas entre les jambes de l’adversaire imaginaire.',
      'Le genou arrière descend et se pose doucement au sol, juste derrière ton pied avant.',
      'Bras en position de saisie derrière les genoux adverses, tête sur le côté, contre ses côtes (côté extérieur).',
      'Pousse sur le pied arrière pour ramener la jambe arrière en avant et te relever en « conduisant » vers l’avant.',
    ],
    cues: ['Descends les hanches, pas la tête', 'Dos droit, poitrine haute', 'Genou posé sans choc', 'Ta tête reste à l’extérieur'],
    mistakes: [
      ['Se pencher en avant au lieu de descendre → risque de guillotine', 'Plie les genoux, garde le dos droit.'],
      ['Tomber lourdement sur le genou', 'Pose le genou en contrôle, sur un tapis.'],
      ['Tête baissée vers le sol', 'Regard devant, tête haute.'],
    ],
    breathing: 'Expiration pendant la pénétration.',
    drill: 'Sur un tapis : 4 × 6 pénétrations par côté, en marchant d’un bout à l’autre de la pièce.',
    safety: 'Genouillères ou tapis épais ; ne projette jamais un partenaire sans encadrement.',
  },
  {
    id: 'clinch_pummel',
    name: 'Corps-à-corps : contrôle de nuque et pummeling',
    alias: 'Clinch & pummel',
    category: 'lutte',
    level: 'intermediate',
    purpose: 'Contrôler l’adversaire de près pour placer des genoux, l’empêcher de frapper ou préparer une amenée.',
    primary: ['lats', 'biceps', 'forearms'],
    secondary: ['traps', 'shoulders', 'abs', 'quads'],
    qualities: ['Force de préhension', 'Endurance des bras', 'Équilibre'],
    setup: ['Debout, pieds parallèles à largeur d’épaules, genoux fléchis.'],
    steps: [
      'Contrôle de nuque : les deux mains se posent l’une sur l’autre derrière la tête adverse (pas les doigts entrelacés).',
      'Les avant-bras serrent contre ses clavicules, coudes rapprochés.',
      'Tire la tête vers le bas en gardant ton dos droit et tes hanches proches.',
      'Pummeling : passe une main à l’intérieur, sous le bras adverse, en « nageant », puis l’autre ; alterne en rythme.',
      'Garde les hanches basses et la tête contre la sienne pour ne pas être déséquilibré.',
    ],
    cues: ['Mains l’une sur l’autre, jamais doigts croisés', 'Coudes serrés', 'Hanches proches et basses', 'On nage à l’intérieur'],
    mistakes: [
      ['Doigts entrelacés → risque de blessure des doigts', 'Une paume sur le dos de l’autre main.'],
      ['Coudes écartés → l’adversaire se dégage', 'Serre les avant-bras.'],
      ['Jambes tendues', 'Reste fléchi pour l’équilibre.'],
    ],
    breathing: 'Respiration calme et régulière : le corps-à-corps épuise vite si tu bloques ton souffle.',
    drill: 'En solo avec un oreiller ou un sac léger tenu contre toi : 3 × 1 min de « nage » des bras alternés + 10 genoux contrôlés.',
  },
  // ================= SOL =================
  {
    id: 'shrimp',
    name: 'Sortie de hanches',
    alias: 'Shrimp / hip escape',
    category: 'sol',
    level: 'beginner',
    purpose: 'Mouvement de base au sol : créer de l’espace pour remettre ta garde ou te relever.',
    primary: ['glutes', 'obliques'],
    secondary: ['abs', 'hamstrings', 'lats', 'shoulders'],
    qualities: ['Mobilité au sol', 'Gainage latéral', 'Cardio'],
    setup: ['Allongé sur le dos, genoux fléchis, pieds à plat, mains devant le visage.'],
    steps: [
      'Pousse sur un pied et soulève légèrement le bassin.',
      'Tourne-toi sur l’épaule du côté opposé au pied qui pousse.',
      'Pousse les hanches vers l’arrière, loin de tes talons ; les mains repoussent un adversaire imaginaire vers le bas.',
      'Ton corps forme un « C » (comme une crevette).',
      'Reviens sur le dos, remets tes pieds à plat et recommence de l’autre côté.',
    ],
    cues: ['Pousse avec le pied, pas avec les mains', 'Hanches vers l’arrière, loin des pieds', 'Sur l’épaule, pas à plat', 'Mains devant, coudes serrés'],
    mistakes: [
      ['Glisser à plat sur le dos', 'Pivote sur l’épaule avant de pousser.'],
      ['Hanches qui ne reculent pas', 'Pense « fesses vers le mur derrière moi ».'],
      ['Bras tendus, coudes écartés', 'Coudes près du corps, cadre avec les avant-bras.'],
    ],
    breathing: 'Expire à chaque poussée.',
    drill: 'Traverse la pièce en sorties de hanches alternées : 4 longueurs, repos 30 s.',
  },
  {
    id: 'bridge',
    name: 'Pont de dégagement',
    alias: 'Upa / bridge escape',
    category: 'sol',
    level: 'beginner',
    purpose: 'Déséquilibrer un adversaire assis sur toi (position montée) pour le renverser.',
    primary: ['glutes', 'hamstrings'],
    secondary: ['lower_back', 'abs', 'traps', 'calves'],
    qualities: ['Explosivité des hanches', 'Gainage postérieur'],
    setup: ['Allongé sur le dos, talons près des fesses, pieds à plat.'],
    steps: [
      'Imagine que tu bloques un bras de l’adversaire contre ta poitrine et son pied avec le tien, du même côté.',
      'Pousse explosivement sur les pieds pour monter les hanches le plus haut possible.',
      'En haut, tourne-toi sur l’épaule du côté bloqué, en regardant par-dessus cette épaule.',
      'Termine en position à genoux, à califourchon sur l’adversaire imaginaire, posture droite.',
      'Reviens sur le dos et recommence de l’autre côté.',
    ],
    cues: ['Pieds collés aux fesses', 'Hanches vers le plafond, puis vers l’épaule', 'Mouvement explosif', 'Regard par-dessus l’épaule'],
    mistakes: [
      ['Pont lent et faible', 'Pousse d’un coup avec les talons.'],
      ['Pont droit, sans rotation', 'Pousse en diagonale, vers l’épaule.'],
      ['Pieds trop loin', 'Talons près des fesses pour la puissance.'],
    ],
    breathing: 'Expire fort au moment du pont.',
    drill: '3 × 10 ponts explosifs alternés, en marquant 1 s en haut.',
    safety: 'Cou détendu : tu pousses avec les pieds et les épaules, jamais avec la tête.',
  },
  {
    id: 'technical_standup',
    name: 'Relevé technique',
    alias: 'Technical stand-up',
    category: 'sol',
    level: 'beginner',
    purpose: 'Se relever du sol en sécurité, en gardant une main et une jambe pour se protéger, et retrouver sa garde à distance.',
    primary: ['quads', 'shoulders'],
    secondary: ['glutes', 'triceps', 'abs', 'obliques'],
    qualities: ['Coordination', 'Mobilité', 'Gainage'],
    setup: ['Assis au sol, une main posée derrière toi.'],
    steps: [
      'Assieds-toi, main droite au sol derrière la hanche, pied gauche à plat, jambe droite pliée au sol.',
      'L’avant-bras gauche protège le visage ; la jambe gauche peut repousser (coup de pied imaginaire).',
      'Pousse sur la main droite et le pied gauche pour soulever les hanches.',
      'Fais passer la jambe droite sous toi et pose le pied droit loin derrière la main.',
      'Relève-toi directement en garde de combat, à distance, mains hautes.',
    ],
    cues: ['Main et pied en appui, hanches en l’air', 'La jambe passe en arrière, pas en avant', 'Tu te relèves déjà en garde', 'Main libre devant le visage'],
    mistakes: [
      ['Se relever en se penchant vers l’avant, tête exposée', 'Passe la jambe en arrière pour reculer en te relevant.'],
      ['Pied posé trop près', 'Pose-le loin derrière pour te retrouver à distance.'],
      ['Mains basses une fois debout', 'Garde immédiate.'],
    ],
    breathing: 'Inspire assis, expire en te relevant.',
    drill: '3 × 6 relevés de chaque côté, en enchaînant avec un 1-2 une fois debout.',
  },
];

export const mmaTechnique = (id: string): MmaTechnique | undefined => MMA_TECHNIQUES.find((t) => t.id === id);

// ================= SÉANCES =================

export interface MmaBlock {
  title: string;
  rounds: number;
  workSec: number;
  restSec: number;
  /** consignes du round (une par round si plusieurs ; sinon répétée) */
  instructions: string[];
  techniqueIds: string[];
}

export interface MmaWorkout {
  id: string;
  title: string;
  level: Level;
  goal: string;
  equipment: string;
  blocks: MmaBlock[];
}

const WARMUP: MmaBlock = {
  title: 'Échauffement',
  rounds: 1,
  workSec: 300,
  restSec: 0,
  instructions: ['Rotations des articulations (cou, épaules, poignets, hanches, genoux, chevilles), puis 1 min de sautillements, 1 min de shadow très léger et 10 squats lents.'],
  techniqueIds: [],
};

const COOLDOWN: MmaBlock = {
  title: 'Retour au calme',
  rounds: 1,
  workSec: 240,
  restSec: 0,
  instructions: ['Marche lente et respiration profonde, puis étirements doux : hanches, ischio-jambiers, épaules, avant-bras.'],
  techniqueIds: [],
};

export const MMA_WORKOUTS: MmaWorkout[] = [
  {
    id: 'mma_discovery',
    title: 'Découverte MMA',
    level: 'beginner',
    goal: 'Apprendre la garde, les déplacements, les coups droits, le sprawl et les bases au sol.',
    equipment: 'Aucun (un tapis pour le sol)',
    blocks: [
      WARMUP,
      { title: 'Garde & déplacements', rounds: 2, workSec: 120, restSec: 45, instructions: ['Déplacements avant/arrière/latéraux en revenant toujours en garde.', 'Ajoute les pivots à gauche et à droite.'], techniqueIds: ['stance', 'footwork'] },
      { title: 'Poings : 1 et 1-2', rounds: 3, workSec: 90, restSec: 45, instructions: ['Jab seul, lentement, en vérifiant la garde.', 'Jab-direct (1-2), retour en garde après chaque enchaînement.', '1-2 en avançant puis en reculant.'], techniqueIds: ['jab', 'cross'] },
      { title: 'Teep & genoux', rounds: 2, workSec: 60, restSec: 30, instructions: ['Teep jambe avant / jambe arrière en alternance.', 'Genoux alternés avec contrôle de nuque imaginaire.'], techniqueIds: ['teep', 'knee'] },
      { title: 'Sprawl', rounds: 2, workSec: 45, restSec: 30, instructions: ['Un sprawl toutes les 5 s, retour en garde rapide.'], techniqueIds: ['sprawl'] },
      { title: 'Sol', rounds: 2, workSec: 60, restSec: 30, instructions: ['Sorties de hanches alternées.', 'Ponts de dégagement alternés puis relevé technique.'], techniqueIds: ['shrimp', 'bridge', 'technical_standup'] },
      COOLDOWN,
    ],
  },
  {
    id: 'mma_shadow',
    title: 'Shadow boxing pieds-poings',
    level: 'beginner',
    goal: 'Enchaînements de combat en rounds, technique et cardio.',
    equipment: 'Aucun (un sac de frappe si tu en as un)',
    blocks: [
      WARMUP,
      {
        title: 'Rounds de shadow',
        rounds: 5,
        workSec: 180,
        restSec: 60,
        instructions: [
          'Round 1 — Jab et 1-2 uniquement, beaucoup de déplacements.',
          'Round 2 — 1-2 + low kick (jab, direct, low kick jambe arrière).',
          'Round 3 — Ajoute le crochet avant : 1-2-3, puis esquive et contre.',
          'Round 4 — Teep pour garder la distance + genoux quand tu « entres ».',
          'Round 5 — Libre : mélange tout, 10 dernières secondes à fond.',
        ],
        techniqueIds: ['jab', 'cross', 'lead_hook', 'low_kick', 'teep', 'knee', 'slip_roll'],
      },
      COOLDOWN,
    ],
  },
  {
    id: 'mma_wrestling',
    title: 'Lutte en solo',
    level: 'intermediate',
    goal: 'Changements de niveau, pénétrations, sprawls et relevés : les fondamentaux de la lutte sans partenaire.',
    equipment: 'Tapis (genouillères conseillées)',
    blocks: [
      WARMUP,
      { title: 'Changements de niveau', rounds: 3, workSec: 45, restSec: 30, instructions: ['Descends les hanches d’un coup, dos droit, puis remonte en garde. Ajoute un jab avant de descendre.'], techniqueIds: ['double_leg'] },
      { title: 'Pénétrations', rounds: 4, workSec: 60, restSec: 45, instructions: ['Pas de pénétration en traversant la pièce, côté gauche.', 'Même travail côté droit.', 'Jab, changement de niveau, pénétration.', 'Pénétration puis relevé en conduisant vers l’avant.'], techniqueIds: ['double_leg'] },
      { title: 'Sprawl & retour', rounds: 3, workSec: 45, restSec: 30, instructions: ['Sprawl, retour en garde, 1-2. Recommence.'], techniqueIds: ['sprawl', 'jab', 'cross'] },
      { title: 'Corps-à-corps', rounds: 2, workSec: 60, restSec: 30, instructions: ['Pummeling (« nage » des bras) avec un oreiller ou un sac léger, puis 10 genoux contrôlés.'], techniqueIds: ['clinch_pummel', 'knee'] },
      { title: 'Sol → debout', rounds: 3, workSec: 60, restSec: 30, instructions: ['Sortie de hanches ×2, relevé technique, 1-2.'], techniqueIds: ['shrimp', 'technical_standup'] },
      COOLDOWN,
    ],
  },
  {
    id: 'mma_conditioning',
    title: 'Cardio MMA',
    level: 'beginner',
    goal: 'Condition physique de combattant : intervalles courts et intenses, au poids du corps.',
    equipment: 'Aucun',
    blocks: [
      WARMUP,
      {
        title: 'Circuit (40 s effort / 20 s repos)',
        rounds: 8,
        workSec: 40,
        restSec: 20,
        instructions: [
          'Shadow rapide : 1-2 en continu, pieds légers.',
          'Sprawls enchaînés.',
          'Genoux alternés rapides.',
          'Squats sautés (ou squats rapides si débutant).',
          'Montées de genoux sur place, mains en garde.',
          'Burpees avec sprawl (sans pompe si débutant).',
          'Sorties de hanches rapides au sol.',
          'Shadow libre à fond.',
        ],
        techniqueIds: ['jab', 'cross', 'sprawl', 'knee', 'shrimp'],
      },
      { title: 'Deuxième tour', rounds: 1, workSec: 60, restSec: 60, instructions: ['Récupère, bois une gorgée d’eau. Si tu te sens bien, refais le circuit une deuxième fois ; sinon, passe au retour au calme.'], techniqueIds: [] },
      COOLDOWN,
    ],
  },
  {
    id: 'mma_ground',
    title: 'Mobilité et sol',
    level: 'beginner',
    goal: 'Mouvements au sol, gainage et mobilité des hanches. Idéal les jours de récupération active.',
    equipment: 'Tapis',
    blocks: [
      WARMUP,
      { title: 'Sorties de hanches', rounds: 3, workSec: 60, restSec: 30, instructions: ['Sorties de hanches en traversant la pièce, aller et retour.'], techniqueIds: ['shrimp'] },
      { title: 'Ponts', rounds: 3, workSec: 45, restSec: 30, instructions: ['Ponts de dégagement alternés, 1 s en haut.'], techniqueIds: ['bridge'] },
      { title: 'Relevés techniques', rounds: 3, workSec: 45, restSec: 30, instructions: ['Relevé technique alterné à gauche et à droite.'], techniqueIds: ['technical_standup'] },
      { title: 'Gainage de combattant', rounds: 3, workSec: 40, restSec: 20, instructions: ['Planche sur les avant-bras.', 'Planche latérale gauche puis droite (20 s chaque).', 'Pont fessier tenu.'], techniqueIds: [] },
      COOLDOWN,
    ],
  },
  {
    id: 'mma_fight_sim',
    title: 'Simulation de combat',
    level: 'intermediate',
    goal: '3 rounds de 5 min qui mélangent pieds-poings, lutte et sol, comme en compétition amateur.',
    equipment: 'Tapis (sac de frappe facultatif)',
    blocks: [
      WARMUP,
      {
        title: 'Rounds de 5 minutes',
        rounds: 3,
        workSec: 300,
        restSec: 60,
        instructions: [
          'Round 1 — Debout : jab, 1-2, low kicks, teeps. Toutes les 30 s : sprawl puis retour en garde.',
          'Round 2 — Mixte : 1-2 → changement de niveau → pénétration ; esquive → crochet → genou.',
          'Round 3 — Tout : 1 min de sol (sorties de hanches, ponts), relevé technique, puis pieds-poings jusqu’à la fin. Dernière minute à fond.',
        ],
        techniqueIds: ['jab', 'cross', 'lead_hook', 'low_kick', 'teep', 'knee', 'slip_roll', 'sprawl', 'double_leg', 'shrimp', 'bridge', 'technical_standup'],
      },
      COOLDOWN,
    ],
  },
];

export const workoutMinutes = (w: MmaWorkout): number =>
  Math.round(w.blocks.reduce((a, b) => a + b.rounds * b.workSec + Math.max(0, b.rounds - 1) * b.restSec, 0) / 60);

/** Muscles sollicités par une séance (agrégés depuis ses techniques). */
export function workoutMuscles(w: MmaWorkout): { primary: MuscleGroupId[]; secondary: MuscleGroupId[] } {
  const prim = new Set<MuscleGroupId>();
  const sec = new Set<MuscleGroupId>();
  for (const id of new Set(w.blocks.flatMap((b) => b.techniqueIds))) {
    const t = mmaTechnique(id);
    t?.primary.forEach((m) => prim.add(m));
    t?.secondary.forEach((m) => sec.add(m));
  }
  return { primary: [...prim], secondary: [...sec].filter((m) => !prim.has(m)) };
}

export const MMA_SAFETY = [
  'Ces séances se font sans partenaire et sans contact : aucune projection ni clé.',
  'Pour frapper un sac : bandes de boxe et gants, toujours.',
  'Pour la lutte et le sol : un tapis ou un sol souple, et de l’espace autour de toi.',
  'Pour progresser en combat réel (sparring, projections, soumissions), inscris-toi dans un club encadré.',
  'Douleur articulaire vive, vertige ou essoufflement anormal : arrête la séance.',
];
