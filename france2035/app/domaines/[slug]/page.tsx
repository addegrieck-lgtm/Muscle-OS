import Link from "next/link";
import { notFound } from "next/navigation";
import { LineChart } from "@/components/charts";
import { RichText } from "@/components/rich-text";
import { Badge, Card, DataSheet, Notice, PageHeader, StatTile, Table } from "@/components/ui";
import { DOMAINS, MATURITY_LABEL, getDomain } from "@/lib/data/domains";
import { getPoint, series } from "@/lib/data/indicators";
import { LEGAL_REFS } from "@/lib/data/legal";
import { getSource } from "@/lib/data/sources";
import { PROBLEM_STUDIES } from "@/lib/data/studies";
import { BASE_2025, debtStabilizingPrimaryBalance } from "@/lib/engines/budget";
import { KIND_LABEL, PERIMETER_LABEL, fmt, fmtPoint } from "@/lib/format";

export function generateStaticParams() {
  return DOMAINS.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: getDomain(slug)?.title ?? "Domaine" };
}

export default async function DomainPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = getDomain(slug);
  if (!d) notFound();
  const points = d.dataPoints.map(getPoint);
  const studies = PROBLEM_STUDIES.filter((s) => s.domain === d.slug);
  const isFinance = d.slug === "finances-publiques";

  return (
    <>
      <PageHeader kicker={`Domaine ${d.number}`} title={d.title}>
        <span className="mr-2">
          <Badge tone={d.maturity === "documente" ? "good" : d.maturity === "partiel" ? "warning" : "neutral"}>{MATURITY_LABEL[d.maturity]}</Badge>
        </span>
        Thèmes couverts : {d.topics.join(", ")}.
      </PageHeader>

      {points.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {points.slice(0, 8).map((p) => (
            <StatTile key={p.id} p={p} />
          ))}
        </div>
      )}

      {isFinance && <FinanceSections />}

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="1. Diagnostic" subtitle="Analyses structurées en 14 points (moteur d'analyse des problèmes)">
          {studies.length ? (
            <ul className="space-y-2 text-sm">
              {studies.map((s) => (
                <li key={s.id}>
                  <Link href={`/diagnostic#${s.id}`} className="text-accent hover:underline">{s.title}</Link>
                  <span className="text-faint"> — {s.sections.filter((x) => x.nature !== "a-documenter").length}/14 rubriques documentées</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Aucune analyse documentée pour ce domaine. Questions structurantes à instruire :</p>
          )}
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
            {d.questions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </Card>
        <Card title="2. Statistiques à collecter" subtitle="Indicateurs prioritaires — aucune valeur n'est affichée avant collecte depuis la source">
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
            {d.indicatorsToCollect.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-faint">
            Sources cibles :{" "}
            {d.sources.map((s, i) => {
              const src = getSource(s);
              return (
                <span key={s}>
                  {i > 0 && ", "}
                  <a href={src?.url} target="_blank" rel="noreferrer" className="underline decoration-line hover:text-muted">{src?.organisation ?? s}</a>
                </span>
              );
            })}
            .
          </p>
        </Card>
        <Card title="3. Réformes possibles" subtitle="Comparateur multicritère et constructeur de programme">
          <p className="text-sm leading-relaxed text-muted">
            Les options de politique publique sont étudiées dans le <Link href="/comparateur" className="text-accent hover:underline">comparateur</Link>, puis chiffrées mesure par mesure dans le <Link href="/programme" className="text-accent hover:underline">constructeur de programme</Link>, qui vérifie les doubles comptages et alimente le <Link href="/simulateur" className="text-accent hover:underline">simulateur</Link>.
          </p>
        </Card>
        <Card title="4. Cadre juridique" subtitle="Références à confirmer sur Légifrance / EUR-Lex (API non branchée)">
          <LegalList topic={isFinance ? "finances" : d.slug === "immigration-integration" ? "immigration" : "reforme"} />
          {d.slug === "immigration-integration" && (
            <p className="mt-3 text-sm">
              <Link href="/diagnostic#oqtf" className="text-accent hover:underline">Étude pilote : exécution des OQTF →</Link>
            </p>
          )}
        </Card>
      </div>

      {points.length > 0 && (
        <Card title="Fiches des données" subtitle="Tous les champs du modèle : valeur, unité, source, URL, dates, période, méthodologie, périmètre, fiabilité" className="mt-6">
          <div className="space-y-6">
            {points.map((p) => (
              <details key={p.id} className="group rounded-lg border border-line/70 bg-night-900/40 p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm">
                  <span className="text-ink">{p.label} — {p.period}</span>
                  <span className="num text-muted">{fmtPoint(p)}</span>
                </summary>
                <div className="mt-4">
                  <DataSheet p={p} />
                </div>
              </details>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}

function LegalList({ topic }: { topic: string }) {
  const refs = LEGAL_REFS.filter((r) => r.topics.includes(topic));
  return (
    <ul className="space-y-2 text-sm">
      {refs.map((r) => (
        <li key={r.id}>
          <p className="text-ink">{r.title}</p>
          <p className="text-xs text-muted">{r.summary}</p>
        </li>
      ))}
    </ul>
  );
}

function FinanceSections() {
  const debt = series("apu.dette.serie.");
  const nominalGrowth = (1.01 * 1.018 - 1) * 100;
  const sStar = debtStabilizingPrimaryBalance(getPoint("apu.dette.2025.pib").value!, BASE_2025.apparentRate, nominalGrowth);
  const sNow = (BASE_2025.primaryBalance / BASE_2025.gdp) * 100;
  const subsectors = ["etat", "asso", "apul"].map((k) => getPoint(`${k}.solde.2025`));
  return (
    <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
      <Card title="Évolution de la dette" subtitle="INSEE, fin d'année, base 2020" className="xl:col-span-2">
        <LineChart title="Dette publique" unit="% du PIB" labels={debt.map((x) => x.year)} series={[{ name: "Dette brute", values: debt.map((x) => x.point.value) }]} />
      </Card>
      <Card title="Étude financière : dynamique de la dette" subtitle="Calculs de la plateforme, hypothèses explicites">
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-xs text-faint">Solde primaire 2025 (calcul)</dt>
            <dd className="num text-lg text-ink">{fmt(sNow)} % du PIB</dd>
          </div>
          <div>
            <dt className="text-xs text-faint">Solde primaire stabilisant la dette (hypothèse : croissance réelle 1,0 %, inflation 1,8 %, taux apparent {fmt(BASE_2025.apparentRate, 2)} %)</dt>
            <dd className="num text-lg text-ink">{fmt(sStar)} % du PIB</dd>
          </div>
          <div>
            <dt className="text-xs text-faint">Écart à combler pour stabiliser le ratio (ordre de grandeur)</dt>
            <dd className="num text-lg text-warning">{fmt(sStar - sNow)} point(s) de PIB ≈ {fmt(((sStar - sNow) / 100) * BASE_2025.gdp, 0)} Md€</dd>
          </div>
        </dl>
        <p className="mt-3 text-[11px] leading-relaxed text-faint">
          Formule : s* = d × (r − γ) / (1 + γ). Le taux apparent remontera au fil des refinancements, ce qui relèvera s* : voir le <Link href="/simulateur" className="text-accent hover:underline">simulateur</Link>.
        </p>
      </Card>
      <Card title="Périmètres budgétaires" subtitle="Ne jamais additionner des montants de périmètres différents" className="xl:col-span-2">
        <Table
          head={["Sous-secteur", "Solde 2025", "Nature", "Remarque"]}
          rows={subsectors.map((p) => [PERIMETER_LABEL[p.perimeter], `${fmt(p.value)} Md€`, KIND_LABEL[p.kind], p.notes?.split(". ").slice(1, 2).join("") ?? ""])}
        />
        <p className="mt-3 text-xs text-faint">Budget de l'État (comptabilité budgétaire, LOLF) et compte de l'État en comptabilité nationale diffèrent : la plateforme n'utilise ici que la comptabilité nationale.</p>
      </Card>
      <Card title="Objectifs mesurables" subtitle="Références juridiques et indicateurs de suivi">
        <ul className="space-y-2 text-sm text-muted">
          <li>Valeurs de référence européennes : déficit 3 % du PIB, dette 60 % du PIB (cadre de gouvernance budgétaire de l'UE).</li>
          <li>Indicateurs de suivi proposés : solde public, solde primaire, ratio de dette, charge d'intérêts, taux apparent.</li>
          <li>Les cibles chiffrées relèvent d'un choix politique : elles se définissent dans le constructeur de programme.</li>
        </ul>
      </Card>
      <div className="xl:col-span-3">
        <Notice title="À compléter dans ce domaine">
          <RichText text="Recettes fiscales par impôt, dépenses fiscales (niches), fraude détectée et recouvrée, fiscalité des ménages et des entreprises : structures prêtes, données non encore collectées. Taux de prélèvements obligatoires disponible : {{apu.po.2025}}." />
        </Notice>
      </div>
    </div>
  );
}
