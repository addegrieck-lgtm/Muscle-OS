/**
 * Études structurées : analyse de problème (moteur 2), étude pilote OQTF (§12),
 * problèmes du comparateur (moteur 3). Chaque rubrique non documentée est explicitement marquée
 * « à documenter » : aucune donnée n'est inventée pour remplir la grille.
 */

export const TODO = "À documenter";

export interface ProblemSection {
  key: string;
  title: string;
  /** Texte de l'analyse ; peut contenir des références {{dataPointId}}. */
  content: string | null;
  /** Nature du contenu : constat sourcé, interprétation, ou absence. */
  nature: "constat" | "interpretation" | "a-documenter";
}

export interface ProblemStudy {
  id: string;
  title: string;
  domain: string;
  sections: ProblemSection[];
}

export const PROBLEM_SECTION_TITLES = [
  "Définition du problème", "Ampleur", "Évolution historique", "Population concernée", "Causes directes", "Causes indirectes",
  "Conséquences économiques", "Conséquences sociales", "Coût pour les finances publiques", "Responsabilités institutionnelles",
  "Politiques déjà mises en œuvre", "Résultats obtenus", "Limites des politiques existantes", "Solutions alternatives",
] as const;

export const PROBLEM_STUDIES: ProblemStudy[] = [
  {
    id: "dette-publique",
    title: "Hausse de la dette publique",
    domain: "finances-publiques",
    sections: [
      { key: "definition", title: "Définition du problème", nature: "constat", content: "Accumulation de déficits publics faisant croître le ratio de dette rapporté au PIB, et avec lui la charge d'intérêts." },
      { key: "ampleur", title: "Ampleur", nature: "constat", content: "Dette fin 2025 : {{apu.dette.2025.md}} ({{apu.dette.2025.pib}}). Déficit 2025 : {{apu.deficit.2025.pib}}. Intérêts : {{apu.interets.2025}}." },
      { key: "evolution", title: "Évolution historique", nature: "constat", content: "Ratio de dette : {{apu.dette.serie.2019}} fin 2019, {{apu.dette.serie.2020}} fin 2020, {{apu.dette.serie.2023}} fin 2023, {{apu.dette.serie.2025}} fin 2025." },
      { key: "population", title: "Population concernée", nature: "interpretation", content: "L'ensemble des contribuables et usagers des services publics, présents et futurs : la charge d'intérêts mobilise des ressources qui ne financent pas d'autres dépenses." },
      { key: "causes-directes", title: "Causes directes", nature: "constat", content: "Solde primaire déficitaire (calcul plateforme : {{calc.solde-primaire.2025}} en 2025) et hausse de la charge d'intérêts ({{apu.interets.2024}} en 2024, {{apu.interets.2025}} en 2025). Par sous-secteur en 2025 : État {{etat.solde.2025}}, sécurité sociale {{asso.solde.2025}}, administrations locales {{apul.solde.2025}}." },
      { key: "causes-indirectes", title: "Causes indirectes", nature: "a-documenter", content: null },
      { key: "eco", title: "Conséquences économiques", nature: "interpretation", content: "Sensibilité accrue des finances publiques aux taux d'intérêt ; réduction des marges de manœuvre en cas de crise. L'effet de la dette sur la croissance fait l'objet de travaux empiriques aux conclusions divergentes : aucune causalité n'est présentée ici comme établie." },
      { key: "social", title: "Conséquences sociales", nature: "a-documenter", content: null },
      { key: "cout", title: "Coût pour les finances publiques", nature: "constat", content: "Charges d'intérêts des administrations publiques : {{apu.interets.2025}} en 2025." },
      { key: "responsabilites", title: "Responsabilités institutionnelles", nature: "constat", content: "Le Gouvernement prépare les lois de finances et de financement de la sécurité sociale ; le Parlement les vote ; les collectivités votent leurs budgets sous contrainte d'équilibre de la section de fonctionnement ; le Haut Conseil des finances publiques rend des avis ; la Cour des comptes certifie et contrôle." },
      { key: "politiques", title: "Politiques déjà mises en œuvre", nature: "a-documenter", content: null },
      { key: "resultats", title: "Résultats obtenus", nature: "a-documenter", content: null },
      { key: "limites", title: "Limites des politiques existantes", nature: "a-documenter", content: null },
      { key: "alternatives", title: "Solutions alternatives", nature: "interpretation", content: "Voir le comparateur : maîtrise des dépenses, hausse ciblée des recettes, revue des dépenses fiscales, gains de productivité administrative, stratégie de croissance. Chaque option doit être chiffrée dans le constructeur de programme." },
    ],
  },
];

/* ------------------------------------------------------------------ OQTF */

export interface OqtfAxis {
  title: string;
  description: string;
  levers: string[];
  safeguards: string[];
}

