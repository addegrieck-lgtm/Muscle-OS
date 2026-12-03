import { RichText } from "@/components/rich-text";
import { Card, PageHeader } from "@/components/ui";
import { COMPARISON_PROBLEMS } from "@/lib/data/studies";
import { Comparator } from "./comparator";

export const metadata = { title: "Comparateur de réformes" };

export default function Page() {
  const problem = COMPARISON_PROBLEMS[0]!;
  return (
    <>
      <PageHeader kicker="Comparateur de politiques publiques" title={problem.title}>
        <RichText text={problem.context} />
      </PageHeader>
      <Card title="Fiches des options" subtitle="Description qualitative ; « à documenter » signale l'absence d'évaluation sourcée intégrée">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-line text-left text-faint">
                <th className="sticky left-0 bg-night-850 px-2 py-2 font-medium">Rubrique</th>
                {problem.options.map((o) => (
                  <th key={o.id} className="px-2 py-2 font-medium text-ink">{o.title}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["objectives", "Objectifs"],
                  ["howItWorks", "Fonctionnement"],
                  ["costAndFinancing", "Coût et financement"],
                  ["observedResults", "Résultats observés"],
                  ["expectedResults", "Résultats attendus"],
                  ["limits", "Limites"],
                  ["risks", "Risques"],
                  ["legal", "Faisabilité juridique"],
                  ["administrative", "Faisabilité administrative"],
                  ["delay", "Délais"],
                  ["foreign", "Expériences étrangères"],
                ] as const
              ).map(([k, label]) => (
                <tr key={k} className="border-b border-line/50 align-top">
                  <th scope="row" className="sticky left-0 bg-night-850 px-2 py-2 text-left font-medium text-faint">{label}</th>
                  {problem.options.map((o) => (
                    <td key={o.id} className={`px-2 py-2 ${o[k].startsWith("À documenter") ? "italic text-faint" : "text-muted"}`}>
                      <RichText text={o[k]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11px] text-faint">Les comparaisons internationales devront tenir compte des différences démographiques, économiques, institutionnelles et sociales (périmètre public/privé, structure par âge, organisation territoriale).</p>
      </Card>
      <div className="mt-6">
        <Comparator options={problem.options.map((o) => ({ id: o.id, title: o.title }))} />
      </div>
    </>
  );
}
