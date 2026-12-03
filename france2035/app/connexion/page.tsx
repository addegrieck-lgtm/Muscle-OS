import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { AuthForms } from "./forms";

export const metadata: Metadata = { title: "Connexion" };
export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <>
      <PageHeader kicker="Espaces de travail" title="Connexion">
        Un compte donne accès à votre laboratoire personnel (privé) et aux espaces institutionnels dont vous êtes membre. L'espace citoyen reste accessible sans compte.
      </PageHeader>
      <AuthForms />
    </>
  );
}
