/**
 * Modèle de données de FRANCE 2035.
 *
 * Toute donnée affichée est un `DataPoint` rattaché à une `Source`. La nature de la donnée
 * (officielle, estimation, projection, hypothèse, calcul de la plateforme) est obligatoire :
 * l'interface l'affiche systématiquement et les tests refusent une donnée qui n'en a pas.
 */
import { z } from "zod";

/* ------------------------------------------------------------------ Sources */

export const sourceIdSchema = z.string().regex(/^[a-z0-9-]+$/);

export const sourceSchema = z.object({
  id: sourceIdSchema,
  name: z.string().min(2),
  organisation: z.string().min(2),
  url: z.url(),
  kind: z.enum(["statistique", "budgetaire", "controle", "parlement", "international", "juridique", "ministere"]),
  /** Accès machine documenté (API, SDMX, fichiers) ; null si consultation manuelle uniquement. */
  api: z
    .object({
      url: z.url(),
      format: z.string(),
      requiresKey: z.boolean(),
      notes: z.string(),
    })
    .nullable(),
  licence: z.string(),
  /** Intégration actuelle dans la plateforme (rien n'est présenté comme automatisé s'il ne l'est pas). */
  integration: z.enum(["manuelle", "import-fichier", "collecte-automatique"]),
});
export type Source = z.infer<typeof sourceSchema>;

/* -------------------------------------------------------------- Données */

/** Nature d'une donnée : ne jamais présenter une estimation comme un chiffre officiel. */
export const dataKindSchema = z.enum(["officielle", "estimation", "projection", "hypothese", "calcul"]);
export type DataKind = z.infer<typeof dataKindSchema>;

export const reliabilitySchema = z.enum(["elevee", "moyenne", "faible"]);
export type Reliability = z.infer<typeof reliabilitySchema>;

/** Périmètre des finances publiques : ne jamais mélanger les périmètres. */
export const perimeterSchema = z.enum(["etat", "odac", "asso", "apul", "apu", "economie", "autre"]);
export type Perimeter = z.infer<typeof perimeterSchema>;

/** AAAA, AAAA-MM ou AAAA-MM-JJ : ne jamais inventer un jour de publication non vérifié. */
export const partialDate = z.string().regex(/^\d{4}(-\d{2}(-\d{2})?)?$/);

export const dataPointSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9.-]+$/),
    indicator: z.string(),
    label: z.string(),
    value: z.number().nullable(),
    unit: z.enum(["Md€", "% PIB", "%", "% pop. active", "% sur un an", "% des dépenses", "indice"]),
    sourceId: sourceIdSchema,
    /** Page ou fichier précis de la publication. */
    url: z.url(),
    publication: z.string(),
    /** Date de publication ; précision au mois ou à l'année si le jour exact n'a pas été vérifié. */
    publishedAt: partialDate,
    collectedAt: z.iso.date(),
    /** Période statistique couverte (année, trimestre, fin d'année…). */
    period: z.string(),
    methodology: z.string(),
    perimeter: perimeterSchema,
    kind: dataKindSchema,
    reliability: reliabilitySchema,
    /** Révisions connues, avertissements, conditions de vérification. */
    notes: z.string().optional(),
    revisions: z
      .array(z.object({ value: z.number(), publication: z.string(), publishedAt: partialDate }))
      .default([]),
  })
  .refine((d) => d.value !== null || (d.notes ?? "").length > 0, {
    message: "Une donnée absente doit expliquer pourquoi (notes).",
  });
export type DataPoint = z.infer<typeof dataPointSchema>;

/* -------------------------------------------------------------- Réformes */

/** Cycle de vie : rien n'est jamais publié automatiquement comme validé. */
export const reformStatusSchema = z.enum([
  "brouillon",
  "analyse-en-cours",
  "analyse-documentee",
  "validation-juridique",
  "validation-financiere",
  "adoptee",
  "executee",
]);
export type ReformStatus = z.infer<typeof reformStatusSchema>;

/**
 * Nature budgétaire d'une mesure. Les montants sont toujours saisis en valeur positive,
 * le signe est déduit du type (une dépense dégrade le solde, une économie ou une recette l'améliore).
 */
export const measureTypeSchema = z.enum(["depense", "economie", "recette"]);
export type MeasureType = z.infer<typeof measureTypeSchema>;

/** Degré de certitude : une recette théorique n'est jamais considérée comme encaissée. */
export const certaintySchema = z.enum(["certaine", "probable", "incertaine"]);
export type Certainty = z.infer<typeof certaintySchema>;

export const measureSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(3),
  domain: z.string(),
  type: measureTypeSchema,
  perimeter: perimeterSchema,
  certainty: certaintySchema,
  /** Coût ponctuel la première année (Md€, ≥ 0). */
  initialCost: z.number().min(0),
  /** Montant annuel en régime de croisière (Md€, ≥ 0). */
  annualAmount: z.number().min(0),
  /** Années nécessaires pour atteindre le régime de croisière (montée en charge linéaire). */
  rampYears: z.number().int().min(1).max(10),
  /** Coûts de transition annuels pendant la montée en charge (Md€, ≥ 0). */
  transitionCost: z.number().min(0),
  startYear: z.number().int().min(2026).max(2035),
  /**
   * Assiettes budgétaires touchées (ex. « masse-salariale:prefectures », « niche:cir »).
   * Deux économies sur la même assiette sont signalées comme double comptage potentiel.
   */
  baseKeys: z.array(z.string()).default([]),
  /** Origine : saisie manuelle, ou moteur de transformation de l'État par l'IA. */
  origin: z.enum(["manuel", "transformation-ia"]).default("manuel"),
});
export type Measure = z.infer<typeof measureSchema>;

export const reformSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(3),
  domain: z.string(),
  status: reformStatusSchema,
  problem: z.string().default(""),
  diagnosis: z.string().default(""),
  availableData: z.array(z.string()).default([]),
  solution: z.string().default(""),
  howItWorks: z.string().default(""),
  legalFeasibility: z.string().default(""),
  legalTexts: z.array(z.string()).default([]),
  operationalFeasibility: z.string().default(""),
  bodies: z.array(z.string()).default([]),
  ministries: z.array(z.string()).default([]),
  financing: z.string().default(""),
  economicEffects: z.string().default(""),
  socialEffects: z.string().default(""),
  risks: z.array(z.string()).default([]),
  timeline: z.array(z.object({ year: z.number().int(), step: z.string() })).default([]),
  indicators: z
    .array(z.object({ name: z.string(), unit: z.string(), baseline: z.number().nullable(), target: z.number().nullable(), targetYear: z.number().int() }))
    .default([]),
  alternatives: z.array(z.string()).default([]),
  measures: z.array(measureSchema).default([]),
  /** Valeurs observées après adoption (suivi) : jamais confondues avec les projections. */
  observations: z
    .array(z.object({ indicator: z.string(), date: z.iso.date(), value: z.number(), source: z.string() }))
    .default([]),
  updatedAt: z.string(),
});
export type Reform = z.infer<typeof reformSchema>;

export const programSchema = z.object({
  version: z.literal(1),
  name: z.string(),
  reforms: z.array(reformSchema),
});
export type Program = z.infer<typeof programSchema>;
