/**
 * Registre des neuf moteurs de FRANCE 2035 : contrat technique, état réel et points d'intégration.
 * Le statut est déclaratif mais vérifiable : chaque moteur « opérationnel » a une page, des calculs
 * enregistrés et des tests (tests/engines-registry.test.ts vérifie que routes et calculs existent).
 */
export type EngineStatus = "operationnel" | "partiel" | "prevu";

export interface EngineContract {
  id: string;
  number: number;
  name: string;
  purpose: string;
  status: EngineStatus;
  /** Page de l'application. */
  route: string;
  /** Calculs du registre (lib/calc/registry.ts) qu'il utilise. */
  calcIds: string[];
  /** Entrées : schémas et données consommées. */
  inputs: string[];
  /** Sorties produites et leur nature. */
  outputs: string[];
  /** Points d'intégration avec le socle et les autres moteurs. */
  integrations: string[];
  /** Ce qui reste à construire, sans enjoliver. */
  remaining: string[];
}

export const ENGINES: EngineContract[] = [
  {
    id: "intelligence",
    number: 1,
    name: "Intelligence nationale",
    purpose: "Collecter, normaliser, versionner et contrôler les données publiques.",
    status: "partiel",
    route: "/donnees",
    calcIds: ["indicateur.difference"],
    inputs: ["Connecteurs (lib/connectors)", "Catalogue des indicateurs (lib/data/catalog.ts)", "Imports CSV/JSON validés (dataPointSchema)"],
    outputs: ["Instantané versionné data/collected/indicators.json (révisions archivées)", "Vérifications d'accès des connecteurs", "Contradictions entre sources"],
    integrations: ["GET /api/v1/indicateurs", "GET /api/v1/connecteurs", "POST /api/v1/connecteurs/:id/verifier (admin)", "npm run collect"],
    remaining: ["Collecte planifiée sur Cloudflare (Cron Trigger) et stockage des séries en base", "Normalisation des jeux Direction du Budget / DREES", "Indexation des fichiers Assemblée nationale et Sénat", "Clé Webstat pour la Banque de France"],
  },
  {
    id: "analyse",
    number: 2,
    name: "Analyse des problèmes",
    purpose: "Structurer un problème public en 14 rubriques sourcées.",
    status: "partiel",
    route: "/diagnostic",
    calcIds: [],
    inputs: ["Études (lib/data/studies.ts)", "DataPoints cités par {{identifiant}}"],
    outputs: ["Fiches de diagnostic avec sources et rubriques « à documenter » explicites"],
    integrations: ["Projets de type « étude » dans les espaces de travail"],
    remaining: ["Éditeur d'études dans les espaces de travail", "Rattachement automatique aux séries collectées"],
  },
  {
    id: "comparateur",
    number: 3,
    name: "Comparateur de réformes",
    purpose: "Comparer des options par analyse multicritère avec pondérations explicites.",
    status: "operationnel",
    route: "/comparateur",
    calcIds: [],
    inputs: ["Options et notes saisies par l'utilisateur", "Pondérations"],
    outputs: ["Classement, couverture des notes, stabilité du rang (500 tirages déterministes)"],
    integrations: ["À enregistrer comme scénario (calcul multicritère à ajouter au registre)"],
    remaining: ["Inscription du calcul multicritère au registre traçable"],
  },
  {
    id: "simulateur",
    number: 4,
    name: "Simulateur économique et budgétaire",
    purpose: "Projeter dette et solde public à 1, 3, 5 et 10 ans selon des hypothèses explicites.",
    status: "operationnel",
    route: "/simulateur",
    calcIds: ["dette.trajectoire", "dette.solde-stabilisant"],
    inputs: ["Année de départ (données INSEE)", "Hypothèses macroéconomiques", "Mesures (measureSchema)"],
    outputs: ["Trajectoires avec et sans mesures", "Écarts à 1, 3, 5, 10 ans", "Sensibilités"],
    integrations: ["POST /api/v1/calculs/dette.trajectoire/executer", "Scénarios enregistrés dans les espaces"],
    remaining: ["Effets économiques et sociaux non budgétaires (emploi, redistribution)", "Mise à jour automatique de l'année de départ depuis les séries collectées"],
  },
  {
    id: "programme",
    number: 5,
    name: "Constructeur de programme",
    purpose: "Construire des réformes en 18 rubriques et consolider leur budget.",
    status: "operationnel",
    route: "/programme",
    calcIds: ["programme.consolidation"],
    inputs: ["Réformes (reformSchema)", "Mesures chiffrées, certitudes, assiettes"],
    outputs: ["Budget consolidé, doubles comptages bloquants, export Markdown"],
    integrations: ["Stockage navigateur (local) ; enregistrement en scénario d'espace via l'API"],
    remaining: ["Stockage des programmes en base pour le travail collaboratif"],
  },
  {
    id: "transformation-ia",
    number: 6,
    name: "Transformation de l'État par l'IA",
    purpose: "Distinguer capacité libérée et économies réelles, chiffrer coûts et retour sur investissement.",
    status: "operationnel",
    route: "/transformation-ia",
    calcIds: ["effectifs.transformation"],
    inputs: ["Répartition des tâches A/B/C/D", "Taux d'automatisation (hypothèses)", "Coûts"],
    outputs: ["Capacité libérée (ETP)", "Économies selon la stratégie RH", "Point mort, ROI"],
    integrations: ["Envoi de mesures au constructeur de programme (origine « transformation-ia »)"],
    remaining: ["Données d'effectifs par administration (actuellement non renseignées faute de source vérifiée)"],
  },
  {
    id: "academie",
    number: 7,
    name: "Académie",
    purpose: "Apprendre les politiques publiques en six niveaux, avec quiz, débats et exercices oraux.",
    status: "partiel",
    route: "/academie",
    calcIds: [],
    inputs: ["Cours (lib/data/academy.ts)", "Glossaire"],
    outputs: ["Parcours, quiz corrigés"],
    integrations: ["Assistant documentaire (corpus commun)"],
    remaining: ["Couvrir les 12 domaines (2 cours aujourd'hui)", "Suivi de progression par utilisateur"],
  },
  {
    id: "suivi",
    number: 8,
    name: "Suivi des résultats",
    purpose: "Comparer objectifs et valeurs observées après adoption d'une réforme.",
    status: "partiel",
    route: "/suivi",
    calcIds: [],
    inputs: ["Indicateurs des réformes (cible, année)", "Observations sourcées saisies"],
    outputs: ["Écart à la cible, progression"],
    integrations: ["À relier aux séries collectées par le moteur 1"],
    remaining: ["Alimentation automatique des observations par les connecteurs"],
  },
  {
    id: "futurs",
    number: 9,
    name: "Laboratoire des futurs possibles",
    purpose: "Combiner plusieurs réformes en scénarios nationaux et détecter doubles comptages, contradictions et effets croisés.",
    status: "partiel",
    route: "/futurs",
    calcIds: ["futurs.scenario-national"],
    inputs: ["Réformes du programme", "Interactions déclarées (facteur et justification)", "Scénario macroéconomique"],
    outputs: ["Montants ajustés, consolidation, trajectoire, alertes (bloquantes ou d'attention)"],
    integrations: ["POST /api/v1/calculs/futurs.scenario-national/executer", "Scénarios enregistrés dans les espaces"],
    remaining: ["Bibliothèque de réformes partagées", "Effets non budgétaires (emploi, pouvoir d'achat) : modèles à construire et sourcer"],
  },
];
