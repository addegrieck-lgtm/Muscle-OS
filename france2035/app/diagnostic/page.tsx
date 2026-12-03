import { RichText } from "@/components/rich-text";
import { Badge, Card, Notice, PageHeader } from "@/components/ui";
import { LEGAL_REFS } from "@/lib/data/legal";
import { OQTF_STUDY, PROBLEM_STUDIES } from "@/lib/data/studies";

export const metadata = { title: "Diagnostic de la France" };

const NATURE = {
  constat: { label: "Constat sourcé", tone: "accent" as const },
  interpretation: { label: "Interprétation", tone: "warning" as const },
  "a-documenter": { label: "À documenter", tone: "neutral" as const },
};

export default function DiagnosticPage() {
  return (
    <>
      <PageHeader kicker="Diagnostic de la France" title="Analyse structurée des problèmes">
        Chaque problème est étudié selon une grille fixe de quatorze rubriques. Les constats sourcés sont distingués des interprétations ; une rubrique non documentée reste vide plutôt que d'être remplie par une affirmation non vérifiée.
      </PageHeader>

      <Notice tone="warning" title="Corrélation n'est pas causalité">
        Deux phénomènes qui évoluent en même temps ne prouvent pas qu'une politique soit responsable de l'autre. Une causalité n'est retenue que si elle s'appuie sur une décomposition comptable, une évaluation contrefactuelle ou un consensus documenté ; sinon, elle est présentée comme une interprétation.
      </Notice>

      {PROBLEM_STUDIES.map((s) => (
        <Card key={s.id} title={s.title} subtitle={`${s.sections.filter((x) => x.nature !== "a-documenter").length} rubriques documentées sur 14`} className="mt-6">
          <div id={s.id} className="scroll-mt-24" />
          <ol className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {s.sections.map((sec, i) => (
              <li key={sec.key} className="rounded-lg border border-line/70 bg-night-900/40 p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-medium text-ink">
                    <span className="num mr-2 text-faint">{String(i + 1).padStart(2, "0")}</span>
                    {sec.title}
                  </h3>
                  <Badge tone={NATURE[sec.nature].tone}>{NATURE[sec.nature].label}</Badge>
                </div>
                <p className="text-sm leading-relaxed text-muted">{sec.content ? <RichText text={sec.content} /> : <span className="italic text-faint">Rubrique non documentée : sources à analyser.</span>}</p>
              </li>
            ))}
          </ol>
        </Card>
      ))}

      <section id="oqtf" className="mt-10 scroll-mt-24">
        <PageHeader kicker="Étude pilote — Immigration" title="Exécution des obligations de quitter le territoire français">
          {OQTF_STUDY.intro}
        </PageHeader>
        <Notice tone="critical" title="Ligne rouge juridique">
          {OQTF_STUDY.redLine}
        </Notice>
        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Card title="Indicateurs à collecter" subtitle="Aucune valeur affichée avant collecte depuis une source officielle">
            <ul className="space-y-2 text-sm">
              {OQTF_STUDY.indicators.map((i) => (
                <li key={i.name} className="flex flex-col border-b border-line/50 pb-2 sm:flex-row sm:justify-between sm:gap-4">
                  <span className="text-ink">{i.name}</span>
                  <span className="text-xs text-faint sm:text-right">{i.source} — <span className="text-warning">{i.status}</span></span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-muted">{OQTF_STUDY.measurementWarning}</p>
          </Card>
          <Card title="Garanties juridiques impératives" subtitle="Contraintes intégrées à toute piste étudiée">
            <ul className="space-y-3 text-sm">
              {OQTF_STUDY.constraints.map((c) => {
                const ref = LEGAL_REFS.find((r) => r.id === c.id);
                return (
                  <li key={c.id}>
                    <p className="text-ink">{c.label}</p>
                    <p className="text-xs text-faint">{ref?.title}</p>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {OQTF_STUDY.axes.map((a) => (
            <Card key={a.title} title={a.title} subtitle={a.description}>
              <p className="text-xs uppercase tracking-wide text-faint">Leviers</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">
                {a.levers.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
              <p className="mt-3 text-xs uppercase tracking-wide text-faint">Garanties</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">
                {a.safeguards.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </section>
    </>
  );
}
