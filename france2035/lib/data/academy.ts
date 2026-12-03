/**
 * Académie FRANCE 2035. Chaque chiffre cité renvoie à un DataPoint (lib/data/indicators.ts)
 * via la syntaxe {{id}} : la valeur, l'unité, la période et la source sont injectées à l'affichage.
 * Les contenus exposent les arguments et objections sans prendre parti.
 */

export interface LessonLevel {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  paragraphs: string[];
}

export interface QuizQuestion {
  question: string;
  choices: string[];
  answer: number;
  explanation: string;
}

export interface Lesson {
  slug: string;
  title: string;
  domain: string;
  summary: string;
  levels: LessonLevel[];
  revision: string[];
  quiz: QuizQuestion[];
  debate: { motion: string; for: string[]; against: string[] };
  oral: string[];
}

export const LEVEL_NAMES = ["Explication simple", "Chiffres et statistiques", "Explication approfondie", "Causes et conséquences", "Solutions et controverses", "Argumentation et objections"] as const;

export const LESSONS: Lesson[] = [
  {
    slug: "dette-publique",
    title: "La dette publique",
    domain: "finances-publiques",
    summary: "Ce qu'est la dette, comment elle se forme, ce qu'elle coûte et les options pour la maîtriser.",
    levels: [
      {
        level: 1,
        title: "Explication simple",
        paragraphs: [
          "Chaque année, les administrations publiques (État, sécurité sociale, collectivités locales) dépensent de l'argent et en perçoivent, principalement par les impôts et les cotisations.",
          "Quand les dépenses dépassent les recettes sur une année, la différence s'appelle le déficit. Pour la financer, les administrations empruntent.",
          "La dette est le total de ce qui a été emprunté au fil des années et pas encore remboursé. Le déficit est un flux (une année), la dette est un stock (l'accumulation).",
        ],
      },
      {
        level: 2,
        title: "Chiffres et statistiques",
        paragraphs: [
          "Déficit public en 2025 : {{apu.deficit.2025.md}}, soit {{apu.deficit.2025.pib}}.",
          "Dette publique au sens de Maastricht fin 2025 : {{apu.dette.2025.md}}, soit {{apu.dette.2025.pib}}. Dette nette : {{apu.dette-nette.2025.pib}}.",
          "Charges d'intérêts : {{apu.interets.2025}} en 2025, contre {{apu.interets.2024}} en 2024.",
          "Ratio de dette fin 2019 : {{apu.dette.serie.2019}} ; fin 2020 : {{apu.dette.serie.2020}}.",
        ],
      },
      {
        level: 3,
        title: "Explication approfondie",
        paragraphs: [
          "La dette « au sens de Maastricht » est la dette brute consolidée de l'ensemble des administrations publiques, en valeur nominale : c'est la définition harmonisée utilisée par l'Union européenne.",
          "On la rapporte au PIB (la richesse produite en une année) pour mesurer la capacité à la porter. Le ratio dette/PIB baisse si le PIB en valeur croît plus vite que la dette.",
          "La dette publique est principalement constituée de titres (obligations) émis sur les marchés et détenus par des investisseurs français et étrangers. Elle n'est pas remboursée en une fois : chaque titre arrivant à échéance est en général refinancé par un nouvel emprunt, au taux du moment.",
          "C'est pourquoi une hausse des taux n'augmente la charge d'intérêts que progressivement : le taux apparent de la dette (calcul plateforme : {{calc.taux-apparent.2025}}) rejoint lentement les taux de marché.",
        ],
      },
      {
        level: 4,
        title: "Causes et conséquences",
        paragraphs: [
          "Mécaniquement, la variation du ratio de dette dépend de trois termes : le solde primaire (solde hors intérêts, calcul plateforme : {{calc.solde-primaire.2025}} en 2025), l'écart entre le taux d'intérêt apparent et la croissance nominale (« effet boule de neige »), et les ajustements stock-flux.",
          "Les crises augmentent fortement la dette : entre fin 2019 et fin 2020, le ratio passe de {{apu.dette.serie.2019}} à {{apu.dette.serie.2020}}, sous l'effet conjoint de la baisse du PIB et des mesures de soutien. Cette simultanéité est documentée ; attribuer une part précise à chaque cause demande une décomposition comptable, pas une simple observation.",
          "Conséquences possibles d'une dette élevée : une charge d'intérêts qui réduit les marges pour d'autres dépenses, une sensibilité accrue aux taux, des contraintes européennes (procédure de déficit excessif). Leur ampleur fait débat entre économistes et dépend notamment de la croissance et des taux.",
        ],
      },
      {
        level: 5,
        title: "Solutions et controverses",
        paragraphs: [
          "Réduire le déficit primaire : par une maîtrise des dépenses, une hausse des recettes, ou les deux. Chaque option a des effets redistributifs et macroéconomiques différents ; à court terme, une consolidation peut peser sur l'activité (multiplicateur budgétaire), d'où un effet net sur le solde inférieur à l'effort initial.",
          "Favoriser la croissance : une croissance plus forte augmente les recettes et réduit le ratio. Mais les effets des réformes structurelles sont incertains et souvent lents.",
          "Améliorer l'efficacité de la dépense : obtenir le même service à moindre coût (évaluations, numérique, réorganisations). Les économies réellement encaissées sont souvent inférieures aux économies annoncées.",
          "Le simulateur de la plateforme permet de tester ces options avec des hypothèses explicites et modifiables.",
        ],
      },
      {
        level: 6,
        title: "Argumentation et objections",
        paragraphs: [
          "Argument : « La dette n'est pas un problème tant que les taux sont inférieurs à la croissance. » Objection : la condition peut s'inverser, et un déficit primaire persistant fait croître le ratio même avec des taux bas ; le simulateur montre la sensibilité du résultat à cet écart.",
          "Argument : « Il suffit de supprimer les dépenses inutiles. » Objection : il faut identifier précisément ces dépenses, leur montant, leur base juridique et les effets de leur suppression ; les montants agrégés avancés dans le débat public sont rarement documentés ligne par ligne.",
          "Argument : « Il suffit d'augmenter les impôts des plus aisés. » Objection : le rendement dépend de l'assiette et des comportements (mobilité, optimisation) ; les estimations varient selon les hypothèses et doivent être classées comme incertaines tant qu'elles ne sont pas observées.",
          "Dans un débat, distinguer : le constat chiffré (sourcé), l'interprétation (causalité), l'hypothèse (simulation) et la recommandation (choix politique).",
        ],
      },
    ],
    revision: [
      "Déficit = flux annuel ; dette = stock accumulé.",
      "Dette au sens de Maastricht = dette brute consolidée, valeur nominale, ensemble des administrations publiques.",
      "Le ratio dette/PIB baisse si la croissance nominale dépasse le taux apparent et si le solde primaire est suffisant.",
      "Une hausse des taux se répercute progressivement, au rythme du refinancement.",
      "Économie potentielle ≠ économie réalisée ; recette théorique ≠ recette encaissée.",
    ],
    quiz: [
      { question: "Quelle est la différence entre déficit et dette ?", choices: ["Ce sont deux mots pour la même chose", "Le déficit est un flux annuel, la dette un stock", "La dette ne concerne que l'État", "Le déficit inclut les remboursements de dette"], answer: 1, explanation: "Le déficit mesure l'écart entre dépenses et recettes sur une année ; la dette cumule les emprunts non remboursés." },
      { question: "Que mesure le solde primaire ?", choices: ["Le solde de l'État uniquement", "Le solde hors charges d'intérêts", "Le solde corrigé de la conjoncture", "Les recettes fiscales"], answer: 1, explanation: "Le solde primaire exclut les intérêts : il mesure l'effort budgétaire indépendamment du coût de la dette passée." },
      { question: "Pourquoi une hausse des taux d'intérêt n'augmente-t-elle pas immédiatement toute la charge de la dette ?", choices: ["Parce que l'État ne paie pas d'intérêts", "Parce que seule la dette refinancée ou nouvelle subit les nouveaux taux", "Parce que la BCE paie les intérêts", "Parce que les taux sont fixés par la loi"], answer: 1, explanation: "La majeure partie de la dette est à taux fixe : les nouveaux taux s'appliquent au fil des refinancements." },
      { question: "Quel périmètre recouvre la dette « au sens de Maastricht » ?", choices: ["L'État seul", "L'État et les entreprises publiques", "L'ensemble des administrations publiques", "Les ménages et les entreprises"], answer: 2, explanation: "État, organismes divers d'administration centrale, administrations de sécurité sociale et administrations publiques locales." },
      { question: "Si la croissance nominale est supérieure au taux apparent de la dette, le ratio dette/PIB…", choices: ["Baisse forcément", "Peut encore augmenter si le déficit primaire est important", "Ne peut pas varier", "Augmente forcément"], answer: 1, explanation: "L'effet boule de neige est alors favorable, mais un déficit primaire suffisamment grand fait quand même monter le ratio." },
      { question: "Une économie de 10 Md€ décidée cette année améliore-t-elle le solde de 10 Md€ ?", choices: ["Oui, toujours", "Pas forcément : effet sur l'activité et taux de réalisation", "Non, jamais", "Seulement si elle porte sur l'État"], answer: 1, explanation: "Le multiplicateur budgétaire et l'écart entre économie annoncée et réalisée réduisent souvent l'effet net." },
    ],
    debate: {
      motion: "La France doit ramener son déficit sous 3 % du PIB le plus rapidement possible.",
      for: ["Réduit la charge d'intérêts future et la sensibilité aux taux.", "Respecte les engagements européens et la crédibilité auprès des créanciers.", "Reconstitue des marges pour la prochaine crise."],
      against: ["Une consolidation trop rapide peut freiner la croissance et réduire l'effet sur le ratio.", "Le rythme doit tenir compte de la conjoncture et des investissements nécessaires.", "La composition de l'effort (dépenses, recettes) compte autant que son rythme."],
    },
    oral: [
      "Expliquez en 60 secondes la différence entre déficit et dette, avec les chiffres 2025.",
      "Présentez l'effet boule de neige à un public non spécialiste.",
      "Défendez puis critiquez une stratégie de réduction de la dette par la croissance.",
    ],
  },
  {
    slug: "depenses-publiques",
    title: "À quoi servent les dépenses publiques ?",
    domain: "finances-publiques",
    summary: "Montant, répartition par fonction et ordres de grandeur pour situer chaque débat.",
    levels: [
      { level: 1, title: "Explication simple", paragraphs: ["Les dépenses publiques financent les services publics (école, hôpital, police, justice), les prestations sociales (retraites, allocations), l'investissement public et les intérêts de la dette.", "Elles sont réalisées par l'État, la sécurité sociale et les collectivités locales."] },
      { level: 2, title: "Chiffres et statistiques", paragraphs: ["Dépenses publiques 2025 : {{apu.depenses.2025.md}}, soit {{apu.depenses.2025.pib}} (après {{apu.depenses.2024.pib}} en 2024 et {{apu.depenses.2023.pib}} en 2023).", "Protection sociale : {{cofog.protection-sociale.2025}} ; santé : {{cofog.sante.2025}} ; enseignement : {{cofog.enseignement.2025}} ; défense : {{cofog.defense.2025}}."] },
      { level: 3, title: "Explication approfondie", paragraphs: ["La classification par fonction (COFOG) permet les comparaisons internationales : elle ventile les dépenses selon leur finalité, quel que soit l'organisme qui les réalise.", "Une part importante de la protection sociale correspond à des transferts (retraites, prestations) et non à la production de services par des agents publics."] },
      { level: 4, title: "Causes et conséquences", paragraphs: ["Le vieillissement de la population augmente mécaniquement les dépenses de retraite et de santé à règles inchangées.", "Comparer le niveau de dépenses entre pays suppose de tenir compte de ce qui est financé publiquement ou privément (retraites, santé) : un niveau élevé ne signifie pas à lui seul une inefficacité."] },
      { level: 5, title: "Solutions et controverses", paragraphs: ["Pistes débattues : revue systématique des dépenses, ciblage des prestations, gains de productivité administrative, réformes paramétriques des retraites. Chacune pose des questions d'équité, d'acceptabilité et de faisabilité."] },
      { level: 6, title: "Argumentation et objections", paragraphs: ["Argument : « La France dépense plus que ses voisins, donc elle peut économiser sans perte de service. » Objection : la comparaison doit isoler les différences de périmètre (public/privé) et de démographie, puis identifier des postes précis."] },
    ],
    revision: ["Plus de la moitié du PIB transite par les dépenses publiques, dont une majorité de transferts.", "La protection sociale est le premier poste.", "COFOG = classification internationale par fonction."],
    quiz: [
      { question: "Quel est le premier poste des dépenses publiques par fonction ?", choices: ["Défense", "Enseignement", "Protection sociale", "Santé"], answer: 2, explanation: "La protection sociale (retraites, famille, chômage, pauvreté…) est le premier poste." },
      { question: "Un niveau de dépenses publiques élevé prouve-t-il une inefficacité ?", choices: ["Oui", "Non, il faut tenir compte du périmètre et des résultats", "Seulement pour l'État", "Oui si la dette est élevée"], answer: 1, explanation: "Les comparaisons doivent tenir compte de ce qui est financé publiquement et des résultats obtenus." },
    ],
    debate: { motion: "La baisse des dépenses doit être la priorité pour réduire le déficit.", for: ["Le niveau de dépenses est élevé en comparaison européenne.", "Les hausses d'impôts pèsent sur la compétitivité."], against: ["Une large part des dépenses correspond à des transferts difficiles à réduire sans effets sociaux.", "Certaines recettes (niches fiscales) peuvent être revues à faible coût économique."] },
    oral: ["Présentez la répartition des dépenses publiques en trois chiffres sourcés."],
  },
];

