/**
 * Moteur 8 — Transformation de l'État par l'IA : référentiels.
 *
 * Les effectifs, coûts et volumes des organisations ne sont PAS saisis tant qu'ils n'ont pas été
 * collectés depuis une publication officielle (bilans sociaux, rapports annuels de performance,
 * rapports d'activité, Cour des comptes). Les champs correspondants valent null.
 */
import type { TaskCategory } from "@/lib/engines/workforce";

export interface Administration {
  id: string;
  name: string;
  family: "etat-central" | "etat-territorial" | "securite-sociale" | "collectivites" | "hopital" | "operateur";
  missions: string[];
  headcount: number | null;
  payroll: number | null;
  annualCases: number | null;
  /** Où trouver les données manquantes. */
  dataSources: string[];
}

export const ADMINISTRATIONS: Administration[] = [
  { id: "ministeres", name: "Administrations centrales des ministères", family: "etat-central", missions: ["Conception des politiques", "Pilotage", "Fonctions support (RH, finances, achats, juridique)"], headcount: null, payroll: null, annualCases: null, dataSources: ["Rapports annuels de performance (budget.gouv.fr)", "Rapport annuel sur l'état de la fonction publique (DGAFP)"] },
  { id: "prefectures", name: "Préfectures et sous-préfectures", family: "etat-territorial", missions: ["Titres et séjour des étrangers", "Contrôle de légalité", "Sécurité civile", "Réglementation"], headcount: null, payroll: null, annualCases: null, dataSources: ["Programme 354 « Administration territoriale de l'État » (RAP)", "Rapports de la Cour des comptes sur l'administration territoriale"] },
  { id: "dgfip", name: "Direction générale des finances publiques", family: "etat-central", missions: ["Calcul et recouvrement de l'impôt", "Contrôle fiscal", "Gestion publique et comptabilité", "Cadastre"], headcount: null, payroll: null, annualCases: null, dataSources: ["Rapport annuel de la DGFiP", "Programme 156 (RAP)"] },
  { id: "caf", name: "Caisses d'allocations familiales (branche Famille)", family: "securite-sociale", missions: ["Prestations familiales", "Aides au logement", "Revenu de solidarité active", "Prime d'activité"], headcount: null, payroll: null, annualCases: null, dataSources: ["Convention d'objectifs et de gestion État-CNAF", "Rapport d'activité de la CNAF"] },
  { id: "cpam", name: "Caisses primaires d'assurance maladie", family: "securite-sociale", missions: ["Remboursement des soins", "Indemnités journalières", "Gestion des droits", "Prévention"], headcount: null, payroll: null, annualCases: null, dataSources: ["Convention d'objectifs et de gestion État-CNAM", "Rapport annuel de l'Assurance maladie"] },
  { id: "france-travail", name: "France Travail", family: "operateur", missions: ["Inscription et indemnisation des demandeurs d'emploi", "Accompagnement", "Relation avec les entreprises"], headcount: null, payroll: null, annualCases: null, dataSources: ["Rapport annuel de France Travail", "Convention tripartite"] },
  { id: "collectivites", name: "Collectivités territoriales et mairies", family: "collectivites", missions: ["État civil", "Urbanisme", "Action sociale", "Écoles (communes)", "Voirie"], headcount: null, payroll: null, annualCases: null, dataSources: ["Rapport sur l'état de la fonction publique (versant territorial)", "Observatoire des finances et de la gestion publique locales"] },
  { id: "hopitaux", name: "Hôpitaux publics (fonctions administratives)", family: "hopital", missions: ["Admissions et facturation", "Codage des actes", "Ressources humaines", "Achats"], headcount: null, payroll: null, annualCases: null, dataSources: ["Statistique annuelle des établissements de santé (DREES)", "Rapports de la Cour des comptes sur l'hôpital"] },
];

export interface Technology {
  id: string;
  name: string;
  howItWorks: string;
  uses: string[];
  reliability: string;
  risks: string[];
  infrastructure: string;
  maintenance: string;
  dependencies: string;
  sovereignHosting: string;
  openSource: string[];
  /** Les coûts réels dépendent des volumes et des contrats : à documenter par projet. */
  costDrivers: string[];
}

