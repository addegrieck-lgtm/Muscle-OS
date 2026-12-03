import { describe, expect, it } from "vitest";
import { EXAMPLE_INPUTS, applyScenario, simulateWorkforce, validateInputs } from "@/lib/engines/workforce";

describe("simulateur d'effectifs", () => {
  it("calcule la capacité libérée à maturité", () => {
    const r = simulateWorkforce(EXAMPLE_INPUTS);
    // 15×0,7 + 25×0,4 + 30×0,15 = 25 % du temps
    expect(r.capacityShare).toBeCloseTo(0.25, 9);
    expect(r.capacityAtMaturityFte).toBeCloseTo(250, 9);
    expect(r.years[2]!.capacityFreedFte).toBeCloseTo(250, 9);
    expect(r.years[0]!.capacityFreedFte).toBeCloseTo(250 / 3, 9);
  });

  it("sans non-remplacement, aucune économie budgétaire malgré la capacité libérée", () => {
    for (const strategy of ["sans-reduction", "redeploiement"] as const) {
      const r = simulateWorkforce({ ...EXAMPLE_INPUTS, strategy });
      expect(r.years.every((y) => y.grossSavings === 0)).toBe(true);
      expect(r.years.every((y) => y.headcount === EXAMPLE_INPUTS.headcount)).toBe(true);
      expect(r.years[9]!.cumulativeNet).toBeLessThan(0);
    }
  });

  it("les non-remplacements ne dépassent jamais la capacité libérée ni les départs", () => {
    const r = simulateWorkforce({ ...EXAMPLE_INPUTS, nonReplacementShare: 1, attritionRate: 0.2 });
    for (const y of r.years) {
      expect(y.nonReplacedCumulative).toBeLessThanOrEqual(y.capacityFreedFte + 1e-9);
      expect(y.reinvestedFte).toBeGreaterThanOrEqual(-1e-9);
    }
  });

  it("économie brute = non-remplacements cumulés × coût employeur", () => {
    const r = simulateWorkforce(EXAMPLE_INPUTS);
    for (const y of r.years) expect(y.grossSavings).toBeCloseTo(y.nonReplacedCumulative * EXAMPLE_INPUTS.avgEmployerCost, 6);
  });

  it("refuse l'automatisation des tâches D et une répartition incohérente", () => {
    expect(validateInputs({ ...EXAMPLE_INPUTS, automationRate: { ...EXAMPLE_INPUTS.automationRate, D: 0.1 } })).not.toHaveLength(0);
    expect(() => simulateWorkforce({ ...EXAMPLE_INPUTS, taskShare: { A: 50, B: 50, C: 50, D: 0 } })).toThrow();
  });

  it("le scénario prudent libère moins de capacité que l'ambitieux", () => {
    const p = simulateWorkforce(applyScenario(EXAMPLE_INPUTS, "prudent"));
    const a = simulateWorkforce(applyScenario(EXAMPLE_INPUTS, "ambitieux"));
    expect(p.capacityAtMaturityFte).toBeLessThan(a.capacityAtMaturityFte);
  });
});
