/**
 * Catalogue des indicateurs nationaux collectés automatiquement.
 *
 * Chaque indicateur désigne une série principale (la référence affichée) et, le cas échéant, des
 * séries de contrôle (autre source, autre fréquence) et de projection. Les valeurs sont stockées
 * telles que publiées par la source ; la mise à l'échelle d'affichage (`scale`) est documentée ici.
 */
import type { SeriesQuery } from "@/lib/connectors/registry";
import type { DataKind, Perimeter } from "@/lib/types";

export type Theme = "finances-publiques" | "activite" | "prix" | "emploi" | "population" | "echanges";

export const THEME_LABEL: Record<Theme, string> = {
  "finances-publiques": "Finances publiques",
  activite: "Activité",
  prix: "Prix",
  emploi: "Emploi et travail",
  population: "Population",
  echanges: "Échanges extérieurs",
};

export interface SeriesSpec {
  key: string;
  query: SeriesQuery;
  sourceId: string;
  role: "principale" | "controle" | "projection";
  kind: DataKind;
  /** Multiplicateur appliqué pour l'affichage (ex. millions d'euros → milliards : 0,001). */
  scale: number;
  unit: string;
  label: string;
  note?: string;
}

export interface IndicatorDef {
  id: string;
  label: string;
  theme: Theme;
  unit: string;
  decimals: number;
  perimeter: Perimeter;
  definition: string;
  methodology: string;
  series: SeriesSpec[];
  /** Indicateur calculé par la plateforme à partir de deux séries (a − b). */
  derived?: { op: "difference"; a: SeriesSpec; b: SeriesSpec; calcId: string };
}

const es = (dataset: string, filters: Record<string, string>): SeriesQuery => ({ connector: "eurostat", dataset, filters, since: "2000" });