export const OQTF_STUDY = {
  intro:
    "Étude de l'exécution des obligations de quitter le territoire français, dans le strict respect du droit national, européen et international. Les données chiffrées (décisions prononcées, exécutées, délais, coûts) ne sont pas encore intégrées : elles doivent être collectées auprès des publications officielles (ministère de l'Intérieur – DGEF, Eurostat, rapports parlementaires et de la Cour des comptes) et ne seront affichées qu'avec leur source.",
  indicators: [
    { name: "OQTF prononcées", source: "Ministère de l'Intérieur (DGEF) ; Eurostat (migr_eiord)", status: TODO },
    { name: "Décisions devenues exécutoires", source: "À identifier (distinction recours / délais)", status: TODO },
    { name: "Départs volontaires aidés et spontanés", source: "OFII ; DGEF", status: TODO },
    { name: "Éloignements forcés", source: "DGEF ; Eurostat (migr_eirtn)", status: TODO },
    { name: "Taux d'exécution (méthode à expliciter)", source: "Calcul plateforme à partir des séries ci-dessus, en tenant compte du décalage temporel", status: TODO },
    { name: "Délais moyens entre décision et exécution", source: "À identifier", status: TODO },
    { name: "Laissez-passer consulaires délivrés dans les délais, par pays", source: "Rapports parlementaires", status: TODO },
    { name: "Capacités et taux d'occupation des centres de rétention", source: "Rapports parlementaires ; Contrôleur général des lieux de privation de liberté", status: TODO },
    { name: "Coût moyen d'un éloignement", source: "Cour des comptes ; rapports budgétaires (programme 303)", status: TODO },
  ],
  measurementWarning:
    "Un « taux d'exécution » rapportant les éloignements d'une année aux décisions de la même année est trompeur : une partie des décisions est contestée, annulée, ou exécutée l'année suivante, et certaines personnes quittent le territoire sans que le départ soit enregistré. La plateforme exigera une définition explicite du numérateur, du dénominateur et du décalage temporel.",
  axes: [
    { title: "Suivi des dossiers", description: "Connaître à tout moment l'état de chaque décision (notifiée, contestée, exécutoire, exécutée, caduque).", levers: ["Système d'information partagé entre préfectures, police aux frontières et juridictions", "Tableaux de bord par étape et alertes d'échéance"], safeguards: ["Protection des données (RGPD)", "Droit d'accès et de rectification", "Pas de décision automatisée"] },
    { title: "Moyens préfectoraux", description: "Adapter les effectifs et l'organisation des services d'éloignement aux volumes.", levers: ["Renforts ciblés", "Mutualisation des fonctions d'appui", "Aide à la préparation des dossiers (catégorie B : contrôle humain)"], safeguards: ["Instruction individuelle de chaque situation"] },
    { title: "Identification des personnes", description: "Réduire les délais d'établissement de l'identité et de la nationalité.", levers: ["Accès aux bases européennes dans le cadre légal", "Coopération avec les autorités consulaires"], safeguards: ["Respect de la vie privée", "Cadre légal des traitements biométriques"] },
    { title: "Coopération consulaire et accords de réadmission", description: "Améliorer la délivrance des laissez-passer consulaires.", levers: ["Accords bilatéraux et européens de réadmission", "Dialogue diplomatique global (visas, coopération)"], safeguards: ["Pas d'éloignement vers un pays exposant à des traitements inhumains"] },
    { title: "Logistique", description: "Disposer des moyens de transport et d'escorte nécessaires.", levers: ["Planification des vols", "Coordination européenne (Frontex)"], safeguards: ["Dignité et sécurité des personnes"] },
    { title: "Retours volontaires", description: "Encourager le départ volontaire, prioritaire en droit européen.", levers: ["Aides au retour et à la réinsertion (OFII)", "Information précoce"], safeguards: ["Consentement éclairé"] },
  ] satisfies OqtfAxis[],
  constraints: [
    { id: "geneve-33", label: "Principe de non-refoulement" },
    { id: "cedh", label: "Droit à un recours effectif ; respect de la vie privée et familiale ; interdiction des traitements inhumains" },
    { id: "cide", label: "Protection des mineurs" },
    { id: "directive-retour", label: "Priorité au départ volontaire ; garanties procédurales ; conditions de rétention" },
    { id: "ceseda", label: "Règles de rétention et d'assignation à résidence" },
  ],
  redLine: "La plateforme n'étudie que l'exécution des décisions légalement applicables. Elle ne propose aucun contournement des protections juridiques, et toute piste dont la conformité au droit n'est pas établie est classée « faisabilité juridique non démontrée ».",
};

/* ------------------------------------------------------------------ Comparateur */

export interface PolicyOption {
  id: string;
  title: string;
  objectives: string;
  howItWorks: string;
  costAndFinancing: string;
  observedResults: string;
  expectedResults: string;
  limits: string;
  risks: string;
  legal: string;
  administrative: string;
  delay: string;
  foreign: string;
}

export interface ComparisonProblem {
  id: string;
  title: string;
  context: string;
  options: PolicyOption[];
}

