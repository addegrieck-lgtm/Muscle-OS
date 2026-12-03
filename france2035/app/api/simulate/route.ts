import { NextResponse } from "next/server";
import { z } from "zod";
import { BASE_2025, SCENARIOS, compareToBaseline, sensitivity } from "@/lib/engines/budget";
import { consolidate } from "@/lib/engines/consolidation";
import { measureSchema } from "@/lib/types";

const assumptions = z.object({
  realGrowth: z.number().min(-5).max(8),
  inflation: z.number().min(-2).max(10),
  marginalRate: z.number().min(-1).max(15),
  rolloverShare: z.number().min(0.01).max(1),
  realization: z.number().min(0).max(1),
  includeUncertain: z.boolean(),
  multiplier: z.number().min(0).max(3),
  semiElasticity: z.number().min(0).max(2),
  primaryTrend: z.number().min(-2).max(2),
});

const body = z.object({
  scenario: z.enum(["prudent", "central", "ambitieux"]).default("central"),
  assumptions: assumptions.partial().optional(),
  measures: z.array(measureSchema).max(500).default([]),
});

/** POST /api/simulate — trajectoire 2026-2035 avec et sans mesures, écarts à 1/3/5/10 ans, sensibilité, contrôles. */
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Requête invalide", issues: parsed.error.issues }, { status: 400 });
  const a = { ...SCENARIOS[parsed.data.scenario].assumptions, ...parsed.data.assumptions };
  const { baseline, withReforms, deltas } = compareToBaseline(BASE_2025, a, parsed.data.measures);
  return NextResponse.json({
    base: BASE_2025,
    assumptions: a,
    consolidation: consolidate(parsed.data.measures, { realization: a.realization, includeUncertain: a.includeUncertain }),
    baseline,
    withReforms,
    deltas,
    sensitivity: sensitivity(BASE_2025, a, parsed.data.measures),
    warning: "Projection conditionnelle aux hypothèses ; ce n'est pas une prévision.",
  });
}
