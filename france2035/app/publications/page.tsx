import type { Metadata } from "next";
import Link from "next/link";
import { Card, Notice, PageHeader } from "@/components/ui";
import { getDb } from "@/lib/core/db";
import { listPublicDocuments } from "@/lib/core/services";

export const metadata: Metadata = { title: "Analyses publiées" };
export const dynamic = "force-dynamic";

export default async function PublicationsPage() {
  const db = await getDb();
  const docs = db ? ((await listPublicDocuments(db)) as { id: string; title: string; published_at: string; workspace_name: string; workspace_kind: string }[]) : [];
  return (
    <>
      <PageHeader kicker="Espace citoyen" title="Analyses publiées">
        Documents rendus publics par leurs auteurs, sur décision explicite. La plateforme ne les vérifie pas : leur contenu engage leurs auteurs. Les chiffres de référence restent ceux du tableau de bord, sourcés.
      </PageHeader>
      {!db ? (
        <Notice tone="warning">Base de données non configurée sur cette instance : aucune publication disponible.</Notice>
      ) : docs.length ? (
        <Card>
          <ul className="divide-y divide-line/60">
            {docs.map((d) => (
              <li key={d.id} className="py-3">
                <Link href={`/publications/${d.id}`} className="text-sm text-ink hover:underline">{d.title}</Link>
                <p className="text-xs text-faint">{d.workspace_kind === "institution" ? d.workspace_name : "Auteur individuel"} · publié le {new Date(d.published_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}</p>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <Notice>Aucune analyse publiée pour l'instant.</Notice>
      )}
    </>
  );
}
