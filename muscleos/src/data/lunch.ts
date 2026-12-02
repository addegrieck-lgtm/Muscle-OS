import type { Diet } from '../types/models';

/**
 * Astuces pour un déjeuner équilibré.
 * Repères : méthode de l'assiette (Harvard « Healthy Eating Plate »), recommandations PNNS / Manger Bouger,
 * ≈ 0,4 g de protéines par kg et par repas pour la synthèse musculaire (schoenfeld-aragon-2018).
 */

export const PLATE = [
  { key: 'veg', label: 'Légumes', share: 0.5, color: '#4caf6e', hint: 'La moitié de l’assiette : crus, cuits, soupe… varie les couleurs.' },
  { key: 'protein', label: 'Protéines', share: 0.25, color: '#e5484d', hint: 'Un quart : viande, poisson, œufs, tofu, légumineuses, skyr.' },
  { key: 'starch', label: 'Féculents', share: 0.25, color: '#e8a33d', hint: 'Un quart : riz, pâtes, pain, pommes de terre, quinoa — complets si possible.' },
] as const;

export const HAND_PORTIONS = [
  { part: 'Paume de main', what: 'Protéines', detail: '1 à 2 paumes (épaisseur comprise) par repas.' },
  { part: 'Poing fermé', what: 'Féculents', detail: '1 à 2 poings selon ta faim, ton objectif et ton entraînement du jour.' },
  { part: 'Deux mains ouvertes', what: 'Légumes', detail: 'Au moins 2 poignées : c’est le volume qui cale sans beaucoup de calories.' },
  { part: 'Pouce', what: 'Matières grasses', detail: '1 à 2 pouces : huile d’olive ou de colza, oléagineux, avocat, fromage.' },
];

export const GOLDEN_RULES: { title: string; text: string }[] = [
  { title: 'Une vraie source de protéines', text: 'C’est le nutriment le plus souvent oublié le midi (sandwich jambon-beurre, salade de pâtes…). Vise la quantité indiquée ci-dessus.' },
  { title: 'Des légumes à chaque déjeuner', text: 'Une crudité en entrée suffit si le plat n’en contient pas. Surgelés et conserves au naturel comptent aussi.' },
  { title: 'Des féculents adaptés à ta journée', text: 'Jour d’entraînement : portion normale à généreuse. Jour de repos et objectif perte de gras : portion plus petite, plus de légumes.' },
  { title: 'Une bonne graisse, sans excès', text: 'Une cuillère à soupe d’huile de colza ou d’olive dans la sauce couvre l’essentiel. Attention aux sauces toutes prêtes.' },
  { title: 'De l’eau comme boisson', text: 'Eau plate ou gazeuse. Les sodas et jus ajoutent facilement 150 à 250 kcal sans rassasier.' },
  { title: 'Un dessert simple', text: 'Un fruit ou un laitage (yaourt, skyr, fromage blanc) : un apport de fibres ou de protéines en plus.' },
  { title: 'Manger assis et sans écran', text: 'Prends 15 à 20 minutes : la satiété met du temps à arriver, manger vite pousse à manger plus.' },
  { title: 'Anticiper la séance', text: 'Entraînement l’après-midi : déjeune 2 à 3 h avant, sans plat trop gras ni trop riche en fibres. Entraînement le midi : collation 1 h avant, déjeuner complet juste après.' },
];

export interface LunchIdea {
  name: string;
  protein: string;
  starch: string;
  veg: string;
  fat: string;
  diets: Diet[];
  minutes: number;
  tip?: string;
}

const ALL: Diet[] = ['omnivore', 'pescatarian', 'vegetarian'];
const FISH: Diet[] = ['omnivore', 'pescatarian'];
const MEAT: Diet[] = ['omnivore'];

