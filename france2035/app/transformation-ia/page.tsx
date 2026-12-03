import { Badge, Card, Notice, PageHeader, Table } from "@/components/ui";
import { LEGAL_REFS } from "@/lib/data/legal";
import { ADMINISTRATIONS, PILOT_STUDIES, TECHNOLOGIES } from "@/lib/data/state-ai";
import { TASK_CATEGORIES } from "@/lib/engines/workforce";
import { AdminReformBuilder, WorkforceLab } from "./lab";

export const metadata = { title: "Transformation de l'État par l'IA" };

const SECTIONS = [
  ["cartographie", "Cartographie"],
  ["taches", "Tâches"],
  ["technologies", "Technologies"],
  ["simulateur", "Simulateur d'effectifs"],
  ["etudes", "Études pilotes"],
  ["juridique", "Cadre juridique"],
  ["productivite", "Productivité"],
  ["constructeur", "Réforme administrative"],
] as const;

export default function Page() {
  return (
    <>
      <PageHeader kicker="Moteur 8 — Transformation de l'État" title="Repenser les administrations avec l'IA et l'automatisation">
        Étudier les organisations, les métiers, les processus et les effectifs — pas seulement installer des assistants. Principe directeur : la capacité de travail libérée n'est pas une économie budgétaire ; l'automatisation d'une tâche n'est pas la suppression d'un poste.
      </PageHeader>
      <nav aria-label="Sections" className="no-print sticky top-0 z-20 -mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-line bg-night-950/95 px-4 py-2 backdrop-blur md:-mx-8 md:px-8 lg:top-0">
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="shrink-0 rounded-md px-3 py-1.5 text-xs text-muted hover:bg-night-850 hover:text-ink">{label}</a>
        ))}
      </nav>

      <section id="cartographie" className="scroll-mt-20">
        <Card title="11.1 Cartographie des administrations" subtitle="Effectifs, coûts et volumes : non saisis tant qu'ils ne sont pas collectés depuis une publication officielle">
          <Table
            head={["Organisation", "Missions principales", "Effectifs (ETP)", "Masse salariale", "Dossiers / an", "Sources à exploiter"]}
            rows={ADMINISTRATIONS.map((a) => [
              <span key="n" className="text-ink">{a.name}</span>,
              a.missions.join(", "),
              a.headcount ?? <span key="h" className="text-faint">non collecté</span>,
              a.payroll ?? <span key="p" className="text-faint">non collecté</span>,
              a.annualCases ?? <span key="c" className="text-faint">non collecté</span>,
              <span key="s" className="text-xs">{a.dataSources.join(" ; ")}</span>,
            ])}
          />
        </Card>
      </section>

      <section id="taches" className="mt-6 scroll-mt-20">
        <Card title="11.2 Analyse des métiers et des tâches" subtitle="Chaque métier est décomposé en tâches élémentaires classées en quatre catégories">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {(Object.keys(TASK_CATEGORIES) as (keyof typeof TASK_CATEGORIES)[]).map((k) => (
              <div key={k} className="rounded-lg border border-line/70 bg-night-900/40 p-4">
                <p className="num text-2xl font-semibold text-brass">{k}</p>
                <p className="mt-1 text-sm font-medium text-ink">{TASK_CATEGORIES[k].label}</p>
                <p className="mt-1 text-xs text-muted">{TASK_CATEGORIES[k].description}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-faint">Critères par tâche : temps moyen, fréquence, volume annuel, complexité, répétitivité, niveau de risque, besoin d'intervention humaine, potentiel d'automatisation. Ces mesures doivent provenir d'observations de terrain (chronométrages, données de gestion), non d'hypothèses génériques.</p>
        </Card>
      </section>

      <section id="technologies" className="mt-6 scroll-mt-20">
        <h2 className="mb-3 text-lg font-semibold text-ink">11.3 Catalogue technologique</h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {TECHNOLOGIES.map((t) => (
            <Card key={t.id} title={t.name} subtitle={t.howItWorks}>
              <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-[130px_1fr]">
                {(
                  [
                    ["Usages", t.uses.join(" ; ")],
                    ["Fiabilité", t.reliability],
                    ["Risques", t.risks.join(" ; ")],
                    ["Infrastructure", t.infrastructure],
                    ["Maintenance", t.maintenance],
                    ["Dépendances", t.dependencies],
                    ["Hébergement souverain", t.sovereignHosting],
                    ["Open source", t.openSource.join(", ")],
                    ["Déterminants du coût", t.costDrivers.join(" ; ") + " (coûts à documenter par projet)"],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-faint">{k}</dt>
                    <dd className="text-muted">{v}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          ))}
        </div>
      </section>

      <section id="simulateur" className="mt-6 scroll-mt-20">
        <WorkforceLab />
      </section>

      <section id="etudes" className="mt-6 scroll-mt-20">
        <h2 className="mb-3 text-lg font-semibold text-ink">11.6 Études pilotes</h2>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {PILOT_STUDIES.map((s) => (
            <Card key={s.id} title={s.title}>
              <ul className="space-y-2">
                {s.processes.map((p) => (
                  <li key={p.name} className="flex gap-3 text-sm">
                    <span className={`num mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] font-semibold ${p.category === "D" ? "bg-night-700 text-muted" : "bg-accent-soft text-[#8fc0f5]"}`}>{p.category}</span>
                    <span>
                      <span className="text-ink">{p.name}</span>
                      <span className="block text-xs text-faint">{p.rationale}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted"><span className="text-faint">Limites : </span>{s.limits.join(" ; ")}</p>
              <p className="mt-1 text-xs text-muted"><span className="text-faint">Données à collecter pour chiffrer : </span>{s.dataNeeded.join(" ; ")}</p>
            </Card>
          ))}
        </div>
      </section>

      <section id="juridique" className="mt-6 scroll-mt-20">
        <Card title="11.7 Cadre juridique et éthique" subtitle="Références à confirmer sur Légifrance / EUR-Lex">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ul className="space-y-3 text-sm">
              {LEGAL_REFS.filter((r) => r.topics.includes("ia")).map((r) => (
                <li key={r.id}>
                  <p className="text-ink">{r.title}</p>
                  <p className="text-xs text-muted">{r.summary}</p>
                </li>
              ))}
            </ul>
            <div className="space-y-3">
              <Notice tone="critical" title="Décisions individuelles">
                Aucune décision individuelle affectant les droits d'un usager n'est automatisée sans vérification préalable de sa base légale, des garanties applicables (information, explication, recours, intervention humaine) et de la classification du système au regard du règlement européen sur l'IA.
              </Notice>
              <Notice title="Contrôles humains significatifs">
                Les tâches de catégorie B exigent une validation réelle, par un agent disposant du temps et de l'information nécessaires — et non une approbation de pure forme. Ce temps de contrôle est intégré au simulateur via le taux d'automatisation de la catégorie B.
              </Notice>
              <p className="text-xs text-faint">Autres exigences : secret professionnel, protection des données sensibles (santé, données fiscales), cybersécurité, responsabilité administrative, obligations de transparence des algorithmes publics, dialogue social.</p>
            </div>
          </div>
        </Card>
      </section>

      <section id="productivite" className="mt-6 scroll-mt-20">
        <Card title="11.8 Tableau de bord national de productivité" subtitle="Indicateurs suivis — aucune valeur affichée avant collecte">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {["Dépenses administratives", "Effectifs par administration", "Coût moyen par dossier", "Délais de traitement", "Part des tâches automatisables", "Gains de productivité mesurés", "Coût des solutions IA", "Économies réellement réalisées", "Agents redéployés", "Postes non remplacés", "Qualité de service", "Taux de recours"].map((k) => (
              <div key={k} className="rounded-lg border border-line/70 bg-night-900/40 p-3">
                <p className="text-[11px] text-muted">{k}</p>
                <p className="mt-2 text-sm text-faint">non collecté</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-faint">
            <Badge>À brancher</Badge> Sources prévues : rapports annuels de performance, bilans sociaux, rapports d'activité des organismes, baromètres de qualité des services publics.
          </p>
        </Card>
      </section>

      <section id="constructeur" className="mt-6 scroll-mt-20">
        <AdminReformBuilder />
      </section>
    </>
  );
}
