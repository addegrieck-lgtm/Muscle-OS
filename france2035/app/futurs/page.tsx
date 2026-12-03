import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { FuturesLab } from "./lab";

export const metadata: Metadata = { title: "Futurs possibles" };

export default function FuturesPage() {
  return (
    <>
      <PageHeader kicker="Laboratoire · Moteur 9" title="Laboratoire des futurs possibles">
        Combinez plusieurs réformes en un scénario national. Le moteur applique les interactions que vous déclarez, consolide les mesures, détecte doubles comptages et contradictions, puis projette dette et solde à 1, 3, 5 et 10 ans. Tous les montants sont vos hypothèses : le moteur n'invente aucun chiffre.
      </PageHeader>
      <FuturesLab />
    </>
  );
}
