import Link from "next/link";
import { Badge, PageHeader } from "@/components/ui";
import { DOMAINS, MATURITY_LABEL } from "@/lib/data/domains";

export const metadata = { title: "Domaines nationaux" };

export default function DomainsPage() {
  return (
    <>
      <PageHeader kicker="Domaines nationaux" title="Douze domaines, une même méthode">
        Chaque domaine comporte un diagnostic, des statistiques sourcées, une analyse des causes, des réformes possibles, une étude financière, une étude juridique et des objectifs mesurables. L'avancement affiché est réel : un domaine non documenté le dit.
      </PageHeader>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {DOMAINS.map((d) => (
          <Link key={d.slug} href={`/domaines/${d.slug}`} className="group rounded-xl border border-line bg-night-850 p-5 transition-colors hover:border-accent/40">
            <div className="flex items-start justify-between gap-3">
              <span className="num text-sm text-brass">{d.number}</span>
              <Badge tone={d.maturity === "documente" ? "good" : d.maturity === "partiel" ? "warning" : "neutral"}>{MATURITY_LABEL[d.maturity].split(" —")[0]}</Badge>
            </div>
            <h2 className="mt-3 text-lg font-semibold text-ink group-hover:text-white">{d.title}</h2>
            <p className="mt-1 text-sm text-muted">{d.short}</p>
            <p className="mt-4 text-xs text-faint">
              {d.topics.length} thèmes · {d.dataPoints.length} donnée(s) intégrée(s) · {d.indicatorsToCollect.length} indicateurs à collecter
            </p>
          </Link>
        ))}
      </div>
    </>
  );
}
