import type { Source } from "@/lib/types";

/**
 * Registre des sources publiques. Les champs `integration` reflètent l'état RÉEL de la plateforme :
 * en v0.1, toutes les données sont saisies manuellement depuis les publications citées.
 * Les accès machine listés sont documentés pour la collecte automatique à venir (voir docs/SOURCES.md).
 */
export const SOURCES: Source[] = [
  {
    id: "insee",
    name: "Institut national de la statistique et des études économiques",
    organisation: "INSEE",
    url: "https://www.insee.fr",
    kind: "statistique",
    api: {
      url: "https://bdm.insee.fr/series/sdmx",
      format: "SDMX 2.1 (XML) — Banque de données macroéconomiques",
      requiresKey: false,
      notes: "Séries identifiées par leur idBank. Autres API (Sirene, Données locales) via portail-api.insee.fr, inscription requise.",
    },
    licence: "Licence Ouverte / Etalab 2.0",
    integration: "manuelle",
  },
  {
    id: "data-gouv",
    name: "data.gouv.fr",
    organisation: "DINUM / Etalab",
    url: "https://www.data.gouv.fr",
    kind: "statistique",
    api: { url: "https://www.data.gouv.fr/api/1/", format: "REST JSON (catalogue de jeux de données)", requiresKey: false, notes: "Clé requise seulement pour publier." },
    licence: "Variable selon le jeu de données (majoritairement Licence Ouverte)",
    integration: "manuelle",
  },
  {
    id: "dg-tresor",
    name: "Direction générale du Trésor",
    organisation: "Ministère de l'Économie et des Finances",
    url: "https://www.tresor.economie.gouv.fr",
    kind: "budgetaire",
    api: null,
    licence: "Licence Ouverte",
    integration: "manuelle",
  },
  {
    id: "budget",
    name: "Direction du Budget",
    organisation: "Ministère chargé des Comptes publics",
    url: "https://www.budget.gouv.fr",
    kind: "budgetaire",
    api: {
      url: "https://data.economie.gouv.fr/api/explore/v2.1/",
      format: "REST JSON / CSV (Opendatasoft) — PLF, exécution budgétaire",
      requiresKey: false,
      notes: "Jeux de données budgétaires publiés sur le portail open data de Bercy.",
    },
    licence: "Licence Ouverte",
    integration: "manuelle",
  },
  { id: "aft", name: "Agence France Trésor", organisation: "AFT", url: "https://www.aft.gouv.fr", kind: "budgetaire", api: null, licence: "Licence Ouverte", integration: "manuelle" },
  { id: "cour-des-comptes", name: "Cour des comptes", organisation: "Cour des comptes", url: "https://www.ccomptes.fr", kind: "controle", api: null, licence: "Réutilisation libre avec mention de la source", integration: "manuelle" },
  {
    id: "assemblee-nationale",
    name: "Assemblée nationale",
    organisation: "Assemblée nationale",
    url: "https://www.assemblee-nationale.fr",
    kind: "parlement",
    api: { url: "https://data.assemblee-nationale.fr", format: "Fichiers JSON / XML (textes, amendements, scrutins)", requiresKey: false, notes: "Téléchargement de fichiers, pas d'API interrogeable." },
    licence: "Licence Ouverte",
    integration: "manuelle",
  },
  {
    id: "senat",
    name: "Sénat",
    organisation: "Sénat",
    url: "https://www.senat.fr",
    kind: "parlement",
    api: { url: "https://data.senat.fr", format: "Fichiers CSV / bases (textes, rapports)", requiresKey: false, notes: "Téléchargement de fichiers." },
    licence: "Licence Ouverte",
    integration: "manuelle",
  },
  {
    id: "drees",
    name: "Direction de la recherche, des études, de l'évaluation et des statistiques",
    organisation: "DREES",
    url: "https://drees.solidarites-sante.gouv.fr",
    kind: "statistique",
    api: { url: "https://data.drees.solidarites-sante.gouv.fr", format: "REST JSON / CSV (Opendatasoft)", requiresKey: false, notes: "Protection sociale, santé, minima sociaux." },
    licence: "Licence Ouverte",
    integration: "manuelle",
  },
  {
    id: "banque-de-france",
    name: "Banque de France",
    organisation: "Banque de France",
    url: "https://www.banque-france.fr",
    kind: "statistique",
    api: { url: "https://webstat.banque-france.fr", format: "API Webstat (JSON / SDMX)", requiresKey: true, notes: "Inscription gratuite pour obtenir une clé. À appeler côté serveur uniquement." },
    licence: "Réutilisation libre avec mention de la source",
    integration: "manuelle",
  },
  { id: "france-strategie", name: "France Stratégie", organisation: "Premier ministre", url: "https://www.strategie.gouv.fr", kind: "ministere", api: null, licence: "Licence Ouverte", integration: "manuelle" },
  {
    id: "eurostat",
    name: "Eurostat",
    organisation: "Commission européenne",
    url: "https://ec.europa.eu/eurostat",
    kind: "international",
    api: {
      url: "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/",
      format: "JSON-stat 2.0 / SDMX",
      requiresKey: false,
      notes: "Ex. gov_10dd_edpt1 (déficit et dette, notification PDE), gov_10a_exp (dépenses par fonction).",
    },
    licence: "Réutilisation libre avec mention de la source",
    integration: "manuelle",
  },
  { id: "commission-europeenne", name: "Commission européenne", organisation: "Union européenne", url: "https://commission.europa.eu", kind: "international", api: null, licence: "Réutilisation libre avec mention de la source", integration: "manuelle" },
  {
    id: "ocde",
    name: "Organisation de coopération et de développement économiques",
    organisation: "OCDE",
    url: "https://www.oecd.org",
    kind: "international",
    api: { url: "https://sdmx.oecd.org/public/rest/", format: "SDMX REST", requiresKey: false, notes: "Limitation du nombre de requêtes." },
    licence: "Conditions OCDE (réutilisation avec attribution)",
    integration: "manuelle",
  },
  {
    id: "fmi",
    name: "Fonds monétaire international",
    organisation: "FMI",
    url: "https://www.imf.org",
    kind: "international",
    api: { url: "https://www.imf.org/external/datamapper/api/v1/", format: "REST JSON (DataMapper, World Economic Outlook)", requiresKey: false, notes: "Contient des projections : à étiqueter comme telles." },
    licence: "Conditions FMI",
    integration: "manuelle",
  },
  {
    id: "banque-mondiale",
    name: "Banque mondiale",
    organisation: "Groupe Banque mondiale",
    url: "https://www.worldbank.org",
    kind: "international",
    api: { url: "https://api.worldbank.org/v2/", format: "REST JSON / XML (World Development Indicators)", requiresKey: false, notes: "" },
    licence: "CC BY 4.0",
    integration: "manuelle",
  },
  {
    id: "legifrance",
    name: "Légifrance",
    organisation: "DILA",
    url: "https://www.legifrance.gouv.fr",
    kind: "juridique",
    api: { url: "https://piste.gouv.fr", format: "API Légifrance via la plateforme PISTE (OAuth2)", requiresKey: true, notes: "Inscription gratuite sur PISTE. Indispensable pour vérifier toute référence juridique." },
    licence: "Licence Ouverte",
    integration: "manuelle",
  },
  { id: "eur-lex", name: "EUR-Lex", organisation: "Office des publications de l'Union européenne", url: "https://eur-lex.europa.eu", kind: "juridique", api: null, licence: "Réutilisation libre avec mention de la source", integration: "manuelle" },
];

export function getSource(id: string): Source | undefined {
  return SOURCES.find((s) => s.id === id);
}

/** Nom court affiché sur les tuiles : l'organisme producteur de la statistique (ex. Eurostat plutôt que Commission européenne). */
export function sourceShortName(id: string): string {
  const s = getSource(id);
  if (!s) return id;
  return s.name.length <= 20 ? s.name : s.organisation;
}
