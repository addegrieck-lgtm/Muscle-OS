/**
 * Collecte réelle des séries du catalogue et vérification des connecteurs.
 *
 *   npm run collect            → met à jour data/collected/indicators.json et connectors.json
 *   npm run collect -- --check → vérifie seulement l'accès aux connecteurs
 *
 * Aucune valeur n'est produite si la source ne répond pas : la série garde sa dernière collecte
 * réussie et l'erreur est consignée.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { CONNECTORS, fetchSeries, queryId, verifyConnector } from "@/lib/connectors/registry";
import { ConnectorError } from "@/lib/connectors/types";
import { allSeriesSpecs } from "@/lib/data/catalog";
import { EMPTY_SNAPSHOT, markFailure, mergeSeries, snapshotSchema, type Snapshot } from "@/lib/data/snapshot";

const dir = resolve(process.cwd(), "data/collected");
const snapPath = resolve(dir, "indicators.json");
const connPath = resolve(dir, "connectors.json");
const checkOnly = process.argv.includes("--check");

async function main() {
  const now = new Date().toISOString();

  // 1. Vérification d'accès de chaque connecteur.
  const verifications = [];
  for (const c of CONNECTORS) {
    const v = await verifyConnector(c.id);
    verifications.push(v);
    console.log(`${v.status.padEnd(20)} ${c.id.padEnd(22)} ${v.detail}`);
  }
  writeFileSync(connPath, JSON.stringify({ checkedAt: now, results: verifications }, null, 2) + "\n");
  if (checkOnly) return;

  // 2. Collecte des séries du catalogue.
  const previous: Snapshot = existsSync(snapPath) ? snapshotSchema.parse(JSON.parse(readFileSync(snapPath, "utf8"))) : EMPTY_SNAPSHOT;
  const next: Snapshot = { schemaVersion: 1, collectedAt: now, series: { ...previous.series } };
  let ok = 0;
  let failed = 0;
  for (const spec of allSeriesSpecs()) {
    try {
      const s = await fetchSeries(spec.query);
      next.series[spec.key] = mergeSeries(spec.key, previous.series[spec.key], s, now);
      const last = s.observations.at(-1);
      const revs = next.series[spec.key]!.revisions.length - (previous.series[spec.key]?.revisions.length ?? 0);
      console.log(`ok     ${spec.key.padEnd(24)} ${s.observations.length} obs., dernière ${last?.period}=${last?.value}${revs ? ` — ${revs} révision(s)` : ""}`);
      ok++;
    } catch (e) {
      const err = e instanceof ConnectorError ? e : new ConnectorError("reseau", String(e));
      next.series[spec.key] = markFailure(spec.key, previous.series[spec.key], err, now, { connectorId: spec.query.connector, requestUrl: err.url ?? queryId(spec.query), datasetUrl: err.url ?? "" });
      console.log(`ÉCHEC  ${spec.key.padEnd(24)} ${err.kind} : ${err.message}`);
      failed++;
    }
  }
  snapshotSchema.parse(next);
  writeFileSync(snapPath, JSON.stringify(next, null, 1) + "\n");
  console.log(`\n${ok} série(s) collectée(s), ${failed} échec(s). Instantané : ${snapPath}`);
  if (failed && !ok) process.exitCode = 1;
}

main();
