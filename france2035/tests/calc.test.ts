import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson, runCalculation } from "@/lib/calc/engine";
import { CALCULATIONS, debtTrajectory, difference, nationalScenario, stabilizingBalance } from "@/lib/calc/registry";
import { SCHEMA } from "@/lib/core/schema";
import { can, assignableRoles } from "@/lib/core/permissions";
import { hashPassword, verifyPassword } from "@/lib/core/crypto";
import { evaluateScenario, type NationalScenario } from "@/lib/engines/futures";
import { ENGINES } from "@/lib/engines/registry";
import { getIndicatorView, nationalIndicators } from "@/lib/data/national";
import { globalSearch } from "@/lib/search";
import { NAV_GROUPS } from "@/lib/navigation";
import { newMeasure, newReform } from "@/lib/reform-factory";
import { existsSync } from "node:fs";

describe("moteur de calcul traçable", () => {
  it("JSON canonique indépendant de l'ordre des clés", () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe(canonicalJson({ a: [2, { c: 2, d: 1 }], b: 1 }));
    expect(() => canonicalJson({ x: Infinity })).toThrow();
  });

  it("une même entrée donne la même empreinte et le même résultat", async () => {
    const a = await runCalculation(debtTrajectory, { scenario: "central" });
    const b = await runCalculation(debtTrajectory, { measures: [], scenario: "central", overrides: {} });
    expect(a.inputHash).toBe(b.inputHash);
    expect(a.resultHash).toBe(b.resultHash);
    const c = await runCalculation(debtTrajectory, { scenario: "prudent" });
    expect(c.inputHash).not.toBe(a.inputHash);
  });

  it("la trace distingue données officielles, calculs et hypothèses", async () => {
    const t = await runCalculation(debtTrajectory, { scenario: "central" });
    const kinds = new Set(t.assumptions.map((x) => x.kind));
    expect(kinds).toEqual(new Set(["officielle", "calcul", "hypothese"]));
    expect(t.formula).toContain("D_t");
    expect(t.limits.length).toBeGreaterThan(0);
    expect(t.calcVersion).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("refuse une hypothèse inconnue", async () => {
    await expect(runCalculation(debtTrajectory, { overrides: { croissanceMagique: 9 } })).rejects.toThrow(/inconnue/);
  });

  it("solde stabilisant : s* = d(r − γ)/(1 + γ)", async () => {
    const t = await runCalculation(stabilizingBalance, { debtRatio: 100, apparentRate: 3, nominalGrowth: 3 });
    expect(t.result.stabilizingPrimaryBalancePct).toBe(0);
    const t2 = await runCalculation(stabilizingBalance, { debtRatio: 115.7, apparentRate: 2, nominalGrowth: 2.5 });
    expect(t2.result.stabilizingPrimaryBalancePct).toBeCloseTo((1.157 * (0.02 - 0.025)) / 1.025 * 100, 6);
  });

  it("différence de séries : aucune période interpolée", () => {
    const r = difference.run({ a: [{ period: "2023", value: 10 }, { period: "2024", value: 12 }], b: [{ period: "2024", value: 15 }, { period: "2025", value: 1 }], scale: 0.001, aRef: "a", bRef: "b" });
    expect(r).toEqual([{ period: "2024", value: -0.003 }]);
  });

  it("les identifiants de calcul sont uniques", () => {
    expect(new Set(CALCULATIONS.map((c) => c.id)).size).toBe(CALCULATIONS.length);
  });
});

function reformWith(id: string, measures: Parameters<typeof newMeasure>[0][]) {
  return newReform({ id, title: `Réforme ${id}`, measures: measures.map((m) => newMeasure(m)) });
}

describe("laboratoire des futurs possibles", () => {
  const base: NationalScenario = { id: "s", title: "Scénario test", objectives: ["reduction-deficit"], macroScenario: "central", assumptionsOverride: {}, reforms: [], interactions: [] };

  it("détecte un double comptage entre deux réformes différentes", () => {
    const r = evaluateScenario({
      ...base,
      reforms: [
        reformWith("r1", [{ id: "m1", title: "Économie A", type: "economie", certainty: "certaine", annualAmount: 5, baseKeys: ["masse-salariale:etat"] }]),
        reformWith("r2", [{ id: "m2", title: "Économie B", type: "economie", certainty: "certaine", annualAmount: 3, baseKeys: ["masse-salariale:etat"] }]),
      ],
    });
    expect(r.blocked).toBe(true);
    expect(r.warnings.some((w) => w.code === "double-comptage")).toBe(true);
  });

  it("applique une interaction déclarée et la trace comme ajustement", () => {
    const r = evaluateScenario({
      ...base,
      reforms: [
        reformWith("r1", [{ id: "m1", title: "Baisse d'impôt", type: "depense", certainty: "certaine", annualAmount: 10, baseKeys: ["impot:ir"] }]),
        reformWith("r2", [{ id: "m2", title: "Hausse de la TVA", type: "recette", certainty: "probable", annualAmount: 8, baseKeys: ["impot:tva"] }]),
      ],
      interactions: [{ id: "i1", fromMeasureId: "m1", toMeasureId: "m2", effect: "reduit", factor: 0.25, rationale: "La baisse d'impôt réduit l'assiette de la hausse" }],
    });
    expect(r.adjustments).toEqual([{ interactionId: "i1", measureId: "m2", before: 8, after: 6, rationale: "La baisse d'impôt réduit l'assiette de la hausse" }]);
    expect(r.deltas.map((d) => d.horizon)).toEqual([1, 3, 5, 10]);
  });

  it("signale une interaction invalide, des mesures de sens opposé et un objectif non atteint", () => {
    const r = evaluateScenario({
      ...base,
      reforms: [
        reformWith("r1", [{ id: "m1", title: "Plan hôpital", type: "depense", certainty: "certaine", annualAmount: 6, baseKeys: ["sante:hopital"] }]),
        reformWith("r2", [{ id: "m2", title: "Économies hospitalières", type: "economie", certainty: "probable", annualAmount: 2, baseKeys: ["sante:hopital"] }]),
      ],
      interactions: [{ id: "i1", fromMeasureId: "m1", toMeasureId: "inexistante", effect: "reduit", factor: 0.1, rationale: "Erreur de saisie" }],
    });
    const codes = r.warnings.map((w) => w.code);
    expect(codes).toContain("interaction-invalide");
    expect(codes).toContain("sens-oppose");
    expect(codes).toContain("objectif-non-atteint");
    expect(r.blocked).toBe(true);
  });

  it("le calcul enregistré est reproductible", async () => {
    const input = { ...base, reforms: [reformWith("r1", [{ id: "m1", title: "Économie A", type: "economie", certainty: "certaine", annualAmount: 5, baseKeys: ["x"] }])] };
    const a = await runCalculation(nationalScenario, input);
    const b = await runCalculation(nationalScenario, JSON.parse(JSON.stringify(input)));
    expect(a.resultHash).toBe(b.resultHash);
  });
});

describe("socle : schéma, permissions, cryptographie", () => {
  it("la migration SQL est identique au schéma appliqué par l'application", () => {
    const file = readFileSync(new URL("../migrations/0001_socle.sql", import.meta.url), "utf8");
    const stmts = file.split("\n").filter((l) => l.trim() && !l.startsWith("--")).map((l) => l.replace(/;$/, ""));
    expect(stmts).toEqual(SCHEMA);
  });

  it("matrice de permissions", () => {
    expect(can("lecteur", "workspace.read", "institution")).toBe(true);
    expect(can("lecteur", "confidential.read", "institution")).toBe(false);
    expect(can("editeur", "content.create", "institution")).toBe(true);
    expect(can("editeur", "content.publish", "institution")).toBe(false);
    expect(can("administrateur", "members.manage", "institution")).toBe(true);
    expect(can("proprietaire", "members.manage", "personnel")).toBe(false);
    expect(can(null, "workspace.read", "institution")).toBe(false);
    expect(assignableRoles("editeur")).toEqual(["editeur", "lecteur"]);
  });

  it("mots de passe : PBKDF2 salé, vérification correcte", async () => {
    const h1 = await hashPassword("motdepasse-solide");
    const h2 = await hashPassword("motdepasse-solide");
    expect(h1).not.toBe(h2);
    expect(await verifyPassword("motdepasse-solide", h1)).toBe(true);
    expect(await verifyPassword("autre-mot-de-passe", h1)).toBe(false);
    expect(await verifyPassword("x", "format-invalide")).toBe(false);
  });
});

describe("tableau de bord national, recherche et moteurs", () => {
  it("affiche les 13 indicateurs demandés, chacun disponible ou explicitement absent", () => {
    const v = nationalIndicators();
    expect(v.map((x) => x.def.id)).toEqual(["pib", "croissance", "inflation", "chomage", "dette", "solde-public", "depenses", "recettes", "prelevements", "solde-commercial", "emploi", "productivite", "population"]);
    for (const x of v) if (x.available) expect(x.latest).not.toBeNull();
  });

  it("le solde commercial est un calcul de la plateforme, jamais présenté comme officiel", () => {
    const v = getIndicatorView("solde-commercial")!;
    expect(v.kind).toBe("calcul");
    expect(v.primary!.points.every((p) => p.kind === "calcul")).toBe(true);
    expect(v.components).toHaveLength(2);
  });

  it("les projections du FMI ne portent que sur les années non publiées par Eurostat", () => {
    const v = getIndicatorView("dette")!;
    const last = v.latest!.period;
    const fmi = v.others.find((o) => o.spec.role === "projection")!;
    for (const p of fmi.points) expect(p.kind).toBe(p.period > last ? "projection" : "estimation");
  });

  it("recherche globale : accents ignorés, résultats réels", () => {
    const r = globalSearch("chomage");
    expect(r[0]?.href).toBe("/indicateurs/chomage");
    expect(globalSearch("x")).toEqual([]);
    expect(globalSearch("zzzzzz")).toEqual([]);
  });

  it("neuf moteurs, chacun avec une page existante et des calculs enregistrés", () => {
    expect(ENGINES).toHaveLength(9);
    const calcIds = new Set(CALCULATIONS.map((c) => c.id));
    for (const e of ENGINES) {
      for (const c of e.calcIds) expect(calcIds.has(c), `${e.id} → ${c}`).toBe(true);
      const page = e.route === "/" ? "app/page.tsx" : `app${e.route}/page.tsx`;
      expect(existsSync(new URL(`../${page}`, import.meta.url)), page).toBe(true);
    }
  });

  it("chaque entrée de navigation correspond à une page", () => {
    for (const g of NAV_GROUPS) for (const i of g.items) {
      const page = i.href === "/" ? "app/page.tsx" : `app${i.href}/page.tsx`;
      expect(existsSync(new URL(`../${page}`, import.meta.url)), page).toBe(true);
    }
  });
});
