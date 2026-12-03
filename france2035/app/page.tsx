import Link from "next/link";
import { BarList, LineChart } from "@/components/charts";
import { ProgramWidget } from "@/components/program-widget";
import { Card, Notice, PageHeader, StatTile } from "@/components/ui";
import { DOMAINS, MATURITY_LABEL } from "@/lib/data/domains";
import { DATA_POINTS, LAST_UPDATE, getPoint, series } from "@/lib/data/indicators";
import { fmtDate } from "@/lib/format";

export default function Dashboard() {
  const debt = series("apu.dette.serie.");
  const deficit = series("apu.deficit.serie.");
  const cofog = ["protection-sociale", "sante", "enseignement", "defense", "autres"].map((k) => getPoint(`cofog.${k}.2025`));
  const balances = ["etat", "asso", "apul"].map((k) => getPoint(`${k}.solde.2025`));
  const missing = DATA_POINTS.filter((d) => d.value === null);

  return (
    <>
      <PageHeader kicker="Tableau de bord national" title="La France en chiffres vérifiés">
        Indicateurs clés des finances publiques et de l'économie. Chaque valeur affiche sa période, son unité, sa nature et sa source ; un clic ouvre la publication d'origine. Dernière actualisation du jeu de données : {fmtDate(LAST_UPDATE)}.
      </PageHeader>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile p={getPoint("apu.dette.2025.pib")} label="Dette publique" href="/domaines/finances-publiques" />
        <StatTile p={getPoint("apu.deficit.2025.pib")} label="Déficit public" href="/domaines/finances-publiques" />
        <StatTile p={getPoint("apu.depenses.2025.pib")} label="Dépenses publiques" href="/domaines/finances-publiques" />
        <StatTile p={getPoint("apu.recettes.2025.pib")} label="Recettes publiques" href="/domaines/finances-publiques" />
        <StatTile p={getPoint("apu.interets.2025")} label="Charges d'intérêts" />
        <StatTile p={getPoint("eco.croissance.2025")} label="Croissance du PIB (volume)" />
        <StatTile p={getPoint("eco.inflation.2025")} label="Inflation" />
        <StatTile p={getPoint("eco.chomage.2025t4")} label="Chômage (BIT)" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Dette publique au sens de Maastricht" subtitle="Fin d'année, ensemble des administrations publiques — INSEE, comptes nationaux base 2020">
          <LineChart title="Dette publique" unit="% du PIB" labels={debt.map((d) => d.year)} series={[{ name: "Dette", values: debt.map((d) => d.point.value) }]} />
        </Card>
        <Card title="Déficit public" subtitle="Besoin de financement des APU — INSEE. Les années 2020 et 2021 ne sont pas encore saisies (valeurs non vérifiées) : la courbe est interrompue plutôt qu'interpolée.">
          <LineChart title="Déficit public" unit="% du PIB" labels={deficit.map((d) => d.year)} series={[{ name: "Déficit", values: deficit.map((d) => d.point.value), slot: 2 }]} zeroBaseline />
        </Card>
        <Card title="Dépenses publiques par fonction, 2025" subtitle="INSEE, classification COFOG. « Autres fonctions » est un calcul de la plateforme (total moins les quatre postes).">
          <BarList title="Dépenses par fonction" unit="Md€" items={cofog.map((p) => ({ label: p.label + (p.kind === "calcul" ? " (calcul)" : ""), value: p.value!, note: p.methodology }))} />
        </Card>
        <Card title="Solde par sous-secteur, 2025" subtitle="Ne pas additionner avec d'autres périmètres : chaque sous-secteur a ses règles budgétaires.">
          <BarList title="Capacité (+) ou besoin (−) de financement" unit="Md€" items={balances.map((p) => ({ label: p.label, value: p.value!, note: p.notes }))} />
          <p className="mt-4 text-[11px] text-faint">Le total des APU ({getPoint("apu.deficit.2025.md").value} Md€ de déficit) inclut aussi les organismes divers d'administration centrale.</p>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title="Mon programme" subtitle="Budget consolidé des réformes que vous avez construites" className="xl:col-span-1">
          <ProgramWidget />
        </Card>
        <Card title="Alertes documentaires" subtitle="État réel de la veille" className="xl:col-span-1">
          <ul className="space-y-3 text-sm text-muted">
            <li>
              <span className="text-warning">⚠ </span>
              {missing.length} valeur(s) non saisie(s) faute de vérification : {missing.map((m) => m.period).join(", ")} ({missing[0]?.label}).
            </li>
            <li>
              <span className="text-warning">⚠ </span>
              Chômage : les trimestres 2026 publiés depuis la saisie ne sont pas encore intégrés.
            </li>
            <li>
              <span className="text-[#8fc0f5]">ℹ </span>
              La collecte automatique (INSEE, Eurostat) et les alertes de publication ne sont pas encore actives : <Link href="/intelligence" className="text-accent hover:underline">voir l'état des sources</Link>.
            </li>
          </ul>
        </Card>
        <Card title="Domaines nationaux" subtitle="Avancement réel de la documentation" className="xl:col-span-1">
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
          Données officielles en bleu, calculs de la plateforme en vert, hypothèses en laiton. Aucune estimation n'est présentée comme un chiffre officiel, et toute valeur non vérifiée est laissée vide. Indicateurs sociaux (pauvreté, inégalités) : à intégrer depuis l'INSEE et la DREES.
        </Notice>
      </div>
    </>
  );
}
