import { describe, expect, it } from "vitest";
import { DATA_POINTS, getPoint } from "@/lib/data/indicators";
import { SOURCES } from "@/lib/data/sources";
import { BASE_2025 } from "@/lib/engines/budget";

describe("intégrité des données", () => {
  it("chaque donnée renvoie à une source enregistrée, avec URL, dates et nature", () => {
    const ids = new Set(SOURCES.map((s) => s.id));
    for (const d of DATA_POINTS) {
      expect(ids.has(d.sourceId), d.id).toBe(true);
      expect(d.url.startsWith("https://"), d.id).toBe(true);
      expect(d.kind, d.id).toBeTruthy();
      expect(d.collectedAt >= d.publishedAt.slice(0, 4), d.id).toBe(true);
    }
  });

  it("identifiants uniques", () => {
    expect(new Set(DATA_POINTS.map((d) => d.id)).size).toBe(DATA_POINTS.length);
  });

  it("les valeurs manquantes sont nulles et justifiées, jamais inventées", () => {
    for (const d of DATA_POINTS.filter((x) => x.value === null)) expect((d.notes ?? "").length).toBeGreaterThan(20);
  });

  it("les calculs de la plateforme sont cohérents avec les données officielles", () => {
    const debt = getPoint("apu.dette.2025.md").value!;
    const ratio = getPoint("apu.dette.2025.pib").value!;
    expect(getPoint("calc.pib.2025").value!).toBeCloseTo(debt / (ratio / 100), 0);
    const deficit = getPoint("apu.deficit.2025.md").value!;
    const interest = getPoint("apu.interets.2025").value!;
    expect(getPoint("calc.solde-primaire.2025").value!).toBeCloseTo(-(deficit - interest), 6);
    expect(getPoint("calc.taux-apparent.2025").value!).toBeCloseTo((interest / (debt - 154.4)) * 100, 2);
    // Ratio déficit / PIB recalculé ≈ ratio publié (5,1 %).
    expect((deficit / getPoint("calc.pib.2025").value!) * 100).toBeCloseTo(5.1, 1);
    const cofog = ["protection-sociale", "sante", "enseignement", "defense", "autres"].reduce((s, k) => s + getPoint(`cofog.${k}.2025`).value!, 0);
    expect(cofog).toBeCloseTo(getPoint("apu.depenses.2025.md").value!, 6);
  });

  it("l'année de base du simulateur reprend les données du jeu", () => {
    expect(BASE_2025.debt).toBe(getPoint("apu.dette.2025.md").value);
    expect(BASE_2025.gdp).toBe(getPoint("calc.pib.2025").value);
    expect(BASE_2025.primaryBalance).toBe(getPoint("calc.solde-primaire.2025").value);
    expect(BASE_2025.apparentRate).toBe(getPoint("calc.taux-apparent.2025").value);
  });

  it("les données officielles ne sont jamais des calculs déguisés", () => {
    for (const d of DATA_POINTS.filter((x) => x.id.startsWith("calc."))) expect(d.kind).toBe("calcul");
  });
});
