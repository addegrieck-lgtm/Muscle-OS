import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LineChart } from "@/components/charts";
import { Card, KindBadge, Notice, PageHeader, Table } from "@/components/ui";
import { runCalculation } from "@/lib/calc/engine";
import { difference } from "@/lib/calc/registry";
import { getConnector } from "@/lib/connectors/registry";
import { CATALOG, THEME_LABEL } from "@/lib/data/catalog";
import { STATUS_LABEL, fmtPeriod, getIndicatorView, type ViewSeries } from "@/lib/data/national";
import { getSource } from "@/lib/data/sources";
import { PERIMETER_LABEL, fmt } from "@/lib/format";

export function generateStaticParams() {
  return CATALOG.map((d) => ({ id: d.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const v = getIndicatorView((await params).id);
  return { title: v?.def.label ?? "Indicateur" };
}

function dt(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: iso.includes("T") ? "short" : undefined });
}

function Provenance({ s }: { s: ViewSeries }) {
  const src = getSource(s.spec.sourceId);
  const conn = s.stored ? getConnector(s.stored.connectorId) : undefined;
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-[170px_1fr]">
      <dt className="text-faint">Source</dt>
      <dd className="text-muted">{src ? `${src.organisation} — ${src.name}` : s.spec.sourceId}</dd>
      <dt className="text-faint">Série d'origine</dt>
      <dd className="text-muted">{s.stored?.sourceLabel || "—"} <span className="text-faint">({s.stored?.sourceSeriesId ?? "—"})</span></dd>
      <dt className="text-faint">Unité publiée</dt>
      <dd className="text-muted">{s.stored?.sourceUnit || "—"}</dd>
      <dt className="text-faint">Requête exacte</dt>
      <dd className="break-all">{s.stored ? <a className="text-accent hover:underline" href={s.stored.requestUrl} target="_blank" rel="noreferrer">{s.stored.requestUrl}</a> : "—"}</dd>
      <dt className="text-faint">Jeu de données</dt>
      <dd className="break-all">{s.stored?.datasetUrl ? <a className="text-accent hover:underline" href={s.stored.datasetUrl} target="_blank" rel="noreferrer">{s.stored.datasetUrl}</a> : "—"}</dd>
      <dt className="text-faint">Mise à jour par la source</dt>
      <dd className="text-muted">{dt(s.stored?.sourceUpdatedAt)}</dd>
      <dt className="text-faint">Collecte</dt>
      <dd className="text-muted">{dt(s.stored?.retrievedAt)} · connecteur {conn?.label ?? s.stored?.connectorId ?? "—"}</dd>
      {s.stored?.lastError && (
        <>
          <dt className="text-faint">Dernier échec</dt>
          <dd className="text-warning">{dt(s.stored.lastError.at)} — {s.stored.lastError.message}</dd>
        </>
      )}
      {s.spec.note && (
        <>
          <dt className="text-faint">Note</dt>
          <dd className="text-muted">{s.spec.note}</dd>
        </>
      )}
    </dl>
  );
}

