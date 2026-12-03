import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge, PageHeader } from "@/components/ui";
import { CALCULATIONS } from "@/lib/calc/registry";
import { ROLE_LABEL, can } from "@/lib/core/permissions";
import { AppError, requireAccess } from "@/lib/core/services";
import { currentSession } from "@/lib/core/session";
import { WorkspaceView } from "./workspace";

export const metadata: Metadata = { title: "Espace de travail" };
export const dynamic = "force-dynamic";

const ORG_LABEL: Record<string, string> = { collectivite: "Collectivité", administration: "Administration", recherche: "Recherche", association: "Association", entreprise: "Entreprise", autre: "Autre" };

export default async function WorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, user } = await currentSession();
  if (!db) redirect("/espace");
  if (!user) redirect(`/connexion?suite=/espace/${id}`);
  let ws;
  try {
    ws = await requireAccess(db, user, id, "workspace.read");
  } catch (e) {
    if (e instanceof AppError && (e.status === 404 || e.status === 403)) notFound();
    throw e;
  }
  const perms = {
    create: can(ws.role, "content.create", ws.kind),
    edit: can(ws.role, "content.edit", ws.kind),
    remove: can(ws.role, "content.delete", ws.kind),
    publish: can(ws.role, "content.publish", ws.kind),
    members: ws.kind === "institution",
    manageMembers: can(ws.role, "members.manage", ws.kind),
    audit: can(ws.role, "audit.read", ws.kind),
    confidential: can(ws.role, "confidential.read", ws.kind),
  };
  return (
    <>
      <p className="mb-3 text-xs text-faint"><Link href="/espace" className="hover:text-muted">Mon espace</Link> / {ws.name}</p>
      <PageHeader kicker={ws.kind === "personnel" ? "Laboratoire personnel · privé" : `Espace institutionnel · ${ORG_LABEL[ws.organisationType ?? "autre"] ?? ""}`} title={ws.name}>
        <span className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">{ROLE_LABEL[ws.role]}</Badge>
          {ws.kind === "personnel" ? <span>Contenus visibles par vous seul ; publication uniquement sur action explicite.</span> : <span>{ws.description || "Espace partagé entre ses membres."}</span>}
        </span>
      </PageHeader>
      <WorkspaceView ws={{ id: ws.id, kind: ws.kind, name: ws.name }} perms={perms} calcs={CALCULATIONS.map((c) => ({ id: c.id, title: c.title, version: c.version }))} />
    </>
  );
}