export const LUNCH_CONTEXTS: { id: string; title: string; intro: string; ideas: LunchIdea[] }[] = [
  {
    id: 'box',
    title: 'Lunchbox préparée la veille',
    intro: 'Se réchauffe ou se mange froide. Prépare double portion au dîner : tu as ton déjeuner du lendemain.',
    ideas: [
      { name: 'Poulet, riz complet & brocolis', protein: 'Blanc de poulet', starch: 'Riz complet', veg: 'Brocolis, carottes', fat: 'Huile d’olive + citron', diets: MEAT, minutes: 20, tip: 'Le grand classique : cuire 3 portions d’un coup.' },
      { name: 'Saumon, quinoa & courgettes', protein: 'Pavé de saumon', starch: 'Quinoa', veg: 'Courgettes, tomates cerises', fat: 'Le saumon suffit', diets: FISH, minutes: 20 },
      { name: 'Chili sin carne', protein: 'Haricots rouges + maïs', starch: 'Riz', veg: 'Poivrons, oignons, tomates', fat: '1 c. à s. d’huile', diets: ALL, minutes: 30, tip: 'Encore meilleur réchauffé ; se congèle très bien.' },
      { name: 'Dahl de lentilles corail', protein: 'Lentilles corail (+ skyr à côté)', starch: 'Riz basmati ou pain naan', veg: 'Épinards, tomates', fat: 'Lait de coco léger', diets: ALL, minutes: 25 },
      { name: 'Pâtes complètes bolognaise maison', protein: 'Bœuf haché 5 %', starch: 'Pâtes complètes', veg: 'Sauce tomate, carottes, oignons', fat: '1 c. à s. d’huile', diets: MEAT, minutes: 25 },
      { name: 'Wok de tofu & nouilles', protein: 'Tofu ferme', starch: 'Nouilles de riz ou de blé', veg: 'Poêlée de légumes surgelés', fat: 'Huile de sésame + cacahuètes', diets: ALL, minutes: 15 },
    ],
  },
  {
    id: 'cold',
    title: 'Sans cuisiner, en 5 minutes',
    intro: 'Pour les jours pressés : assemblage de produits simples, du placard et du frigo.',
    ideas: [
      { name: 'Salade thon, pois chiches & crudités', protein: 'Thon au naturel', starch: 'Pois chiches + pain', veg: 'Tomates, concombre, salade', fat: 'Vinaigrette huile de colza', diets: FISH, minutes: 5 },
      { name: 'Wrap poulet & crudités', protein: 'Poulet rôti effiloché', starch: '2 galettes de blé complètes', veg: 'Carottes râpées, salade', fat: 'Fromage frais ou houmous', diets: MEAT, minutes: 5 },
      { name: 'Bowl œufs durs, lentilles & betterave', protein: '3 œufs durs (cuits à l’avance)', starch: 'Lentilles en conserve', veg: 'Betterave, mâche', fat: 'Noix + huile', diets: ['omnivore', 'pescatarian', 'vegetarian'], minutes: 5 },
      { name: 'Taboulé express & sardines', protein: 'Sardines à l’huile', starch: 'Semoule (5 min d’eau chaude)', veg: 'Tomates, concombre, menthe', fat: 'Huile des sardines', diets: FISH, minutes: 7 },
      { name: 'Salade quinoa, feta & pois chiches', protein: 'Feta + pois chiches (+ un skyr en dessert)', starch: 'Quinoa précuit', veg: 'Concombre, tomates, oignon rouge, menthe', fat: 'Huile d’olive + olives', diets: ['vegetarian', 'pescatarian', 'omnivore'], minutes: 5 },
      { name: 'Assiette skyr, pain complet & crudités', protein: 'Skyr ou fromage blanc + 2 tranches de jambon', starch: 'Pain complet', veg: 'Radis, tomates, carottes', fat: 'Une poignée de noix', diets: MEAT, minutes: 3 },
    ],
  },
  {
    id: 'out',
    title: 'Au restaurant, à la cantine ou sur le pouce',
    intro: 'On n’a pas toujours le choix, mais on peut presque toujours bien choisir.',
    ideas: [
      { name: 'Cantine / self', protein: 'Plat avec viande, poisson ou œufs visibles', starch: '1 portion de féculents', veg: 'Entrée crudités ou légumes en accompagnement', fat: 'Sauce à part si possible', diets: ALL, minutes: 0, tip: 'Prends un laitage en dessert plutôt qu’une pâtisserie.' },
      { name: 'Boulangerie', protein: 'Sandwich poulet, thon ou œuf (pas seulement fromage)', starch: 'Pain', veg: 'Avec crudités dedans', fat: 'Évite la double mayonnaise', diets: ALL, minutes: 0, tip: 'Ajoute un yaourt à boire ou un skyr et un fruit pour compléter.' },
      { name: 'Restaurant asiatique', protein: 'Poulet, bœuf, crevettes ou tofu sautés', starch: 'Riz nature (pas cantonais)', veg: 'Légumes sautés', fat: 'Évite les fritures (nems, beignets)', diets: ALL, minutes: 0 },
      { name: 'Kebab / burger', protein: 'Viande, double si possible', starch: 'Pain', veg: 'Salade, tomates, oignons à volonté', fat: 'Sauce blanche ou samouraï : 1 seule', diets: MEAT, minutes: 0, tip: 'Salade à la place des frites, ou partage les frites.' },
      { name: 'Supermarché', protein: 'Poulet rôti, œufs durs, thon, skyr', starch: 'Salade de lentilles ou de quinoa prête', veg: 'Barquette de crudités, tomates cerises', fat: 'Une poignée d’oléagineux', diets: ALL, minutes: 0 },
    ],
  },
];

export const BATCH_COOKING = [
  'Dimanche, 1 h suffit pour 4 déjeuners : lance le four et une grande casserole en même temps.',
  'Four (200 °C, 25-30 min) : une plaque de légumes coupés (courgettes, poivrons, patates douces) + une plaque de poulet ou de tofu mariné.',
  'Casserole : 300 à 400 g (cru) de riz, quinoa ou pâtes complètes. Cuire 6 œufs durs pendant ce temps.',
  'Répartis dans 4 boîtes en verre, sauce à part. Se garde 3 à 4 jours au réfrigérateur ; congèle les portions du jeudi et du vendredi.',
  'Change la sauce chaque jour (pesto, curry, sauce soja-citron, yaourt-herbes) : même base, goût différent.',
];

export const FOOD_SAFETY = 'Refroidis vite les plats (moins de 2 h à température ambiante), garde la lunchbox au frais et réchauffe jusqu’à ce que ce soit bien chaud au cœur.';
