import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, Notice, PageHeader, Table } from "@/components/ui";
import { CONNECTORS } from "@/lib/connectors/registry";
import { CATALOG, allSeriesSpecs } from "@/lib/data/catalog";
import { CONNECTOR_CHECKS, SNAPSHOT, fmtPeriod } from "@/lib/data/national";
import { LiveChecks } from "./live";

export const metadata: Metadata = { title: "Données et connecteurs" };

const ACCESS_LABEL = { "api-ouverte": "API ouverte", "api-cle": "API avec clé gratuite", fichiers: "Fichiers", aucune: "Pas d'accès machine" } as const;
const STATUS_TONE = { operationnel: "good", "catalogue-seulement": "accent", "cle-requise": "warning", echec: "critical", "sans-api": "neutral", "non-teste": "neutral" } as const;
const STATUS_TEXT = { operationnel: "Opérationnel", "catalogue-seulement": "Catalogue seulement", "cle-requise": "Clé requise", echec: "Échec", "sans-api": "Sans API", "non-teste": "Non testé" } as const;

function dt(iso: string | null | undefined) {
  return iso ? new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "medium", timeStyle: "short" }) : "—";
}

export default function DataPage() {
  const specs = allSeriesSpecs();
  const indicatorOf = (key: string) => CATALOG.find((d) => d.series.some((s) => s.key === key) || d.derived?.a.key === key || d.derived?.b.key === key);
  return (
    <>
      <PageHeader kicker="Plateforme · Moteur de sources" title="Données et connecteurs">
        État réel de chaque connecteur : le statut affiché provient d'une requête effectivement exécutée, jamais d'une déclaration. Dernière vérification complète : {dt(CONNECTOR_CHECKS.checkedAt)}.
      </PageHeader>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {CONNECTORS.map((c) => {
          const chk = CONNECTOR_CHECKS.results.find((r) => r.connectorId === c.id);
          const status = chk?.status ?? "non-teste";
          return (
            <section key={c.id} id={c.id} className="flex flex-col gap-2 rounded-xl border border-line bg-night-850 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-medium text-ink">{c.organisation}</h2>
                  <p className="text-xs text-faint">{c.label}</p>
                </div>
                <Badge tone={STATUS_TONE[status]}>{STATUS_TEXT[status]}</Badge>
              </div>
              <p className="text-xs text-muted"><span className="text-faint">Accès :</span> {ACCESS_LABEL[c.access]} · {c.formats.join(", ")}</p>
              <p className="text-xs leading-relaxed text-muted">{c.capability}</p>
              <p className="text-xs leading-relaxed text-faint"><span className="text-muted">Limites :</span> {c.limits}</p>
              {chk && (
                <p className="mt-auto border-t border-line/60 pt-2 text-[11px] text-faint">
                  Test du {dt(chk.checkedAt)} ({chk.durationMs} ms) : {chk.detail}
                  {chk.probeUrl && <> · <a href={chk.probeUrl} target="_blank" rel="noreferrer" className="text-accent hover:underline">requête</a></>}
                </p>
              )}
              <a href={c.docsUrl} target="_blank" rel="noreferrer" className="text-[11px] text-accent hover:underline">Documentation de la source</a>
            </section>
          );
        })}
      </div>

      <LiveChecks connectorIds={CONNECTORS.filter((c) => c.access !== "aucune").map((c) => ({ id: c.id, label: c.organisation }))} />

      <Card title="Séries collectées" subtitle={`Instantané versionné (data/collected/indicators.json), collecte du ${dt(SNAPSHOT.collectedAt)}.`} className="mt-6">
        <Table
          head={["Série", "Indicateur", "Rôle", "Connecteur", "Observations", "Dernière période", "Màj source", "Collecte", "État"]}
          rows={specs.map((s) => {
            const st = SNAPSHOT.series[s.key];
            const ind = indicatorOf(s.key);
            return [
              <span key="k" className="font-mono text-[11px]">{s.key}</span>,
              ind ? <Link key="i" href={`/indicateurs/${ind.id}`} className="text-accent hover:underline">{ind.label}</Link> : "—",
              s.role,
              s.query.connector,
              String(st?.observations.length ?? 0),
              st?.observations.at(-1) ? fmtPeriod(st.observations.at(-1)!.period) : "—",
              dt(st?.sourceUpdatedAt),
              dt(st?.retrievedAt),
              st?.lastError ? <span key="e" className="text-warning">{st.lastError.message}</span> : st ? <span key="o" className="text-[#53c556]">à jour</span> : "jamais collectée",
            ];
          })}
        />
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Chaîne de collecte">
          <ol className="list-decimal space-y-2 pl-5 text-sm text-muted">
            <li>Requête HTTP avec délai maximal et nouvelles tentatives (erreurs réseau, 5xx, 429).</li>
            <li>Analyse du format de la source (JSON-stat, SDMX XML, SDMX CSV, JSON) ; une réponse ambiguë ou vide est rejetée.</li>
            <li>Normalisation : période (AAAA, AAAA-Tn, AAAA-MM), valeur, statut publié par la source.</li>
            <li>Conservation de la référence d'origine : URL exacte, jeu de données, date de mise à jour annoncée.</li>
            <li>Versionnement : une valeur révisée est archivée avec ses dates ; un échec conserve la dernière collecte réussie.</li>
          </ol>
        </Card>
        <Card title="Actualiser les données">
          <p className="text-sm leading-relaxed text-muted">
            La collecte s'exécute par <code className="text-xs">npm run collect</code> (environ une minute), qui met à jour l'instantané et la vérification des connecteurs, puis le déploiement publie les nouvelles valeurs. Les administrateurs peuvent aussi vérifier un connecteur en ligne depuis cette page ; le résultat est enregistré dans la base.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-faint">Planification automatique (Cron Trigger Cloudflare, gratuit) : prévue, non active.</p>
        </Card>
      </div>

      <div className="mt-6">
        <Notice tone="warning" title="Sources sans connecteur opérationnel">
          Cour des comptes et France Stratégie ne proposent pas d'API : leurs publications sont citées manuellement. La Banque de France exige une clé API gratuite pour les observations. data.gouv.fr a refusé la connexion depuis l'environnement de test : son accès n'est pas vérifié.
        </Notice>
      </div>
    </>
  );
}
