import { useSyncExternalStore } from 'react';
import { store, type AppState } from './store';

/**
 * Sauvegarde dans le compte Claude quand l'app tourne comme artifact claude.ai.
 *
 * Le navigateur peut effacer le stockage local d'une page intégrée : l'état est donc aussi
 * enregistré dans l'espace privé de la personne (`data/users/<id>/…`, illisible par
 * quiconque d'autre, propriétaire compris). Hors claude.ai (PWA, site), rien ne change.
 *
 * Un document est limité à 256 Kio : l'état JSON est découpé en morceaux.
 */

type Status = 'off' | 'checking' | 'synced' | 'saving' | 'error';

interface DocSnap {
  exists: boolean;
  data(): Record<string, unknown> | undefined;
}
interface DocRef {
  get(): Promise<DocSnap>;
  set(data: Record<string, unknown>): Promise<void>;
  delete(): Promise<void>;
}
interface DB {
  doc(path: string): DocRef;
}
interface UserCap {
  id(): Promise<string | null>;
}
interface Host {
  use(name: string): Promise<unknown>;
}

const CHUNK = 60_000; // caractères par morceau (marge pour les accents et l'échappement JSON)

let status: Status = 'off';
const listeners = new Set<() => void>();
const setStatus = (s: Status) => {
  status = s;
  listeners.forEach((l) => l());
};
export const useCloudStatus = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
  );

const waitForHost = async (): Promise<Host | null> => {
  for (let i = 0; i < 20; i++) {
    const h = (window as unknown as { claude?: Host }).claude;
    if (h && typeof h.use === 'function') return h;
    await new Promise((r) => setTimeout(r, 100));
  }
  return null;
};

const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T | null> => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);

let db: DB | null = null;
let base = '';
let lastSaved = '';
let saving = false;
let pending = false;
let timer: ReturnType<typeof setTimeout> | undefined;

async function readRemote(): Promise<{ state: AppState; savedAt: number } | null> {
  if (!db) return null;
  const meta = await db.doc(`${base}/muscleos-state`).get();
  if (!meta.exists) return null;
  const m = meta.data() as { n?: number; savedAt?: number; len?: number };
  const n = m.n ?? 0;
  const parts: string[] = [];
  for (let i = 0; i < n; i++) {
    const c = await db.doc(`${base}/muscleos-part${i}`).get();
    const s = (c.data() as { s?: string } | undefined)?.s;
    if (typeof s !== 'string') return null;
    parts.push(s);
  }
  const json = parts.join('');
  if (m.len !== undefined && json.length !== m.len) return null; // sauvegarde incomplète
  try {
    return { state: JSON.parse(json) as AppState, savedAt: m.savedAt ?? 0 };
  } catch {
    return null;
  }
}

async function writeRemote(json: string) {
  if (!db) return;
  const n = Math.max(1, Math.ceil(json.length / CHUNK));
  // morceaux d'abord, puis la fiche qui les référence (une lecture ne voit jamais un état à moitié écrit)
  for (let i = 0; i < n; i++) await db.doc(`${base}/muscleos-part${i}`).set({ s: json.slice(i * CHUNK, (i + 1) * CHUNK) });
  await db.doc(`${base}/muscleos-state`).set({ n, len: json.length, savedAt: Date.now(), v: 1 });
}

async function flush() {
  if (!db) return;
  if (saving) {
    pending = true;
    return;
  }
  const json = JSON.stringify(store.get());
  if (json === lastSaved) return;
  saving = true;
  setStatus('saving');
  try {
    await writeRemote(json);
    lastSaved = json;
    setStatus('synced');
  } catch (e) {
    console.warn('Sauvegarde dans le compte impossible', e);
    setStatus('error');
  } finally {
    saving = false;
    if (pending) {
      pending = false;
      schedule();
    }
  }
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(flush, 2500);
}

/** À appeler au démarrage. */
export async function startCloudSync() {
  const host = await waitForHost();
  if (!host) return; // hors claude.ai
  setStatus('checking');
  try {
    const [dbNs, user] = await Promise.all([withTimeout(host.use('db') as Promise<DB | null>, 10_000), withTimeout(host.use('user') as Promise<UserCap | null>, 10_000)]);
    const id = user ? await withTimeout(user.id(), 10_000) : null;
    if (!dbNs || !id) {
      setStatus('off');
      return;
    }
    db = dbNs;
    // chemins de document : nombre pair de segments (data/users/<id> est une collection)
    base = `data/users/${id}`;
    const remote = await withTimeout(readRemote(), 12_000);
    const local = store.get();
    if (remote && (!local.user || (remote.savedAt > (local.savedAt ?? 0) && remote.state.user))) {
      store.replace({ ...remote.state, savedAt: remote.savedAt });
      lastSaved = JSON.stringify(store.get());
    }
    setStatus('synced');
    store.subscribe(schedule);
    if (store.get().user) schedule();
    window.addEventListener('pagehide', () => void flush());
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && void flush());
  } catch (e) {
    console.warn('Connexion au compte impossible', e);
    setStatus('error');
  }
}

/** Efface aussi la copie du compte (réinitialisation complète). */
export async function clearCloud() {
  if (!db) return;
  try {
    await db.doc(`${base}/muscleos-state`).delete();
    lastSaved = '';
  } catch {
    /* ignore */
  }
}
