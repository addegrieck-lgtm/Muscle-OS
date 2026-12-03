/**
 * Les 12 domaines nationaux. `maturity` reflète honnêtement l'avancement :
 * seul le domaine des finances publiques est documenté en v0.1 ; les autres disposent de leur
 * structure, de leurs sources cibles et des indicateurs à collecter, sans données inventées.
 */
export type Maturity = "documente" | "partiel" | "structure";

export interface Domain {
  slug: string;
  number: string;
  title: string;
  short: string;
  maturity: Maturity;
  topics: string[];
  /** Identifiants de DataPoint déjà disponibles pour ce domaine. */
  dataPoints: string[];
  /** Indicateurs à collecter en priorité (noms, pas de valeurs). */
  indicatorsToCollect: string[];
  /** Sources cibles (identifiants du registre). */
  sources: string[];
  /** Questions structurantes pour le diagnostic. */
  questions: string[];
}

export const DOMAINS: Domain[] = [
  {
    slug: "finances-publiques",
    number: "01",
    title: "Finances publiques et fiscalité",
    short: "Budget, dette, déficit, fiscalité",
    maturity: "documente",
    topics: ["Budget de l'État", "Recettes fiscales", "Dépenses publiques", "Dette publique", "Déficit", "Intérêts de la dette", "Fiscalité des ménages", "Fiscalité des entreprises", "Niches fiscales", "Fraude fiscale et sociale", "Efficacité des dépenses publiques"],
    dataPoints: ["apu.deficit.2025.md", "apu.deficit.2025.pib", "apu.dette.2025.md", "apu.dette.2025.pib", "apu.dette-nette.2025.pib", "apu.depenses.2025.md", "apu.depenses.2025.pib", "apu.recettes.2025.pib", "apu.po.2025", "apu.interets.2025", "etat.solde.2025", "asso.solde.2025", "apul.solde.2025"],
    indicatorsToCollect: ["Recettes fiscales nettes de l'État par impôt (PLF / exécution)", "Coût des dépenses fiscales (annexe Voies et moyens, tome II)", "Montants de fraude détectée et recouvrée (DGFiP, Urssaf)", "Recettes publiques en Md€", "Maturité moyenne de la dette négociable (AFT)", "Taux d'emprunt à 10 ans (Banque de France)"],
    sources: ["insee", "budget", "aft", "cour-des-comptes", "eurostat", "banque-de-france"],
    questions: ["Quelle part du déficit est structurelle ?", "Quel solde primaire stabiliserait la dette ?", "Quelles dépenses progressent le plus vite et pourquoi ?", "Quelles dépenses fiscales ont été évaluées, avec quels résultats ?"],
  },
  {
    slug: "economie-industrie",
    number: "02",
    title: "Économie et industrie",
    short: "Croissance, emploi, compétitivité",
    maturity: "partiel",
    topics: ["Croissance", "Productivité", "Emploi", "Chômage", "Compétitivité", "Entreprises", "PME et grandes entreprises", "Industrie", "Innovation", "Exportations", "Balance commerciale", "Souveraineté économique"],
    dataPoints: ["eco.croissance.2025", "eco.inflation.2025", "eco.chomage.2025t4"],
    indicatorsToCollect: ["Part de l'industrie manufacturière dans la valeur ajoutée", "Productivité horaire du travail", "Solde commercial des biens (Douanes)", "Taux d'emploi des 15-64 ans", "Dépense intérieure de R&D en % du PIB"],
    sources: ["insee", "dg-tresor", "eurostat", "ocde", "banque-de-france"],
    questions: ["Pourquoi la productivité ralentit-elle ?", "Quels facteurs expliquent le déficit commercial ?", "Quelles filières sont stratégiques pour la souveraineté ?"],
  },
  {
    slug: "immigration-integration",
    number: "03",
    title: "Immigration et intégration",
    short: "Titres, asile, intégration, éloignements",
    maturity: "structure",
    topics: ["Immigration légale", "Immigration irrégulière", "Asile", "Intégration", "Naturalisation", "Frontières", "OQTF", "Retours volontaires", "Éloignements forcés", "Coopération consulaire", "Coûts et conséquences économiques et sociales"],
    dataPoints: [],
    indicatorsToCollect: ["Premiers titres de séjour délivrés par motif (DGEF)", "Demandes d'asile et taux de protection (OFPRA, CNDA)", "OQTF prononcées et exécutées", "Laissez-passer consulaires délivrés dans les délais", "Taux d'emploi des immigrés (INSEE)"],
    sources: ["insee", "cour-des-comptes", "senat", "assemblee-nationale", "eurostat"],
    questions: ["Quels sont les goulets d'étranglement de l'exécution des décisions d'éloignement ?", "Quels parcours d'intégration produisent les meilleurs résultats d'emploi ?"],
  },
  {
    slug: "justice-institutions",
    number: "04",
    title: "Justice et institutions",
    short: "Délais, moyens, exécution des peines",
    maturity: "structure",
    topics: ["Organisation judiciaire", "Délais de jugement", "Moyens des tribunaux", "Exécution des peines", "Prisons", "Réinsertion", "Fonctionnement institutionnel", "Simplification administrative"],
    dataPoints: [],
    indicatorsToCollect: ["Délai moyen de traitement par type de juridiction", "Densité carcérale", "Taux de récidive (SDSE)", "Effectifs de magistrats et greffiers", "Délai de mise à exécution des peines"],
    sources: ["cour-des-comptes", "senat", "assemblee-nationale", "data-gouv"],
    questions: ["Quelle part des délais tient aux effectifs, aux procédures, aux outils ?", "Quelles alternatives à l'incarcération ont été évaluées ?"],
  },
  {
    slug: "securite-interieure",
    number: "05",
    title: "Sécurité intérieure",
    short: "Police, gendarmerie, délinquance",
    maturity: "structure",
    topics: ["Police", "Gendarmerie", "Délinquance", "Criminalité organisée", "Cybercriminalité", "Moyens humains et matériels", "Prévention", "Efficacité des politiques de sécurité"],
    dataPoints: [],
    indicatorsToCollect: ["Crimes et délits enregistrés par catégorie (SSMSI)", "Taux d'élucidation", "Enquête de victimation (Vécu et ressenti en matière de sécurité)", "Effectifs opérationnels sur le terrain"],
    sources: ["data-gouv", "insee", "cour-des-comptes"],
    questions: ["Comment distinguer évolution réelle et évolution de l'enregistrement des faits ?", "Quel temps des forces est consacré aux tâches administratives ?"],
  },
  {
    slug: "sante",
    number: "06",
    title: "Santé",
    short: "Hôpital, médecine de ville, accès aux soins",
    maturity: "partiel",
    topics: ["Hôpitaux", "Médecine de ville", "Déserts médicaux", "Urgences", "Personnel soignant", "Assurance maladie", "Prévention", "Coût des soins", "Organisation hospitalière"],
    dataPoints: ["cofog.sante.2025"],
    indicatorsToCollect: ["Consommation de soins et de biens médicaux (DREES)", "Accessibilité potentielle localisée aux médecins (APL)", "Objectif national des dépenses d'assurance maladie (ONDAM) voté et exécuté", "Temps d'attente aux urgences", "Postes vacants à l'hôpital"],
    sources: ["drees", "insee", "cour-des-comptes", "ocde"],
    questions: ["Quels déterminants expliquent l'inégale répartition des médecins ?", "Quelle part des dépenses relève de la prévention ?"],
  },
  {
    slug: "education-recherche",
    number: "07",
    title: "Éducation et recherche",
    short: "École, université, recherche",
    maturity: "partiel",
    topics: ["Écoles", "Collèges", "Lycées", "Universités", "Enseignants", "Formation professionnelle", "Apprentissage", "Recherche", "Innovation", "Résultats scolaires"],
    dataPoints: ["cofog.enseignement.2025"],
    indicatorsToCollect: ["Résultats PISA (OCDE) et évaluations nationales (DEPP)", "Dépense par élève et par niveau", "Rémunération des enseignants comparée (OCDE)", "Nombre d'apprentis", "Dépense de recherche publique"],
    sources: ["ocde", "insee", "cour-des-comptes", "eurostat"],
    questions: ["Pourquoi les résultats dépendent-ils fortement de l'origine sociale ?", "Quel effet des dispositifs déjà évalués (dédoublement des classes, apprentissage) ?"],
  },
  {
    slug: "travail-protection-sociale",
    number: "08",
    title: "Travail et protection sociale",
    short: "Retraites, prestations, pouvoir d'achat",
    maturity: "partiel",
    topics: ["Retraites", "Chômage", "Aides sociales", "Prestations familiales", "Minima sociaux", "Salaires", "Conditions de travail", "Pouvoir d'achat", "Cotisations sociales"],
    dataPoints: ["cofog.protection-sociale.2025", "asso.solde.2025"],
    indicatorsToCollect: ["Dépenses de retraite en % du PIB (COR)", "Taux de pauvreté (INSEE, ERFS)", "Taux de non-recours aux prestations (DREES)", "Revenu disponible brut par unité de consommation"],
    sources: ["drees", "insee", "cour-des-comptes", "france-strategie"],
    questions: ["Quel est l'équilibre financier du système de retraite selon les conventions retenues ?", "Quels effets redistributifs des prestations ?"],
  },
  {
    slug: "logement-territoires",
    number: "09",
    title: "Logement et territoires",
    short: "Construction, loyers, aménagement",
    maturity: "structure",
    topics: ["Construction", "Logement social", "Loyers", "Accès à la propriété", "Rénovation", "Urbanisme", "Aménagement du territoire", "Mobilité rurale", "Décentralisation"],
    dataPoints: ["apul.solde.2025"],
    indicatorsToCollect: ["Mises en chantier et permis (SDES, Sitadel)", "Demandeurs de logement social", "Indice des loyers", "Dépenses publiques en faveur du logement (comptes du logement)"],
    sources: ["insee", "data-gouv", "cour-des-comptes"],
    questions: ["Pourquoi la construction recule-t-elle ?", "Quelle efficacité des aides au logement sur les loyers ?"],
  },
  {
    slug: "agriculture",
    number: "10",
    title: "Agriculture",
    short: "Production, revenus, souveraineté",
    maturity: "structure",
    topics: ["Agriculteurs", "Production nationale", "Souveraineté alimentaire", "Importations", "Exportations", "Filières agricoles", "Prix de production", "Subventions", "Normes", "Transmission des exploitations"],
    dataPoints: [],
    indicatorsToCollect: ["Nombre d'exploitations (recensement agricole, Agreste)", "Revenu agricole par actif", "Solde commercial agroalimentaire", "Aides de la PAC par exploitation", "Âge des exploitants"],
    sources: ["insee", "eurostat", "data-gouv"],
    questions: ["Quelles filières dépendent le plus des importations ?", "Comment se répartissent les aides publiques ?"],
  },
  {
    slug: "energie-environnement",
    number: "11",
    title: "Énergie et environnement",
    short: "Production, prix, climat",
    maturity: "structure",
    topics: ["Nucléaire", "Éolien", "Solaire", "Hydraulique", "Réseaux électriques", "Prix de l'énergie", "Dépendance énergétique", "Industrie énergétique", "Transports", "Climat", "Environnement"],
    dataPoints: [],
    indicatorsToCollect: ["Production d'électricité par filière (RTE)", "Émissions de gaz à effet de serre (Citepa)", "Facture énergétique", "Prix de l'électricité pour les ménages et les entreprises (Eurostat)"],
    sources: ["eurostat", "data-gouv", "cour-des-comptes"],
    questions: ["Quel coût complet par filière de production ?", "Quels investissements de réseau sont nécessaires ?"],
  },
  {
    slug: "defense-diplomatie",
    number: "12",
    title: "Défense et diplomatie",
    short: "Armées, industrie, relations internationales",
    maturity: "partiel",
    topics: ["Armée", "Budget militaire", "Industrie de défense", "Équipements", "Souveraineté", "Diplomatie", "Relations européennes", "Relations internationales", "Sécurité nationale"],
    dataPoints: ["cofog.defense.2025"],
    indicatorsToCollect: ["Crédits de la mission Défense (LFI) et trajectoire de la loi de programmation militaire", "Dépenses de défense au sens de l'OTAN", "Exportations d'armement (rapport au Parlement)"],
    sources: ["budget", "cour-des-comptes", "senat", "assemblee-nationale"],
    questions: ["La trajectoire de programmation est-elle financée ?", "Quelles capacités industrielles critiques ?"],
  },
];

export function getDomain(slug: string): Domain | undefined {
  return DOMAINS.find((d) => d.slug === slug);
}

export const MATURITY_LABEL: Record<Maturity, string> = {
  documente: "Documenté",
  partiel: "Données partielles",
  structure: "Structure prête — données à collecter",
};
