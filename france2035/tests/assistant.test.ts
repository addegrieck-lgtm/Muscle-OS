import { describe, expect, it, vi } from "vitest";
import { buildCorpus, localAnswer, modelAnswer, renderRefs, search } from "@/lib/engines/assistant";

describe("assistant documentaire", () => {
  it("injecte les chiffres sourcés dans le texte", () => {
    expect(renderRefs("Dette : {{apu.dette.2025.md}}")).toMatch(/3\s460,5 Md€ \(Fin 2025, INSEE\)/);
  });

  it("le corpus couvre données, cours, glossaire, études, droit et IA", () => {
    const kinds = new Set(buildCorpus().map((p) => p.kind));
    for (const k of ["donnee", "cours", "glossaire", "etude", "juridique", "ia", "domaine"]) expect(kinds.has(k as never)).toBe(true);
  });

  it("retrouve les passages pertinents sur la dette", () => {
    const hits = search("Pourquoi la dette publique augmente-t-elle ?");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((h) => /dette/i.test(h.passage.title))).toBe(true);
  });

  it("sur l'IA, rappelle que la capacité libérée n'est pas une économie", () => {
    const a = localAnswer("Combien pourrait économiser l'État avec l'IA ?");
    expect(a.passages.some((p) => p.id === "i:principe")).toBe(true);
  });

  it("refuse de répondre sans source", () => {
    const a = localAnswer("zxqv wplk");
    expect(a.passages).toHaveLength(0);
    expect(a.answer).toMatch(/sans source/);
  });

  it("transmet les passages au modèle et ne divulgue pas la clé dans le corps", async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      expect(body.messages[0].content).toMatch(/UNIQUEMENT/);
      expect(body.messages[1].content).toMatch(/\[P1\]/);
      expect(String(init.body)).not.toContain("secret-key");
      return new Response(JSON.stringify({ choices: [{ message: { content: "Réponse [P1]" } }] }), { status: 200 });
    });
    const r = await modelAnswer("dette publique", { baseUrl: "http://localhost:11434/v1/", model: "test", apiKey: "secret-key" }, fetchMock as unknown as typeof fetch);
    expect(r.mode).toBe("modele");
    expect(fetchMock.mock.calls[0]![0]).toBe("http://localhost:11434/v1/chat/completions");
  });
});
