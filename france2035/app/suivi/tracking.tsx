"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Card, Notice, Table } from "@/components/ui";
import { consolidate } from "@/lib/engines/consolidation";
import { fmt, fmtSigned } from "@/lib/format";
import { useProgram } from "@/lib/program-store";
import { STATUS_LABEL, variantOf } from "@/lib/reform-factory";
import type { Reform } from "@/lib/types";

const input = "rounded-md border border-line bg-night-900 px-2 py-1.5 text-sm text-ink focus:border-accent focus:outline-none";
const SAVINGS = "Économies réalisées constatées (Md€/an)";
const SPENT = "Dépenses engagées constatées (Md€)";

export function Tracking() {
  const [program, setProgram, ready] = useProgram();
  if (!ready) return <p className="text-sm text-faint">Chargement…</p>;
  if (!program.reforms.length)
    return (
      <Notice title="Aucune réforme à suivre">
        Créez d'abord des réformes dans le <Link href="/programme" className="text-accent hover:underline">constructeur de programme</Link>. Le suivi est pleinement pertinent pour les réformes adoptées ou exécutées.
      </Notice>
    );
  const update = (r: Reform) => setProgram({ ...program, reforms: program.reforms.map((x) => (x.id === r.id ? { ...r, updatedAt: new Date().toISOString() } : x)) });
  const revise = (r: Reform) => setProgram({ ...program, reforms: [...program.reforms, { ...variantOf(r), title: `${r.title} (révision)` }] });
  return (
    <div className="space-y-6">
      {program.reforms.map((r) => (
        <ReformTracking key={r.id} r={r} onChange={update} onRevise={() => revise(r)} />
      ))}
    </div>
  );
}

function ReformTracking({ r, onChange, onRevise }: { r: Reform; onChange: (r: Reform) => void; onRevise: () => void }) {
  const [indicator, setIndicator] = useState(r.indicators[0]?.name ?? SAVINGS);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [value, setValue] = useState("");
  const [source, setSource] = useState("");
  const planned = consolidate(r.measures);
  const latest = (name: string) => [...r.observations].filter((o) => o.indicator === name).sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const realizedSavings = latest(SAVINGS);
  const spent = latest(SPENT);
  const adopted = r.status === "adoptee" || r.status === "executee";

  const add = () => {
    const v = Number(value.replace(",", "."));
    if (!value || Number.isNaN(v) || !source.trim()) return;
    onChange({ ...r, observations: [...r.observations, { indicator, date, value: v, source: source.trim() }] });
    setValue("");
  };

  return (
    <Card
      title={r.title}
      subtitle={<span>Statut : {STATUS_LABEL[r.status]} {!adopted && <Badge tone="warning">non adoptée : les observations restent indicatives</Badge>}</span>}
      action={<button type="button" onClick={onRevise} className="rounded-md border border-line px-2.5 py-1 text-xs text-muted hover:text-ink">Réviser (créer une variante)</button>}
    >
      <Table
        head={["Indicateur", "Référence", "Objectif", "Dernière valeur observée", "Écart à l'objectif", "Source de l'observation"]}
        rows={[
          ...r.indicators.map((i) => {
            const o = latest(i.name);
            return [i.name + (i.unit ? ` (${i.unit})` : ""), fmt(i.baseline), `${fmt(i.target)} en ${i.targetYear}`, o ? `${fmt(o.value)} (${o.date})` : <span key="n" className="text-faint">aucune mesure</span>, o && i.target !== null ? fmtSigned(o.value - i.target) : "—", o?.source ?? "—"];
          }),
          [SAVINGS, "—", `${fmt(planned.savings)} prévues (brutes)`, realizedSavings ? `${fmt(realizedSavings.value)} (${realizedSavings.date})` : <span key="s" className="text-faint">aucune mesure</span>, realizedSavings ? fmtSigned(realizedSavings.value - planned.savings) : "—", realizedSavings?.source ?? "—"],
          [SPENT, "—", `${fmt(planned.newSpending + planned.oneOffCosts)} prévues`, spent ? `${fmt(spent.value)} (${spent.date})` : <span key="d" className="text-faint">aucune mesure</span>, spent ? fmtSigned(spent.value - planned.newSpending - planned.oneOffCosts) : "—", spent?.source ?? "—"],
        ]}
      />
      {r.timeline.length > 0 && <p className="mt-3 text-xs text-faint">Calendrier prévu : {r.timeline.map((t) => `${t.year} — ${t.step}`).join(" ; ")}</p>}
      <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-[2fr_1fr_1fr_2fr_auto]">
        <select aria-label="Indicateur observé" className={input} value={indicator} onChange={(e) => setIndicator(e.target.value)}>
          {[...r.indicators.map((i) => i.name), SAVINGS, SPENT].map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
        <input aria-label="Date" type="date" className={input} value={date} onChange={(e) => setDate(e.target.value)} />
        <input aria-label="Valeur observée" className={`${input} num`} placeholder="Valeur" value={value} onChange={(e) => setValue(e.target.value)} />
        <input aria-label="Source" className={input} placeholder="Source obligatoire (publication, URL)" value={source} onChange={(e) => setSource(e.target.value)} />
        <button type="button" onClick={add} disabled={!value || !source.trim()} className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40">Enregistrer</button>
      </div>
      {r.observations.length > 0 && (
        <details className="mt-3 text-xs text-muted">
          <summary className="cursor-pointer text-faint">Historique des observations ({r.observations.length})</summary>
          <ul className="mt-2 space-y-1">
            {r.observations.map((o, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span>{o.date} — {o.indicator} : <span className="num text-ink">{fmt(o.value)}</span> ({o.source})</span>
                <button type="button" onClick={() => onChange({ ...r, observations: r.observations.filter((_, j) => j !== i) })} className="text-faint hover:text-[#f07070]">supprimer</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}
