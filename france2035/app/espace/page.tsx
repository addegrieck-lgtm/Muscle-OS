import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, Card, Notice, PageHeader } from "@/components/ui";
import { ROLE_LABEL } from "@/lib/core/permissions";
import { listNotifications, listWorkspaces } from "@/lib/core/services";
import { currentSession } from "@/lib/core/session";
import { AccountActions } from "./account";

export const metadata: Metadata = { title: "Mon espace" };
export const dynamic = "force-dynamic";

export default async function MySpace() {
  const { db, user } = await currentSession();
  if (!db) {
    return (
      <>
        <PageHeader kicker="Espaces de travail" title="Mon espace personnel" />
        <Notice tone="warning" title="Base de données non configurée">Les espaces de travail reposent sur Cloudflare D1. Cette instance n'a pas de base liée : voir docs/HOSTING.md. L'espace citoyen et les simulateurs restent utilisables.</Notice>
      </>
    );
  }
  if (!user) redirect("/connexion?suite=/espace");
  const spaces = await listWorkspaces(db, user.id);
  const notes = (await listNotifications(db, user)) as { id: string; title: string; body: string; link: string | null; read_at: string | null; created_at: string }[];
  const personal = spaces.find((s) => s.kind === "personnel");
  const institutions = spaces.filter((s) => s.kind === "institution");
  return (
    <>
      <PageHeader kicker="Espaces de travail" title={`Bonjour ${user.name}`}>
        Votre laboratoire personnel est privé : rien n'en sort sans publication explicite. Les espaces institutionnels sont partagés avec leurs membres selon leurs rôles.
      </PageHeader>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title="Laboratoire personnel" subtitle="Études, recherches, réformes, scénarios, documents" className="xl:col-span-1">
          {personal ? <Link href={`/espace/${personal.id}`} className="inline-block rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90">Ouvrir mon laboratoire</Link> : <p className="text-sm text-faint">Espace personnel introuvable.</p>}
        </Card>
        <Card title="Espaces institutionnels" action={<Link href="/institutions" className="text-xs text-accent hover:underline">Gérer</Link>} className="xl:col-span-1">
          {institutions.length ? (
            <ul className="space-y-2 text-sm">
              {institutions.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-2"><Link href={`/espace/${w.id}`} className="text-muted hover:text-ink">{w.name}</Link><Badge>{ROLE_LABEL[w.role]}</Badge></li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-faint">Aucun espace institutionnel. <Link href="/institutions" className="text-accent hover:underline">En créer un</Link>.</p>
          )}
        </Card>
        <Card title="Notifications" className="xl:col-span-1">
          {notes.length ? (
            <ul className="space-y-2 text-xs">
              {notes.slice(0, 8).map((n) => (
                <li key={n.id} className={n.read_at ? "text-faint" : "text-muted"}>
                  {n.link ? <Link href={n.link} className="hover:text-ink">{n.title}</Link> : n.title}
                  <span className="block text-[10px] text-faint">{new Date(n.created_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-faint">Aucune notification.</p>
          )}
          <AccountActions mode="read" />
        </Card>
      </div>
      <Card title="Mes données (RGPD)" subtitle="Droit d'accès, de portabilité et d'effacement" className="mt-6">
        <AccountActions mode="rgpd" />
      </Card>
    </>
  );
}
