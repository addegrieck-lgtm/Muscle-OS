import { ConnectorError, type FetchLike } from "./types";

export interface FetchOptions {
  timeoutMs?: number;
  retries?: number;
  accept?: string;
  fetchImpl?: FetchLike;
}

const USER_AGENT = "FRANCE2035-collecte/0.2 (+plateforme d'analyse des politiques publiques)";

/**
 * Requête HTTP avec délai maximal, nouvelles tentatives (erreurs réseau et 5xx/429 uniquement)
 * et erreurs typées. Ne masque jamais un échec : l'appelant reçoit une `ConnectorError`.
 */
export async function fetchText(url: string, o: FetchOptions = {}): Promise<{ text: string; contentType: string }> {
  const { timeoutMs = 25_000, retries = 2, accept = "*/*", fetchImpl = fetch } = o;
  let last: ConnectorError | null = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 400 * 2 ** (attempt - 1)));
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url, { headers: { accept, "user-agent": USER_AGENT }, signal: ctrl.signal });
      if (!res.ok) {
        last = new ConnectorError("http", `HTTP ${res.status} ${res.statusText}`.trim(), url, res.status);
        if (res.status === 429 || res.status >= 500) continue;
        throw last;
      }
      return { text: await res.text(), contentType: res.headers.get("content-type") ?? "" };
    } catch (e) {
      if (e instanceof ConnectorError) {
        if (e.kind === "http" && e.httpStatus && e.httpStatus < 500 && e.httpStatus !== 429) throw e;
        last = e;
      } else if ((e as Error)?.name === "AbortError") last = new ConnectorError("delai", `Délai dépassé (${timeoutMs} ms)`, url);
      else last = new ConnectorError("reseau", `Erreur réseau : ${(e as Error)?.message ?? String(e)}`, url);
    } finally {
      clearTimeout(timer);
    }
  }
  throw last ?? new ConnectorError("reseau", "Échec inconnu", url);
}

export async function fetchJson<T = unknown>(url: string, o: FetchOptions = {}): Promise<T> {
  const { text } = await fetchText(url, { accept: "application/json", ...o });
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ConnectorError("format", "Réponse non JSON", url);
  }
}

/** Convertit une période source (2025, 2025-Q3, 2025Q3, 2025-07, 2025M07) au format de la plateforme. */
export function normalizePeriod(raw: string): string | null {
  const s = raw.trim();
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^(\d{4})$/))) return m[1]!;
  if ((m = s.match(/^(\d{4})-?[QT]([1-4])$/))) return `${m[1]}-T${m[2]}`;
  if ((m = s.match(/^(\d{4})-?M?(\d{2})$/))) return Number(m[2]) >= 1 && Number(m[2]) <= 12 ? `${m[1]}-${m[2]}` : null;
  return null;
}

/** Tri chronologique (les formats AAAA, AAAA-Tn et AAAA-MM sont comparables au sein d'une série). */
export function byPeriod<T extends { period: string }>(a: T, b: T): number {
  return a.period < b.period ? -1 : a.period > b.period ? 1 : 0;
}
