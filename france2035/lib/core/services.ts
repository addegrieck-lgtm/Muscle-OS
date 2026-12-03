/**
 * Services du socle : utilisateurs, sessions, espaces de travail, projets, documents, scénarios,
 * historique, notifications, journal d'audit. Chaque fonction qui touche un espace vérifie les
 * permissions côté serveur (`requireAccess`). Aucune fonction ne publie un contenu privé sans
 * appel explicite à `publishDocument`.
 */
import { z } from "zod";
import { getCalculation } from "@/lib/calc/registry";
import { runCalculation, type CalcTrace } from "@/lib/calc/engine";
import { hashPassword, randomToken, sha256, verifyPassword } from "./crypto";
import { newId, nowIso, type Db } from "./db";
import { assignableRoles, can, type Action, type PlatformRole, type WorkspaceKind, type WorkspaceRole } from "./permissions";

export class AppError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
    this.name = "AppError";
  }
}

export interface User {
  id: string;
  email: string;
  name: string;
  platformRole: PlatformRole;
  createdAt: string;
}

interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  platform_role: PlatformRole;
  created_at: string;
  deleted_at: string | null;
}

const toUser = (r: UserRow): User => ({ id: r.id, email: r.email, name: r.name, platformRole: r.platform_role, createdAt: r.created_at });

/* ================================================================== Audit et historique */

