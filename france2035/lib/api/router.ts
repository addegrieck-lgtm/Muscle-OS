/**
 * API centrale v1 (/api/v1/...). Un routeur unique, indépendant de Next.js, testé directement avec
 * une base SQLite. Sécurité appliquée à chaque requête :
 *  - authentification par cookie de session HttpOnly (jeton aléatoire, empreinte seule en base) ;
 *  - contrôle d'origine sur toute requête d'écriture (protection CSRF) ;
 *  - validation zod de toutes les entrées, taille de corps limitée ;
 *  - permissions vérifiées dans les services (jamais seulement dans l'interface).
 */
import { ZodError, z } from "zod";
import { CALCULATIONS } from "@/lib/calc/registry";
import { CONNECTORS, getConnector, verifyConnector } from "@/lib/connectors/registry";
import { CATALOG } from "@/lib/data/catalog";
import { CONNECTOR_CHECKS, SNAPSHOT, getIndicatorView, nationalIndicators } from "@/lib/data/national";
import { ENGINES } from "@/lib/engines/registry";
import { globalSearch } from "@/lib/search";
import type { Db } from "@/lib/core/db";
import { permissionMatrix } from "@/lib/core/permissions";
import * as S from "@/lib/core/services";

export const SESSION_COOKIE = "f35_session";
const MAX_BODY = 300_000;

export interface ApiContext {
  db: Db | null;
  /** Fonction de requête sortante (connecteurs) — injectable pour les tests. */
  fetchImpl?: typeof fetch;
  /** Adresses des administrateurs de la plateforme (variable serveur ADMIN_EMAILS). */
  adminEmails?: string[];
}

type Handler = (r: Req) => Promise<unknown>;

interface Req {
  method: string;
  url: URL;
  params: Record<string, string>;
  body: unknown;
  user: S.User | null;
  db: Db | null;
  raw: Request;
  ctx: ApiContext;
  setCookie: (v: string) => void;
}

function needDb(r: Req): Db {
  if (!r.db) throw new S.AppError(503, "base-indisponible", "Les espaces de travail nécessitent la base de données (Cloudflare D1), qui n'est pas configurée sur cette instance.");
  return r.db;
}
function needUser(r: Req): S.User {
  if (!r.user) throw new S.AppError(401, "non-connecte", "Connexion requise.");
  return r.user;
}

function cookieHeader(token: string, maxAge: number, secure: boolean) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

