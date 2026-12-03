"use client";

import Link from "next/link";
import { consolidate } from "@/lib/engines/consolidation";
import { fmt, fmtSigned } from "@/lib/format";
import { useProgram } from "@/lib/program-store";

export function ProgramWidget() {
  const [program, , ready] = useProgram();
  const measures = program.reforms.flatMap((r) => r.measures);
  const s = consolidate(measures);
  const ia = measures.filter((m) => m.origin === "transformation-ia").reduce((t, m) => t + m.annualAmount, 0);
  if (!ready) return <p className="text-sm text-faint">Chargement…</p>;
  if (!program.reforms.length)
    return (
      <p className="text-sm leading-relaxed text-muted">
        Aucune réforme dans votre programme. <Link href="/programme" className="text-accent hover:underline">Créer une réforme</Link> pour voir ici le budget consolidé, les économies simulées et les gains de productivité administrative.
      </p>
    );
  const rows: [string, string][] = [
    ["Réformes étudiées", String(program.reforms.length)],
    ["Dépenses nouvelles (régime de croisière)", `${fmt(s.newSpending)} Md€/an`],
    ["Économies simulées (brutes)", `${fmt(s.savings)} Md€/an`],
    ["Recettes nouvelles (brutes)", `${fmt(s.newRevenue)} Md€/an`],
    ["Impact net après taux de réalisation", `${fmtSigned(s.netBalance)} Md€/an`],
    ["dont économies issues de la transformation IA (brutes)", `${fmt(ia)} Md€/an`],
  ];
  return (
    <div>
      <dl className="space-y-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-b border-line/50 pb-1.5">
            <dt className="text-muted">{k}</dt>
            <dd className="num text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      {s.blocked && <p className="mt-3 text-xs text-[#f07070]">⛔ Le programme contient des doubles comptages ou des économies non démontrées : voir le constructeur.</p>}
      <p className="mt-3 text-[11px] text-faint">Montants saisis par l'utilisateur : ce sont des hypothèses de travail, pas des données officielles.</p>
    </div>
  );
}
