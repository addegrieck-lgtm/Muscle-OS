"use client";

import { useState } from "react";

export function AccountActions({ mode }: { mode: "read" | "rgpd" }) {
  const [msg, setMsg] = useState<string | null>(null);
  const post = (path: string, method = "POST", body: unknown = {}) => fetch(`/api/v1/${path}`, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());
  if (mode === "read")
    return (
      <button type="button" className="mt-3 text-[11px] text-faint hover:text-muted" onClick={async () => { await post("notifications/lues", "POST", { ids: "all" }); location.reload(); }}>
        Tout marquer comme lu
      </button>
    );
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <a href="/api/v1/moi/export" download="france2035-mes-donnees.json" className="rounded-md border border-line px-3 py-1.5 text-muted hover:text-ink">Exporter mes données (JSON)</a>
      <button
        type="button"
        className="rounded-md border border-critical/50 px-3 py-1.5 text-[#f07070] hover:bg-critical/10"
        onClick={async () => {
          if (!confirm("Supprimer définitivement votre compte, votre laboratoire personnel et son contenu ?")) return;
          const j = await post("moi", "DELETE");
          if (j.ok) location.href = "/";
          else setMsg(j.error.message);
        }}
      >
        Supprimer mon compte
      </button>
      {msg && <span role="alert" className="text-xs text-warning">{msg}</span>}
    </div>
  );
}
