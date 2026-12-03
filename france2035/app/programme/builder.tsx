"use client";

import { useMemo, useRef, useState } from "react";
import { Badge, Card, Notice, Table } from "@/components/ui";
import { DOMAINS } from "@/lib/data/domains";
import { consolidate, measureProfile } from "@/lib/engines/consolidation";
import { programToMarkdown } from "@/lib/export";
import { PERIMETER_LABEL, fmt, fmtSigned } from "@/lib/format";
import { useProgram } from "@/lib/program-store";
import { STATUS_LABEL, allowedStatuses, newMeasure, newReform, variantOf } from "@/lib/reform-factory";
import { programSchema, type Measure, type Reform, type ReformStatus } from "@/lib/types";

const input = "w-full rounded-md border border-line bg-night-900 px-2.5 py-1.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none";

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

export function Builder() {
  const [program, setProgram, ready] = useProgram();
  const [selected, setSelected] = useState<string | null>(null);
  const [compare, setCompare] = useState<string[]>([]);
  const [realization, setRealization] = useState(0.8);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const all = program.reforms.flatMap((r) => r.measures);
  const summary = useMemo(() => consolidate(all, { realization, includeUncertain: false }), [all, realization]);
  const current = program.reforms.find((r) => r.id === selected) ?? null;

  const save = (reforms: Reform[]) => setProgram({ ...program, reforms });
  const updateReform = (r: Reform) => save(program.reforms.map((x) => (x.id === r.id ? { ...r, updatedAt: new Date().toISOString() } : x)));
  const add = () => {
    const r = newReform();
    save([...program.reforms, r]);
    setSelected(r.id);
  };

  const onImport = async (f: File) => {
    try {
      const parsed = programSchema.safeParse(JSON.parse(await f.text()));
      if (!parsed.success) throw new Error(parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")} : ${i.message}`).join(" ; "));
      setProgram(parsed.data);
      setImportError(null);
    } catch (e) {
      setImportError(`Fichier refusé : ${(e as Error).message}`);
    }
  };

  if (!ready) return <p className="text-sm text-faint">Chargement…</p>;

  return (
    <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[300px_1fr_360px] xl:grid-cols-[280px_1fr]">
      <div className="space-y-4">
        <Card title="Programme">
          <input aria-label="Nom du programme" className={input} value={program.name} onChange={(e) => setProgram({ ...program, name: e.target.value })} />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={add} className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:bg-accent/90">+ Réforme</button>
            <button type="button" onClick={() => download("programme-france2035.md", programToMarkdown(program, { realization, includeUncertain: false }), "text/markdown")} className="rounded-md border border-line px-3 py-1.5 text-sm text-muted hover:text-ink">Export Markdown</button>
            <button type="button" onClick={() => download("programme-france2035.json", JSON.stringify(program, null, 2), "application/json")} className="rounded-md border border-line px-3 py-1.5 text-sm text-muted hover:text-ink">Export JSON</button>
            <button type="button" onClick={() => fileRef.current?.click()} className="rounded-md border border-line px-3 py-1.5 text-sm text-muted hover:text-ink">Importer</button>
            <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])} />
          </div>
          {importError && <p className="mt-2 text-xs text-[#f07070]">{importError}</p>}
        </Card>
        <Card title="Réformes" subtitle="Cochez deux réformes pour les comparer">
          {program.reforms.length === 0 && <p className="text-sm text-muted">Aucune réforme. Commencez par « + Réforme ».</p>}
          <ul className="space-y-1">
            {program.reforms.map((r) => {
              const net = consolidate(r.measures).netBalance;
              return (
                <li key={r.id} className={`flex items-start gap-2 rounded-md px-2 py-2 ${selected === r.id ? "bg-night-800" : "hover:bg-night-900"}`}>
                  <input type="checkbox" aria-label={`Comparer ${r.title}`} checked={compare.includes(r.id)} onChange={(e) => setCompare(e.target.checked ? [...compare, r.id].slice(-2) : compare.filter((x) => x !== r.id))} className="mt-1" />
                  <button type="button" onClick={() => setSelected(r.id)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-sm text-ink">{r.title}</span>
                    <span className="block text-[11px] text-faint">{STATUS_LABEL[r.status]} · {fmtSigned(net)} Md€/an</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <div className="min-w-0 space-y-6">
        {compare.length === 2 && <Comparison a={program.reforms.find((r) => r.id === compare[0])!} b={program.reforms.find((r) => r.id === compare[1])!} />}
        {current ? (
          <ReformEditor
            key={current.id}
            reform={current}
            onChange={updateReform}
            onDelete={() => {
              save(program.reforms.filter((r) => r.id !== current.id));
              setSelected(null);
            }}
            onVariant={() => {
              const v = variantOf(current);
              save([...program.reforms, v]);
              setSelected(v.id);
            }}
          />
        ) : (
          <Notice title="Sélectionnez ou créez une réforme">
            Chaque réforme suit une fiche en 18 rubriques. Une réforme commence toujours au statut « Brouillon » et ne progresse que d'une étape à la fois : aucune n'est validée automatiquement.
          </Notice>
        )}
      </div>

      <div className="space-y-4 xl:col-span-2 2xl:col-span-1">
        <Card title="Budget consolidé" subtitle="Régime de croisière, ensemble du programme">
          <dl className="space-y-1.5 text-sm">
            {(
              [
                ["Dépenses nouvelles", -summary.newSpending],
                ["Économies (brutes)", summary.savings],
                ["Recettes nouvelles (brutes)", summary.newRevenue],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <dt className="text-muted">{k}</dt>
                <dd className="num text-ink">{fmtSigned(v)} Md€</dd>
              </div>
            ))}
            <div className="flex justify-between border-t border-line pt-1.5">
              <dt className="font-medium text-ink">Impact net sur le solde</dt>
              <dd className={`num font-semibold ${summary.netBalance >= 0 ? "text-[#53c556]" : "text-serious"}`}>{fmtSigned(summary.netBalance)} Md€/an</dd>
            </div>
            <div className="flex justify-between text-xs">
              <dt className="text-faint">≈ effet sur le déficit</dt>
              <dd className="num text-muted">{fmtSigned((summary.netBalance / 2990.9) * 100, 2)} pt de PIB 2025</dd>
            </div>
            <div className="flex justify-between text-xs">
              <dt className="text-faint">Financements identifiés</dt>
              <dd className="num text-muted">{fmt(summary.identifiedFinancing)} Md€</dd>
            </div>
            <div className="flex justify-between text-xs">
              <dt className="text-faint">Financements incertains (exclus)</dt>
              <dd className="num text-warning">{fmt(summary.uncertainFinancing)} Md€</dd>
            </div>
            <div className="flex justify-between text-xs">
              <dt className="text-faint">Coûts ponctuels et de transition</dt>
              <dd className="num text-muted">{fmt(summary.oneOffCosts)} Md€</dd>
            </div>
          </dl>
          <label className="mt-4 block text-xs text-muted" htmlFor="real">
            Taux de réalisation des mesures probables : <span className="num text-ink">{Math.round(realization * 100)} %</span>
          </label>
          <input id="real" type="range" min={0} max={1} step={0.05} value={realization} onChange={(e) => setRealization(Number(e.target.value))} className="w-full" />
          {Object.keys(summary.byPerimeter).length > 0 && (
            <div className="mt-3 text-xs text-faint">
              Par périmètre : {Object.entries(summary.byPerimeter).map(([k, v]) => `${PERIMETER_LABEL[k]} ${fmtSigned(v)}`).join(" · ")} Md€
            </div>
          )}
          <p className="mt-3 text-[11px] text-faint">Effet sur la dette : voir le simulateur, qui intègre ces mesures année par année.</p>
        </Card>
        {summary.warnings.length > 0 && (
          <Card title="Contrôles" subtitle={summary.blocked ? "Le programme ne peut pas être consolidé en l'état" : "Points d'attention"}>
            <ul className="space-y-2 text-xs leading-relaxed">
              {summary.warnings.map((w, i) => (
                <li key={i} className={w.level === "bloquant" ? "text-[#f07070]" : "text-warning"}>
                  {w.level === "bloquant" ? "⛔ " : "⚠ "}
                  {w.message}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      {children}
      {hint && <span className="mt-0.5 block text-[11px] text-faint">{hint}</span>}
    </label>
  );
}

function ReformEditor({ reform: r, onChange, onDelete, onVariant }: { reform: Reform; onChange: (r: Reform) => void; onDelete: () => void; onVariant: () => void }) {
  const set = <K extends keyof Reform>(k: K, v: Reform[K]) => onChange({ ...r, [k]: v });
  const text = (k: keyof Reform, label: string, rows = 3, hint?: string) => (
    <Field label={label} hint={hint}>
      <textarea className={input} rows={rows} value={r[k] as string} onChange={(e) => set(k, e.target.value as never)} />
    </Field>
  );
  const listField = (k: "availableData" | "legalTexts" | "bodies" | "ministries" | "risks" | "alternatives", label: string, hint = "Un élément par ligne") => (
    <Field label={label} hint={hint}>
      <textarea className={input} rows={3} defaultValue={r[k].join("\n")} onBlur={(e) => set(k, lines(e.target.value))} />
    </Field>
  );
  const updateMeasure = (m: Measure) => set("measures", r.measures.map((x) => (x.id === m.id ? m : x)));

  return (
    <div className="space-y-6">
      <Card
        title="Fiche de réforme"
        subtitle={r.measures.some((m) => m.origin === "transformation-ia") ? "Contient des mesures issues du moteur de transformation par l'IA" : undefined}
        action={
          <div className="flex gap-2">
            <button type="button" onClick={onVariant} className="rounded-md border border-line px-2.5 py-1 text-xs text-muted hover:text-ink">Créer une variante</button>
            <button type="button" onClick={() => confirm("Supprimer cette réforme ?") && onDelete()} className="rounded-md border border-critical/40 px-2.5 py-1 text-xs text-[#f07070]">Supprimer</button>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Intitulé">
            <input className={input} value={r.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Domaine">
              <select className={input} value={r.domain} onChange={(e) => set("domain", e.target.value)}>
                {DOMAINS.map((d) => (
                  <option key={d.slug} value={d.slug}>{d.title}</option>
                ))}
              </select>
            </Field>
            <Field label="Statut" hint="Une étape à la fois">
              <select className={input} value={r.status} onChange={(e) => set("status", e.target.value as ReformStatus)}>
                {allowedStatuses(r.status).map((s) => (
                  <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                ))}
              </select>
            </Field>
          </div>
          {text("problem", "1. Problème identifié")}
          {text("diagnosis", "2. Diagnostic")}
          {listField("availableData", "3. Données disponibles", "Une donnée par ligne, avec sa source")}
          {text("solution", "4. Solution proposée")}
          {text("howItWorks", "5. Fonctionnement concret")}
          {text("legalFeasibility", "6. Faisabilité juridique", 3, "Constitution, droit européen, conventions internationales")}
          {listField("legalTexts", "Textes nécessaires", "Loi, LFI, LFSS, décret… — une ligne par texte")}
          {text("operationalFeasibility", "7. Faisabilité opérationnelle")}
          {listField("ministries", "Ministères responsables")}
          {listField("bodies", "8. Organismes concernés")}
          {text("financing", "12. Financement")}
          {text("economicEffects", "13. Conséquences économiques")}
          {text("socialEffects", "14. Conséquences sociales")}
          {listField("risks", "15. Risques")}
          <Field label="16. Calendrier" hint="Format : 2027 : étape (une par ligne)">
            <textarea
              className={input}
              rows={3}
              defaultValue={r.timeline.map((t) => `${t.year} : ${t.step}`).join("\n")}
              onBlur={(e) =>
                set(
                  "timeline",
                  lines(e.target.value)
                    .map((l) => l.match(/^(\d{4})\s*:\s*(.+)$/))
                    .filter((m): m is RegExpMatchArray => !!m)
                    .map((m) => ({ year: Number(m[1]), step: m[2]! })),
                )
              }
            />
          </Field>
          {listField("alternatives", "18. Scénarios alternatifs")}
        </div>
      </Card>

      <Card title="9–11. Mesures chiffrées" subtitle="Montants en Md€ courants, toujours positifs : le type détermine le sens. Les assiettes permettent de détecter les doubles comptages.">
        <div className="space-y-4">
          {r.measures.map((m) => (
            <MeasureEditor key={m.id} m={m} onChange={updateMeasure} onDelete={() => set("measures", r.measures.filter((x) => x.id !== m.id))} />
          ))}
        </div>
        <button type="button" onClick={() => set("measures", [...r.measures, newMeasure({ domain: r.domain })])} className="mt-4 rounded-md border border-line px-3 py-1.5 text-sm text-muted hover:text-ink">+ Mesure</button>
        {r.measures.length > 0 && <MeasureTimeline measures={r.measures} />}
      </Card>

      <Card title="17. Indicateurs de réussite" subtitle="Valeur de référence sourcée et cible datée">
        <IndicatorsEditor reform={r} onChange={(indicators) => set("indicators", indicators)} />
      </Card>
    </div>
  );
}

function MeasureEditor({ m, onChange, onDelete }: { m: Measure; onChange: (m: Measure) => void; onDelete: () => void }) {
  const num = (k: "initialCost" | "annualAmount" | "transitionCost" | "rampYears" | "startYear", label: string, step = 0.1) => (
    <Field label={label}>
      <input type="number" step={step} min={0} className={`${input} num`} value={m[k]} onChange={(e) => onChange({ ...m, [k]: Math.max(0, Number(e.target.value)) })} />
    </Field>
  );
  return (
    <div className="rounded-lg border border-line/70 bg-night-900/40 p-4">
      <div className="mb-3 flex items-center gap-2">
        <input aria-label="Intitulé de la mesure" className={input} value={m.title} onChange={(e) => onChange({ ...m, title: e.target.value })} />
        {m.origin === "transformation-ia" && <Badge tone="accent">IA</Badge>}
        <button type="button" onClick={onDelete} aria-label="Supprimer la mesure" className="rounded border border-line px-2 py-1 text-xs text-faint hover:text-[#f07070]">✕</button>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Field label="Type">
          <select className={input} value={m.type} onChange={(e) => onChange({ ...m, type: e.target.value as Measure["type"] })}>
            <option value="depense">Dépense nouvelle</option>
            <option value="economie">Économie</option>
            <option value="recette">Recette nouvelle</option>
          </select>
        </Field>
        <Field label="Périmètre">
          <select className={input} value={m.perimeter} onChange={(e) => onChange({ ...m, perimeter: e.target.value as Measure["perimeter"] })}>
            {(["etat", "odac", "asso", "apul", "apu"] as const).map((p) => (
              <option key={p} value={p}>{PERIMETER_LABEL[p]}</option>
            ))}
          </select>
        </Field>
        <Field label="Certitude">
          <select className={input} value={m.certainty} onChange={(e) => onChange({ ...m, certainty: e.target.value as Measure["certainty"] })} disabled={m.type === "depense"}>
            <option value="certaine">Certaine</option>
            <option value="probable">Probable</option>
            <option value="incertaine">Incertaine</option>
          </select>
        </Field>
        {num("startYear", "Année de début", 1)}
        {num("annualAmount", "Montant annuel (Md€)")}
        {num("initialCost", "Coût initial (Md€)")}
        {num("transitionCost", "Coût de transition/an (Md€)")}
        {num("rampYears", "Montée en charge (ans)", 1)}
      </div>
      <div className="mt-3">
        <Field label="Assiettes budgétaires" hint="Ex. masse-salariale:prefectures, niche:credit-impot-recherche — séparées par des virgules">
          <input className={input} defaultValue={m.baseKeys.join(", ")} onBlur={(e) => onChange({ ...m, baseKeys: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} />
        </Field>
      </div>
    </div>
  );
}

function MeasureTimeline({ measures }: { measures: Measure[] }) {
  const years = [2026, 2027, 2028, 2029, 2030, 2031, 2033, 2035];
  const rows = measures.map((m) => {
    const prof = measureProfile(m, 2026, 2035);
    return [m.title, ...years.map((y) => fmtSigned(prof.find((p) => p.year === y)!.balance))];
  });
  return (
    <div className="mt-5">
      <Table caption="Effet sur le solde par année (Md€, taux de réalisation 80 %, incertain exclu)" head={["Mesure", ...years.map(String)]} rows={rows} />
    </div>
  );
}

function IndicatorsEditor({ reform, onChange }: { reform: Reform; onChange: (i: Reform["indicators"]) => void }) {
  const items = reform.indicators;
  const upd = (i: number, patch: Partial<Reform["indicators"][number]>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v));
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="grid grid-cols-2 gap-2 md:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]">
          <input aria-label="Indicateur" className={input} value={it.name} onChange={(e) => upd(i, { name: e.target.value })} placeholder="Indicateur" />
          <input aria-label="Unité" className={input} value={it.unit} onChange={(e) => upd(i, { unit: e.target.value })} placeholder="Unité" />
          <input aria-label="Référence" type="number" className={`${input} num`} value={it.baseline ?? ""} onChange={(e) => upd(i, { baseline: numOrNull(e.target.value) })} placeholder="Référence" />
          <input aria-label="Cible" type="number" className={`${input} num`} value={it.target ?? ""} onChange={(e) => upd(i, { target: numOrNull(e.target.value) })} placeholder="Cible" />
          <input aria-label="Année cible" type="number" className={`${input} num`} value={it.targetYear} onChange={(e) => upd(i, { targetYear: Number(e.target.value) })} />
          <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="rounded border border-line px-2 text-xs text-faint">✕</button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, { name: "", unit: "", baseline: null, target: null, targetYear: 2030 }])} className="rounded-md border border-line px-3 py-1.5 text-sm text-muted hover:text-ink">+ Indicateur</button>
    </div>
  );
}

function Comparison({ a, b }: { a: Reform; b: Reform }) {
  const sa = consolidate(a.measures);
  const sb = consolidate(b.measures);
  const row = (label: string, f: (s: typeof sa) => number) => [label, `${fmtSigned(f(sa))} Md€`, `${fmtSigned(f(sb))} Md€`];
  return (
    <Card title="Comparaison de variantes" subtitle="Régime de croisière, taux de réalisation 80 %">
      <Table
        head={["", a.title, b.title]}
        rows={[
          ["Statut", STATUS_LABEL[a.status], STATUS_LABEL[b.status]],
          ["Mesures", String(a.measures.length), String(b.measures.length)],
          row("Dépenses nouvelles", (s) => -s.newSpending),
          row("Économies brutes", (s) => s.savings),
          row("Recettes brutes", (s) => s.newRevenue),
          row("Impact net", (s) => s.netBalance),
          row("Financements incertains", (s) => s.uncertainFinancing),
          ["Risques identifiés", String(a.risks.length), String(b.risks.length)],
        ]}
      />
    </Card>
  );
}