export interface GlossaryEntry {
  term: string;
  category: "economie" | "finances" | "juridique" | "administration" | "ia";
  definition: string;
}

export const GLOSSARY: GlossaryEntry[] = [
  { term: "Administrations publiques (APU)", category: "finances", definition: "Ensemble formé par l'État, les organismes divers d'administration centrale (ODAC), les administrations de sécurité sociale (ASSO) et les administrations publiques locales (APUL)." },
  { term: "Ajustement stock-flux", category: "finances", definition: "Écart entre la variation de la dette et le déficit, dû notamment aux variations de trésorerie et aux opérations financières." },
  { term: "Autorisation d'engagement (AE)", category: "juridique", definition: "Limite supérieure des dépenses pouvant être engagées dans l'année, selon la LOLF ; distincte des crédits de paiement." },
  { term: "Crédits de paiement (CP)", category: "juridique", definition: "Limite supérieure des dépenses pouvant être payées dans l'année." },
  { term: "Déficit public", category: "finances", definition: "Besoin de financement des administrations publiques sur une année, au sens de la comptabilité nationale." },
  { term: "Dépense fiscale (niche fiscale)", category: "finances", definition: "Disposition législative dérogatoire entraînant une perte de recettes pour l'État par rapport à la norme fiscale." },
  { term: "Dette au sens de Maastricht", category: "finances", definition: "Dette brute consolidée des administrations publiques, en valeur nominale." },
  { term: "Dette nette", category: "finances", definition: "Dette brute diminuée de certains actifs financiers liquides des administrations publiques." },
  { term: "Effet boule de neige", category: "economie", definition: "Augmentation automatique du ratio de dette quand le taux d'intérêt apparent dépasse la croissance nominale." },
  { term: "ETP (équivalent temps plein)", category: "administration", definition: "Unité de mesure de l'emploi ou d'une capacité de travail, rapportée à un temps plein annuel." },
  { term: "Multiplicateur budgétaire", category: "economie", definition: "Variation du PIB induite par une variation d'un euro de dépense publique ou de prélèvements." },
  { term: "ONDAM", category: "finances", definition: "Objectif national des dépenses d'assurance maladie, voté chaque année en loi de financement de la sécurité sociale." },
  { term: "PIB", category: "economie", definition: "Produit intérieur brut : valeur de la production de biens et services réalisée sur le territoire en un an." },
  { term: "Prélèvements obligatoires", category: "finances", definition: "Impôts et cotisations sociales effectives perçus par les administrations publiques et les institutions européennes." },
  { term: "Semi-élasticité du solde", category: "economie", definition: "Variation du solde public, en points de PIB, associée à une variation de 1 % de l'activité." },
  { term: "Solde primaire", category: "finances", definition: "Solde public hors charges d'intérêts." },
  { term: "Solde structurel", category: "finances", definition: "Solde corrigé des effets de la conjoncture et des mesures ponctuelles." },
  { term: "Taux apparent de la dette", category: "finances", definition: "Charges d'intérêts de l'année rapportées au stock de dette : coût moyen de la dette existante." },
  { term: "Capacité de travail libérée", category: "ia", definition: "Temps de travail rendu disponible par l'automatisation. Ne constitue pas une économie budgétaire tant qu'il n'est pas traduit en dépenses évitées." },
  { term: "Système d'IA à haut risque", category: "ia", definition: "Catégorie du règlement européen sur l'IA soumise à des obligations de gestion des risques, de qualité des données, de transparence et de contrôle humain." },
  { term: "RPA", category: "ia", definition: "Automatisation robotisée des processus : logiciels reproduisant des actions répétitives dans des applications existantes." },
  { term: "OQTF", category: "juridique", definition: "Obligation de quitter le territoire français : décision administrative prévue par le CESEDA, susceptible de recours." },
];

export function getLesson(slug: string): Lesson | undefined {
  return LESSONS.find((l) => l.slug === slug);
}
