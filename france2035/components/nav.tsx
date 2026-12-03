"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NAV_GROUPS } from "@/lib/navigation";
import { SearchButton } from "@/components/search";

interface SessionInfo {
  user: { name: string; email: string; platformRole: string } | null;
  database: boolean;
}

export function useSession(): SessionInfo | null {
  const [s, setS] = useState<SessionInfo | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/v1/session", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((j: { ok: boolean; data?: SessionInfo }) => alive && setS(j.ok && j.data ? j.data : { user: null, database: false }))
      .catch(() => alive && setS({ user: null, database: false }));
    return () => {
      alive = false;
    };
  }, []);
  return s;
}

export function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const session = useSession();
  const active = (href: string) => (href === "/" ? path === "/" || path.startsWith("/indicateurs") : path.startsWith(href));
  useEffect(() => setOpen(false), [path]);
  return (
    <>
      <div className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-night-950/95 px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        <div className="flex items-center gap-2">
          <SearchButton compact />
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="nav-panel" className="rounded-md border border-line px-3 py-1.5 text-sm text-muted">
            {open ? "Fermer" : "Menu"}
          </button>
        </div>
      </div>
      <aside
        id="nav-panel"
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-72 shrink-0 flex-col border-r border-line bg-night-900 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="border-b border-line px-5 pb-4 pt-5">
          <Brand />
          <div className="mt-4 hidden lg:block">
            <SearchButton />
          </div>
        </div>
        <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map((g) => (
            <div key={g.id} className="mb-5">
              <p className="px-3 pb-1.5 text-[10px] font-medium uppercase tracking-[0.2em] text-faint">{g.label}</p>
              <ul className="space-y-px">
                {g.items.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active(item.href) ? "page" : undefined}
                      className={`relative block rounded-md px-3 py-1.5 text-[13px] transition-colors ${active(item.href) ? "bg-night-800 text-ink before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded before:bg-brass" : "text-muted hover:bg-night-850 hover:text-ink"}`}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="border-t border-line px-5 py-4 text-xs">
          {session === null ? (
            <p className="text-faint">…</p>
          ) : session.user ? (
            <div className="flex items-center justify-between gap-2">
              <Link href="/espace" className="min-w-0">
                <span className="block truncate text-ink">{session.user.name}</span>
                <span className="block truncate text-faint">{session.user.platformRole === "admin" ? "Administration" : "Membre"}</span>
              </Link>
              <button
                type="button"
                className="shrink-0 rounded border border-line px-2 py-1 text-muted hover:text-ink"
                onClick={async () => {
                  await fetch("/api/v1/auth/deconnexion", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
                  location.href = "/";
                }}
              >
                Déconnexion
              </button>
            </div>
          ) : session.database ? (
            <Link href="/connexion" className="block rounded-md border border-line px-3 py-2 text-center text-muted hover:border-accent/50 hover:text-ink">
              Se connecter · Créer un compte
            </Link>
          ) : (
            <p className="leading-relaxed text-faint">Comptes indisponibles : base de données non configurée sur cette instance.</p>
          )}
        </div>
      </aside>
      {open && <button type="button" aria-label="Fermer le menu" className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} />}
    </>
  );
}

function Brand() {
  return (
    <Link href="/" className="block">
      <span className="block text-[10px] uppercase tracking-[0.3em] text-brass">Centre national d'analyse</span>
      <span className="block text-lg font-semibold tracking-tight text-ink">FRANCE 2035</span>
    </Link>
  );
}
