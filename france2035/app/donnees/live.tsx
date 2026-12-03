"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui";

interface Check {
  connector_id: string;
  status: string;
  detail: string;
  checked_at: string;
  duration_ms: number;
}

/** Vérifications en ligne (depuis le serveur de production), réservées aux administrateurs. */
export function LiveChecks({ connectorIds }: { connectorIds: { id: string; label: string }[] }) {
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [db, setDb] = useState(false);
  const [checks, setChecks] = useState<Check[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = () =>
    fetch("/api/v1/connecteurs")
      .then((r) => r.json())
      .then((j) => setChecks(j.data?.liveChecks ?? []));

  useEffect(() => {
    fetch("/api/v1/session")
      .then((r) => r.json())
      .then((j) => {
        setAdmin(j.data?.user?.platformRole === "admin");
        setDb(!!j.data?.database);
      })
      .catch(() => setAdmin(false));
    load().catch(() => undefined);
  }, []);

  const verify = async (id: string) => {
    setBusy(id);
    setMsg(null);
    try {
      const r = await fetch(`/api/v1/connecteurs/${id}/verifier`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      const j = await r.json();
      setMsg(j.ok ? `${id} : ${j.data.status} — ${j.data.detail}` : j.error.message);
      await load();
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card title="Vérifications en ligne" subtitle="Exécutées depuis le serveur de production et enregistrées dans la base." className="mt-6">
      {!db ? (
        <p className="text-sm text-faint">Base de données non configurée sur cette instance : les vérifications en ligne ne peuvent pas être enregistrées.</p>
      ) : (
        <>
          {checks.length ? (
            <ul className="mb-4 space-y-1 text-xs text-muted">
              {checks.map((c) => (
                <li key={c.connector_id}><span className="font-mono">{c.connector_id}</span> · {c.status} · {new Date(c.checked_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })} · {c.detail}</li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 text-sm text-faint">Aucune vérification en ligne enregistrée.</p>
          )}
          {admin ? (
            <div className="flex flex-wrap gap-2">
              {connectorIds.map((c) => (
                <button key={c.id} type="button" disabled={!!busy} onClick={() => verify(c.id)} className="rounded-md border border-line px-2.5 py-1 text-xs text-muted hover:border-accent/50 hover:text-ink disabled:opacity-50">
                  {busy === c.id ? "Vérification…" : `Vérifier ${c.label}`}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-faint">Le déclenchement est réservé aux administrateurs de la plateforme.</p>
          )}
          {msg && <p className="mt-3 text-xs text-muted" role="status">{msg}</p>}
        </>
      )}
    </Card>
  );
}