const DOC = "À documenter avec des évaluations sourcées.";

export const COMPARISON_PROBLEMS: ComparisonProblem[] = [
  {
    id: "reduire-deficit",
    title: "Réduire le déficit public",
    context: "Déficit 2025 : {{apu.deficit.2025.pib}} ; dette : {{apu.dette.2025.pib}}. Les options ci-dessous sont des familles de politiques ; leurs montants doivent être chiffrés mesure par mesure dans le constructeur de programme.",
    options: [
      { id: "depenses", title: "Maîtrise des dépenses de fonctionnement", objectives: "Ralentir la progression des dépenses courantes.", howItWorks: "Norme d'évolution des dépenses, revues de dépenses, non-remplacement partiel des départs, mutualisations.", costAndFinancing: "Économie ; coûts de transition possibles (outils, réorganisations).", observedResults: DOC, expectedResults: "Dépend du ciblage et de la qualité de mise en œuvre.", limits: "Risque de dégradation du service si les économies ne s'accompagnent pas de gains d'efficacité.", risks: "Économies annoncées supérieures aux économies réalisées.", legal: "Relève largement du domaine réglementaire et budgétaire.", administrative: "Exige un pilotage fin par programme.", delay: "Effets progressifs (pluriannuels).", foreign: DOC },
      { id: "prestations", title: "Ralentissement ou ciblage de certaines prestations", objectives: "Réduire la progression des transferts sociaux.", howItWorks: "Sous-indexation temporaire, conditions de ressources, réformes paramétriques.", costAndFinancing: "Économie, potentiellement importante en montant.", observedResults: DOC, expectedResults: "Effets budgétaires rapides en cas de sous-indexation.", limits: "Effets redistributifs à mesurer finement.", risks: "Baisse du pouvoir d'achat de ménages modestes selon le ciblage.", legal: "Loi (LFSS) ; respect du principe d'égalité.", administrative: "Simple pour l'indexation, plus complexe pour le ciblage.", delay: "Rapide.", foreign: DOC },
      { id: "niches", title: "Revue des dépenses fiscales (niches)", objectives: "Supprimer ou plafonner les dispositifs dérogatoires peu efficaces.", howItWorks: "Évaluation de chaque dispositif, suppression ou rabot.", costAndFinancing: "Recette ; rendement incertain tant que les comportements ne sont pas observés.", observedResults: DOC, expectedResults: "Rendement dépendant des dispositifs retenus.", limits: "Chaque niche a des bénéficiaires et souvent un objectif de politique publique.", risks: "Effets sur des secteurs ciblés (logement, emploi à domicile, innovation).", legal: "Loi de finances (article 34).", administrative: "Faible coût de gestion.", delay: "Annuel (loi de finances).", foreign: DOC },
      { id: "prelevements", title: "Hausse ciblée de prélèvements", objectives: "Augmenter les recettes.", howItWorks: "Hausse de taux ou élargissement d'assiette sur des impôts ciblés.", costAndFinancing: "Recette ; à classer « probable » ou « incertaine » selon les réactions de comportement.", observedResults: DOC, expectedResults: "Rendement brut calculable, rendement net incertain.", limits: "Niveau de prélèvements déjà élevé ({{apu.po.2025}}).", risks: "Effets sur l'activité, l'investissement ou l'attractivité selon l'impôt.", legal: "Loi ; égalité devant les charges publiques ; contrôle du Conseil constitutionnel (caractère confiscatoire).", administrative: "Faible.", delay: "Rapide.", foreign: DOC },
      { id: "fraude", title: "Renforcement de la lutte contre la fraude", objectives: "Recouvrer les sommes dues.", howItWorks: "Moyens de contrôle, croisement de données, sanctions.", costAndFinancing: "Recette incertaine ; coût des moyens supplémentaires certain.", observedResults: DOC, expectedResults: "Les montants de fraude estimés ne sont pas des recettes recouvrables.", limits: "Distinguer fraude détectée, redressée et effectivement recouvrée.", risks: "Atteintes à la vie privée si le croisement de données n'est pas encadré.", legal: "Loi ; RGPD ; proportionnalité.", administrative: "Recrutement et formation de contrôleurs.", delay: "Moyen terme.", foreign: DOC },
      { id: "productivite", title: "Gains de productivité administrative (numérique, IA)", objectives: "Assurer les missions avec moins de ressources.", howItWorks: "Automatisation de tâches, réorganisations, non-remplacement d'une partie des départs.", costAndFinancing: "Investissement initial certain, économies incertaines et différées.", observedResults: DOC, expectedResults: "Voir le simulateur de transformation des effectifs.", limits: "Capacité libérée ≠ économie budgétaire.", risks: "Dégradation de l'accès pour les publics éloignés du numérique ; dépendance technologique.", legal: "RGPD, règlement IA, code général de la fonction publique.", administrative: "Conduite du changement et compétences techniques.", delay: "Pluriannuel.", foreign: DOC },
    ],
  },
];