function clientKey(req: Request): string {
  return req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

const routes: [string, string, Handler][] = [
  /* ---------------------------------------------------------------- Public */
  ["GET", "", async () => ({
    version: "1",
    description: "API centrale de FRANCE 2035. Les routes /espaces nécessitent une session.",
    routes: routes.map(([m, p]) => `${m} /api/v1/${p}`),
  })],
  ["GET", "moteurs", async () => ENGINES],
  ["GET", "permissions", async () => permissionMatrix()],
  ["GET", "calculs", async () => CALCULATIONS.map((c) => ({ id: c.id, version: c.version, title: c.title, description: c.description, formula: c.formula, limits: c.limits }))],
  ["POST", "calculs/:id/executer", async (r) => S.computeTrace(r.params.id!, r.body)],
  ["GET", "indicateurs", async () => ({
    collectedAt: SNAPSHOT.collectedAt,
    indicators: nationalIndicators().map((v) => ({ id: v.def.id, label: v.def.label, theme: v.def.theme, unit: v.def.unit, kind: v.kind, available: v.available, latest: v.latest, previous: v.previous, sourceId: v.primary?.spec.sourceId ?? null, sourceUpdatedAt: v.primary?.stored?.sourceUpdatedAt ?? null, retrievedAt: v.primary?.stored?.retrievedAt ?? null })),
  })],
  ["GET", "indicateurs/:id", async (r) => {
    const v = getIndicatorView(r.params.id!);
    if (!v) throw new S.AppError(404, "introuvable", "Indicateur inconnu.");
    return v;
  }],
  ["GET", "catalogue", async () => CATALOG],
  ["GET", "connecteurs", async (r) => ({
    snapshotCheckedAt: CONNECTOR_CHECKS.checkedAt,
    connectors: CONNECTORS.map((c) => ({ ...c, lastCheck: CONNECTOR_CHECKS.results.find((x) => x.connectorId === c.id) ?? null })),
    liveChecks: r.db ? await S.latestConnectorChecks(r.db) : null,
  })],
  ["POST", "connecteurs/:id/verifier", async (r) => {
    const db = needDb(r);
    const user = needUser(r);
    if (user.platformRole !== "admin") throw new S.AppError(403, "admin", "Réservé à l'administration de la plateforme.");
    if (!getConnector(r.params.id!)) throw new S.AppError(404, "introuvable", "Connecteur inconnu.");
    const result = await verifyConnector(r.params.id!, r.ctx.fetchImpl ? { fetchImpl: r.ctx.fetchImpl } : {});
    await S.saveConnectorCheck(db, user, result);
    return result;
  }],
  ["GET", "recherche", async (r) => globalSearch(r.url.searchParams.get("q") ?? "", 20)],
  ["GET", "publications", async (r) => (r.db ? S.listPublicDocuments(r.db) : [])],
  ["GET", "publications/:id", async (r) => S.getPublicDocument(needDb(r), r.params.id!)],

  /* ---------------------------------------------------------------- Authentification */
  ["GET", "session", async (r) => ({ user: r.user, database: !!r.db })],
  ["POST", "auth/inscription", async (r) => {
    const db = needDb(r);
    if (!(await S.rateLimit(db, `register:${clientKey(r.raw)}`, 5, 3_600_000))) throw new S.AppError(429, "trop-de-tentatives", "Trop d'inscriptions depuis cette adresse. Réessayez plus tard.");
    const user = S.withAdminRole(await S.registerUser(db, r.body as never), r.ctx.adminEmails ?? [])!;
    const s = await S.createSession(db, user.id, r.raw.headers.get("user-agent"));
    r.setCookie(cookieHeader(s.token, S.SESSION_DAYS * 86400, r.url.protocol === "https:"));
    return { user };
  }],
  ["POST", "auth/connexion", async (r) => {
    const db = needDb(r);
    const b = z.object({ email: z.string().max(254), password: z.string().max(200) }).parse(r.body);
    const user = S.withAdminRole(await S.authenticate(db, b.email, b.password, clientKey(r.raw)), r.ctx.adminEmails ?? [])!;
    const s = await S.createSession(db, user.id, r.raw.headers.get("user-agent"));
    r.setCookie(cookieHeader(s.token, S.SESSION_DAYS * 86400, r.url.protocol === "https:"));
    return { user };
  }],
  ["POST", "auth/deconnexion", async (r) => {
    const token = readCookie(r.raw, SESSION_COOKIE);
    if (r.db && token) await S.deleteSession(r.db, token);
    r.setCookie(cookieHeader("", 0, r.url.protocol === "https:"));
    return { ok: true };
  }],
  ["GET", "moi/export", async (r) => S.exportUserData(needDb(r), needUser(r).id)],
  ["DELETE", "moi", async (r) => {
    await S.deleteUser(needDb(r), needUser(r).id);
    r.setCookie(cookieHeader("", 0, r.url.protocol === "https:"));
    return { deleted: true };
  }],
  ["GET", "notifications", async (r) => S.listNotifications(needDb(r), needUser(r))],
  ["POST", "notifications/lues", async (r) => {
    const b = z.object({ ids: z.union([z.literal("all"), z.array(z.string())]) }).parse(r.body);
    await S.markNotificationsRead(needDb(r), needUser(r), b.ids);
    return { ok: true };
  }],

  /* ---------------------------------------------------------------- Espaces de travail */
  ["GET", "espaces", async (r) => S.listWorkspaces(needDb(r), needUser(r).id)],
  ["POST", "espaces", async (r) => S.createInstitution(needDb(r), needUser(r), r.body as never)],
  ["GET", "espaces/:ws", async (r) => S.requireAccess(needDb(r), needUser(r), r.params.ws!, "workspace.read")],
  ["GET", "espaces/:ws/membres", async (r) => S.listMembers(needDb(r), needUser(r), r.params.ws!)],
  ["POST", "espaces/:ws/membres", async (r) => {
    await S.addMember(needDb(r), needUser(r), r.params.ws!, r.body as never);
    return { ok: true };
  }],
  ["DELETE", "espaces/:ws/membres/:user", async (r) => {
    await S.removeMember(needDb(r), needUser(r), r.params.ws!, r.params.user!);
    return { ok: true };
  }],
  ["GET", "espaces/:ws/projets", async (r) => S.listProjects(needDb(r), needUser(r), r.params.ws!)],
  ["POST", "espaces/:ws/projets", async (r) => S.createProject(needDb(r), needUser(r), r.params.ws!, r.body as never)],
  ["PATCH", "projets/:id", async (r) => S.updateProject(needDb(r), needUser(r), r.params.id!, r.body as never)],
  ["DELETE", "projets/:id", async (r) => {
    await S.deleteProject(needDb(r), needUser(r), r.params.id!);
    return { ok: true };
  }],
  ["GET", "espaces/:ws/documents", async (r) => S.listDocuments(needDb(r), needUser(r), r.params.ws!)],
  ["POST", "espaces/:ws/documents", async (r) => S.createDocument(needDb(r), needUser(r), r.params.ws!, r.body as never)],
  ["GET", "documents/:id", async (r) => S.getDocument(needDb(r), needUser(r), r.params.id!)],
  ["PATCH", "documents/:id", async (r) => S.updateDocument(needDb(r), needUser(r), r.params.id!, r.body as never)],
  ["DELETE", "documents/:id", async (r) => {
    await S.deleteDocument(needDb(r), needUser(r), r.params.id!);
    return { ok: true };
  }],
  ["POST", "documents/:id/publication", async (r) => {
    const b = z.object({ publish: z.boolean() }).parse(r.body);
    await S.publishDocument(needDb(r), needUser(r), r.params.id!, b.publish);
    return { ok: true };
  }],
  ["GET", "espaces/:ws/scenarios", async (r) => S.listScenarios(needDb(r), needUser(r), r.params.ws!)],
  ["POST", "espaces/:ws/scenarios", async (r) => S.createScenario(needDb(r), needUser(r), r.params.ws!, r.body as never)],
  ["GET", "scenarios/:id", async (r) => S.getScenario(needDb(r), needUser(r), r.params.id!)],
  ["POST", "scenarios/:id/recalcul", async (r) => S.rerunScenario(needDb(r), needUser(r), r.params.id!)],
  ["DELETE", "scenarios/:id", async (r) => {
    await S.deleteScenario(needDb(r), needUser(r), r.params.id!);
    return { ok: true };
  }],
  ["GET", "historique/:type/:id", async (r) => S.listRevisions(needDb(r), needUser(r), r.params.type!, r.params.id!)],
  ["GET", "espaces/:ws/journal", async (r) => S.listAudit(needDb(r), needUser(r), r.params.ws!)],
];

function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split("/").filter(Boolean);
  const b = path.split("/").filter(Boolean);
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i]!.startsWith(":")) params[a[i]!.slice(1)] = decodeURIComponent(b[i]!);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

