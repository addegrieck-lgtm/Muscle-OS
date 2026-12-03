/**
 * Registre des connecteurs : description honnête de chaque source + fonctions de collecte.
 *
 * L'état « opérationnel » d'un connecteur n'est jamais écrit à la main : il provient de la dernière
 * vérification réelle (scripts/collect.ts ou /api/v1/connecteurs/:id/verifier), conservée dans
 * data/collected/connectors.json (instantané) et dans la base (vérifications en ligne).
 */
import { fetchJson, fetchText, type FetchOptions } from "./http";
import { parseEurostat, parseImfDataMapper, parseInseeSdmx, parseOdsCatalog, parseOecdCsv, parseWorldBank, type ParsedSeries } from "./parsers";
import { ConnectorError, type ConnectorDescriptor, type NormalizedSeries } from "./types";

/* ------------------------------------------------------------------ Requêtes de séries */

export type SeriesQuery =
  | { connector: "eurostat"; dataset: string; filters: Record<string, string>; geo?: string; since?: string }
  | { connector: "insee"; idbank: string }
  | { connector: "worldbank"; indicator: string; country?: string }
  | { connector: "imf"; indicator: string; country?: string }
  | { connector: "oecd"; flow: string; key: string; since?: string };

export function queryId(q: SeriesQuery): string {
  switch (q.connector) {
    case "eurostat":
      return `eurostat:${q.dataset}?${Object.entries(q.filters).sort().map(([k, v]) => `${k}=${v}`).join("&")}&geo=${q.geo ?? "FR"}`;
    case "insee":
      return `insee:${q.idbank}`;
    case "worldbank":
      return `worldbank:${q.indicator}:${q.country ?? "FR"}`;
    case "imf":
      return `imf:${q.indicator}:${q.country ?? "FRA"}`;
    case "oecd":
      return `oecd:${q.flow}/${q.key}`;
  }
}

function urls(q: SeriesQuery): { request: string; dataset: string } {
  switch (q.connector) {
    case "eurostat": {
      const p = new URLSearchParams({ geo: q.geo ?? "FR", lang: "fr", sinceTimePeriod: q.since ?? "2000", ...q.filters });
      return {
        request: `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${q.dataset}?${p}`,
        dataset: `https://ec.europa.eu/eurostat/databrowser/view/${q.dataset}/default/table?lang=fr`,
      };
    }
    case "insee":
      return { request: `https://bdm.insee.fr/series/sdmx/data/SERIES_BDM/${q.idbank}`, dataset: `https://www.insee.fr/fr/statistiques/serie/${q.idbank}` };
    case "worldbank":
      return {
        request: `https://api.worldbank.org/v2/country/${q.country ?? "FR"}/indicator/${q.indicator}?format=json&per_page=200`,
        dataset: `https://data.worldbank.org/indicator/${q.indicator}?locations=${q.country ?? "FR"}`,
      };
    case "imf":
      return {
        request: `https://www.imf.org/external/datamapper/api/v1/${q.indicator}/${q.country ?? "FRA"}`,
        dataset: `https://www.imf.org/external/datamapper/${q.indicator}@WEO/${q.country ?? "FRA"}`,
      };
    case "oecd":
      return {
        request: `https://sdmx.oecd.org/public/rest/data/${q.flow}/${q.key}?startPeriod=${q.since ?? "2015"}&dimensionAtObservation=AllDimensions&format=csvfilewithlabels`,
        dataset: `https://data-explorer.oecd.org/`,
      };
  }
}

