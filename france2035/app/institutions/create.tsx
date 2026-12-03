"use client";

import { useState } from "react";

export function CreateInstitution() {
  const [f, setF] = useState({ name: "", organisationType: "collectivite", description: "" });
  const [err, setErr] = useState<string | null>(null);
  const input = "block w-full rounded-md border border-line bg-night-950/60 px-2 py-1.5 text-sm text-ink";
  return (
    <form
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setErr(null);
        const r = await fetch("/api/v1/espaces", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(f) });
        const j = await r.json();
        if (j.ok) location.href = `/espace/${j.data.id}`;
        else setErr(j.error.message);
      }}
    >
      <input required minLength={3} placeholder="Nom de l'organisme" aria-label="Nom de l'organisme" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={input} />
      <select aria-label="Type d'organisme" value={f.organisationType} onChange={(e) => setF({ ...f, organisationType: e.target.value })} className={input}>
        <option value="collectivite">Collectivité territoriale</option>
        <option value="administration">Administration</option>
        <option value="recherche">Recherche</option>
        <option value="association">Association</option>
        <option value="entreprise">Entreprise</option>
        <option value="autre">Autre</option>
      </select>
      <textarea placeholder="Description (facultatif)" aria-label="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={3} className={input} />
      {err && <p role="alert" className="text-xs text-warning">{err}</p>}
      <button type="submit" className="w-full rounded-md bg-accent px-3 py-1.5 text-sm text-white">Créer l'espace</button>
      <p className="text-[11px] text-faint">Vous en serez propriétaire. Rien ne certifie automatiquement l'identité de l'organisme.</p>
    </form>
  );
}
