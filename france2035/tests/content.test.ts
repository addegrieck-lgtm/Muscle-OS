import { describe, expect, it } from "vitest";
import { referencedIds } from "@/components/rich-text";
import { LESSONS } from "@/lib/data/academy";
import { DOMAINS } from "@/lib/data/domains";
import { DATA_POINTS } from "@/lib/data/indicators";
import { LEGAL_REFS } from "@/lib/data/legal";
import { PILOT_STUDIES, TECHNOLOGIES, ADMINISTRATIONS } from "@/lib/data/state-ai";
import { COMPARISON_PROBLEMS, OQTF_STUDY, PROBLEM_SECTION_TITLES, PROBLEM_STUDIES } from "@/lib/data/studies";
import { buildAdminReform } from "@/lib/engines/admin-reform";
import { programToMarkdown } from "@/lib/export";
import { allowedStatuses, newMeasure, newReform } from "@/lib/reform-factory";

const ids = new Set(DATA_POINTS.map((d) => d.id));
const legal = new Set(LEGAL_REFS.map((r) => r.id));

describe("intégrité des contenus", () => {
  it("toutes les références {{id}} des cours, études et comparateur existent", () => {
    const texts = [
      ...LESSONS.flatMap((l) => l.levels.flatMap((lv) => lv.paragraphs)),
      ...PROBLEM_STUDIES.flatMap((s) => s.sections.map((x) => x.content ?? "")),
      ...COMPARISON_PROBLEMS.flatMap((p) => [p.context, ...p.options.flatMap((o) => Object.values(o))]),
    ];
    for (const t of texts) for (const id of referencedIds(t)) expect(ids.has(id), id).toBe(true);
  });

  it("les 12 domaines existent et leurs données sont résolues", () => {
    expect(DOMAINS).toHaveLength(12);
    for (const d of DOMAINS) for (const p of d.dataPoints) expect(ids.has(p), `${d.slug}:${p}`).toBe(true);
  });

  it("chaque étude de problème suit la grille en 14 rubriques", () => {
    for (const s of PROBLEM_STUDIES) expect(s.sections.map((x) => x.title)).toEqual([...PROBLEM_SECTION_TITLES]);
  });

  it("une rubrique « à documenter » n'a pas de contenu inventé", () => {
    for (const s of PROBLEM_STUDIES) for (const sec of s.sections) expect(sec.nature === "a-documenter").toBe(sec.content === null);
  });

  it("les références juridiques citées existent dans le registre", () => {
    for (const s of PILOT_STUDIES) for (const l of s.legal) expect(legal.has(l), l).toBe(true);
    for (const c of OQTF_STUDY.constraints) expect(legal.has(c.id), c.id).toBe(true);
  });

  it("les études pilotes renvoient à des technologies et administrations connues", () => {
    const tech = new Set(TECHNOLOGIES.map((t) => t.id));
    const adm = new Set(ADMINISTRATIONS.map((a) => a.id));
    for (const s of PILOT_STUDIES) {
      expect(adm.has(s.administration), s.id).toBe(true);
      for (const p of s.processes) for (const t of p.technologies) expect(tech.has(t), t).toBe(true);
    }
  });

  it("aucune catégorie D n'est associée à une technologie d'automatisation", () => {
    for (const s of PILOT_STUDIES) for (const p of s.processes.filter((x) => x.category === "D")) expect(p.technologies).toEqual([]);
  });

  it("aucun effectif ni coût d'administration n'est saisi sans source", () => {
    for (const a of ADMINISTRATIONS) {
      expect(a.headcount).toBeNull();
      expect(a.payroll).toBeNull();
    }
  });

  it("les quiz ont une bonne réponse valide", () => {
    for (const l of LESSONS) for (const q of l.quiz) expect(q.answer).toBeLessThan(q.choices.length);
  });
});

describe("réformes et export", () => {
  it("le statut n'avance que d'une étape à la fois", () => {
    expect(allowedStatuses("brouillon")).toEqual(["brouillon", "analyse-en-cours"]);
    expect(allowedStatuses("validation-financiere")).toContain("adoptee");
    expect(allowedStatuses("brouillon")).not.toContain("adoptee");
  });

  it("l'export Markdown contient le budget consolidé, les 18 rubriques et les alertes", () => {
    const md = programToMarkdown({
      version: 1,
      name: "Test",
      reforms: [newReform({ title: "R1", measures: [newMeasure({ title: "M1", annualAmount: 2, baseKeys: ["k"] }), newMeasure({ title: "M2", annualAmount: 3, baseKeys: ["k"] })] })],
    });
    expect(md).toContain("# Test");
    expect(md).toContain("Budget consolidé");
    expect(md).toContain("### 18. Scénarios alternatifs");
    expect(md).toContain("⛔");
    expect(md).toContain("_À documenter._");
  });

  it("le constructeur de réforme administrative reconnaît les préfectures sans inventer de chiffres", () => {
    const s = buildAdminReform("Automatiser une partie du traitement documentaire des préfectures grâce à des agents IA.");
    expect(s.administration).toMatch(/Préfectures/);
    expect(s.technologies.map((t) => t.id)).toEqual(expect.arrayContaining(["agents", "ocr"]));
    expect(s.legal.map((l) => l.id)).toContain("ai-act");
    expect(JSON.stringify(s)).not.toMatch(/\d+\s?(M€|Md€|ETP)/);
  });
});
