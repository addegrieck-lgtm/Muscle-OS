import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, Notice, PageHeader } from "@/components/ui";
import { ROLE_LABEL } from "@/lib/core/permissions";
import { listWorkspaces } from "@/lib/core/services";
import { currentSession } from "@/lib/core/session";
import { CreateInstitution } from "./create";

export const metadata: Metadata = { title: "Espaces institutionnels" };
export const dynamic = "force-dynamic";

export default async function InstitutionsPage() {
  const { db, user } = await currentSession();
  const spaces = db && user ? (await listWorkspaces(db, user.id)).filter((w) => w.kind === "institution") : [];
  return (
    <>
      <PageHeader kicker="Espaces de travail" title="Espaces institutionnels">
        Pour les collectivités, administrations, équipes de recherche et organismes : espaces séparés, projets collaboratifs, droits d'accès par rôle, documents confidentiels, simulations enregistrées et journal de toutes les interventions.
      </PageHeader>
      {!db ? (
        <Notice tone="warning" title="Base de données non configurée">Les espaces institutionnels nécessitent Cloudflare D1 (voir docs/HOSTING.md).</Notice>
      ) : !user ? (
        <Notice title="Connexion requise"><Link href="/connexion?suite=/institutions" className="text-accent hover:underline">Connectez-vous</Link> pour créer ou rejoindre un espace institutionnel.</Notice>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_360px]">
          <Card title="Mes espaces">
            {spaces.length ? (
              <ul className="divide-y divide-line/60">
                {spaces.map((w) => (
                  <li key={w.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div><Link href={`/espace/${w.id}`} className="text-sm text-ink hover:underline">{w.name}</Link><p className="text-xs text-faint">{w.description || "—"}</p></div>
                    <Badge tone="accent">{ROLE_LABEL[w.role]}</Badge>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-faint">Vous n'êtes membre d'aucun espace institutionnel.</p>}
          </Card>
          <Card title="Créer un espace"><CreateInstitution /></Card>
        </div>
      )}
      <div className="mt-6">
        <Notice tone="warning" title="Ce que la plateforme ne fait pas">
          Aucune connexion aux systèmes d'information des administrations n'existe : les données d'un espace sont celles que ses membres y déposent. L'espace n'est pas homologué pour des données classifiées ou des données de santé ; ne pas y déposer de données personnelles de tiers sans base légale.
        </Notice>
      </div>
    </>
  );
}
