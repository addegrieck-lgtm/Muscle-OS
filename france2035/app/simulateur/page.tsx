import { PageHeader } from "@/components/ui";
import { Simulator } from "./simulator";

export const metadata = { title: "Simulateur économique et budgétaire" };

export default function Page() {
  return (
    <>
      <PageHeader kicker="Simulateur économique et budgétaire" title="Trajectoire des finances publiques 2026–2035">
        Projection de l'ensemble des administrations publiques à partir des comptes 2025 de l'INSEE. Toutes les hypothèses sont modifiables ; les mesures de votre programme sont intégrées après taux de réalisation. Les résultats sont des ordres de grandeur conditionnels, pas des prévisions.
      </PageHeader>
      <Simulator />
    </>
  );
}
