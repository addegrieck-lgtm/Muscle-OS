import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { GLOSSARY, LESSONS, LEVEL_NAMES } from "@/lib/data/academy";

export const metadata = { title: "Académie FRANCE 2035" };

const CAT = { economie: "Économie", finances: "Finances publiques", juridique: "Droit", administration: "Administration", ia: "IA et numérique" } as const;

export default function Page() {
  return (
    <>
      <PageHeader kicker="Académie FRANCE 2035" title="Comprendre et expliquer, chiffres à l'appui">
        Chaque sujet se lit en six niveaux : {LEVEL_NAMES.join(", ").toLowerCase()}. Chaque chiffre renvoie à sa source.
      </PageHeader>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {LESSONS.map((l) => (
          <Link key={l.slug} href={`/academie/${l.slug}`} className="rounded-xl border border-line bg-night-850 p-5 transition-colors hover:border-accent/40">
            <p className="text-[11px] uppercase tracking-[0.2em] text-brass">Cours</p>
            <h2 className="mt-2 text-lg font-semibold text-ink">{l.title}</h2>
            <p className="mt-1 text-sm text-muted">{l.summary}</p>
            <p className="mt-4 text-xs text-faint">6 niveaux · {l.quiz.length} questions · fiche de révision · débat contradictoire · entraînement oral</p>
          </Link>
        ))}
      </div>
      <Card title="Glossaire" subtitle={`${GLOSSARY.length} définitions économiques, juridiques et administratives`} className="mt-6">
        <dl className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
          {[...GLOSSARY].sort((a, b) => a.term.localeCompare(b.term, "fr")).map((g) => (
            <div key={g.term}>
              <dt className="text-sm font-medium text-ink">
                {g.term} <span className="ml-1 text-[10px] uppercase tracking-wide text-faint">{CAT[g.category]}</span>
              </dt>
              <dd className="mt-0.5 text-sm text-muted">{g.definition}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </>
  );
}
