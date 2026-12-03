import { PageHeader } from "@/components/ui";
import { aiConfig } from "@/lib/ai-config";
import { AssistantUI } from "./ui";

export const metadata = { title: "Assistant documentaire" };
export const dynamic = "force-dynamic";

export default function Page() {
  const cfg = aiConfig();
  return (
    <>
      <PageHeader kicker="Assistant IA central" title="Interroger la plateforme">
        L'assistant ne répond qu'à partir du corpus vérifié de la plateforme et cite chaque passage. Sans fournisseur IA configuré, il fonctionne en mode local (recherche documentaire, sans génération de texte). {cfg ? `Fournisseur configuré : modèle « ${cfg.model} ».` : "Aucun fournisseur IA configuré : mode local."}
      </PageHeader>
      <AssistantUI hasModel={!!cfg} />
    </>
  );
}