export const TECHNOLOGIES: Technology[] = [
  { id: "ocr", name: "Reconnaissance optique et documentaire (OCR)", howItWorks: "Conversion d'images de documents en texte structuré, avec détection de la mise en page.", uses: ["Numérisation des pièces justificatives", "Lecture de formulaires"], reliability: "Élevée sur documents imprimés de bonne qualité ; dégradée sur manuscrits et photos.", risks: ["Erreurs de lecture non détectées", "Données personnelles dans les images"], infrastructure: "Serveur CPU ou GPU modeste.", maintenance: "Faible ; réentraînement ponctuel pour nouveaux formats.", dependencies: "Moteur OCR et modèles de mise en page.", sovereignHosting: "Possible sur infrastructure interne ou cloud qualifié SecNumCloud.", openSource: ["Tesseract", "docTR", "PaddleOCR"], costDrivers: ["Volume de pages", "Qualité des scans", "Contrôle qualité humain"] },
  { id: "extraction", name: "Extraction et classification de données", howItWorks: "Modèles qui identifient le type d'un document et en extraient des champs (nom, date, montant).", uses: ["Tri du courrier entrant", "Pré-remplissage des dossiers", "Contrôle de complétude"], reliability: "Bonne sur documents standardisés, à mesurer par type de pièce.", risks: ["Biais selon les types de documents", "Mauvaise classification silencieuse"], infrastructure: "CPU/GPU selon les modèles.", maintenance: "Suivi des taux d'erreur, réannotation périodique.", dependencies: "Jeux de données annotés.", sovereignHosting: "Possible.", openSource: ["spaCy", "Hugging Face Transformers"], costDrivers: ["Annotation initiale", "Volume", "Supervision"] },
  { id: "llm", name: "IA générative (grands modèles de langage)", howItWorks: "Modèles produisant du texte à partir d'instructions et de documents fournis.", uses: ["Aide à la rédaction de courriers", "Synthèse de dossiers", "Recherche documentaire augmentée"], reliability: "Variable : erreurs factuelles possibles ; à cantonner aux tâches vérifiées par un agent.", risks: ["Affirmations erronées", "Fuite de données si service externe", "Dépendance fournisseur"], infrastructure: "GPU pour l'hébergement local ; ou API externe.", maintenance: "Évaluation continue, mises à jour de modèles.", dependencies: "Fournisseur de modèle ou modèle ouvert.", sovereignHosting: "Possible avec des modèles ouverts hébergés localement.", openSource: ["Modèles à poids ouverts (Mistral, Llama…)", "vLLM", "Ollama"], costDrivers: ["Volume de requêtes", "Taille du modèle", "Infrastructure GPU"] },
  { id: "rag", name: "Recherche documentaire augmentée (RAG)", howItWorks: "Recherche des passages pertinents dans un corpus, puis réponse générée en citant ces passages.", uses: ["Assistance aux agents sur la réglementation", "Réponse aux usagers"], reliability: "Meilleure traçabilité qu'un modèle seul ; dépend de la qualité du corpus.", risks: ["Corpus obsolète", "Citations mal interprétées"], infrastructure: "Base vectorielle + modèle de langage.", maintenance: "Mise à jour du corpus.", dependencies: "Corpus documentaire structuré.", sovereignHosting: "Possible.", openSource: ["PostgreSQL + pgvector", "Qdrant", "LlamaIndex"], costDrivers: ["Taille du corpus", "Volume de requêtes"] },
  { id: "agents", name: "Agents IA", howItWorks: "Systèmes enchaînant plusieurs actions (recherche, vérification, préparation) sous supervision.", uses: ["Préparation complète d'un dossier pour validation"], reliability: "Technologie récente : à évaluer sur pilotes avant tout déploiement.", risks: ["Actions non prévues", "Traçabilité des décisions"], infrastructure: "Modèle de langage + outils + journalisation.", maintenance: "Élevée.", dependencies: "Accès contrôlés aux applications métier.", sovereignHosting: "Possible.", openSource: ["Cadres d'orchestration ouverts"], costDrivers: ["Intégration aux systèmes existants", "Supervision"] },
  { id: "rpa", name: "Automatisation robotisée des processus (RPA)", howItWorks: "Robots logiciels reproduisant des saisies et manipulations dans des applications existantes.", uses: ["Ressaisies entre applications", "Extractions périodiques"], reliability: "Élevée sur processus stables ; fragile aux changements d'interface.", risks: ["Pannes silencieuses lors de mises à jour", "Dette technique"], infrastructure: "Postes ou serveurs dédiés.", maintenance: "Moyenne à élevée.", dependencies: "Stabilité des applications cibles.", sovereignHosting: "Possible.", openSource: ["Robot Framework", "OpenRPA"], costDrivers: ["Nombre de processus", "Fréquence des changements applicatifs"] },
  { id: "anomalies", name: "Détection d'anomalies", howItWorks: "Modèles statistiques signalant des dossiers atypiques pour examen humain.", uses: ["Ciblage des contrôles", "Détection de fraude"], reliability: "Utile pour prioriser ; ne prouve rien à lui seul.", risks: ["Discrimination indirecte", "Faux positifs", "Opacité"], infrastructure: "Modeste.", maintenance: "Recalibrage régulier, audit des biais.", dependencies: "Données historiques de qualité.", sovereignHosting: "Possible.", openSource: ["scikit-learn", "PyOD"], costDrivers: ["Préparation des données", "Audits"] },
  { id: "chatbot", name: "Assistants conversationnels pour les usagers", howItWorks: "Réponse automatisée aux questions fréquentes, orientation vers le bon service.", uses: ["Information des usagers", "Suivi de dossier"], reliability: "Bonne sur questions fréquentes ; risque d'erreur sur cas particuliers.", risks: ["Exclusion des publics éloignés du numérique", "Réponses erronées"], infrastructure: "Modèle + base de connaissances.", maintenance: "Mise à jour des contenus.", dependencies: "Base de connaissances validée.", sovereignHosting: "Possible.", openSource: ["Rasa", "modèles ouverts"], costDrivers: ["Volume de conversations", "Maintien d'un canal humain"] },
];