/** Collecte une série et la normalise. Lève une `ConnectorError` typée en cas d'échec. */
export async function fetchSeries(q: SeriesQuery, o: FetchOptions = {}): Promise<NormalizedSeries> {
  const u = urls(q);
  let parsed: ParsedSeries;
  let sourceSeriesId = queryId(q);
  switch (q.connector) {
    case "eurostat":
      parsed = parseEurostat(await fetchJson(u.request, o));
      break;
    case "insee": {
      const { text } = await fetchText(u.request, { accept: "application/xml", ...o });
      const p = parseInseeSdmx(text);
      if (p.idbank !== q.idbank) throw new ConnectorError("format", `INSEE : idBank ${p.idbank} reçu, ${q.idbank} attendu`, u.request);
      if (p.stopped) throw new ConnectorError("format", `INSEE : la série ${q.idbank} est arrêtée (${p.label})`, u.request);
      parsed = p;
      sourceSeriesId = `insee:${p.idbank}`;
      break;
    }
    case "worldbank":
      parsed = parseWorldBank(await fetchJson(u.request, o));
      break;
    case "imf":
      parsed = parseImfDataMapper(await fetchJson(u.request, o), q.indicator, q.country ?? "FRA");
      break;
    case "oecd": {
      // L'en-tête Accept: text/csv provoque une erreur 500 côté OCDE : le format est demandé par l'URL.
      const { text } = await fetchText(u.request, o);
      parsed = parseOecdCsv(text);
      break;
    }
  }
  return {
    connectorId: q.connector,
    sourceSeriesId,
    label: parsed.label,
    unit: parsed.unit,
    frequency: parsed.frequency,
    observations: parsed.observations,
    requestUrl: u.request,
    datasetUrl: u.dataset,
    sourceUpdatedAt: parsed.sourceUpdatedAt,
    retrievedAt: new Date().toISOString(),
  };
}

/* ------------------------------------------------------------------ Catalogues */

/** Recherche dans un catalogue Opendatasoft (data.economie.gouv.fr, DREES, Banque de France). */
export async function searchOdsCatalog(base: string, text: string, publisher: string | null, o: FetchOptions = {}) {
  const where = [`search(title,${JSON.stringify(text)})`, publisher ? `publisher=${JSON.stringify(publisher)}` : ""].filter(Boolean).join(" and ");
  const url = `${base}/api/explore/v2.1/catalog/datasets?limit=10&order_by=${encodeURIComponent("modified desc")}&select=dataset_id,title,publisher,modified,records_count&where=${encodeURIComponent(where)}`;
  return { url, ...parseOdsCatalog(await fetchJson(url, o)) };
}

/* ------------------------------------------------------------------ Descripteurs */

