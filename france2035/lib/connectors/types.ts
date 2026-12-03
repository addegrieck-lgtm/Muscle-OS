/**
 * Moteur de sources — contrats communs à tous les connecteurs.
 *
 * Un connecteur interroge une source publique, normalise la réponse en `NormalizedSeries` et conserve
 * la référence d'origine (URL exacte de la requête, jeu de données, date de mise à jour annoncée
 * par la source). Il ne fabrique jamais de valeur : une observation absente reste absente.
 */
import { z } from "zod";

/** Statut d'une observation tel que publié par la source (jamais déduit par la plateforme). */
export const obsStatusSchema = z.enum(["definitif", "provisoire", "estime", "rupture", "definition-differente", "inconnu"]);
export type ObsStatus = z.infer<typeof obsStatusSchema>;

export const observationSchema = z.object({
  /** Période statistique : AAAA, AAAA-Tn (trimestre) ou AAAA-MM. */
  period: z.string().regex(/^\d{4}(-T[1-4]|-\d{2})?$/),
  value: z.number().finite(),
  status: obsStatusSchema.default("inconnu"),
});
export type Observation = z.infer<typeof observationSchema>;

export const normalizedSeriesSchema = z.object({
  connectorId: z.string(),
  /** Identifiant de la série dans la source (idBank INSEE, code de jeu Eurostat + filtres…). */
  sourceSeriesId: z.string(),
  label: z.string(),
  unit: z.string(),
  frequency: z.enum(["A", "T", "M"]),
  observations: z.array(observationSchema),
  /** URL exacte interrogée (reproductibilité). */
  requestUrl: z.url(),
  /** Page lisible par un humain décrivant le jeu de données. */
  datasetUrl: z.url(),
  /** Date de dernière mise à jour annoncée par la source, si elle la fournit. */
  sourceUpdatedAt: z.string().nullable(),
  retrievedAt: z.iso.datetime(),
});
export type NormalizedSeries = z.infer<typeof normalizedSeriesSchema>;

/** Nature de l'accès machine à une source. */
export type AccessMode =
  | "api-ouverte" // API sans inscription
  | "api-cle" // API gratuite nécessitant une clé
  | "fichiers" // fichiers en téléchargement (CSV, ZIP…), pas d'API de requête
  | "aucune"; // pas d'accès machine documenté : veille manuelle

/** Résultat de la dernière vérification réelle d'accès. */
export type VerificationStatus = "operationnel" | "catalogue-seulement" | "cle-requise" | "echec" | "sans-api" | "non-teste";

export interface ConnectorDescriptor {
  id: string;
  /** Source du registre (lib/data/sources.ts) quand elle existe. */
  sourceId: string | null;
  organisation: string;
  label: string;
  access: AccessMode;
  formats: string[];
  /** Point d'entrée utilisé par le connecteur. */
  endpoint: string | null;
  docsUrl: string;
  licence: string;
  /** Ce que le connecteur sait faire dans la plateforme aujourd'hui. */
  capability: string;
  /** Limites connues et étapes restantes. */
  limits: string;
}

export type ConnectorErrorKind = "reseau" | "delai" | "http" | "format" | "vide";

export class ConnectorError extends Error {
  constructor(
    public kind: ConnectorErrorKind,
    message: string,
    public url?: string,
    public httpStatus?: number,
  ) {
    super(message);
    this.name = "ConnectorError";
  }
}

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;
