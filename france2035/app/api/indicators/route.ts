import { NextResponse } from "next/server";
import { DATA_POINTS, LAST_UPDATE } from "@/lib/data/indicators";

export const dynamic = "force-static";

/** GET /api/indicators — jeu de données complet avec provenance. Filtre facultatif ?indicator=&kind= */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const indicator = url.searchParams.get("indicator");
  const kind = url.searchParams.get("kind");
  const data = DATA_POINTS.filter((d) => (!indicator || d.indicator === indicator) && (!kind || d.kind === kind));
  return NextResponse.json({ lastUpdate: LAST_UPDATE, count: data.length, data });
}