export async function audit(db: Db, e: { actorId: string | null; workspaceId?: string | null; action: string; entityType?: string; entityId?: string; detail?: unknown }) {
  await db
    .prepare("INSERT INTO audit_log (id, at, actor_id, workspace_id, action, entity_type, entity_id, detail) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(newId(), nowIso(), e.actorId, e.workspaceId ?? null, e.action, e.entityType ?? null, e.entityId ?? null, e.detail === undefined ? null : JSON.stringify(e.detail))
    .run();
}

async function saveRevision(db: Db, entityType: string, entityId: string, version: number, data: unknown, authorId: string) {
  await db.prepare("INSERT INTO revisions (id, entity_type, entity_id, version, data, author_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(newId(), entityType, entityId, version, JSON.stringify(data), authorId, nowIso()).run();
}

export async function notify(db: Db, userId: string, n: { kind: string; title: string; body?: string; link?: string }) {
  await db.prepare("INSERT INTO notifications (id, user_id, kind, title, body, link, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(newId(), userId, n.kind, n.title, n.body ?? "", n.link ?? null, nowIso()).run();
}

/* ================================================================== Limitation de débit */

/** Fenêtre fixe : `limit` tentatives par `windowMs`. Renvoie false si la limite est atteinte. */
export async function rateLimit(db: Db, key: string, limit: number, windowMs: number): Promise<boolean> {
  const now = Date.now();
  const row = await db.prepare("SELECT count, window_start FROM rate_limits WHERE key = ?").bind(key).first<{ count: number; window_start: string }>();
  if (!row || now - Date.parse(row.window_start) > windowMs) {
    await db.prepare("INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, window_start = excluded.window_start").bind(key, new Date(now).toISOString()).run();
    return true;
  }
  if (row.count >= limit) return false;
  await db.prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ?").bind(key).run();
  return true;
}

/* ================================================================== Utilisateurs et sessions */

export const registerSchema = z.object({
  email: z.email("Adresse électronique invalide.").max(254).transform((s) => s.trim().toLowerCase()),
  name: z.string().trim().min(2, "Nom trop court.").max(80),
  password: z.string().min(10, "Le mot de passe doit contenir au moins 10 caractères.").max(200),
});

export const SESSION_DAYS = 30;

export async function registerUser(db: Db, input: z.input<typeof registerSchema>): Promise<User> {
  const p = registerSchema.parse(input);
  const exists = await db.prepare("SELECT id FROM users WHERE email = ?").bind(p.email).first();
  if (exists) throw new AppError(409, "email-pris", "Un compte existe déjà avec cette adresse.");
  const id = newId();
  const now = nowIso();
  // Aucun compte ne devient administrateur par inscription : ce rôle est attribué par la variable
  // serveur ADMIN_EMAILS (voir withAdminRole), jamais par l'ordre d'arrivée.
  const role: PlatformRole = "membre";
  const wsId = newId();
  await db.batch([
    db.prepare("INSERT INTO users (id, email, name, password_hash, platform_role, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, p.email, p.name, await hashPassword(p.password), role, now),
    db.prepare("INSERT INTO workspaces (id, kind, name, created_by, created_at) VALUES (?, 'personnel', ?, ?, ?)").bind(wsId, "Mon laboratoire", id, now),
    db.prepare("INSERT INTO memberships (workspace_id, user_id, role, created_at) VALUES (?, ?, 'proprietaire', ?)").bind(wsId, id, now),
  ]);
  await audit(db, { actorId: id, workspaceId: wsId, action: "utilisateur.inscription", entityType: "user", entityId: id });
  await notify(db, id, { kind: "bienvenue", title: "Votre laboratoire personnel est prêt", body: "Tout ce que vous y créez reste privé tant que vous ne le publiez pas.", link: `/espace/${wsId}` });
  return { id, email: p.email, name: p.name, platformRole: role, createdAt: now };
}

export async function authenticate(db: Db, email: string, password: string, clientKey: string): Promise<User> {
  const e = email.trim().toLowerCase();
  if (!(await rateLimit(db, `login:${await sha256(`${e}|${clientKey}`)}`, 8, 15 * 60_000))) {
    throw new AppError(429, "trop-de-tentatives", "Trop de tentatives. Réessayez dans 15 minutes.");
  }
  const row = await db.prepare("SELECT * FROM users WHERE email = ? AND deleted_at IS NULL").bind(e).first<UserRow>();
  // Vérification effectuée même si le compte n'existe pas, pour ne pas révéler son existence par le temps de réponse.
  const ok = await verifyPassword(password, row?.password_hash ?? "pbkdf2-sha256$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
  if (!row || !ok) throw new AppError(401, "identifiants", "Adresse ou mot de passe incorrect.");
  await audit(db, { actorId: row.id, action: "utilisateur.connexion", entityType: "user", entityId: row.id });
  return toUser(row);
}

export async function createSession(db: Db, userId: string, userAgent: string | null): Promise<{ token: string; expiresAt: string }> {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString();
  await db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)").bind(await sha256(token), userId, nowIso(), expiresAt, userAgent?.slice(0, 200) ?? null).run();
  return { token, expiresAt };
}

/** Applique le rôle d'administration défini côté serveur (liste d'adresses, variable ADMIN_EMAILS). */
export function withAdminRole(user: User | null, adminEmails: string[]): User | null {
  if (!user) return null;
  return adminEmails.includes(user.email.toLowerCase()) ? { ...user, platformRole: "admin" } : user;
}

export function parseAdminEmails(raw: string | undefined | null): string[] {
  return (raw ?? "").split(/[,;\s]+/).map((e) => e.trim().toLowerCase()).filter((e) => e.includes("@"));
}

export async function getSessionUser(db: Db, token: string | undefined | null): Promise<User | null> {
  if (!token || token.length > 100) return null;
  const row = await db
    .prepare("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.deleted_at IS NULL")
    .bind(await sha256(token), nowIso())
    .first<UserRow>();
  return row ? toUser(row) : null;
}

export async function deleteSession(db: Db, token: string) {
  await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
}

/** Droit d'accès (RGPD, art. 15 et 20) : toutes les données liées au compte, dans un format réutilisable. */
export async function exportUserData(db: Db, userId: string) {
  const user = await db.prepare("SELECT id, email, name, platform_role, created_at FROM users WHERE id = ?").bind(userId).first();
  const memberships = (await db.prepare("SELECT w.id, w.kind, w.name, m.role, m.created_at FROM memberships m JOIN workspaces w ON w.id = m.workspace_id WHERE m.user_id = ?").bind(userId).all()).results;
  const personal = (memberships as { id: string; kind: string }[]).filter((m) => m.kind === "personnel").map((m) => m.id);
  const inWs = async (table: string) => (personal.length ? (await db.prepare(`SELECT * FROM ${table} WHERE workspace_id IN (${personal.map(() => "?").join(",")})`).bind(...personal).all()).results : []);
  return {
    exportedAt: nowIso(),
    user,
    memberships,
    personalSpace: { projects: await inWs("projects"), documents: await inWs("documents"), scenarios: await inWs("scenarios"), calcRuns: await inWs("calc_runs") },
    authoredElsewhere: {
      documents: (await db.prepare("SELECT id, workspace_id, title, created_at FROM documents WHERE created_by = ?").bind(userId).all()).results,
      projects: (await db.prepare("SELECT id, workspace_id, title, created_at FROM projects WHERE created_by = ?").bind(userId).all()).results,
    },
    notifications: (await db.prepare("SELECT * FROM notifications WHERE user_id = ?").bind(userId).all()).results,
    auditTrail: (await db.prepare("SELECT at, action, entity_type, entity_id FROM audit_log WHERE actor_id = ? ORDER BY at").bind(userId).all()).results,
  };
}

/**
 * Droit à l'effacement (art. 17) : supprime l'espace personnel et ses contenus, les sessions et les
 * notifications ; l'adresse et le nom sont effacés. Les contributions aux espaces institutionnels
 * restent (elles appartiennent à l'institution) mais ne sont plus rattachées à une identité.
 */
export async function deleteUser(db: Db, userId: string) {
  const owned = (await db.prepare("SELECT w.id FROM workspaces w JOIN memberships m ON m.workspace_id = w.id WHERE m.user_id = ? AND m.role = 'proprietaire' AND w.kind = 'institution'").bind(userId).all<{ id: string }>()).results;
  for (const w of owned) {
    const others = await db.prepare("SELECT COUNT(*) AS n FROM memberships WHERE workspace_id = ? AND user_id != ? AND role IN ('proprietaire','administrateur')").bind(w.id, userId).first<{ n: number }>();
    if (!others?.n) throw new AppError(409, "seul-proprietaire", "Vous êtes le seul administrateur d'un espace institutionnel : transférez-le ou supprimez-le avant de supprimer votre compte.");
  }
  const personal = (await db.prepare("SELECT w.id FROM workspaces w JOIN memberships m ON m.workspace_id = w.id WHERE m.user_id = ? AND w.kind = 'personnel'").bind(userId).all<{ id: string }>()).results;
  const stmts = personal.flatMap((w) => ["calc_runs", "scenarios", "documents", "projects"].map((t) => db.prepare(`DELETE FROM ${t} WHERE workspace_id = ?`).bind(w.id)));
  stmts.push(...personal.map((w) => db.prepare("DELETE FROM workspaces WHERE id = ?").bind(w.id)));
  stmts.push(
    db.prepare("DELETE FROM memberships WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM notifications WHERE user_id = ?").bind(userId),
    db.prepare("UPDATE users SET email = ?, name = 'Compte supprimé', password_hash = '!', deleted_at = ? WHERE id = ?").bind(`supprime-${userId}@invalid`, nowIso(), userId),
  );
  await db.batch(stmts);
  await audit(db, { actorId: null, action: "utilisateur.suppression", entityType: "user", entityId: userId });
}

/* ================================================================== Espaces de travail */

export interface Workspace {
  id: string;
  kind: WorkspaceKind;
  name: string;
  organisationType: string | null;
  description: string;
  createdAt: string;
  role: WorkspaceRole;
}

interface WsRow {
  id: string;
  kind: WorkspaceKind;
  name: string;
  organisation_type: string | null;
  description: string;
  created_at: string;
  role: WorkspaceRole;
}
const toWs = (r: WsRow): Workspace => ({ id: r.id, kind: r.kind, name: r.name, organisationType: r.organisation_type, description: r.description, createdAt: r.created_at, role: r.role });

export async function listWorkspaces(db: Db, userId: string): Promise<Workspace[]> {
  const r = await db.prepare("SELECT w.*, m.role FROM workspaces w JOIN memberships m ON m.workspace_id = w.id WHERE m.user_id = ? AND w.archived_at IS NULL ORDER BY w.kind DESC, w.created_at").bind(userId).all<WsRow>();
  return r.results.map(toWs);
}

/**
 * Vérifie l'accès. Un non-membre reçoit 404 (et non 403) : l'existence d'un espace confidentiel
 * n'est pas révélée.
 */
export async function requireAccess(db: Db, user: User | null, workspaceId: string, action: Action): Promise<Workspace> {
  if (!user) throw new AppError(401, "non-connecte", "Connexion requise.");
  const r = await db.prepare("SELECT w.*, m.role FROM workspaces w JOIN memberships m ON m.workspace_id = w.id WHERE w.id = ? AND m.user_id = ? AND w.archived_at IS NULL").bind(workspaceId, user.id).first<WsRow>();
  if (!r) throw new AppError(404, "introuvable", "Espace introuvable.");
  if (!can(r.role, action, r.kind)) throw new AppError(403, "interdit", "Votre rôle ne permet pas cette action.");
  return toWs(r);
}

export const institutionSchema = z.object({
  name: z.string().trim().min(3).max(120),
  organisationType: z.enum(["collectivite", "administration", "recherche", "association", "entreprise", "autre"]),
  description: z.string().trim().max(1000).default(""),
});

export async function createInstitution(db: Db, user: User, input: z.input<typeof institutionSchema>): Promise<Workspace> {
  const p = institutionSchema.parse(input);
  const id = newId();
  const now = nowIso();
  await db.batch([
    db.prepare("INSERT INTO workspaces (id, kind, name, organisation_type, description, created_by, created_at) VALUES (?, 'institution', ?, ?, ?, ?, ?)").bind(id, p.name, p.organisationType, p.description, user.id, now),
    db.prepare("INSERT INTO memberships (workspace_id, user_id, role, created_at) VALUES (?, ?, 'proprietaire', ?)").bind(id, user.id, now),
  ]);
  await audit(db, { actorId: user.id, workspaceId: id, action: "espace.creation", entityType: "workspace", entityId: id, detail: { name: p.name } });
  return { id, kind: "institution", name: p.name, organisationType: p.organisationType, description: p.description, createdAt: now, role: "proprietaire" };
}

export async function listMembers(db: Db, user: User, workspaceId: string) {
  await requireAccess(db, user, workspaceId, "workspace.read");
  return (await db.prepare("SELECT u.id, u.name, u.email, m.role, m.created_at FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.workspace_id = ? ORDER BY m.created_at").bind(workspaceId).all()).results;
}

export const memberSchema = z.object({ email: z.email().transform((s) => s.trim().toLowerCase()), role: z.enum(["administrateur", "editeur", "lecteur"]) });

export async function addMember(db: Db, actor: User, workspaceId: string, input: z.input<typeof memberSchema>) {
  const ws = await requireAccess(db, actor, workspaceId, "members.manage");
  const p = memberSchema.parse(input);
  if (!assignableRoles(ws.role).includes(p.role)) throw new AppError(403, "role-superieur", "Vous ne pouvez pas attribuer un rôle supérieur au vôtre.");
  const target = await db.prepare("SELECT id FROM users WHERE email = ? AND deleted_at IS NULL").bind(p.email).first<{ id: string }>();
  // Pas d'envoi de courriel (aucun service gratuit configuré) : la personne doit déjà avoir un compte.
  if (!target) throw new AppError(404, "utilisateur-inconnu", "Aucun compte n'existe avec cette adresse. La personne doit d'abord créer son compte.");
  await db.prepare("INSERT INTO memberships (workspace_id, user_id, role, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(workspace_id, user_id) DO UPDATE SET role = excluded.role").bind(workspaceId, target.id, p.role, nowIso()).run();
  await audit(db, { actorId: actor.id, workspaceId, action: "membre.ajout", entityType: "user", entityId: target.id, detail: { role: p.role } });
  await notify(db, target.id, { kind: "membre", title: `Vous avez été ajouté à « ${ws.name} »`, body: `Rôle : ${p.role}.`, link: `/espace/${workspaceId}` });
}

export async function removeMember(db: Db, actor: User, workspaceId: string, userId: string) {
  await requireAccess(db, actor, workspaceId, "members.manage");
  const target = await db.prepare("SELECT role FROM memberships WHERE workspace_id = ? AND user_id = ?").bind(workspaceId, userId).first<{ role: WorkspaceRole }>();
  if (!target) throw new AppError(404, "introuvable", "Membre introuvable.");
  if (target.role === "proprietaire") throw new AppError(403, "proprietaire", "Le propriétaire ne peut pas être retiré.");
  await db.prepare("DELETE FROM memberships WHERE workspace_id = ? AND user_id = ?").bind(workspaceId, userId).run();
  await audit(db, { actorId: actor.id, workspaceId, action: "membre.retrait", entityType: "user", entityId: userId });
}

/* ================================================================== Projets */

export const projectSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(5000).default(""),
  kind: z.enum(["etude", "reforme", "scenario", "recherche", "rapport"]),
  status: z.enum(["en-cours", "en-revue", "termine", "archive"]).default("en-cours"),
});

export async function listProjects(db: Db, user: User, workspaceId: string) {
  await requireAccess(db, user, workspaceId, "workspace.read");
  return (await db.prepare("SELECT * FROM projects WHERE workspace_id = ? ORDER BY updated_at DESC").bind(workspaceId).all()).results;
}

export async function createProject(db: Db, user: User, workspaceId: string, input: z.input<typeof projectSchema>) {
  await requireAccess(db, user, workspaceId, "content.create");
  const p = projectSchema.parse(input);
  const id = newId();
  const now = nowIso();
  await db.prepare("INSERT INTO projects (id, workspace_id, title, description, kind, status, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, workspaceId, p.title, p.description, p.kind, p.status, user.id, now, now).run();
  await saveRevision(db, "project", id, 1, p, user.id);
  await audit(db, { actorId: user.id, workspaceId, action: "projet.creation", entityType: "project", entityId: id });
  return { id, ...p, version: 1 };
}

async function loadInWorkspace<T extends { workspace_id: string }>(db: Db, table: string, id: string): Promise<T> {
  const row = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first<T>();
  if (!row) throw new AppError(404, "introuvable", "Élément introuvable.");
  return row;
}

export async function updateProject(db: Db, user: User, id: string, input: Partial<z.input<typeof projectSchema>>) {
  const row = await loadInWorkspace<{ workspace_id: string; version: number; title: string; description: string; kind: string; status: string }>(db, "projects", id);
  await requireAccess(db, user, row.workspace_id, "content.edit");
  const p = projectSchema.parse({ title: row.title, description: row.description, kind: row.kind, status: row.status, ...input });
  const version = row.version + 1;
  await db.prepare("UPDATE projects SET title = ?, description = ?, kind = ?, status = ?, version = ?, updated_at = ? WHERE id = ?").bind(p.title, p.description, p.kind, p.status, version, nowIso(), id).run();
  await saveRevision(db, "project", id, version, p, user.id);
  await audit(db, { actorId: user.id, workspaceId: row.workspace_id, action: "projet.modification", entityType: "project", entityId: id, detail: { version } });
  return { id, ...p, version };
}

export async function deleteProject(db: Db, user: User, id: string) {
  const row = await loadInWorkspace<{ workspace_id: string }>(db, "projects", id);
  await requireAccess(db, user, row.workspace_id, "content.delete");
  await db.prepare("DELETE FROM projects WHERE id = ?").bind(id).run();
  await audit(db, { actorId: user.id, workspaceId: row.workspace_id, action: "projet.suppression", entityType: "project", entityId: id });
}

/* ================================================================== Documents */

export const MAX_DOCUMENT_CHARS = 200_000;

export const documentSchema = z.object({
  title: z.string().trim().min(2).max(200),
  content: z.string().max(MAX_DOCUMENT_CHARS, "Document trop volumineux (200 000 caractères au plus).").default(""),
  sourceUrl: z.url().max(2000).nullable().default(null),
  classification: z.enum(["interne", "confidentiel"]).default("interne"),
  projectId: z.string().nullable().default(null),
});

interface DocRow {
  id: string;
  workspace_id: string;
  project_id: string | null;
  title: string;
  content: string;
  source_url: string | null;
  classification: "interne" | "confidentiel";
  published_at: string | null;
  version: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export async function listDocuments(db: Db, user: User, workspaceId: string) {
  const ws = await requireAccess(db, user, workspaceId, "workspace.read");
  const conf = can(ws.role, "confidential.read", ws.kind);
  return (
    await db
      .prepare(`SELECT id, project_id, title, classification, published_at, version, created_at, updated_at, length(content) AS size FROM documents WHERE workspace_id = ? ${conf ? "" : "AND classification != 'confidentiel'"} ORDER BY updated_at DESC`)
      .bind(workspaceId)
      .all()
  ).results;
}

export async function getDocument(db: Db, user: User, id: string): Promise<DocRow> {
  const row = await loadInWorkspace<DocRow>(db, "documents", id);
  const ws = await requireAccess(db, user, row.workspace_id, "workspace.read");
  if (row.classification === "confidentiel" && !can(ws.role, "confidential.read", ws.kind)) throw new AppError(404, "introuvable", "Élément introuvable.");
  return row;
}

async function checkProject(db: Db, workspaceId: string, projectId: string | null) {
  if (!projectId) return;
  const p = await db.prepare("SELECT workspace_id FROM projects WHERE id = ?").bind(projectId).first<{ workspace_id: string }>();
  if (!p || p.workspace_id !== workspaceId) throw new AppError(400, "projet-invalide", "Le projet n'appartient pas à cet espace.");
}

export async function createDocument(db: Db, user: User, workspaceId: string, input: z.input<typeof documentSchema>) {
  await requireAccess(db, user, workspaceId, "content.create");
  const p = documentSchema.parse(input);
  await checkProject(db, workspaceId, p.projectId);
  const id = newId();
  const now = nowIso();
  await db.prepare("INSERT INTO documents (id, workspace_id, project_id, title, content, source_url, classification, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, workspaceId, p.projectId, p.title, p.content, p.sourceUrl, p.classification, user.id, now, now).run();
  await saveRevision(db, "document", id, 1, p, user.id);
  await audit(db, { actorId: user.id, workspaceId, action: "document.creation", entityType: "document", entityId: id, detail: { classification: p.classification } });
  return { id, ...p, version: 1 };
}

export async function updateDocument(db: Db, user: User, id: string, input: Partial<z.input<typeof documentSchema>>) {
  const row = await getDocument(db, user, id);
  await requireAccess(db, user, row.workspace_id, "content.edit");
  const p = documentSchema.parse({ title: row.title, content: row.content, sourceUrl: row.source_url, classification: row.classification, projectId: row.project_id, ...input });
  await checkProject(db, row.workspace_id, p.projectId);
  if (row.published_at && p.classification === "confidentiel") throw new AppError(409, "publie", "Un document publié ne peut pas devenir confidentiel : retirez d'abord la publication.");
  const version = row.version + 1;
  await db.prepare("UPDATE documents SET title = ?, content = ?, source_url = ?, classification = ?, project_id = ?, version = ?, updated_at = ? WHERE id = ?").bind(p.title, p.content, p.sourceUrl, p.classification, p.projectId, version, nowIso(), id).run();
  await saveRevision(db, "document", id, version, p, user.id);
  await audit(db, { actorId: user.id, workspaceId: row.workspace_id, action: "document.modification", entityType: "document", entityId: id, detail: { version } });
  return { id, ...p, version };
}

export async function deleteDocument(db: Db, user: User, id: string) {
  const row = await getDocument(db, user, id);
  await requireAccess(db, user, row.workspace_id, "content.delete");
  await db.prepare("DELETE FROM documents WHERE id = ?").bind(id).run();
  await audit(db, { actorId: user.id, workspaceId: row.workspace_id, action: "document.suppression", entityType: "document", entityId: id });
}

/** Publication explicite dans l'espace citoyen. Un document confidentiel ne peut pas être publié. */
export async function publishDocument(db: Db, user: User, id: string, publish: boolean) {
  const row = await getDocument(db, user, id);
  await requireAccess(db, user, row.workspace_id, "content.publish");
  if (publish && row.classification === "confidentiel") throw new AppError(409, "confidentiel", "Un document confidentiel ne peut pas être publié.");
  await db.prepare("UPDATE documents SET published_at = ?, published_by = ? WHERE id = ?").bind(publish ? nowIso() : null, publish ? user.id : null, id).run();
  await audit(db, { actorId: user.id, workspaceId: row.workspace_id, action: publish ? "document.publication" : "document.depublication", entityType: "document", entityId: id });
}

export async function listPublicDocuments(db: Db) {
  return (
    await db
      .prepare("SELECT d.id, d.title, d.published_at, d.version, d.source_url, w.name AS workspace_name, w.kind AS workspace_kind FROM documents d JOIN workspaces w ON w.id = d.workspace_id WHERE d.published_at IS NOT NULL AND d.classification = 'interne' ORDER BY d.published_at DESC LIMIT 100")
      .all()
  ).results;
}

export async function getPublicDocument(db: Db, id: string) {
  const row = await db.prepare("SELECT d.id, d.title, d.content, d.source_url, d.published_at, d.version, d.updated_at, w.name AS workspace_name, w.kind AS workspace_kind FROM documents d JOIN workspaces w ON w.id = d.workspace_id WHERE d.id = ? AND d.published_at IS NOT NULL AND d.classification = 'interne'").bind(id).first();
  if (!row) throw new AppError(404, "introuvable", "Document introuvable ou non publié.");
  return row;
}

/* ================================================================== Scénarios et calculs */

export const scenarioSchema = z.object({
  title: z.string().trim().min(3).max(200),
  calcId: z.string().min(1),
  inputs: z.unknown(),
  projectId: z.string().nullable().default(null),
});

async function storeRun(db: Db, trace: CalcTrace, workspaceId: string | null, scenarioId: string | null, userId: string | null): Promise<string> {
  const id = newId();
  await db.prepare("INSERT INTO calc_runs (id, workspace_id, scenario_id, calc_id, calc_version, input_hash, result_hash, trace, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, workspaceId, scenarioId, trace.calcId, trace.calcVersion, trace.inputHash, trace.resultHash, JSON.stringify(trace), userId, trace.computedAt).run();
  return id;
}

export async function computeTrace(calcId: string, inputs: unknown): Promise<CalcTrace> {
  const def = getCalculation(calcId);
  if (!def) throw new AppError(404, "calcul-inconnu", `Calcul inconnu : ${calcId}`);
  return runCalculation(def, inputs);
}

export async function createScenario(db: Db, user: User, workspaceId: string, input: z.input<typeof scenarioSchema>) {
  await requireAccess(db, user, workspaceId, "content.create");
  const p = scenarioSchema.parse(input);
  await checkProject(db, workspaceId, p.projectId);
  const trace = await computeTrace(p.calcId, p.inputs);
  const id = newId();
  const now = nowIso();
  await db.prepare("INSERT INTO scenarios (id, workspace_id, project_id, title, calc_id, inputs, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, workspaceId, p.projectId, p.title, p.calcId, JSON.stringify(trace.inputs), user.id, now, now).run();
  const runId = await storeRun(db, trace, workspaceId, id, user.id);
  await db.prepare("UPDATE scenarios SET last_run_id = ? WHERE id = ?").bind(runId, id).run();
  await saveRevision(db, "scenario", id, 1, { title: p.title, calcId: p.calcId, inputs: trace.inputs }, user.id);
  await audit(db, { actorId: user.id, workspaceId, action: "scenario.creation", entityType: "scenario", entityId: id, detail: { calcId: p.calcId, inputHash: trace.inputHash } });
  return { id, runId, trace };
}

export async function listScenarios(db: Db, user: User, workspaceId: string) {
  await requireAccess(db, user, workspaceId, "workspace.read");
  return (await db.prepare("SELECT s.id, s.title, s.calc_id, s.project_id, s.version, s.updated_at, r.calc_version, r.input_hash, r.result_hash, r.created_at AS computed_at FROM scenarios s LEFT JOIN calc_runs r ON r.id = s.last_run_id WHERE s.workspace_id = ? ORDER BY s.updated_at DESC").bind(workspaceId).all()).results;
}

export async function getScenario(db: Db, user: User, id: string) {
  const row = await loadInWorkspace<{ workspace_id: string; last_run_id: string | null; inputs: string }>(db, "scenarios", id);
  await requireAccess(db, user, row.workspace_id, "workspace.read");
  const runs = (await db.prepare("SELECT id, calc_version, input_hash, result_hash, created_at FROM calc_runs WHERE scenario_id = ? ORDER BY created_at DESC LIMIT 20").bind(id).all()).results;
  const last = row.last_run_id ? await db.prepare("SELECT trace FROM calc_runs WHERE id = ?").bind(row.last_run_id).first<{ trace: string }>() : null;
  return { ...row, inputs: JSON.parse(row.inputs) as unknown, runs, trace: last ? (JSON.parse(last.trace) as CalcTrace) : null };
}

/** Recalcule un scénario avec la version actuelle du calcul et indique si le résultat a changé. */
export async function rerunScenario(db: Db, user: User, id: string) {
  const s = await getScenario(db, user, id);
  await requireAccess(db, user, s.workspace_id, "content.edit");
  const calcId = (s as unknown as { calc_id: string }).calc_id;
  const trace = await computeTrace(calcId, s.inputs);
  const runId = await storeRun(db, trace, s.workspace_id, id, user.id);
  await db.prepare("UPDATE scenarios SET last_run_id = ?, updated_at = ? WHERE id = ?").bind(runId, nowIso(), id).run();
  const reproduced = s.trace ? s.trace.inputHash === trace.inputHash && s.trace.resultHash === trace.resultHash : null;
  await audit(db, { actorId: user.id, workspaceId: s.workspace_id, action: "scenario.recalcul", entityType: "scenario", entityId: id, detail: { reproduced } });
  return { runId, trace, reproduced, previousVersion: s.trace?.calcVersion ?? null };
}

export async function deleteScenario(db: Db, user: User, id: string) {
  const row = await loadInWorkspace<{ workspace_id: string }>(db, "scenarios", id);
  await requireAccess(db, user, row.workspace_id, "content.delete");
  await db.batch([db.prepare("DELETE FROM calc_runs WHERE scenario_id = ?").bind(id), db.prepare("DELETE FROM scenarios WHERE id = ?").bind(id)]);
  await audit(db, { actorId: user.id, workspaceId: row.workspace_id, action: "scenario.suppression", entityType: "scenario", entityId: id });
}

/* ================================================================== Historique, notifications, audit */

const ENTITY_TABLE: Record<string, string> = { project: "projects", document: "documents", scenario: "scenarios" };

export async function listRevisions(db: Db, user: User, entityType: string, entityId: string) {
  const table = ENTITY_TABLE[entityType];
  if (!table) throw new AppError(400, "type-inconnu", "Type d'élément inconnu.");
  if (entityType === "document") await getDocument(db, user, entityId);
  else {
    const row = await loadInWorkspace<{ workspace_id: string }>(db, table, entityId);
    await requireAccess(db, user, row.workspace_id, "workspace.read");
  }
  return (await db.prepare("SELECT r.version, r.data, r.created_at, u.name AS author FROM revisions r LEFT JOIN users u ON u.id = r.author_id WHERE r.entity_type = ? AND r.entity_id = ? ORDER BY r.version DESC").bind(entityType, entityId).all<{ data: string }>()).results.map((r) => ({ ...r, data: JSON.parse(r.data) as unknown }));
}

export async function listNotifications(db: Db, user: User) {
  return (await db.prepare("SELECT id, kind, title, body, link, read_at, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50").bind(user.id).all()).results;
}

export async function markNotificationsRead(db: Db, user: User, ids: string[] | "all") {
  if (ids === "all") await db.prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL").bind(nowIso(), user.id).run();
  else for (const id of ids.slice(0, 100)) await db.prepare("UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?").bind(nowIso(), id, user.id).run();
}

export async function listAudit(db: Db, user: User, workspaceId: string) {
  await requireAccess(db, user, workspaceId, "audit.read");
  return (await db.prepare("SELECT a.at, a.action, a.entity_type, a.entity_id, a.detail, u.name AS actor FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id WHERE a.workspace_id = ? ORDER BY a.at DESC LIMIT 200").bind(workspaceId).all()).results;
}

export async function saveConnectorCheck(db: Db, user: User, r: { connectorId: string; status: string; probeUrl: string | null; detail: string; durationMs: number; checkedAt: string }) {
  if (user.platformRole !== "admin") throw new AppError(403, "admin", "Réservé à l'administration de la plateforme.");
  await db.prepare("INSERT INTO connector_checks (id, connector_id, status, probe_url, detail, duration_ms, checked_at, checked_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(newId(), r.connectorId, r.status, r.probeUrl, r.detail, r.durationMs, r.checkedAt, user.id).run();
  await audit(db, { actorId: user.id, action: "connecteur.verification", entityType: "connector", entityId: r.connectorId, detail: { status: r.status } });
}

export async function latestConnectorChecks(db: Db) {
  return (await db.prepare("SELECT c.* FROM connector_checks c JOIN (SELECT connector_id, MAX(checked_at) AS m FROM connector_checks GROUP BY connector_id) l ON l.connector_id = c.connector_id AND l.m = c.checked_at").all()).results;
}
