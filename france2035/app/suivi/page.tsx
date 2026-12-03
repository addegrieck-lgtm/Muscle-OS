import { PageHeader } from "@/components/ui";
import { Tracking } from "./tracking";

export const metadata = { title: "Suivi des résultats" };

export default function Page() {
  return (
    <>
      <PageHeader kicker="Moteur 7 — Suivi et évaluation" title="Comparer les objectifs aux résultats mesurés">
        Pour chaque réforme du programme, enregistrez les valeurs observées (avec leur source) et comparez-les aux objectifs. Les résultats mesurés ne sont jamais mélangés avec les projections. Une réforme dont les résultats sont insuffisants peut être révisée sous forme de variante.
      </PageHeader>
      <Tracking />
    </>
  );
}