export default async function IndicatorPage({ params }: { params: Promise<{ id: string }> }) {
  const v = getIndicatorView((await params).id);
  if (!v) notFound();
  const d = v.def;
  const primary = v.primary;
  const pts = primary?.points ?? [];
  const chartPts = pts.filter((p) => p.period >= "2005");
  const trace = d.derived
    ? await runCalculation(difference, { a: v.components[0]!.points, b: v.components[1]!.points, scale: d.derived.a.scale, aRef: d.derived.a.key, bRef: d.derived.b.key })
    : null;
  const annualOthers = v.others.filter((o) => o.points.length && !o.points[0]!.period.includes("-"));

  return (
    <>
      <p className="mb-3 text-xs text-faint"><Link href="/" className="hover:text-muted">Tableau de bord</Link> / {THEME_LABEL[d.theme]}</p>
      <PageHeader kicker={`Indicateur · ${THEME_LABEL[d.theme]}`} title={d.label}>{d.definition}</PageHeader>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title="Dernière valeur" className="xl:col-span-1">
          {v.latest ? (
            <>
              <p className="num text-4xl font-semibold tracking-tight text-ink">{fmt(v.latest.value, d.decimals)} <span className="text-lg font-normal text-muted">{d.unit}</span></p>
              <p className="mt-2 text-sm text-muted">{fmtPeriod(v.latest.period)} · {STATUS_LABEL[v.latest.status]}</p>
              <div className="mt-3 flex flex-wrap gap-2"><KindBadge kind={v.kind} /></div>
            </>
          ) : (
            <p className="text-warning">Non disponible : la série n'a pas pu être collectée.</p>
          )}
          <dl className="mt-5 space-y-2 text-xs">
            <div><dt className="text-faint">Périmètre</dt><dd className="text-muted">{PERIMETER_LABEL[d.perimeter]}</dd></div>
            <div><dt className="text-faint">Méthodologie</dt><dd className="leading-relaxed text-muted">{d.methodology}</dd></div>
          </dl>
        </Card>
        <Card title="Évolution historique" subtitle={`${primary?.spec.label ?? ""} — depuis ${chartPts[0]?.period ?? "—"}`} className="xl:col-span-2">
          {chartPts.length > 1 ? (
            <LineChart
              title={d.label}
              unit={d.unit}
              decimals={d.decimals}
              zeroBaseline={chartPts.some((p) => p.value < 0)}
              labels={chartPts.map((p) => p.period)}
              series={[
                { name: d.label, values: chartPts.map((p) => p.value), slot: 1 },
                ...annualOthers.map((o, i) => ({ name: o.spec.label, values: chartPts.map((p) => o.points.find((x) => x.period === p.period)?.value ?? null), slot: (i === 0 ? 2 : 3) as 2 | 3, dashed: o.spec.role === "projection" })),
              ]}
            />
          ) : (
            <p className="text-sm text-faint">Historique non disponible.</p>
          )}
        </Card>
      </div>

      {primary && (
        <Card title="Provenance de la série principale" className="mt-6">
          <Provenance s={primary.stored ? primary : v.components[0] ?? primary} />
        </Card>
      )}

      {trace && (
        <Card title="Calcul de la plateforme" subtitle="Cet indicateur n'est pas publié tel quel par une source : il est calculé, de façon reproductible." className="mt-6">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-[170px_1fr]">
            <dt className="text-faint">Calcul</dt><dd className="text-muted">{trace.calcId} v{trace.calcVersion}</dd>
            <dt className="text-faint">Formule</dt><dd className="font-mono text-muted">{trace.formula}</dd>
            <dt className="text-faint">Empreinte des entrées</dt><dd className="break-all font-mono text-faint">{trace.inputHash}</dd>
            <dt className="text-faint">Empreinte du résultat</dt><dd className="break-all font-mono text-faint">{trace.resultHash}</dd>
            <dt className="text-faint">Limites</dt><dd className="text-muted">{trace.limits.join(" ")}</dd>
          </dl>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {v.components.map((c) => (
              <div key={c.spec.key} className="rounded-lg border border-line p-3">
                <p className="mb-2 text-sm text-ink">{c.spec.label}</p>
                <Provenance s={c} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {v.others.length > 0 && (
        <Card title="Séries de contrôle et projections" subtitle="Autres sources ou fréquences pour le même phénomène. Les écarts de définition sont indiqués ; elles ne remplacent pas la série principale." className="mt-6">
          <div className="space-y-5">
            {v.others.map((o) => {
              const last = o.points.at(-1);
              return (
                <div key={o.spec.key} className="border-b border-line/60 pb-4 last:border-0">
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm text-ink">{o.spec.label}</p>
                    <p className="num text-sm text-muted">{last ? `${fmt(last.value, d.decimals)} ${o.spec.unit} · ${fmtPeriod(last.period)}` : "non disponible"} {last && <KindBadge kind={last.kind} />}</p>
                  </div>
                  <Provenance s={o} />
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card title="Données" subtitle={`${pts.length} observations ; les plus récentes en premier.`} className="mt-6">
        <Table
          head={["Période", "Valeur", "Statut publié", "Nature"]}
          rows={[...pts].reverse().slice(0, 40).map((p) => [fmtPeriod(p.period), `${fmt(p.value, d.decimals)} ${d.unit}`, STATUS_LABEL[p.status], <KindBadge key="k" kind={p.kind} />])}
        />
      </Card>

      <Card title="Révisions" subtitle="Valeurs modifiées par la source entre deux collectes : l'ancienne valeur est conservée." className="mt-6">
        {primary?.revisions.length ? (
          <Table head={["Période", "Ancienne valeur", "Nouvelle valeur", "Collecte précédente", "Détectée le"]} rows={primary.revisions.map((r) => [r.period, fmt(r.previousValue, d.decimals), fmt(r.newValue, d.decimals), dt(r.previousRetrievedAt), dt(r.detectedAt)])} />
        ) : (
          <p className="text-sm text-faint">Aucune révision détectée depuis la première collecte.</p>
        )}
      </Card>

      <div className="mt-6">
        <Notice>Les valeurs sont reproduites telles que publiées. Seule la conversion d'unité indiquée dans la méthodologie est appliquée. Pour vérifier une valeur, ouvrez la requête exacte ci-dessus : elle renvoie la réponse brute de la source.</Notice>
      </div>
    </>
  );
}