export function readCookie(req: Request, name: string): string | null {
  const h = req.headers.get("cookie") ?? "";
  for (const part of h.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=") || null;
  }
  return null;
}

function json(status: number, payload: unknown, headers: Headers = new Headers()) {
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return new Response(JSON.stringify(payload), { status, headers });
}

/**
 * Une requête d'écriture doit venir de la même origine. L'hôte de l'en-tête Origin est comparé à
 * l'hôte demandé par le navigateur (en-tête Host / X-Forwarded-Host) : derrière un adaptateur ou un
 * proxy, l'URL interne de la requête peut différer de l'adresse publique. À défaut d'Origin, on
 * exige Sec-Fetch-Site: same-origin.
 */
export function sameOrigin(req: Request, url: URL): boolean {
  const origin = req.headers.get("origin");
  if (origin) {
    let o: URL;
    try {
      o = new URL(origin);
    } catch {
      return false;
    }
    const hosts = new Set([url.host, req.headers.get("x-forwarded-host"), req.headers.get("host")].filter((h): h is string => !!h).map((h) => h.split(",")[0]!.trim().toLowerCase()));
    return hosts.has(o.host.toLowerCase());
  }
  return req.headers.get("sec-fetch-site") === "same-origin";
}

export async function handleApi(req: Request, ctx: ApiContext): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/v1\/?/, "").replace(/\/$/, "");
  const method = req.method.toUpperCase();
  const headers = new Headers();
  try {
    let found: [Handler, Record<string, string>] | null = null;
    let pathExists = false;
    for (const [m, p, h] of routes) {
      const params = match(p, path);
      if (!params) continue;
      pathExists = true;
      if (m === method) {
        found = [h, params];
        break;
      }
    }
    if (!found) return json(pathExists ? 405 : 404, { ok: false, error: { code: pathExists ? "methode" : "introuvable", message: pathExists ? "Méthode non autorisée." : "Route inconnue." } });

    let body: unknown = undefined;
    if (method !== "GET" && method !== "HEAD") {
      if (!sameOrigin(req, url)) throw new S.AppError(403, "origine", "Requête refusée : origine différente.");
      const len = Number(req.headers.get("content-length") ?? 0);
      if (len > MAX_BODY) throw new S.AppError(413, "trop-volumineux", "Corps de requête trop volumineux.");
      const text = await req.text();
      if (text.length > MAX_BODY) throw new S.AppError(413, "trop-volumineux", "Corps de requête trop volumineux.");
      if (text) {
        try {
          body = JSON.parse(text);
        } catch {
          throw new S.AppError(400, "json", "Corps JSON invalide.");
        }
      }
    }
    const token = readCookie(req, SESSION_COOKIE);
    const user = S.withAdminRole(ctx.db && token ? await S.getSessionUser(ctx.db, token) : null, ctx.adminEmails ?? []);
    const data = await found[0]({ method, url, params: found[1], body, user, db: ctx.db, raw: req, ctx, setCookie: (v) => headers.append("set-cookie", v) });
    return json(200, { ok: true, data }, headers);
  } catch (e) {
    if (e instanceof S.AppError) return json(e.status, { ok: false, error: { code: e.code, message: e.message } }, headers);
    if (e instanceof ZodError) return json(400, { ok: false, error: { code: "validation", message: e.issues.slice(0, 5).map((i) => `${i.path.join(".") || "entrée"} : ${i.message}`).join(" ; ") } }, headers);
    if ((e as Error)?.name === "CalcInputError") return json(400, { ok: false, error: { code: "validation", message: (e as Error).message } }, headers);
    console.error("[api]", e);
    return json(500, { ok: false, error: { code: "interne", message: "Erreur interne." } }, headers);
  }
}
