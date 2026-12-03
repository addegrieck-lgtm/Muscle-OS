import { describe, expect, it } from "vitest";
import { BASE_2025, SCENARIOS, compareToBaseline, debtStabilizingPrimaryBalance, project, sensitivity } from "@/lib/engines/budget";
import type { Measure } from "@/lib/types";

const central = SCENARIOS.central.assumptions;

const saving = (over: Partial<Measure> = {}): Measure => ({
  id: "m1", title: "Économie test", domain: "finances", type: "economie", perimeter: "apu", certainty: "certaine",
  initialCost: 0, annualAmount: 10, rampYears: 1, transitionCost: 0, startYear: 2026, baseKeys: ["test"], origin: "manuel", ...over,
});

describe("dynamique de la dette", () => {
  it("reproduit l'identité comptable dette_t = dette_{t-1} − solde_t", () => {
    const rows = project(BASE_2025, central, []);
    let prev = BASE_2025.debt;
    for (const r of rows) {
      expect(r.debt).toBeCloseTo(prev - r.balance, 6);
      expect(r.balance).toBeCloseTo(r.primaryBalance - r.interest, 6);
      prev = r.debt;
    }
  });

  it("calcule les intérêts de la première année avec le taux apparent de départ", () => {
    const [first] = project(BASE_2025, central, []);
    expect(first!.interest).toBeCloseTo(0.0196 * BASE_2025.debt, 6);
  });

  it("sans croissance ni inflation ni taux, la dette croît exactement du déficit primaire", () => {
    const a = { ...central, realGrowth: 0, inflation: 0, marginalRate: 0, multiplier: 0, semiElasticity: 0 };
    const base = { ...BASE_2025, apparentRate: 0 };
    const rows = project(base, a, []);
    expect(rows[0]!.debt).toBeCloseTo(BASE_2025.debt + 87.8, 6);
    expect(rows[9]!.debt).toBeCloseTo(BASE_2025.debt + 878, 6);
  });

  it("une économie certaine de 10 Md€ sans multiplicateur améliore le solde de 10 Md€ la première année", () => {
    const a = { ...central, multiplier: 0 };
    const { deltas } = compareToBaseline(BASE_2025, a, [saving()]);
    expect(deltas[0]!.balanceDelta).toBeCloseTo(10, 6);
    // Les années suivantes, les intérêts économisés s'ajoutent : l'effet cumulé dépasse 10 Md€.
    expect(deltas[3]!.balanceDelta).toBeGreaterThan(10);
    expect(deltas[3]!.debtDelta).toBeLessThan(-90);
  });

  it("le multiplicateur et la semi-élasticité réduisent l'effet net d'une consolidation", () => {
    const a = { ...central, multiplier: 0.6, semiElasticity: 0.6 };
    const { deltas } = compareToBaseline(BASE_2025, a, [saving()]);
    expect(deltas[0]!.balanceDelta).toBeCloseTo(10 * (1 - 0.36), 6);
  });

  it("une recette incertaine n'est pas comptée par défaut", () => {
    const { deltas } = compareToBaseline(BASE_2025, central, [saving({ type: "recette", certainty: "incertaine" })]);
    expect(deltas[0]!.balanceDelta).toBe(0);
  });

  it("les trois scénarios sont ordonnés (prudent ≥ central ≥ ambitieux en dette 2035)", () => {
    const d = (k: keyof typeof SCENARIOS) => project(BASE_2025, SCENARIOS[k].assumptions, []).at(-1)!.debtPct;
    expect(d("prudent")).toBeGreaterThan(d("central"));
    expect(d("central")).toBeGreaterThan(d("ambitieux"));
  });

  it("analyse de sensibilité : plus de croissance, moins de dette", () => {
    const s = sensitivity(BASE_2025, central, []);
    const g = s.rows.find((r) => r.parameter === "Croissance réelle")!;
    expect(g.high.debtPct).toBeLessThan(s.reference);
    expect(g.low.debtPct).toBeGreaterThan(s.reference);
  });

  it("solde primaire stabilisant : nul quand r = γ", () => {
    expect(debtStabilizingPrimaryBalance(115.7, 3, 3)).toBeCloseTo(0, 9);
    expect(debtStabilizingPrimaryBalance(100, 2, 3)).toBeLessThan(0);
  });
});
