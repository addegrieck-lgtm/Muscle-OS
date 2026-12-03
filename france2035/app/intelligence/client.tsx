"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { Card, DataSheet, KindBadge, Notice } from "@/components/ui";
import { DATA_POINTS } from "@/lib/data/indicators";
import { detectContradictions, importDataPoints } from "@/lib/engines/intelligence";
import { KIND_LABEL, PERIMETER_LABEL, fmtPoint } from "@/lib/format";
import { dataPointSchema, type DataKind, type DataPoint } from "@/lib/types";

const KEY = "france2035.imported.v1";

function loadImported(): DataPoint[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.map((r) => dataPointSchema.safeParse(r)).filter((r) => r.success).map((r) => r.data) : [];
  } catch {
    return [];
  }
}

function useImported(): [DataPoint[], (d: DataPoint[]) => void] {
  const [items, setItems] = useState<DataPoint[]>([]);
  useEffect(() => {
    setItems(loadImported());
    const sync = () => setItems(loadImported());
    window.addEventListener("france2035:imported", sync);
    return () => window.removeEventListener("france2035:imported", sync);
  }, []);
  return [
    items,
    (d) => {
      localStorage.setItem(KEY, JSON.stringify(d));
      setItems(d);
      window.dispatchEvent(new Event("france2035:imported"));
    },
  ];
}

export function Catalogue() {
  const [imported] = useImported();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<DataKind | "">("");
  const [open, setOpen] = useState<string | null>(null);
  const all = useMemo(() => [...DATA_POINTS, ...imported.map((d) => ({ ...d, label: `${d.label} (importée)` }))], [imported]);
  const contradictions = useMemo(() => detectContradictions(all), [all]);
  const filtered = all.filter((d) => (!kind || d.kind === kind) && (!q || `${d.label} ${d.period} ${d.publication} ${d.indicator}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <Card title="Catalogue des données" subtitle={`${all.length} valeurs dont ${imported.length} importée(s)`}>
      {contradictions.length > 0 && (
        <div className="mb-4">
          <Notice tone="warning" title={`${contradictions.length} contradiction(s) détectée(s)`}>
            <ul className="space-y-1">
              {contradictions.map((c) => (
                <li key={`${c.indicator}${c.period}`}>
                  {c.indicator}, {c.period} ({PERIMETER_LABEL[c.perimeter]}) : {c.values.map((v) => `${v.value} [${v.publication}]`).join(" ≠ ")}
                </li>
              ))}
            </ul>
          </Notice>
        </div>
      )}
      <div className="mb-3 flex flex-wrap gap-2">
        <input aria-label="Rechercher" placeholder="Rechercher (indicateur, période, publication)…" value={q} onChange={(e) => setQ(e.target.value)} className="min-w-64 flex-1 rounded-md border border-line bg-night-900 px-3 py-1.5 text-sm text-ink placeholder:text-faint" />
        <select aria-label="Nature" value={kind} onChange={(e) => setKind(e.target.value as DataKind | "")} className="rounded-md border border-line bg-night-900 px-2 py-1.5 text-sm text-ink">
          <option value="">Toutes natures</option>
          {(Object.keys(KIND_LABEL) as DataKind[]).map((k) => (
            <option key={k} value={k}>{KIND_LABEL[k]}</option>
          ))}
        </select>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-faint">
              <th className="px-2 py-2 font-medium">Donnée</th>
              <th className="px-2 py-2 font-medium">Période</th>
              <th className="px-2 py-2 text-right font-medium">Valeur</th>
              <th className="px-2 py-2 font-medium">Nature</th>
              <th className="px-2 py-2 font-medium">Périmètre</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((d) => (
              <Fragment key={d.id}>
                <tr onClick={() => setOpen(open === d.id ? null : d.id)} className="cursor-pointer border-b border-line/50 hover:bg-night-900/60">
                  <td className="px-2 py-1.5 text-ink">
                    <button type="button" aria-expanded={open === d.id} className="text-left">{d.label}</button>
                  </td>
                  <td className="px-2 py-1.5 text-muted">{d.period}</td>
                  <td className="num px-2 py-1.5 text-right text-ink">{fmtPoint(d)}</td>
                  <td className="px-2 py-1.5"><KindBadge kind={d.kind} /></td>
                  <td className="px-2 py-1.5 text-xs text-muted">{PERIMETER_LABEL[d.perimeter]}</td>
                </tr>
                {open === d.id && (
                  <tr>
                    <td colSpan={5} className="bg-night-900/40 p-4"><DataSheet p={d} /></td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

const TEMPLATE = "id;indicator;label;value;unit;sourceId;url;publication;publishedAt;collectedAt;period;methodology;perimeter;kind;reliability;notes";

export function Importer() {
  const [imported, setImported] = useImported();
  const [text, setText] = useState("");
  const [format, setFormat] = useState<"csv" | "json">("csv");
  const [report, setReport] = useState<ReturnType<typeof importDataPoints> | null>(null);
  return (
    <Card title="Importer des données" subtitle="CSV (séparateur ; ou ,) ou JSON. Chaque ligne doit respecter le modèle : source enregistrée, URL, dates, période, méthodologie, périmètre, nature et fiabilité.">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <select aria-label="Format" value={format} onChange={(e) => setFormat(e.target.value as "csv" | "json")} className="rounded border border-line bg-night-900 px-2 py-1 text-ink">
          <option value="csv">CSV</option>
          <option value="json">JSON</option>
        </select>
        <button type="button" onClick={() => setText(TEMPLATE + "\n")} className="rounded border border-line px-2 py-1 text-muted hover:text-ink">Insérer l'en-tête modèle</button>
        <label className="cursor-pointer rounded border border-line px-2 py-1 text-muted hover:text-ink">
          Charger un fichier
          <input type="file" accept=".csv,.json,text/csv,application/json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setText(await f.text()); setFormat(f.name.endsWith(".json") ? "json" : "csv"); } }} />
        </label>
      </div>
      <textarea aria-label="Contenu à importer" rows={6} value={text} onChange={(e) => setText(e.target.value)} className="num w-full rounded-md border border-line bg-night-900 p-3 font-mono text-xs text-ink" placeholder={TEMPLATE} />
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => setReport(importDataPoints(text, format))} className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white">Valider</button>
        {report && report.valid.length > 0 && (
          <button
            type="button"
            onClick={() => {
              const ids = new Set(report.valid.map((v) => v.id));
              setImported([...imported.filter((d) => !ids.has(d.id)), ...report.valid]);
              setReport(null);
              setText("");
            }}
            className="rounded-md border border-good/50 px-3 py-1.5 text-sm text-[#53c556]"
          >
            Enregistrer {report.valid.length} donnée(s)
          </button>
        )}
        {imported.length > 0 && (
          <button type="button" onClick={() => confirm("Supprimer toutes les données importées ?") && setImported([])} className="rounded-md border border-line px-3 py-1.5 text-sm text-muted">Vider les imports ({imported.length})</button>
        )}
      </div>
      {report && (
        <div className="mt-3 space-y-1 text-xs">
          <p className="text-muted">{report.valid.length} ligne(s) valide(s), {report.errors.length} refusée(s).</p>
          {report.errors.map((e) => (
            <p key={e.row} className="text-[#f07070]">Ligne {e.row} : {e.message}</p>
          ))}
        </div>
      )}
    </Card>
  );
}
