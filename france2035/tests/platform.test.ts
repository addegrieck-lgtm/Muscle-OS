/**
 * Tests de bout en bout du socle via l'API centrale, sur une vraie base SQLite (même SQL que D1).
 */
import { beforeEach, describe, expect, it } from "vitest";
import { handleApi } from "@/lib/api/router";
import { ensureSchema } from "@/lib/core/db";
import { sqliteDb } from "./helpers/sqlite";

const ORIGIN = "https://france2035.test";
let db: ReturnType<typeof sqliteDb>;

async function call(method: string, path: string, body?: unknown, cookie?: string, headers: Record<string, string> = {}) {
  const h: Record<string, string> = { origin: ORIGIN, "content-type": "application/json", ...headers };
  if (cookie) h.cookie = cookie;
  const res = await handleApi(new Request(`${ORIGIN}/api/v1/${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }), { db, adminEmails: ["admin@b.fr"] });
  const json = (await res.json()) as { ok: boolean; data?: any; error?: { code: string; message: string } };
  const setCookie = res.headers.get("set-cookie");
  return { status: res.status, ...json, cookie: setCookie ? setCookie.split(";")[0]! : undefined };
}

async function signup(email: string, name = "Utilisateur Test") {
  const r = await call("POST", "auth/inscription", { email, name, password: "motdepasse-solide" });
  expect(r.status).toBe(200);
  return { cookie: r.cookie!, user: r.data.user };
}

async function personalSpace(cookie: string) {
  const r = await call("GET", "espaces", undefined, cookie);
  return r.data.find((w: any) => w.kind === "personnel");
}

beforeEach(async () => {
  db = sqliteDb();
  await ensureSchema(db);
});

describe("authentification et sessions", () => {
  it("inscrit, crée l'espace personnel et ouvre une session HttpOnly", async () => {
    const res = await handleApi(
      new Request(`${ORIGIN}/api/v1/auth/inscription`, { method: "POST", headers: { origin: ORIGIN }, body: JSON.stringify({ email: "Ana@Exemple.fr", name: "Ana", password: "motdepasse-solide" }) }),
      { db },
    );
    expect(res.status).toBe(200);
    const sc = res.headers.get("set-cookie")!;
    expect(sc).toContain("HttpOnly");
    expect(sc).toContain("SameSite=Lax");
    expect(sc).toContain("Secure");
    const body = (await res.json()) as any;
    expect(body.data.user.email).toBe("ana@exemple.fr");
    // Aucun rôle d'administration par inscription (pas de « premier arrivé administrateur »).
    expect(body.data.user.platformRole).toBe("membre");
    // Le mot de passe n'est jamais stocké en clair ; le jeton non plus.
    const u = db.raw.prepare("SELECT password_hash FROM users").get() as any;
    expect(u.password_hash).toMatch(/^pbkdf2-sha256\$100000\$/);
    const token = sc.split(";")[0]!.split("=")[1]!;
    const s = db.raw.prepare("SELECT token_hash FROM sessions").get() as any;
    expect(s.token_hash).not.toBe(token);
  });

  it("refuse un mot de passe trop court et un doublon", async () => {
    const short = await call("POST", "auth/inscription", { email: "a@b.fr", name: "Abc", password: "court" });
    expect(short.status).toBe(400);
    await signup("a@b.fr");
    const dup = await call("POST", "auth/inscription", { email: "A@B.FR", name: "Abc", password: "motdepasse-solide" });
    expect(dup.status).toBe(409);
  });

  it("connecte, rejette un mauvais mot de passe et limite les tentatives", async () => {
    await signup("b@b.fr");
    const ok = await call("POST", "auth/connexion", { email: "b@b.fr", password: "motdepasse-solide" });
    expect(ok.status).toBe(200);
    const bad = await call("POST", "auth/connexion", { email: "b@b.fr", password: "mauvais-mot-de-passe" });
    expect(bad.status).toBe(401);
    let last = 0;
    for (let i = 0; i < 10; i++) last = (await call("POST", "auth/connexion", { email: "b@b.fr", password: "mauvais-mot-de-passe" })).status;
    expect(last).toBe(429);
  });

  it("déconnecte : la session n'est plus valide", async () => {
    const { cookie } = await signup("c@b.fr");
    expect((await call("GET", "session", undefined, cookie)).data.user.email).toBe("c@b.fr");
    await call("POST", "auth/deconnexion", {}, cookie);
    expect((await call("GET", "session", undefined, cookie)).data.user).toBeNull();
  });

  it("bloque les écritures d'une autre origine (CSRF)", async () => {
    const { cookie } = await signup("d@b.fr");
    const ws = await personalSpace(cookie);
    const r = await call("POST", `espaces/${ws.id}/projets`, { title: "Projet", kind: "etude" }, cookie, { origin: "https://malveillant.example" });
    expect(r.status).toBe(403);
    expect(r.error!.code).toBe("origine");
  });

  it("répond 503 explicite sans base de données", async () => {
    const res = await handleApi(new Request(`${ORIGIN}/api/v1/espaces`), { db: null });
    expect(res.status).toBe(503);
    const pub = await handleApi(new Request(`${ORIGIN}/api/v1/indicateurs`), { db: null });
    expect(pub.status).toBe(200);
  });
});

describe("espaces, rôles et isolation", () => {
  it("isole les espaces personnels : un autre utilisateur reçoit 404", async () => {
    const a = await signup("a1@b.fr");
    const b = await signup("b1@b.fr");
    const wsA = await personalSpace(a.cookie);
    await call("POST", `espaces/${wsA.id}/documents`, { title: "Note privée", content: "secret" }, a.cookie);
    expect((await call("GET", `espaces/${wsA.id}/documents`, undefined, b.cookie)).status).toBe(404);
    expect((await call("GET", `espaces/${wsA.id}`, undefined)).status).toBe(401);
  });

  it("interdit tout partage d'un espace personnel", async () => {
    const a = await signup("a2@b.fr");
    await signup("b2@b.fr");
    const ws = await personalSpace(a.cookie);
    const r = await call("POST", `espaces/${ws.id}/membres`, { email: "b2@b.fr", role: "lecteur" }, a.cookie);
    expect(r.status).toBe(403);
  });

  it("applique les rôles d'un espace institutionnel et masque les documents confidentiels aux lecteurs", async () => {
    const owner = await signup("owner@b.fr");
    const reader = await signup("reader@b.fr");
    const editor = await signup("editor@b.fr");
    const ws = (await call("POST", "espaces", { name: "Commune de Test", organisationType: "collectivite" }, owner.cookie)).data;
    expect((await call("POST", `espaces/${ws.id}/membres`, { email: "reader@b.fr", role: "lecteur" }, owner.cookie)).status).toBe(200);
    expect((await call("POST", `espaces/${ws.id}/membres`, { email: "editor@b.fr", role: "editeur" }, owner.cookie)).status).toBe(200);
    expect((await call("POST", `espaces/${ws.id}/membres`, { email: "inconnu@b.fr", role: "lecteur" }, owner.cookie)).status).toBe(404);

    const conf = (await call("POST", `espaces/${ws.id}/documents`, { title: "Budget prévisionnel", content: "chiffres", classification: "confidentiel" }, editor.cookie)).data;
    await call("POST", `espaces/${ws.id}/documents`, { title: "Compte rendu", content: "texte" }, editor.cookie);

    const asReader = await call("GET", `espaces/${ws.id}/documents`, undefined, reader.cookie);
    expect(asReader.data.map((d: any) => d.title)).toEqual(["Compte rendu"]);
    expect((await call("GET", `documents/${conf.id}`, undefined, reader.cookie)).status).toBe(404);
    expect((await call("POST", `espaces/${ws.id}/documents`, { title: "Essai" }, reader.cookie)).status).toBe(403);
    // Un éditeur ne gère ni les membres ni le journal ; il ne peut pas supprimer.
    expect((await call("POST", `espaces/${ws.id}/membres`, { email: "reader@b.fr", role: "administrateur" }, editor.cookie)).status).toBe(403);
    expect((await call("GET", `espaces/${ws.id}/journal`, undefined, editor.cookie)).status).toBe(403);
    expect((await call("DELETE", `documents/${conf.id}`, undefined, editor.cookie)).status).toBe(403);
    // Le journal d'audit trace les interventions.
    const log = await call("GET", `espaces/${ws.id}/journal`, undefined, owner.cookie);
    expect(log.data.map((e: any) => e.action)).toEqual(expect.arrayContaining(["espace.creation", "membre.ajout", "document.creation"]));
    // Le membre ajouté est notifié.
    const notes = await call("GET", "notifications", undefined, reader.cookie);
    expect(notes.data.some((n: any) => n.kind === "membre")).toBe(true);
  });
});

describe("documents : historique et publication explicite", () => {
  it("versionne chaque modification et ne publie que sur action explicite", async () => {
    const a = await signup("pub@b.fr");
    const ws = await personalSpace(a.cookie);
    const doc = (await call("POST", `espaces/${ws.id}/documents`, { title: "Analyse", content: "v1" }, a.cookie)).data;
    expect((await call("GET", "publications")).data).toHaveLength(0);
    await call("PATCH", `documents/${doc.id}`, { content: "v2" }, a.cookie);
    const hist = await call("GET", `historique/document/${doc.id}`, undefined, a.cookie);
    expect(hist.data.map((h: any) => h.version)).toEqual([2, 1]);
    expect(hist.data[1].data.content).toBe("v1");

    expect((await call("POST", `documents/${doc.id}/publication`, { publish: true }, a.cookie)).status).toBe(200);
    const pubs = await call("GET", "publications");
    expect(pubs.data.map((p: any) => p.title)).toEqual(["Analyse"]);
    expect((await call("GET", `publications/${doc.id}`)).data.content).toBe("v2");
  });

  it("refuse de publier un document confidentiel", async () => {
    const a = await signup("conf@b.fr");
    const ws = (await call("POST", "espaces", { name: "Laboratoire de recherche", organisationType: "recherche" }, a.cookie)).data;
    const doc = (await call("POST", `espaces/${ws.id}/documents`, { title: "Note", classification: "confidentiel" }, a.cookie)).data;
    expect((await call("POST", `documents/${doc.id}/publication`, { publish: true }, a.cookie)).status).toBe(409);
  });
});

describe("scénarios et traçabilité des calculs", () => {
  it("enregistre un scénario avec sa trace et le recalcul est reproductible", async () => {
    const a = await signup("calc@b.fr");
    const ws = await personalSpace(a.cookie);
    const s = await call("POST", `espaces/${ws.id}/scenarios`, { title: "Trajectoire centrale", calcId: "dette.trajectoire", inputs: { scenario: "central" } }, a.cookie);
    expect(s.status).toBe(200);
    expect(s.data.trace.calcVersion).toBe("1.0.0");
    expect(s.data.trace.inputHash).toMatch(/^[0-9a-f]{64}$/);
    expect(s.data.trace.assumptions.some((x: any) => x.kind === "hypothese")).toBe(true);
    expect(s.data.trace.limits.length).toBeGreaterThan(0);
    const rerun = await call("POST", `scenarios/${s.data.id}/recalcul`, {}, a.cookie);
    expect(rerun.data.reproduced).toBe(true);
    const detail = await call("GET", `scenarios/${s.data.id}`, undefined, a.cookie);
    expect(detail.data.runs).toHaveLength(2);
  });

  it("refuse une entrée de calcul invalide avec un message lisible", async () => {
    const r = await call("POST", "calculs/dette.solde-stabilisant/executer", { debtRatio: "beaucoup" });
    expect(r.status).toBe(400);
    expect(r.error!.message).toContain("debtRatio");
  });
});

describe("RGPD", () => {
  it("exporte puis efface les données du compte", async () => {
    const a = await signup("rgpd@b.fr");
    const ws = await personalSpace(a.cookie);
    await call("POST", `espaces/${ws.id}/documents`, { title: "Brouillon", content: "x" }, a.cookie);
    const exp = await call("GET", "moi/export", undefined, a.cookie);
    expect(exp.data.user.email).toBe("rgpd@b.fr");
    expect(exp.data.personalSpace.documents).toHaveLength(1);
    expect((await call("DELETE", "moi", undefined, a.cookie)).status).toBe(200);
    expect((db.raw.prepare("SELECT COUNT(*) AS n FROM documents").get() as any).n).toBe(0);
    const u = db.raw.prepare("SELECT email, deleted_at FROM users").get() as any;
    expect(u.email).not.toContain("rgpd");
    expect(u.deleted_at).not.toBeNull();
    expect((await call("GET", "session", undefined, a.cookie)).data.user).toBeNull();
  });
});

describe("connecteurs (administration)", () => {
  it("réserve la vérification en ligne aux adresses ADMIN_EMAILS et enregistre le résultat", async () => {
    const member = await signup("membre@b.fr");
    const admin = await signup("admin@b.fr");
    const fakeFetch = (async () => new Response("<message:StructureSpecificData></message:StructureSpecificData>", { status: 200 })) as typeof fetch;
    const denied = await handleApi(new Request(`${ORIGIN}/api/v1/connecteurs/insee/verifier`, { method: "POST", headers: { origin: ORIGIN, cookie: member.cookie } }), { db, fetchImpl: fakeFetch, adminEmails: ["admin@b.fr"] });
    expect(denied.status).toBe(403);
    expect(member.user.platformRole).toBe("membre");
    expect(admin.user.platformRole).toBe("admin");
    const res = await handleApi(new Request(`${ORIGIN}/api/v1/connecteurs/insee/verifier`, { method: "POST", headers: { origin: ORIGIN, cookie: admin.cookie } }), { db, fetchImpl: fakeFetch, adminEmails: ["admin@b.fr"] });
    const body = (await res.json()) as any;
    // Réponse SDMX vide : le connecteur signale l'échec au lieu d'inventer une valeur.
    expect(body.data.status).toBe("echec");
    const list = await call("GET", "connecteurs");
    expect(list.data.liveChecks[0].connector_id).toBe("insee");
  });
});

describe("contrôle d'origine derrière un proxy", () => {
  it("accepte l'origine publique quand l'URL interne diffère, refuse une autre origine", async () => {
    const { sameOrigin } = await import("@/lib/api/router");
    const req = (origin: string | null) => new Request("http://interne:3000/api/v1/x", { method: "POST", headers: { ...(origin ? { origin } : {}), host: "france2035.example.dev" } });
    expect(sameOrigin(req("https://france2035.example.dev"), new URL("http://interne:3000/api/v1/x"))).toBe(true);
    expect(sameOrigin(req("https://evil.example"), new URL("http://interne:3000/api/v1/x"))).toBe(false);
    expect(sameOrigin(req("pas une url"), new URL("http://interne:3000/api/v1/x"))).toBe(false);
    expect(sameOrigin(req(null), new URL("http://interne:3000/api/v1/x"))).toBe(false);
  });
});