export const CATALOG: IndicatorDef[] = [
  {
    id: "pib",
    label: "Produit intérieur brut",
    theme: "activite",
    unit: "Md€",
    decimals: 1,
    perimeter: "economie",
    definition: "Valeur de la production finale de biens et services de l'économie, à prix courants.",
    methodology: "Comptes nationaux annuels (SEC 2010), Eurostat nama_10_gdp, B1GQ, millions d'euros courants convertis en milliards.",
    series: [{ key: "pib.eurostat", query: es("nama_10_gdp", { unit: "CP_MEUR", na_item: "B1GQ" }), sourceId: "eurostat", role: "principale", kind: "officielle", scale: 0.001, unit: "Md€", label: "PIB à prix courants (Eurostat)" }],
  },
  {
    id: "croissance",
    label: "Croissance du PIB en volume",
    theme: "activite",
    unit: "%",
    decimals: 1,
    perimeter: "economie",
    definition: "Variation annuelle du PIB en volume (aux prix de l'année précédente chaînés).",
    methodology: "Annuel : Eurostat nama_10_gdp, CLV_PCH_PRE. Trimestriel : INSEE, comptes trimestriels base 2020, série CVS-CJO (variation sur un trimestre, non comparable directement à la variation annuelle).",
    series: [
      { key: "croissance.eurostat", query: es("nama_10_gdp", { unit: "CLV_PCH_PRE", na_item: "B1GQ" }), sourceId: "eurostat", role: "principale", kind: "officielle", scale: 1, unit: "%", label: "Variation annuelle en volume (Eurostat)" },
      { key: "croissance.insee-trim", query: { connector: "insee", idbank: "011794844" }, sourceId: "insee", role: "controle", kind: "officielle", scale: 1, unit: "% (trimestre)", label: "Variation trimestrielle CVS-CJO (INSEE)", note: "Variation d'un trimestre sur le précédent." },
    ],
  },
  {
    id: "inflation",
    label: "Inflation (IPCH)",
    theme: "prix",
    unit: "%",
    decimals: 1,
    perimeter: "economie",
    definition: "Variation annuelle moyenne de l'indice des prix à la consommation harmonisé.",
    methodology: "Eurostat prc_hicp_aind, RCH_A_AVG, ensemble (CP00). L'IPCH diffère légèrement de l'IPC national de l'INSEE (couverture et pondérations).",
    series: [{ key: "inflation.eurostat", query: es("prc_hicp_aind", { unit: "RCH_A_AVG", coicop: "CP00" }), sourceId: "eurostat", role: "principale", kind: "officielle", scale: 1, unit: "%", label: "IPCH, moyenne annuelle (Eurostat)" }],
  },
  {
    id: "chomage",
    label: "Taux de chômage (BIT)",
    theme: "emploi",
    unit: "% pop. active",
    decimals: 1,
    perimeter: "economie",
    definition: "Part des chômeurs au sens du Bureau international du travail dans la population active.",
    methodology: "Principal : INSEE, enquête Emploi, France hors Mayotte, données CVS trimestrielles. Contrôle : Eurostat une_rt_a (15-74 ans, annuel) et OCDE (mensuel harmonisé).",
    series: [
      { key: "chomage.insee", query: { connector: "insee", idbank: "001688527" }, sourceId: "insee", role: "principale", kind: "officielle", scale: 1, unit: "%", label: "Taux de chômage BIT, France hors Mayotte, CVS (INSEE)" },
      { key: "chomage.eurostat", query: es("une_rt_a", { age: "Y15-74", unit: "PC_ACT", sex: "T" }), sourceId: "eurostat", role: "controle", kind: "officielle", scale: 1, unit: "%", label: "Taux de chômage annuel 15-74 ans (Eurostat)" },
      { key: "chomage.ocde", query: { connector: "oecd", flow: "OECD.SDD.TPS,DSD_LFS@DF_IALFS_UNE_M,1.0", key: "FRA..._Z.Y._T.Y_GE15..M", since: "2020-01" }, sourceId: "ocde", role: "controle", kind: "officielle", scale: 1, unit: "%", label: "Taux de chômage mensuel harmonisé, 15 ans et plus (OCDE)" },
    ],
  },
  {
    id: "dette",
    label: "Dette publique (Maastricht)",
    theme: "finances-publiques",
    unit: "% PIB",
    decimals: 1,
    perimeter: "apu",
    definition: "Dette brute consolidée des administrations publiques au sens du traité de Maastricht, en fin de période.",
    methodology: "Annuel : notification PDE, Eurostat gov_10dd_edpt1 (GD, S13). Trimestriel : INSEE, dette trimestrielle base 2020. Projection : FMI, Perspectives de l'économie mondiale (WEO).",
    series: [
      { key: "dette.eurostat", query: es("gov_10dd_edpt1", { unit: "PC_GDP", sector: "S13", na_item: "GD" }), sourceId: "eurostat", role: "principale", kind: "officielle", scale: 1, unit: "% PIB", label: "Dette brute des APU, fin d'année (Eurostat)" },
      { key: "dette.insee-trim", query: { connector: "insee", idbank: "010777608" }, sourceId: "insee", role: "controle", kind: "officielle", scale: 1, unit: "% PIB", label: "Dette trimestrielle des APU (INSEE)" },
      { key: "dette.fmi", query: { connector: "imf", indicator: "GGXWDG_NGDP" }, sourceId: "fmi", role: "projection", kind: "projection", scale: 1, unit: "% PIB", label: "Dette brute des APU (FMI, WEO)", note: "Les années non encore publiées par Eurostat sont des projections du FMI." },
    ],
  },
  {
    id: "solde-public",
    label: "Solde public",
    theme: "finances-publiques",
    unit: "% PIB",
    decimals: 1,
    perimeter: "apu",
    definition: "Capacité (+) ou besoin (−) de financement des administrations publiques. Un solde négatif est un déficit.",
    methodology: "Notification PDE, Eurostat gov_10dd_edpt1 (B9, S13).",
    series: [{ key: "solde.eurostat", query: es("gov_10dd_edpt1", { unit: "PC_GDP", sector: "S13", na_item: "B9" }), sourceId: "eurostat", role: "principale", kind: "officielle", scale: 1, unit: "% PIB", label: "Capacité/besoin de financement des APU (Eurostat)" }],
  },
  {
    id: "depenses",
    label: "Dépenses publiques",
    theme: "finances-publiques",
    unit: "% PIB",
    decimals: 1,
    perimeter: "apu",
    definition: "Dépenses totales des administrations publiques.",
    methodology: "Eurostat gov_10a_main (TE, S13). Le ratio inclut les crédits d'impôt restituables comptabilisés en dépense.",
    series: [{ key: "depenses.eurostat", query: es("gov_10a_main", { unit: "PC_GDP", sector: "S13", na_item: "TE" }), sourceId: "eurostat", role: "principale", kind: "officielle", scale: 1, unit: "% PIB", label: "Dépenses totales des APU (Eurostat)" }],
  },
  {
    id: "recettes",
    label: "Recettes publiques",
    theme: "finances-publiques",
    unit: "% PIB",
    decimals: 1,
    perimeter: "apu",
    definition: "Recettes totales des administrations publiques.",
    methodology: "Eurostat gov_10a_main (TR, S13).",
    series: [{ key: "recettes.eurostat", query: es("gov_10a_main", { unit: "PC_GDP", sector: "S13", na_item: "TR" }), sourceId: "eurostat", role: "principale", kind: "officielle", scale: 1, unit: "% PIB", label: "Recettes totales des APU (Eurostat)" }],
  },
  {
    id: "prelevements",
    label: "Prélèvements obligatoires",
    theme: "finances-publiques",
    unit: "% PIB",
    decimals: 1,
    perimeter: "apu",
    definition: "Impôts et cotisations sociales effectives perçus par les administrations publiques et les institutions de l'UE.",
    methodology: "Eurostat gov_10a_taxag, agrégat D2_D5_D91_D61_M_D995, secteur S13_S212. La définition européenne diffère légèrement du « taux de prélèvements obligatoires » publié par l'INSEE.",
    series: [{ key: "prelevements.eurostat", query: es("gov_10a_taxag", { unit: "PC_GDP", sector: "S13_S212", na_item: "D2_D5_D91_D61_M_D995" }), sourceId: "eurostat", role: "principale", kind: "officielle", scale: 1, unit: "% PIB", label: "Impôts et cotisations sociales nets (Eurostat)" }],
  },
  {
    id: "solde-commercial",
    label: "Solde des échanges de biens et services",
    theme: "echanges",
    unit: "Md€",
    decimals: 1,
    perimeter: "economie",
    definition: "Exportations moins importations de biens et services, à prix courants (comptabilité nationale).",
    methodology: "Calcul de la plateforme : P6 (exportations) − P7 (importations), Eurostat nama_10_gdp, millions d'euros convertis en milliards. Ce solde diffère du solde commercial des douanes (biens seuls, données FAB/CAF).",
    series: [],
    derived: {
      op: "difference",
      calcId: "indicateur.difference",
      a: { key: "export.eurostat", query: es("nama_10_gdp", { unit: "CP_MEUR", na_item: "P6" }), sourceId: "eurostat", role: "principale", kind: "officielle", scale: 0.001, unit: "Md€", label: "Exportations de biens et services (Eurostat)" },
      b: { key: "import.eurostat", query: es("nama_10_gdp", { unit: "CP_MEUR", na_item: "P7" }), sourceId: "eurostat", role: "principale", kind: "officielle", scale: 0.001, unit: "Md€", label: "Importations de biens et services (Eurostat)" },
    },
  },
  {
    id: "emploi",
    label: "Emploi total",
    theme: "emploi",
    unit: "millions",
    decimals: 2,
    perimeter: "economie",
    definition: "Nombre de personnes en emploi sur le territoire (concept intérieur), comptabilité nationale.",
    methodology: "Eurostat nama_10_pe, EMP_DC, milliers de personnes convertis en millions.",
    series: [{ key: "emploi.eurostat", query: es("nama_10_pe", { unit: "THS_PER", na_item: "EMP_DC" }), sourceId: "eurostat", role: "principale", kind: "officielle", scale: 0.001, unit: "millions", label: "Emploi intérieur total (Eurostat)" }],
  },
  {
    id: "productivite",
    label: "Productivité horaire du travail",
    theme: "emploi",
    unit: "%",
    decimals: 1,
    perimeter: "economie",
    definition: "Variation annuelle de la productivité réelle du travail par heure travaillée.",
    methodology: "Eurostat nama_10_lp_ulc, RLPR_HW, variation en % sur l'année précédente.",
    series: [{ key: "productivite.eurostat", query: es("nama_10_lp_ulc", { unit: "PCH_PRE", na_item: "RLPR_HW" }), sourceId: "eurostat", role: "principale", kind: "officielle", scale: 1, unit: "%", label: "Productivité réelle par heure travaillée (Eurostat)" }],
  },
  {
    id: "population",
    label: "Population au 1er janvier",
    theme: "population",
    unit: "millions",
    decimals: 2,
    perimeter: "economie",
    definition: "Population résidente au 1er janvier.",
    methodology: "Eurostat demo_pjan (total, tous âges), personnes converties en millions. Les dernières années sont provisoires.",
    series: [{ key: "population.eurostat", query: es("demo_pjan", { age: "TOTAL", sex: "T", unit: "NR" }), sourceId: "eurostat", role: "principale", kind: "officielle", scale: 1e-6, unit: "millions", label: "Population au 1er janvier (Eurostat)" }],
  },
];

export function getIndicatorDef(id: string): IndicatorDef | undefined {
  return CATALOG.find((d) => d.id === id);
}

/** Toutes les séries à collecter (principales, contrôles, projections et composantes des calculs). */
export function allSeriesSpecs(): SeriesSpec[] {
  return CATALOG.flatMap((d) => [...d.series, ...(d.derived ? [d.derived.a, d.derived.b] : [])]);
}
