"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface Item {
  type: string;
  title: string;
  subtitle: string;
  href: string;
}

const TYPE_LABEL: Record<string, string> = { page: "Page", indicateur: "Indicateur", domaine: "Domaine", cours: "Cours", glossaire: "Glossaire", source: "Source", connecteur: "Connecteur", calcul: "Calcul" };

export function SearchButton({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  // Un seul écouteur clavier (l'instance de la barre latérale) : sinon chaque bouton ouvrirait
  // sa propre fenêtre.
  useEffect(() => {
    if (compact) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compact]);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={compact ? "rounded-md border border-line px-3 py-1.5 text-sm text-muted" : "flex w-full items-center justify-between rounded-md border border-line bg-night-950/60 px-3 py-1.5 text-left text-[13px] text-faint hover:border-accent/40 hover:text-muted"}
        aria-label="Rechercher dans la plateforme"
      >
        <span>{compact ? "Rechercher" : "Rechercher…"}</span>
        {!compact && <kbd className="rounded border border-line px-1.5 text-[10px]">Ctrl K</kbd>}
      </button>
      {/* Portail : la fenêtre reste visible même si le bouton est dans un conteneur masqué. */}
      {open && createPortal(<SearchDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [sel, setSel] = useState(0);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    if (q.trim().length < 2) {
      setItems([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setState("loading");
      fetch(`/api/v1/recherche?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((j: { data: Item[] }) => {
          setItems(j.data ?? []);
          setSel(0);
          setState("idle");
        })
        .catch((e) => e.name !== "AbortError" && setState("error"));
    }, 120);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);
  const go = (it: Item | undefined) => {
    if (!it) return;
    onClose();
    router.push(it.href);
  };
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[12vh]" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Recherche globale" className="w-full max-w-xl overflow-hidden rounded-xl border border-line bg-night-900 shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <input
          ref={input}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            if (e.key === "ArrowDown") setSel((s) => Math.min(s + 1, items.length - 1));
            if (e.key === "ArrowUp") setSel((s) => Math.max(s - 1, 0));
            if (e.key === "Enter") go(items[sel]);
          }}
          placeholder="Indicateur, domaine, cours, source, calcul…"
          className="w-full border-b border-line bg-transparent px-4 py-3 text-[15px] text-ink outline-none placeholder:text-faint"
          aria-controls="search-results"
        />
        <ul id="search-results" role="listbox" className="max-h-[50vh] overflow-y-auto py-1">
          {items.map((it, i) => (
            <li key={`${it.href}-${i}`} role="option" aria-selected={i === sel}>
              <button type="button" onMouseEnter={() => setSel(i)} onClick={() => go(it)} className={`flex w-full items-baseline justify-between gap-3 px-4 py-2 text-left ${i === sel ? "bg-night-800" : ""}`}>
                <span className="min-w-0">
                  <span className="block truncate text-sm text-ink">{it.title}</span>
                  <span className="block truncate text-xs text-faint">{it.subtitle}</span>
                </span>
                <span className="shrink-0 text-[10px] uppercase tracking-wide text-faint">{TYPE_LABEL[it.type] ?? it.type}</span>
              </button>
            </li>
          ))}
          {q.trim().length >= 2 && !items.length && state === "idle" && <li className="px-4 py-3 text-sm text-faint">Aucun résultat.</li>}
          {state === "error" && <li className="px-4 py-3 text-sm text-warning">La recherche n'a pas répondu.</li>}
          {q.trim().length < 2 && <li className="px-4 py-3 text-xs text-faint">Saisissez au moins deux caractères. Entrée pour ouvrir, Échap pour fermer.</li>}
        </ul>
      </div>
    </div>
  );
}
