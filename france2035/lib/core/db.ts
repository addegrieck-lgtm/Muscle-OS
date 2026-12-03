/**
 * Accès à la base. Production : Cloudflare D1 (offre gratuite), lié sous le nom `DB`.
 * L'interface `Db` est le sous-ensemble de l'API D1 utilisé par la plateforme ; les tests l'implémentent
 * avec SQLite (node:sqlite), ce qui garantit le même SQL partout.
 *
 * Sans base liée (développement sans Wrangler, build statique), `getDb()` renvoie null et les
 * fonctions qui en dépendent répondent explicitement « espace de travail indisponible » :
 * rien n'est simulé.
 */
import { SCHEMA, SCHEMA_VERSION } from "./schema";

export interface DbStatement {
  bind(...values: unknown[]): DbStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta?: { changes?: number } }>;
}

export interface Db {
  prepare(sql: string): DbStatement;
  batch(statements: DbStatement[]): Promise<unknown[]>;
}

const ready = new WeakMap<object, Promise<void>>();

/** Crée les tables manquantes (idempotent), une seule fois par instance de base. */
export function ensureSchema(db: Db): Promise<void> {
  let p = ready.get(db);
  if (!p) {
    p = (async () => {
      await db.batch(SCHEMA.map((s) => db.prepare(s)));
      await db.prepare("INSERT INTO meta (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(String(SCHEMA_VERSION)).run();
    })();
    p.catch(() => ready.delete(db));
    ready.set(db, p);
  }
  return p;
}

/** Base D1 de la requête courante, schéma garanti ; null si aucune base n'est liée. */
export async function getDb(): Promise<Db | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext({ async: true });
    const db = (env as unknown as { DB?: Db }).DB;
    if (!db) return null;
    await ensureSchema(db);
    return db;
  } catch {
    return null;
  }
}

/** Variable d'environnement serveur (Cloudflare : variables et secrets du Worker ; Node : process.env). */
export async function getServerEnv(name: string): Promise<string | undefined> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext({ async: true });
    const v = (env as unknown as Record<string, unknown>)[name];
    if (typeof v === "string") return v;
  } catch {
    /* hors Cloudflare */
  }
  return process.env[name];
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(): string {
  return crypto.randomUUID();
}
