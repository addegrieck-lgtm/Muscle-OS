import { describe, expect, it } from "vitest";
import { aggregateImpact, consolidate, detectWarnings, measureProfile } from "@/lib/engines/consolidation";
import type { Measure } from "@/lib/types";

const m = (over: Partial<Measure>): Measure => ({
  id: "x", title: "Mesure", domain: "finances", type: "economie", perimeter: "etat", certainty: "probable",
  initialCost: 0, annualAmount: 10, rampYears: 1, transitionCost: 0, startYear: 2026, baseKeys: ["k"], origin: "manuel", ...over,
});

describe("profil d'une mesure", () => {
  it("monte en charge linéairement et compte les coûts ponctuels", () => {
    const p = measureProfile(m({ certainty: "certaine", rampYears: 4, initialCost: 2, transitionCost: 1, startYear: 2027 }), 2026, 2032);
    expect(p.map((y) => y.gross)).toEqual([0, 2.5, 5, 7.5, 10, 10, 10]);
    expect(p[1]!.balance).toBeCloseTo(2.5 - 2 - 1, 9);
    expect(p[4]!.balance).toBeCloseTo(10 - 1, 9); // 4e année : encore en transition
    expect(p[5]!.balance).toBeCloseTo(10, 9);
  });

  it("une dépense dégrade le solde du montant total", () => {
    const p = measureProfile(m({ type: "depense", annualAmount: 5 }), 2026, 2026);
    expect(p[0]!.balance).toBe(-5);
  });

  it("applique le taux de réalisation aux économies probables uniquement", () => {
    const opts = { realization: 0.5, includeUncertain: false };
    expect(aggregateImpact([m({ certainty: "probable" })], 2026, 2026, opts)[0]).toBe(5);
    expect(aggregateImpact([m({ certainty: "certaine" })], 2026, 2026, opts)[0]).toBe(10);
    expect(aggregateImpact([m({ certainty: "incertaine" })], 2026, 2026, opts)[0]).toBe(0);
    expect(aggregateImpact([m({ certainty: "incertaine" })], 2026, 2026, { ...opts, includeUncertain: true })[0]).toBe(2.5);
  });
});

describe("contrôles de consolidation", () => {
  it("bloque les doubles comptages sur une même assiette", () => {
    const w = detectWarnings([m({ id: "a", baseKeys: ["masse-salariale:prefectures"] }), m({ id: "b", baseKeys: ["Masse-salariale:prefectures "] })]);
    expect(w.some((x) => x.code === "double-comptage" && x.level === "bloquant")).toBe(true);
  });

  it("n'assimile pas une dépense à un double comptage", () => {
    const w = detectWarnings([m({ id: "a" }), m({ id: "b", type: "depense" })]);
    expect(w.some((x) => x.code === "double-comptage")).toBe(false);
  });

  it("refuse une économie IA « certaine »", () => {
    const w = detectWarnings([m({ origin: "transformation-ia", certainty: "certaine" })]);
    expect(w.some((x) => x.code === "ia-certaine")).toBe(true);
  });

  it("sépare financements identifiés et incertains", () => {
    const s = consolidate(
      [m({ id: "a", annualAmount: 10, certainty: "certaine", baseKeys: ["a"] }), m({ id: "b", type: "recette", annualAmount: 4, certainty: "incertaine", baseKeys: ["b"] }), m({ id: "c", type: "depense", annualAmount: 3, baseKeys: [] })],
      { realization: 0.8, includeUncertain: false },
    );
    expect(s.savings).toBe(10);
    expect(s.newRevenue).toBe(4);
    expect(s.newSpending).toBe(3);
    expect(s.identifiedFinancing).toBe(10);
    expect(s.uncertainFinancing).toBe(4);
    expect(s.netBalance).toBe(7);
    expect(s.blocked).toBe(false);
  });
});