export interface PilotProcess {
  name: string;
  category: TaskCategory;
  technologies: string[];
  rationale: string;
}

export interface PilotStudy {
  id: string;
  title: string;
  administration: string;
  processes: PilotProcess[];
  limits: string[];
  legal: string[];
  /** Données nécessaires pour chiffrer l'étude. */
  dataNeeded: string[];
}

export const PILOT_STUDIES: PilotStudy[] = [
  {
    id: "prefectures-titres",
    title: "Traitement administratif des préfectures (titres et séjour)",
    administration: "prefectures",
    processes: [
      { name: "Contrôle de complétude des pièces déposées en ligne", category: "B", technologies: ["ocr", "extraction"], rationale: "Vérification standardisée ; un agent valide toute demande de pièce complémentaire." },
      { name: "Tri et orientation du courrier et des messages", category: "A", technologies: ["extraction"], rationale: "Classification à faible enjeu, erreurs rattrapables." },
      { name: "Préparation de projets de courriers types", category: "C", technologies: ["llm"], rationale: "Aide à la rédaction, l'agent reste signataire." },
      { name: "Instruction et décision sur le droit au séjour", category: "D", technologies: [], rationale: "Décision individuelle affectant des droits : appréciation humaine obligatoire, garanties procédurales." },
      { name: "Accueil des usagers et accompagnement", category: "D", technologies: [], rationale: "Présence physique indispensable pour les publics éloignés du numérique." },
    ],
    limits: ["Qualité variable des pièces déposées", "Interopérabilité avec les applications nationales existantes", "Usage de l'IA dans la migration classé à haut risque par le règlement européen"],
    legal: ["ai-act", "rgpd", "crpa-algo", "info-libertes", "ceseda"],
    dataNeeded: ["Volumes annuels de demandes par type de titre", "Temps moyen d'instruction par étape", "Effectifs affectés aux services des étrangers", "Délais actuels"],
  },
  {
    id: "dgfip-documents",
    title: "Gestion documentaire des impôts",
    administration: "dgfip",
    processes: [
      { name: "Numérisation et indexation des courriers papier", category: "A", technologies: ["ocr", "extraction"], rationale: "Processus de masse standardisé." },
      { name: "Réponses aux questions fréquentes des usagers", category: "B", technologies: ["rag", "chatbot"], rationale: "Base réglementaire stable ; cas complexes transmis à un agent." },
      { name: "Ciblage des contrôles fiscaux", category: "C", technologies: ["anomalies"], rationale: "L'outil priorise, le contrôle et la décision restent humains." },
      { name: "Contentieux et rescrits", category: "D", technologies: [], rationale: "Analyse juridique et responsabilité de l'administration." },
    ],
    limits: ["Secret fiscal", "Explicabilité exigée pour le ciblage des contrôles"],
    legal: ["rgpd", "info-libertes", "crpa-algo"],
    dataNeeded: ["Volume de courriers et de contacts", "Temps de traitement", "Effectifs par mission"],
  },
  {
    id: "caf-demandes",
    title: "Demandes adressées aux CAF",
    administration: "caf",
    processes: [
      { name: "Pré-remplissage à partir des données déjà détenues", category: "A", technologies: ["rpa", "extraction"], rationale: "Réduit les ressaisies et le non-recours, sous réserve de la base légale des échanges de données." },
      { name: "Vérification des pièces justificatives", category: "B", technologies: ["ocr", "extraction"], rationale: "Contrôle préparé par l'outil, validé par un agent." },
      { name: "Détection d'indus potentiels", category: "C", technologies: ["anomalies"], rationale: "Risque de discrimination indirecte : audit des biais et décision humaine." },
      { name: "Accompagnement des situations complexes", category: "D", technologies: [], rationale: "Appréciation des situations individuelles." },
    ],
    limits: ["Contrôle des algorithmes de ciblage et risques de discrimination", "Complexité des règles de calcul des prestations"],
    legal: ["rgpd", "info-libertes", "crpa-algo", "ai-act"],
    dataNeeded: ["Volumes de demandes par prestation", "Délais de traitement", "Taux d'erreur et d'indus"],
  },
  { id: "cpam-dossiers", title: "Dossiers des CPAM", administration: "cpam", processes: [{ name: "Traitement des feuilles de soins papier résiduelles", category: "A", technologies: ["ocr"], rationale: "Processus standardisé." }, { name: "Calcul des indemnités journalières", category: "B", technologies: ["rpa", "extraction"], rationale: "Règles complexes, validation humaine des cas atypiques." }, { name: "Réponses aux assurés", category: "B", technologies: ["rag", "chatbot"], rationale: "Questions fréquentes, renvoi vers un conseiller." }], limits: ["Données de santé : catégorie particulière au sens du RGPD", "Hébergement certifié des données de santé"], legal: ["rgpd", "ai-act"], dataNeeded: ["Volumes par type de dossier", "Délais", "Effectifs de production"] },
  { id: "france-travail", title: "France Travail", administration: "france-travail", processes: [{ name: "Inscription et ouverture de droits", category: "B", technologies: ["extraction", "rpa"], rationale: "Contrôles standardisés, cas particuliers traités par un conseiller." }, { name: "Rapprochement offres / profils", category: "C", technologies: ["llm", "rag"], rationale: "Aide au conseiller ; décision et accompagnement humains." }, { name: "Accompagnement des demandeurs", category: "D", technologies: [], rationale: "Relation humaine au cœur de la mission." }], limits: ["Risque de biais dans le rapprochement", "Publics éloignés du numérique"], legal: ["rgpd", "ai-act"], dataNeeded: ["Portefeuilles par conseiller", "Temps administratif des conseillers"] },
  { id: "rh-ministeres", title: "Ressources humaines des ministères", administration: "ministeres", processes: [{ name: "Gestion administrative de la paie et des actes", category: "B", technologies: ["rpa"], rationale: "Processus réglementés, contrôle humain." }, { name: "Réponses aux questions RH des agents", category: "B", technologies: ["rag"], rationale: "Base documentaire statutaire." }], limits: ["Hétérogénéité des systèmes d'information RH"], legal: ["cgfp", "rgpd"], dataNeeded: ["Ratio gérants / gérés", "Volumes d'actes"] },
  { id: "comptabilite", title: "Comptabilité publique", administration: "dgfip", processes: [{ name: "Rapprochements bancaires et lettrage", category: "A", technologies: ["rpa"], rationale: "Règles stables." }, { name: "Contrôle de la dépense (factures)", category: "B", technologies: ["ocr", "extraction", "anomalies"], rationale: "Préparation automatisée, visa humain." }], limits: ["Responsabilité des comptables publics"], legal: ["lolf"], dataNeeded: ["Volumes de factures", "Délais de paiement"] },
  { id: "hopital-admin", title: "Administration hospitalière", administration: "hopitaux", processes: [{ name: "Codage des actes et séjours", category: "B", technologies: ["llm", "extraction"], rationale: "Suggestions de codage validées par les professionnels." }, { name: "Facturation et relances", category: "A", technologies: ["rpa"], rationale: "Processus standardisé." }], limits: ["Données de santé", "Qualité des dossiers patients"], legal: ["rgpd", "ai-act"], dataNeeded: ["Effectifs administratifs", "Délais de facturation"] },
  { id: "mairies", title: "Gestion des demandes municipales", administration: "collectivites", processes: [{ name: "Orientation des demandes en ligne", category: "A", technologies: ["extraction"], rationale: "Classification simple." }, { name: "Pré-instruction des autorisations d'urbanisme", category: "B", technologies: ["extraction", "rag"], rationale: "Contrôle de complétude ; décision par l'autorité compétente." }, { name: "État civil et accueil", category: "D", technologies: [], rationale: "Actes authentiques et présence physique." }], limits: ["Moyens hétérogènes selon la taille des communes", "Mutualisation intercommunale nécessaire"], legal: ["rgpd", "crpa-algo"], dataNeeded: ["Volumes de demandes par type", "Effectifs des services"] },
];
