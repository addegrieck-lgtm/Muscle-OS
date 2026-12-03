"use client";

import { useState } from "react";
import { KindBadge } from "@/components/ui";
import { fmt } from "@/lib/format";
import type { DataKind } from "@/lib/types";

interface Trace {
  calcId: string;
  calcVersion: string;
  formula: string;
  assumptions: { key: string; label: string; value: unknown; kind: DataKind }[];
  result: { stabilizingPrimaryBalancePct: number };
  limits: string[];
  inputHash: string;
  resultHash: string;
  computedAt: string;
}

export function CalcRunner() {
  const [v, setV] = useState({ debtRatio: 115.7, apparentRate: 2.0, nominalGrowth: 2.5 });
  const [trace, setTrace] = useState<Trace | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const run = async () => {
    setErr(null);
    const r = await fetch("/api/v1/calculs/dette.solde-stabilisant/executer", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(v) });
    const j = await r.json();
    if (j.ok) setTrace(j.data);
    else setErr(j.error.message);
  };
  const field = (k: keyof typeof v, label: string) => (
    <label className="text-xs text-muted">
      {label}
      <input type="number" step="0.1" value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} className="num mt-1 block w-full rounded-md border border-line bg-night-950/60 px-2 py-1.5 text-sm text-ink" />
    </label>
  );
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[280px_1fr]">
      <div className="space-y-3">
        {field("debtRatio", "Dette (% du PIB)")}
        {field("apparentRate", "Taux apparent (%)")}
        {field("nominalGrowth", "Croissance nominale (%)")}
        <button type="button" onClick={run} className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90">Calculer</button>
        <p className="text-[11px] text-faint">Valeurs par défaut : hypothèses d'illustration, à remplacer par les vôtres.</p>
      </div>
      <div className="min-w-0 text-xs">
        {err && <p className="text-warning">{err}</p>}
        {trace ? (
          <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-[150px_1fr]">
            <dt className="text-faint">Résultat</dt>
            <dd className="num text-lg text-ink">{fmt(trace.result.stabilizingPrimaryBalancePct, 2)} % du PIB <KindBadge kind="calcul" /></dd>
            <dt className="text-faint">Calcul</dt><dd className="text-muted">{trace.calcId} v{trace.calcVersion} · {new Date(trace.computedAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</dd>
            <dt className="text-faint">Formule</dt><dd className="font-mono text-muted">{trace.formula}</dd>
            <dt className="text-faint">Hypothèses</dt>
            <dd className="space-y-1">{trace.assumptions.map((a) => <div key={a.key} className="text-muted">{a.label} : <span className="num text-ink">{String(a.value)}</span> <KindBadge kind={a.kind} /></div>)}</dd>
            <dt className="text-faint">Limites</dt><dd className="text-muted">{trace.limits.join(" ")}</dd>
            <dt className="text-faint">Empreinte entrées</dt><dd className="break-all font-mono text-faint">{trace.inputHash}</dd>
            <dt className="text-faint">Empreinte résultat</dt><dd className="break-all font-mono text-faint">{trace.resultHash}</dd>
          </dl>
        ) : (
          <p className="text-faint">La trace complète du calcul s'affichera ici. Relancez avec les mêmes valeurs : les empreintes sont identiques.</p>
        )}
      </div>
    </div>
  );
}
