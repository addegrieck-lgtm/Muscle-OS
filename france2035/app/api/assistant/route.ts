import { NextResponse } from "next/server";
import { z } from "zod";
import { aiConfig } from "@/lib/ai-config";
import { localAnswer, modelAnswer } from "@/lib/engines/assistant";

const body = z.object({ question: z.string().trim().min(3).max(1000), mode: z.enum(["auto", "local"]).default("auto") });

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Question invalide (3 à 1000 caractères)." }, { status: 400 });
  const { question, mode } = parsed.data;
  const cfg = aiConfig();
  if (cfg && mode === "auto") {
    try {
      return NextResponse.json(await modelAnswer(question, cfg));
    } catch (e) {
      console.error("[assistant] échec du fournisseur IA, bascule en mode local :", (e as Error).message);
      const local = localAnswer(question);
      return NextResponse.json({ ...local, notice: `Fournisseur IA indisponible (${(e as Error).message}) : ${local.notice}` });
    }
  }
  return NextResponse.json(localAnswer(question));
}

export async function GET() {
  const cfg = aiConfig();
  return NextResponse.json({ provider: cfg ? { configured: true, model: cfg.model } : { configured: false }, modes: ["local", cfg ? "modele" : null].filter(Boolean) });
}
