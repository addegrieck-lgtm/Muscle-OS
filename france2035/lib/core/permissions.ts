/**
 * Rôles et permissions — appliqués côté serveur à chaque requête (jamais seulement dans l'interface).
 *
 * Niveau plateforme : visiteur (non connecté, espace citoyen), membre, admin (vérification des
 * connecteurs, administration).
 * Niveau espace de travail : propriétaire > administrateur > éditeur > lecteur.
 * Un espace personnel n'a qu'un membre (son propriétaire) : aucun partage n'y est possible, et rien
 * n'en sort sans action explicite de publication.
 */
export type PlatformRole = "membre" | "admin";
export type WorkspaceKind = "personnel" | "institution";
export type WorkspaceRole = "proprietaire" | "administrateur" | "editeur" | "lecteur";

export const ROLE_LABEL: Record<WorkspaceRole, string> = {
  proprietaire: "Propriétaire",
  administrateur: "Administrateur",
  editeur: "Éditeur",
  lecteur: "Lecteur",
};

export const ROLE_RANK: Record<WorkspaceRole, number> = { lecteur: 1, editeur: 2, administrateur: 3, proprietaire: 4 };

export type Action =
  | "workspace.read"
  | "workspace.manage"
  | "members.manage"
  | "content.create"
  | "content.edit"
  | "content.delete"
  | "content.publish"
  | "confidential.read"
  | "audit.read";

const MIN_ROLE: Record<Action, WorkspaceRole> = {
  "workspace.read": "lecteur",
  "workspace.manage": "administrateur",
  "members.manage": "administrateur",
  "content.create": "editeur",
  "content.edit": "editeur",
  "content.delete": "administrateur",
  "content.publish": "administrateur",
  "confidential.read": "editeur",
  "audit.read": "administrateur",
};

export function can(role: WorkspaceRole | null | undefined, action: Action, kind: WorkspaceKind): boolean {
  if (!role) return false;
  if (kind === "personnel") {
    // Espace privé : tout pour le propriétaire, aucun partage.
    if (action === "members.manage") return false;
    return role === "proprietaire";
  }
  return ROLE_RANK[role] >= ROLE_RANK[MIN_ROLE[action]];
}

/** Rôles qu'un acteur peut attribuer : jamais au-dessus du sien, jamais « propriétaire ». */
export function assignableRoles(actor: WorkspaceRole): WorkspaceRole[] {
  return (["administrateur", "editeur", "lecteur"] as WorkspaceRole[]).filter((r) => ROLE_RANK[r] <= ROLE_RANK[actor]);
}

export function permissionMatrix(): { action: Action; minRole: WorkspaceRole }[] {
  return (Object.keys(MIN_ROLE) as Action[]).map((action) => ({ action, minRole: MIN_ROLE[action] }));
}
