import Link from "next/link";
import { BarList, LineChart } from "@/components/charts";
import { IndicatorGrid } from "@/components/indicator-grid";
import { ProgramWidget } from "@/components/program-widget";
import { Card, KindBadge, Notice, PageHeader } from "@/components/ui";
import { THEME_LABEL } from "@/lib/data/catalog";
import { DOMAINS, MATURITY_LABEL } from "@/lib/data/domains";
import { getPoint } from "@/lib/data/indicators";
import { CONNECTOR_CHECKS, SNAPSHOT, fmtPeriod, latestOf, nationalIndicators } from "@/lib/data/national";
import { sourceShortName } from "@/lib/data/sources";
import { toTile } from "@/lib/data/tiles";
import { fmt } from "@/lib/format";

function dateFr(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" }) : "jamais";
}

export default function Dashboard() {
  const views = nationalIndicators();
  const tiles = views.map((v) => toTile(v));
  const byId = Object.fromEntries(views.map((v) => [v.def.id, v]));
  const themes = [...new Set(views.map((v) => v.def.theme))].map((id) => ({ id, label: THEME_LABEL[id] }));
  const operational = CONNECTOR_CHECKS.results.filter((r) => r.status === "operationnel").length;
  const series = Object.values(SNAPSHOT.series);
  const failed = series.filter((s) => s.lastError);
  const revisions = series.reduce((n, s) => n + s.revisions.length, 0);

  // Données infra-annuelles plus récentes que les séries annuelles (séries de contrôle).
  const recent = [
    { label: "Chômage BIT (trimestriel)", v: latestOf(byId.chomage?.primary ?? undefined), unit: "%", src: "insee" },
    { label: "Chômage harmonisé (mensuel)", v: latestOf(byId.chomage?.others.find((o) => o.spec.key === "chomage.ocde")), unit: "%", src: "ocde" },
    { label: "PIB, variation trimestrielle", v: latestOf(byId.croissance?.others.find((o) => o.spec.key === "croissance.insee-trim")), unit: "%", src: "insee" },
    { label: "Dette publique (trimestrielle)", v: latestOf(byId.dette?.others.find((o) => o.spec.key === "dette.insee-trim")), unit: "% PIB", src: "insee" },
  ];

  const debt = byId.dette!;
  const debtFmi = debt.others.find((o) => o.spec.role === "projection");
  const years = [...new Set([...(debt.primary?.points ?? []), ...(debtFmi?.points ?? [])].map((p) => p.period))].filter((y) => y >= "2010").sort();
  const officialDebt = new Map(debt.primary?.points.map((p) => [p.period, p.value]));
  const fmiProj = new Map(debtFmi?.points.filter((p) => p.kind === "projection").map((p) => [p.period, p.value]));
  const lastOfficial = debt.latest?.period;
  if (lastOfficial && officialDebt.has(lastOfficial)) fmiProj.set(lastOfficial, officialDebt.get(lastOfficial)!);

  const balance = byId["solde-public"]!.primary!.points.filter((p) => p.period >= "2010");
  const cofog = ["protection-sociale", "sante", "enseignement", "defense", "autres"].map((k) => getPoint(`cofog.${k}.2025`));

  return (
    <>
      <PageHeader kicker="Espace citoyen · Tableau de bord national" title="La France en chiffres vérifiés">
        {tiles.length} indicateurs collectés automatiquement auprès de l'INSEE, d'Eurostat, de l'OCDE et du FMI. Chaque valeur affiche sa période, sa nature, son statut de publication, sa source et ses dates ; un clic ouvre la fiche complète.
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Meta label="Dernière collecte" value={dateFr(SNAPSHOT.collectedAt)} />
        <Meta label="Séries collectées" value={`${series.length - failed.length} / ${series.length}`} warn={failed.length > 0} />
        <Meta label="Connecteurs opérationnels" value={`${operational} / ${CONNECTOR_CHECKS.results.length}`} href="/donnees" />
        <Meta label="Révisions détectées" value={String(revisions)} hint="valeurs modifiées par les sources depuis la première collecte" />
      </div>

      <IndicatorGrid tiles={tiles} themes={themes} />

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title="Dernières données infra-annuelles" subtitle="Plus récentes que les séries annuelles ; non comparables directement avec elles." className="xl:col-span-1">
          <ul className="divide-y divide-line/60">
            {recent.map((r) => (
              <li key={r.label} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                <span className="text-muted">{r.label}</span>
                <span className="num text-right text-ink">
                  {r.v ? `${fmt(r.v.value, 1)} ${r.unit}` : "non disponible"}
                  <span className="block text-[10px] text-faint">{r.v ? `${fmtPeriod(r.v.period)} · ${sourceShortName(r.src)}` : ""}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Dette publique : observée et projetée" subtitle={<>Eurostat (notification PDE) jusqu'en {lastOfficial} ; au-delà, projection du FMI (WEO), <KindBadge kind="projection" />.</>} className="xl:col-span-2">
          <LineChart
            title="Dette publique"
            unit="% du PIB"
            labels={years}
            series={[
              { name: "Observée", values: years.map((y) => officialDebt.get(y) ?? null), slot: 1 },
              { name: "Projection FMI", values: years.map((y) => fmiProj.get(y) ?? null), slot: 2, dashed: true },
            ]}
          />
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Solde public" subtitle="Capacité (+) ou besoin (−) de financement des APU, Eurostat. Un solde négatif est un déficit.">
          <LineChart title="Solde public" unit="% du PIB" labels={balance.map((p) => p.period)} series={[{ name: "Solde", values: balance.map((p) => p.value), slot: 2 }]} zeroBaseline />
        </Card>
        <Card title="Dépenses publiques par fonction, 2025" subtitle="INSEE, classification COFOG (saisie vérifiée). « Autres fonctions » est un calcul de la plateforme.">
          <BarList title="Dépenses par fonction" unit="Md€" items={cofog.map((p) => ({ label: p.label + (p.kind === "calcul" ? " (calcul)" : ""), value: p.value!, note: p.methodology }))} />
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title="Mon programme" subtitle="Budget consolidé des réformes construites dans ce navigateur">
          <ProgramWidget />
        </Card>
        <Card title="Alertes de collecte" subtitle="État réel du moteur de sources">
          <ul className="space-y-3 text-sm text-muted">
            {failed.length ? (
              failed.map((s) => (
                <li key={s.key}><span className="text-warning">⚠ </span>{s.key} : {s.lastError!.message} (dernière collecte réussie : {dateFr(s.retrievedAt)}).</li>
              ))
            ) : (
              <li><span className="text-[#53c556]">✓ </span>Toutes les séries du catalogue ont été collectées lors de la dernière exécution.</li>
            )}
            <li><span className="text-[#8fc0f5]">ℹ </span>La collecte s'exécute aujourd'hui à la demande (<code className="text-xs">npm run collect</code>) ; la planification automatique sur Cloudflare est la prochaine étape. <Link href="/donnees" className="text-accent hover:underline">Voir les connecteurs</Link>.</li>
          </ul>
        </Card>
        <Card title="Domaines nationaux" subtitle="Avancement réel de la documentation">
          <ul className="grid grid-cols-1 gap-1.5 text-sm">
            {DOMAINS.map((d) => (
              <li key={d.slug} className="flex items-center justify-between gap-3">
                <Link href={`/domaines/${d.slug}`} className="truncate text-muted hover:text-ink">
                  <span className="num mr-2 text-faint">{d.number}</span>
                  {d.title}
                </Link>
                <span className={`shrink-0 text-[10px] uppercase tracking-wide ${d.maturity === "documente" ? "text-[#53c556]" : d.maturity === "partiel" ? "text-warning" : "text-faint"}`}>{MATURITY_LABEL[d.maturity].split(" —")[0]}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-6">
        <Notice title="Méthode">
          Les valeurs sont celles publiées par les sources, sans retouche ; seules les conversions d'unité (millions → milliards) sont appliquées et documentées. Données officielles en bleu, calculs de la plateforme en vert, projections en orange. Une donnée non collectée est affichée comme « non disponible ». Indicateurs sociaux (pauvreté, inégalités) : à intégrer depuis l'INSEE et la DREES.
        </Notice>
      </div>
    </>
  );
}

function Meta({ label, value, warn, href, hint }: { label: string; value: string; warn?: boolean; href?: string; hint?: string }) {
  const inner = (
    <>
      <p className="text-[10px] uppercase tracking-wide text-faint">{label}</p>
      <p className={`num mt-0.5 text-sm font-medium ${warn ? "text-warning" : "text-ink"}`} title={hint}>{value}</p>
    </>
  );
  return href ? (
    <Link href={href} className="rounded-lg border border-line bg-night-900 px-3 py-2 hover:border-accent/40">{inner}</Link>
  ) : (
    <div className="rounded-lg border border-line bg-night-900 px-3 py-2">{inner}</div>
  );
}
