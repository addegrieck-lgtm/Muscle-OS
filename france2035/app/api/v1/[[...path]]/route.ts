import { handleApi } from "@/lib/api/router";
import { getDb, getServerEnv } from "@/lib/core/db";
import { parseAdminEmails } from "@/lib/core/services";

export const dynamic = "force-dynamic";

async function handle(req: Request) {
  return handleApi(req, { db: await getDb(), adminEmails: parseAdminEmails(await getServerEnv("ADMIN_EMAILS")) });
}

export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