export const CONNECTORS: ConnectorDescriptor[] = [
  {
    id: "insee",
    sourceId: "insee",
    organisation: "INSEE",
    label: "Banque de données macroéconomiques (BDM)",
    access: "api-ouverte",
    formats: ["SDMX 2.1 XML"],
    endpoint: "https://bdm.insee.fr/series/sdmx/data/SERIES_BDM/{idBank}",
    docsUrl: "https://www.insee.fr/fr/information/2868055",
    licence: "Licence Ouverte / Etalab 2.0",
    capability: "Collecte de séries par idBank (chômage BIT trimestriel, PIB trimestriel, dette trimestrielle des APU). Refus automatique des séries arrêtées.",
    limits: "Les idBank doivent être vérifiés à la main dans le flux (SDMX dataflow) : plusieurs séries historiques portent la mention « série arrêtée ».",
  },
  {
    id: "eurostat",
    sourceId: "eurostat",
    organisation: "Eurostat (Commission européenne)",
    label: "API de diffusion statistique",
    access: "api-ouverte",
    formats: ["JSON-stat 2.0", "SDMX"],
    endpoint: "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{dataset}",
    docsUrl: "https://ec.europa.eu/eurostat/web/user-guides/data-browser/api-data-access/api-introduction",
    licence: "Réutilisation libre avec mention de la source (décision 2011/833/UE)",
    capability: "Collecte des séries annuelles harmonisées : dette et déficit (notification PDE), dépenses, recettes, prélèvements obligatoires, PIB, emploi, productivité, population, inflation IPCH.",
    limits: "Chaque requête doit réduire toutes les dimensions sauf le temps à une seule valeur, sinon elle est refusée.",
  },
  {
    id: "worldbank",
    sourceId: "banque-mondiale",
    organisation: "Banque mondiale",
    label: "API Indicators v2",
    access: "api-ouverte",
    formats: ["JSON", "XML"],
    endpoint: "https://api.worldbank.org/v2/country/{pays}/indicator/{indicateur}",
    docsUrl: "https://datahelpdesk.worldbank.org/knowledgebase/articles/889392",
    licence: "CC BY 4.0",
    capability: "Collecte d'indicateurs de développement (comparaisons internationales).",
    limits: "Données souvent modélisées (estimations OIT, etc.) : jamais utilisées comme valeur officielle française quand l'INSEE ou Eurostat publie.",
  },
  {
    id: "imf",
    sourceId: "fmi",
    organisation: "Fonds monétaire international",
    label: "DataMapper (World Economic Outlook)",
    access: "api-ouverte",
    formats: ["JSON"],
    endpoint: "https://www.imf.org/external/datamapper/api/v1/{indicateur}/{pays}",
    docsUrl: "https://www.imf.org/external/datamapper/api/help",
    licence: "Conditions d'utilisation du FMI",
    capability: "Collecte des séries du WEO, y compris les projections du FMI (affichées comme « projection »).",
    limits: "L'API ne distingue pas les valeurs observées des projections : toutes les années postérieures à la dernière donnée Eurostat sont étiquetées projection.",
  },
  {
    id: "oecd",
    sourceId: "ocde",
    organisation: "OCDE",
    label: "OECD Data Explorer — API SDMX",
    access: "api-ouverte",
    formats: ["SDMX-CSV", "SDMX-JSON", "SDMX-ML"],
    endpoint: "https://sdmx.oecd.org/public/rest/data/{flux}/{clé}",
    docsUrl: "https://gitlab.algobank.oecd.org/public-documentation/dotstat-migration/-/raw/main/OECD_Data_API_documentation.pdf",
    licence: "CC BY 4.0",
    capability: "Collecte de séries par flux et clé SDMX (taux de chômage harmonisé mensuel).",
    limits: "Les clés SDMX changent avec les versions de flux ; chaque clé est vérifiée par la collecte et refusée si elle renvoie plusieurs séries.",
  },
  {
    id: "dg-budget",
    sourceId: "budget",
    organisation: "Direction du Budget",
    label: "Jeux publiés sur data.economie.gouv.fr (éditeur « DB »)",
    access: "api-ouverte",
    formats: ["Opendatasoft API v2.1 (JSON, CSV)"],
    endpoint: "https://data.economie.gouv.fr/api/explore/v2.1/",
    docsUrl: "https://data.economie.gouv.fr/api/explore/v2.1/console",
    licence: "Licence Ouverte / Etalab 2.0",
    capability: "Recherche dans le catalogue (PLF, opérateurs, exécution) et lecture des enregistrements.",
    limits: "Pas encore de normalisation automatique des tableaux budgétaires (structures hétérogènes d'un PLF à l'autre).",
  },
  {
    id: "dg-tresor",
    sourceId: "dg-tresor",
    organisation: "Direction générale du Trésor",
    label: "Jeux publiés sur data.economie.gouv.fr (éditeur « DGTRESOR »)",
    access: "api-ouverte",
    formats: ["Opendatasoft API v2.1 (JSON, CSV)"],
    endpoint: "https://data.economie.gouv.fr/api/explore/v2.1/",
    docsUrl: "https://data.economie.gouv.fr/explore/?refine.publisher=DGTRESOR",
    licence: "Licence Ouverte / Etalab 2.0",
    capability: "Recherche dans le catalogue des jeux publiés par la DG Trésor.",
    limits: "Les prévisions macroéconomiques (PLF, PSMT) restent des publications PDF : saisie manuelle sourcée.",
  },
  {
    id: "drees",
    sourceId: "drees",
    organisation: "DREES",
    label: "data.drees (Opendatasoft)",
    access: "api-ouverte",
    formats: ["Opendatasoft API v2.1 (JSON, CSV)"],
    endpoint: "https://data.drees.solidarites-sante.gouv.fr/api/explore/v2.1/",
    docsUrl: "https://data.drees.solidarites-sante.gouv.fr/",
    licence: "Licence Ouverte / Etalab 2.0",
    capability: "Recherche dans le catalogue (comptes de la protection sociale, aide sociale…).",
    limits: "Normalisation des tableaux à construire jeu par jeu.",
  },
  {
    id: "banque-de-france",
    sourceId: "banque-de-france",
    organisation: "Banque de France",
    label: "Webstat (Opendatasoft)",
    access: "api-cle",
    formats: ["Opendatasoft API v2.1"],
    endpoint: "https://webstat.banque-france.fr/api/explore/v2.1/",
    docsUrl: "https://webstat.banque-france.fr/fr/pages/guide-migration-api/",
    licence: "Licence Ouverte / Etalab 2.0",
    capability: "Le catalogue des séries est lisible sans clé.",
    limits: "Les observations ne sont pas exposées publiquement : une clé API (inscription gratuite) est nécessaire. À stocker comme secret serveur (WEBSTAT_API_KEY), jamais dans le navigateur.",
  },
  {
    id: "data-gouv",
    sourceId: "data-gouv",
    organisation: "DINUM / Etalab",
    label: "API catalogue data.gouv.fr",
    access: "api-ouverte",
    formats: ["REST JSON"],
    endpoint: "https://www.data.gouv.fr/api/1/datasets/",
    docsUrl: "https://doc.data.gouv.fr/api/reference/",
    licence: "Variable selon le jeu de données",
    capability: "Prévu : recherche de jeux de données et de leurs ressources.",
    limits: "Connexion refusée (réinitialisation TLS) depuis l'environnement de test de la plateforme : accès non vérifié.",
  },
  {
    id: "assemblee-nationale",
    sourceId: "assemblee-nationale",
    organisation: "Assemblée nationale",
    label: "Open data de l'Assemblée (fichiers)",
    access: "fichiers",
    formats: ["JSON/XML zippés"],
    endpoint: "https://data.assemblee-nationale.fr/",
    docsUrl: "https://data.assemblee-nationale.fr/",
    licence: "Licence Ouverte",
    capability: "Vérification de disponibilité des fichiers de référence (députés, organes, mandats).",
    limits: "Fichiers ZIP volumineux (plusieurs Mo) : leur décompression et leur indexation demandent un traitement hors ligne (script de collecte), pas une requête à la volée.",
  },
  {
    id: "senat",
    sourceId: "senat",
    organisation: "Sénat",
    label: "data.senat.fr (fichiers)",
    access: "fichiers",
    formats: ["CSV", "dumps SQL"],
    endpoint: "https://data.senat.fr/",
    docsUrl: "https://data.senat.fr/",
    licence: "Licence Ouverte",
    capability: "Vérification de disponibilité des fichiers de référence (sénateurs).",
    limits: "Fichiers CSV encodés en latin-1 ; indexation des textes et amendements à construire.",
  },
  {
    id: "cour-des-comptes",
    sourceId: "cour-des-comptes",
    organisation: "Cour des comptes",
    label: "Publications (pages web)",
    access: "aucune",
    formats: ["HTML", "PDF"],
    endpoint: null,
    docsUrl: "https://www.ccomptes.fr/fr/publications",
    licence: "Réutilisation des publications avec mention de la source",
    capability: "Veille manuelle : les rapports sont cités par lien et date dans les fiches.",
    limits: "Aucune API publique de données. Le moissonnage de pages HTML n'est pas mis en place (fragile, à négocier avec l'éditeur).",
  },
  {
    id: "france-strategie",
    sourceId: "france-strategie",
    organisation: "France Stratégie / Haut-commissariat à la Stratégie et au Plan",
    label: "Publications",
    access: "aucune",
    formats: ["HTML", "PDF"],
    endpoint: null,
    docsUrl: "https://www.strategie-plan.gouv.fr/",
    licence: "Réutilisation avec mention de la source",
    capability: "Veille manuelle.",
    limits: "Aucune API. L'ancien domaine strategie.gouv.fr n'a pas répondu lors du test ; l'institution a changé de dénomination en 2025.",
  },
  {
    id: "commission-europeenne",
    sourceId: "commission-europeenne",
    organisation: "Commission européenne (DG ECFIN)",
    label: "AMECO et prévisions économiques",
    access: "fichiers",
    formats: ["CSV/ZIP", "pages web"],
    endpoint: "https://economy-finance.ec.europa.eu/economic-research-and-databases/economic-databases/ameco-database_en",
    docsUrl: "https://economy-finance.ec.europa.eu/economic-research-and-databases/economic-databases/ameco-database_en",
    licence: "Réutilisation libre avec mention de la source",
    capability: "Les statistiques de la Commission sont collectées via Eurostat (connecteur opérationnel). AMECO : page accessible, téléchargement non automatisé.",
    limits: "Pas d'API JSON AMECO vérifiée à ce jour.",
  },
];

