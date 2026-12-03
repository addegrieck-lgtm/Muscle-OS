import "server-only";

/** Configuration du fournisseur IA, lue côté serveur uniquement (jamais exposée au navigateur). */
export function aiConfig(): { baseUrl: string; model: string; apiKey?: string } | null {
  const baseUrl = process.env.AI_BASE_URL?.trim();
  const model = process.env.AI_MODEL?.trim();
  if (!baseUrl || !model) return null;
  return { baseUrl, model, apiKey: process.env.AI_API_KEY?.trim() || undefined };
}
