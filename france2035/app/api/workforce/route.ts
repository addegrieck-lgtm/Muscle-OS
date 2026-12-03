import { NextResponse } from "next/server";
import { z } from "zod";
import { EXAMPLE_INPUTS, applyScenario, simulateWorkforce, validateInputs, type WorkforceInputs } from "@/lib/engines/workforce";

const cat = z.object({ A: z.number(), B: z.number(), C: z.number(), D: z.number() });
const body = z.object({
  scenario: z.enum(["prudent", "central", "ambitieux"]).default("central"),
  inputs: z
    .object({
      headcount: z.number().positive().max(5_000_000),
      avgEmployerCost: z.number().positive(),
      hoursPerFte: z.number().positive(),
      taskShare: cat,
      automationRate: cat,
      rampYears: z.number().int().min(1).max(10),
      toolCostPerFte: z.number().min(0),
      infrastructureCost: z.number().min(0),
      maintenanceRate: z.number().min(0).max(1),
      trainingPerFte: z.number().min(0),
      securityCost: z.number().min(0),
      techFte: z.number().min(0),
      techCost: z.number().min(0),
      attritionRate: z.number().min(0).max(1),
      nonReplacementShare: z.number().min(0).max(1),
      strategy: z.enum(["sans-reduction", "redeploiement", "non-remplacement-partiel"]),
    })
    .partial()
    .optional(),
});

/** POST /api/workforce — simulation de transformation des effectifs (valeurs d'exemple par défaut). */
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Requête invalide", issues: parsed.error.issues }, { status: 400 });
  const inputs = applyScenario({ ...EXAMPLE_INPUTS, ...parsed.data.inputs } as WorkforceInputs, parsed.data.scenario);
  const errors = validateInputs(inputs);
  if (errors.length) return NextResponse.json({ error: errors.join(" ") }, { status: 422 });
  return NextResponse.json({ inputs, result: simulateWorkforce(inputs), warning: "La capacité libérée n'est pas une économie budgétaire." });
}
