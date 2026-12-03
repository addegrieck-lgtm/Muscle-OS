/** Session côté composants serveur (lecture du cookie HttpOnly). */
import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/api/router";
import { getDb, getServerEnv, type Db } from "./db";
import { getSessionUser, parseAdminEmails, withAdminRole, type User } from "./services";

export async function currentSession(): Promise<{ db: Db | null; user: User | null }> {
  const db = await getDb();
  if (!db) return { db: null, user: null };
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return { db, user: withAdminRole(await getSessionUser(db, token), parseAdminEmails(await getServerEnv("ADMIN_EMAILS"))) };
}
