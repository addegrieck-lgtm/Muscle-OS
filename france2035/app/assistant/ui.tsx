"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Card, Notice } from "@/components/ui";
import type { AssistantAnswer } from "@/lib/engines/assistant";

const EXAMPLES = [
  "Pourquoi la dette française augmente-t-elle ?",
  "Quelle est la différence entre déficit et dette ?",
  "Combien pourrait économiser l'État avec l'IA ?",
  "Quels métiers nécessitent encore une intervention humaine ?",
  "Comment améliorer légalement l'exécution des OQTF ?",
  "Quelles sont les dépenses de santé ?",
];

const KIND: Record<string, string> = { donnee: "Donnée", cours: "Cours", glossaire: "Glossaire", etude: "Étude", juridique: "Droit", ia: "Transformation IA", domaine: "Domaine" };

export function AssistantUI({ hasModel }: { hasModel: boolean }) {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState<AssistantAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [localOnly, setLocalOnly] = useState(false);

  const ask = async (question: string) => {
    setQ(question);
    setLoading(true);
    setError(null);
    try {
      const r = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, mode: localOnly ? "local" : "auto" }) });
      const json = await r.json();
      if (!r.ok) throw new Error(json.error ?? `Erreur ${r.status}`);
      setRes(json);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
      <div className="space-y-4">
        <form onSubmit={(e) => { e.preventDefault(); if (q.trim().length >= 3) ask(q.trim()); }} className="flex flex-col gap-2 sm:flex-row">
          <input aria-label="Question" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Posez une question sur les finances publiques, l'administration, les réformes…" className="flex-1 rounded-md border border-line bg-night-900 px-3 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none" />
          <button type="submit" disabled={loading} className="rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{loading ? "Recherche…" : "Interroger"}</button>
        </form>
        {hasModel && (
          <label className="flex items-center gap-2 text-xs text-muted">
            <input type="checkbox" checked={localOnly} onChange={(e) => setLocalOnly(e.target.checked)} /> Mode local uniquement (sans modèle)
          </label>
        )}
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((e) => (
            <button key={e} type="button" onClick={() => ask(e)} className="rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-accent/50 hover:text-ink">{e}</button>
          ))}
        </div>
        {error && <Notice tone="critical" title="Erreur">{error}</Notice>}
        {res && (
          <Card title="Réponse" subtitle={<span><Badge tone={res.mode === "modele" ? "accent" : "neutral"}>{res.mode === "modele" ? "Modèle" : "Mode local"}</Badge> {res.notice}</span>}>
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-muted">{res.answer}</div>
          </Card>
        )}
      </div>
      <Card title="Passages cités" subtitle="Sources internes consultées pour cette réponse">
        {res?.passages.length ? (
          <ol className="space-y-3 text-sm">
            {res.passages.map((p, i) => (
              <li key={p.id}>
                <p className="flex items-center gap-2">
                  <span className="num text-faint">P{i + 1}</span>
                  <Badge>{KIND[p.kind]}</Badge>
                </p>
                <Link href={p.href} className="mt-1 block text-ink hover:text-accent">{p.title}</Link>
                {p.source && <p className="mt-0.5 break-all text-[11px] text-faint">{p.source}</p>}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-faint">Aucun passage pour l'instant.</p>
        )}
      </Card>
    </div>
  );
}
