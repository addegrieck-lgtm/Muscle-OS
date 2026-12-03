"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, Notice } from "@/components/ui";

export function AuthForms() {
  const [mode, setMode] = useState<"connexion" | "inscription">("connexion");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`/api/v1/auth/${mode}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(mode === "inscription" ? { email, name, password } : { email, password }) });
      const j = await r.json();
      if (!j.ok) setError(j.error.message);
      else location.href = new URLSearchParams(location.search).get("suite")?.startsWith("/") ? new URLSearchParams(location.search).get("suite")! : "/espace";
    } catch {
      setError("Le serveur n'a pas répondu.");
    } finally {
      setBusy(false);
    }
  };

  const input = "mt-1 block w-full rounded-md border border-line bg-night-950/60 px-3 py-2 text-sm text-ink";
  return (
    <div className="grid max-w-4xl grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        <div role="tablist" className="mb-5 flex gap-1 rounded-md border border-line p-1 text-sm">
          {(["connexion", "inscription"] as const).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} type="button" onClick={() => setMode(m)} className={`flex-1 rounded px-3 py-1.5 ${mode === m ? "bg-night-800 text-ink" : "text-muted"}`}>
              {m === "connexion" ? "Se connecter" : "Créer un compte"}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="space-y-4">
          {mode === "inscription" && (
            <label className="block text-xs text-muted">Nom affiché
              <input required minLength={2} maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={input} />
            </label>
          )}
          <label className="block text-xs text-muted">Adresse électronique
            <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
          </label>
          <label className="block text-xs text-muted">Mot de passe {mode === "inscription" && <span className="text-faint">(10 caractères au moins)</span>}
            <input required type="password" minLength={mode === "inscription" ? 10 : 1} autoComplete={mode === "inscription" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
          </label>
          {mode === "inscription" && (
            <label className="flex items-start gap-2 text-xs text-muted">
              <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
              <span>J'ai lu la <Link href="/confidentialite" className="text-accent hover:underline">politique de confidentialité</Link> : mon adresse, mon nom et mes contenus sont conservés pour fournir le service, et je peux les exporter ou les supprimer à tout moment.</span>
            </label>
          )}
          {error && <Notice tone="critical">{error}</Notice>}
          <button type="submit" disabled={busy} className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-60">
            {busy ? "…" : mode === "connexion" ? "Se connecter" : "Créer mon compte"}
          </button>
        </form>
      </Card>
      <div className="space-y-3 text-xs leading-relaxed text-muted">
        <Notice title="Sécurité">Mot de passe dérivé par PBKDF2-SHA256 (100 000 itérations, sel aléatoire) ; session par cookie HttpOnly, Secure, SameSite=Lax ; tentatives limitées.</Notice>
        <Notice tone="warning" title="Limites actuelles">Pas encore de réinitialisation de mot de passe par courriel (aucun service d'envoi gratuit configuré) ni de double authentification.</Notice>
      </div>
    </div>
  );
}
