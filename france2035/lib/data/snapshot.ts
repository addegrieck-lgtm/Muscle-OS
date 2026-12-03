/**
 * Instantané versionné des séries collectées (data/collected/indicators.json).
 *
 * Règles :
 * - les valeurs sont conservées telles que publiées par la source ;
 * - une valeur révisée par la source n'écrase pas l'ancienne sans trace : l'ancienne valeur est
 *   archivée dans `revisions` avec ses dates ;
 * - un échec de collecte n'efface jamais les données précédentes : la série est marquée en erreur
 *   et conserve sa dernière collecte réussie (`retrievedAt` indique son ancienneté).
 */
import { z } from "zod";
import { observationSchema, type NormalizedSeries } from "@/lib/connectors/types";

export const revisionSchema = z.object({
  period: z.string(),
  previousValue: z.number(),
  newValue: z.number(),
  previousRetrievedAt: z.string(),
  detectedAt: z.string(),
});
export type Revision = z.infer<typeof revisionSchema>;

export const storedSeriesSchema = z.object({
  key: z.string(),
  connectorId: z.string(),
  sourceSeriesId: z.string(),
  sourceLabel: z.string(),
  sourceUnit: z.string(),
  frequency: z.enum(["A", "T", "M"]),
  requestUrl: z.string(),
  datasetUrl: z.string(),
  sourceUpdatedAt: z.string().nullable(),
  retrievedAt: z.string().nullable(),
  observations: z.array(observationSchema),
  revisions: z.array(revisionSchema),
  lastError: z.object({ at: z.string(), kind: z.string(), message: z.string() }).nullable(),
});
export type StoredSeries = z.infer<typeof storedSeriesSchema>;

export const snapshotSchema = z.object({
  schemaVersion: z.literal(1),
  collectedAt: z.string().nullable(),
  series: z.record(z.string(), storedSeriesSchema),
});
export type Snapshot = z.infer<typeof snapshotSchema>;

export const EMPTY_SNAPSHOT: Snapshot = { schemaVersion: 1, collectedAt: null, series: {} };

/** Intègre une collecte réussie dans la série stockée, en archivant les révisions. */
export function mergeSeries(key: string, previous: StoredSeries | undefined, fresh: NormalizedSeries, now: string): StoredSeries {
  const revisions = [...(previous?.revisions ?? [])];
  if (previous?.retrievedAt) {
    const old = new Map(previous.observations.map((o) => [o.period, o.value]));
    for (const o of fresh.observations) {
      const before = old.get(o.period);
      if (before !== undefined && before !== o.value) {
        revisions.push({ period: o.period, previousValue: before, newValue: o.value, previousRetrievedAt: previous.retrievedAt, detectedAt: now });
      }
    }
  }
  // Une période disparue de la source est conservée (jamais supprimée silencieusement).
  const freshPeriods = new Set(fresh.observations.map((o) => o.period));
  const kept = (previous?.observations ?? []).filter((o) => !freshPeriods.has(o.period));
  const observations = [...kept, ...fresh.observations].sort((a, b) => (a.period < b.period ? -1 : 1));
  return {
    key,
    connectorId: fresh.connectorId,
    sourceSeriesId: fresh.sourceSeriesId,
    sourceLabel: fresh.label,
    sourceUnit: fresh.unit,
    frequency: fresh.frequency,
    requestUrl: fresh.requestUrl,
    datasetUrl: fresh.datasetUrl,
    sourceUpdatedAt: fresh.sourceUpdatedAt,
    retrievedAt: fresh.retrievedAt,
    observations,
    revisions,
    lastError: null,
  };
}

/** Enregistre un échec sans perdre les données précédentes. */
export function markFailure(key: string, previous: StoredSeries | undefined, err: { kind: string; message: string; url?: string }, now: string, fallback: { connectorId: string; requestUrl: string; datasetUrl: string }): StoredSeries {
  return {
    key,
    connectorId: previous?.connectorId ?? fallback.connectorId,
    sourceSeriesId: previous?.sourceSeriesId ?? key,
    sourceLabel: previous?.sourceLabel ?? "",
    sourceUnit: previous?.sourceUnit ?? "",
    frequency: previous?.frequency ?? "A",
    requestUrl: previous?.requestUrl ?? fallback.requestUrl,
    datasetUrl: previous?.datasetUrl ?? fallback.datasetUrl,
    sourceUpdatedAt: previous?.sourceUpdatedAt ?? null,
    retrievedAt: previous?.retrievedAt ?? null,
    observations: previous?.observations ?? [],
    revisions: previous?.revisions ?? [],
    lastError: { at: now, kind: err.kind, message: err.message },
  };
}