export function getConnector(id: string): ConnectorDescriptor | undefined {
  return CONNECTORS.find((c) => c.id === id);
}

/* ------------------------------------------------------------------ Vérification d'accès */

export interface VerificationResult {
  connectorId: string;
  status: "operationnel" | "catalogue-seulement" | "cle-requise" | "echec" | "sans-api";
  checkedAt: string;
  /** URL réellement interrogée. */
  probeUrl: string | null;
  detail: string;
  durationMs: number;
}

/** Sonde réelle minimale par connecteur : une requête légère qui prouve l'accès aux données. */
const PROBES: Record<string, (o: FetchOptions) => Promise<{ url: string; detail: string; status?: VerificationResult["status"] }>> = {
  insee: async (o) => {
    const s = await fetchSeries({ connector: "insee", idbank: "001688527" }, o);
    return { url: s.requestUrl, detail: `${s.observations.length} observations, dernière ${s.observations.at(-1)?.period}` };
  },
  eurostat: async (o) => {
    const s = await fetchSeries({ connector: "eurostat", dataset: "gov_10dd_edpt1", filters: { unit: "PC_GDP", sector: "S13", na_item: "GD" }, since: "2020" }, o);
    return { url: s.requestUrl, detail: `${s.observations.length} observations, dernière ${s.observations.at(-1)?.period}` };
  },
  worldbank: async (o) => {
    const s = await fetchSeries({ connector: "worldbank", indicator: "SP.POP.TOTL" }, o);
    return { url: s.requestUrl, detail: `${s.observations.length} observations` };
  },
  imf: async (o) => {
    const s = await fetchSeries({ connector: "imf", indicator: "GGXWDG_NGDP" }, o);
    return { url: s.requestUrl, detail: `${s.observations.length} années (observations et projections)` };
  },
  oecd: async (o) => {
    const s = await fetchSeries({ connector: "oecd", flow: "OECD.SDD.TPS,DSD_LFS@DF_IALFS_UNE_M,1.0", key: "FRA..._Z.Y._T.Y_GE15..M", since: "2025-01" }, o);
    return { url: s.requestUrl, detail: `${s.observations.length} observations mensuelles` };
  },
  "dg-budget": async (o) => {
    const r = await searchOdsCatalog("https://data.economie.gouv.fr", "PLF", "DB", o);
    return { url: r.url, detail: `${r.total} jeux trouvés pour « PLF » (éditeur DB)` };
  },
  "dg-tresor": async (o) => {
    const url = "https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets?limit=5&select=dataset_id,title&refine=publisher:DGTRESOR";
    const r = parseOdsCatalog(await fetchJson(url, o));
    return { url, detail: `${r.total} jeux publiés par la DG Trésor` };
  },
  drees: async (o) => {
    const url = "https://data.drees.solidarites-sante.gouv.fr/api/explore/v2.1/catalog/datasets?limit=5&select=dataset_id,title";
    const r = parseOdsCatalog(await fetchJson(url, o));
    return { url, detail: `${r.total} jeux au catalogue` };
  },
  "banque-de-france": async (o) => {
    const url = "https://webstat.banque-france.fr/api/explore/v2.1/catalog/datasets?limit=1&select=dataset_id";
    const r = parseOdsCatalog(await fetchJson(url, o));
    return { url, detail: `Catalogue lisible (${r.total} séries) ; observations soumises à clé API`, status: "cle-requise" };
  },
  "data-gouv": async (o) => {
    const url = "https://www.data.gouv.fr/api/1/datasets/?q=dette%20publique&page_size=1";
    const j = await fetchJson<{ total?: number }>(url, o);
    return { url, detail: `${j.total ?? 0} jeux trouvés`, status: "catalogue-seulement" };
  },
  "assemblee-nationale": async (o) => {
    const url = "https://data.assemblee-nationale.fr/";
    await fetchText(url, o);
    return { url, detail: "Portail accessible ; fichiers ZIP non indexés", status: "catalogue-seulement" };
  },
  senat: async (o) => {
    const url = "https://data.senat.fr/";
    await fetchText(url, o);
    return { url, detail: "Portail accessible ; fichiers non indexés", status: "catalogue-seulement" };
  },
};

export async function verifyConnector(id: string, o: FetchOptions = {}): Promise<VerificationResult> {
  const t0 = Date.now();
  const checkedAt = new Date().toISOString();
  const probe = PROBES[id];
  if (!probe) return { connectorId: id, status: "sans-api", checkedAt, probeUrl: null, detail: "Pas d'accès machine : veille manuelle.", durationMs: 0 };
  try {
    const r = await probe({ retries: 1, timeoutMs: 20_000, ...o });
    return { connectorId: id, status: r.status ?? "operationnel", checkedAt, probeUrl: r.url, detail: r.detail, durationMs: Date.now() - t0 };
  } catch (e) {
    const err = e as ConnectorError;
    return { connectorId: id, status: "echec", checkedAt, probeUrl: err.url ?? null, detail: `${err.kind ?? "erreur"} : ${err.message}`, durationMs: Date.now() - t0 };
  }
}
