import { describe, expect, it } from "vitest";
import { CRITERIA, EQUAL_WEIGHTS, rankStability, weightedScore, type Scores } from "@/lib/engines/multicriteria";

const all = (v: number | null): Scores => Object.fromEntries(CRITERIA.map((c) => [c.id, v])) as Scores;

describe("analyse multicritère", () => {
  it("moyenne pondérée et couverture", () => {
    expect(weightedScore(all(4), EQUAL_WEIGHTS)).toEqual({ score: 4, coverage: 1 });
    const partial = { ...all(null), efficacite: 5, cout: 1 };
    const r = weightedScore(partial, EQUAL_WEIGHTS);
    expect(r.score).toBe(3);
    expect(r.coverage).toBeCloseTo(2 / 8, 9);
    expect(weightedScore(all(null), EQUAL_WEIGHTS).score).toBeNull();
  });

  it("une option dominante gagne tous les tirages ; des options égales se partagent", () => {
    const s = rankStability([{ id: "a", scores: all(5) }, { id: "b", scores: all(2) }], EQUAL_WEIGHTS, 100);
    expect(s.a).toBe(1);
    const t = rankStability([{ id: "a", scores: all(3) }, { id: "b", scores: all(3) }], EQUAL_WEIGHTS, 100);
    expect(t.a).toBeCloseTo(0.5, 9);
  });
});
