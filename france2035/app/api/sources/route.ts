import { NextResponse } from "next/server";
import { LEGAL_REFS } from "@/lib/data/legal";
import { SOURCES } from "@/lib/data/sources";

export const dynamic = "force-static";

export async function GET() {
  return NextResponse.json({ sources: SOURCES, legal: LEGAL_REFS });
}
