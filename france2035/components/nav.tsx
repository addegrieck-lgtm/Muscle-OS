"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export const NAV = [
  { href: "/", label: "Tableau de bord national", n: "01" },
  { href: "/diagnostic", label: "Diagnostic de la France", n: "02" },
  { href: "/domaines", label: "Domaines nationaux", n: "03" },
  { href: "/intelligence", label: "Intelligence documentaire", n: "04" },
  { href: "/comparateur", label: "Comparateur de réformes", n: "05" },
  { href: "/simulateur", label: "Simulateur économique", n: "06" },
  { href: "/transformation-ia", label: "Transformation de l'État par l'IA", n: "07" },
  { href: "/programme", label: "Constructeur de programme", n: "08" },
  { href: "/academie", label: "Académie FRANCE 2035", n: "09" },
  { href: "/suivi", label: "Suivi des résultats", n: "10" },
  { href: "/sources", label: "Sources et paramètres", n: "11" },
  { href: "/assistant", label: "Assistant documentaire", n: "12" },
] as const;

export function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <>
      <div className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-line bg-night-950/95 px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="nav-panel" className="rounded-md border border-line px-3 py-1.5 text-sm text-muted">
          {open ? "Fermer" : "Menu"}
        </button>
      </div>
      <aside
        id="nav-panel"
        className={`no-print fixed inset-y-0 left-0 z-40 w-72 shrink-0 overflow-y-auto border-r border-line bg-night-900 px-4 py-6 transition-transform lg:sticky lg:top-0 lg:block lg:h-screen lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="hidden lg:block">
          <Brand />
        </div>
        <nav aria-label="Navigation principale" className="mt-8 space-y-0.5">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={active(item.href) ? "page" : undefined}
              className={`group flex items-baseline gap-3 rounded-md px-3 py-2 text-sm transition-colors ${active(item.href) ? "bg-night-800 text-ink" : "text-muted hover:bg-night-850 hover:text-ink"}`}
            >
              <span className={`num text-[11px] ${active(item.href) ? "text-brass" : "text-faint"}`}>{item.n}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <p className="mt-10 border-t border-line pt-4 text-xs leading-relaxed text-faint">
          Plateforme indépendante d'analyse. Aucune orientation politique n'est imposée : chaque option est examinée selon son efficacité, son coût, sa faisabilité et ses conséquences.
        </p>
      </aside>
      {open && <button type="button" aria-label="Fermer le menu" className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} />}
    </>
  );
}

function Brand() {
  return (
    <Link href="/" className="block">
      <span className="block text-[11px] uppercase tracking-[0.3em] text-brass">Laboratoire national</span>
      <span className="block text-xl font-semibold tracking-tight text-ink">FRANCE 2035</span>
    </Link>
  );
}
