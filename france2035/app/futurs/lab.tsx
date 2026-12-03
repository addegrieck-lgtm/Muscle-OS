"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Badge, Card, KindBadge, Notice, Table } from "@/components/ui";
import { SCENARIOS } from "@/lib/engines/budget";
import { NATIONAL_OBJECTIVES, type FuturesResult, type Interaction, type ObjectiveId } from "@/lib/engines/futures";
import { fmt, fmtSigned } from "@/lib/format";
import { useProgram } from "@/lib/program-store";
import { newMeasure, newReform, uid } from "@/lib/reform-factory";
import type { Reform } from "@/lib/types";

interface Trace {
  calcVersion: string;
  inputHash: string;
  resultHash: string;
  computedAt: string;
  result: FuturesResult;
  limits: string[];
}

/** Exemple PÉDAGOGIQUE : montants fictifs, choisis pour montrer les contrôles du moteur. */
function exampleReforms(): Reform[] {
  return [
    newReform({ id: "exemple-a", title: "Exemple fictif A — rationalisation des achats publics", domain: "finances-publiques", measures: [newMeasure({ id: "ex-a1", title: "Mutualisation des achats", type: "economie", certainty: "probable", annualAmount: 2, rampYears: 3, baseKeys: ["achats:etat"] })] }),
    newReform({ id: "exemple-b", title: "Exemple fictif B — plateforme numérique d'achats", domain: "finances-publiques", measures: [newMeasure({ id: "ex-b1", title: "Gains d'achat liés à la plateforme", type: "economie", certainty: "probable", annualAmount: 1, rampYears: 2, baseKeys: ["achats:etat"] }), newMeasure({ id: "ex-b2", title: "Coût de la plateforme", type: "depense", certainty: "certaine", annualAmount: 0.1, initialCost: 0.3, baseKeys: [] })] }),
  ];
}

export function FuturesLab() {
  const [program, , loaded] = useProgram();
  const [title, setTitle] = useState("Scénario national");
  const [objectives, setObjectives] = useState<ObjectiveId[]>(["reduction-deficit"]);
  const [macro, setMacro] = useState<"prudent" | "central" | "ambitieux">("central");
  const [selected, setSelected] = useState<string[]>([]);
  const [examples, setExamples] = useState<Reform[]>([]);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [trace, setTrace] = useState<Trace | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const available = useMemo(() => [...(program.reforms ?? []), ...examples], [program.reforms, examples]);
  const chosen = available.filter((r) => selected.includes(r.id));
  const measures = chosen.flatMap((r) => r.measures.map((m) => ({ ...m, reformTitle: r.title })));

  useEffect(() => {
    if (loaded && program.reforms.length && !selected.length) setSelected(program.reforms.map((r) => r.id));
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const scenario = { id: "scenario", title, objectives, macroScenario: macro, assumptionsOverride: {}, reforms: chosen, interactions };

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/v1/calculs/futurs.scenario-national/executer", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(scenario) });
      const j = await r.json();
      if (j.ok) setTrace(j.data);
      else setError(j.error.message);
    } catch {
      setError("Le serveur de calcul n'a pas répondu.");
    } finally {
      setBusy(false);
    }
  };

  const addInteraction = () => {
    if (measures.length < 2) return;
    setInteractions([...interactions, { id: uid("int"), fromMeasureId: measures[0]!.id, toMeasureId: measures[1]!.id, effect: "reduit", factor: 0.1, rationale: "" }]);
  };
  const setIt = (i: number, patch: Partial<Interaction>) => setInteractions(interactions.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const res = trace?.result;
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[400px_1fr]">
      <div className="space-y-4">
        <Card title="1. Scénario">
          <label className="block text-xs text-muted">Intitulé
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 block w-full rounded-md border border-line bg-night-950/60 px-2 py-1.5 text-sm text-ink" />
          </label>
          <fieldset className="mt-3">
            <legend className="text-xs text-muted">Objectifs affichés (contrôlés par le moteur)</legend>
            <div className="mt-1 grid grid-cols-1 gap-1">
              {NATIONAL_OBJECTIVES.map((o) => (
                <label key={o.id} className="flex items-center gap-2 text-xs text-muted">
                  <input type="checkbox" checked={objectives.includes(o.id)} onChange={(e) => setObjectives(e.target.checked ? [...objectives, o.id] : objectives.filter((x) => x !== o.id))} />
                  {o.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="mt-3 block text-xs text-muted">Hypothèses macroéconomiques
            <select value={macro} onChange={(e) => setMacro(e.target.value as typeof macro)} className="mt-1 block w-full rounded-md border border-line bg-night-950/60 px-2 py-1.5 text-sm text-ink">
              {Object.entries(SCENARIOS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </select>
          </label>
        </Card>

        <Card title="2. Réformes combinées" subtitle={<>Issues de votre <Link href="/programme" className="text-accent hover:underline">constructeur de programme</Link> (stockées dans ce navigateur).</>}>
          {!available.length && (
            <div className="space-y-2 text-xs text-muted">
              <p>Aucune réforme dans votre programme.</p>
              <button type="button" onClick={() => { const ex = exampleReforms(); setExamples(ex); setSelected(ex.map((r) => r.id)); }} className="rounded-md border border-line px-2.5 py-1 hover:text-ink">Charger un exemple pédagogique (montants fictifs)</button>
            </div>
          )}
          <ul className="space-y-1.5">
            {available.map((r) => (
              <li key={r.id}>
                <label className="flex items-start gap-2 text-xs text-muted">
                  <input type="checkbox" className="mt-0.5" checked={selected.includes(r.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, r.id] : selected.filter((x) => x !== r.id))} />
                  <span>{r.title} <span className="text-faint">· {r.measures.length} mesure(s)</span>{r.id.startsWith("exemple-") && <span className="ml-1 text-warning">(fictif)</span>}</span>
                </label>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="3. Interactions entre mesures" subtitle="Effets croisés que vous déclarez : chacun est une hypothèse, justifiée, appliquée dans l'ordre de saisie.">
          {interactions.map((it, i) => (
            <div key={it.id} className="mb-3 space-y-1.5 rounded-lg border border-line p-2 text-xs">
              <select aria-label="Mesure source" value={it.fromMeasureId} onChange={(e) => setIt(i, { fromMeasureId: e.target.value })} className="block w-full rounded border border-line bg-night-950/60 px-1.5 py-1 text-ink">
                {measures.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
              </select>
              <div className="flex gap-1.5">
                <select aria-label="Effet" value={it.effect} onChange={(e) => setIt(i, { effect: e.target.value as Interaction["effect"] })} className="rounded border border-line bg-night-950/60 px-1.5 py-1 text-ink">
                  <option value="reduit">réduit de</option>
                  <option value="augmente">augmente de</option>
                </select>
                <input aria-label="Facteur (%)" type="number" min={0} max={100} value={Math.round(it.factor * 100)} onChange={(e) => setIt(i, { factor: Math.min(1, Math.max(0, Number(e.target.value) / 100)) })} className="num w-16 rounded border border-line bg-night-950/60 px-1.5 py-1 text-ink" />
                <span className="self-center text-faint">% le montant de</span>
              </div>
              <select aria-label="Mesure cible" value={it.toMeasureId} onChange={(e) => setIt(i, { toMeasureId: e.target.value })} className="block w-full rounded border border-line bg-night-950/60 px-1.5 py-1 text-ink">
                {measures.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
              </select>
              <input aria-label="Justification" placeholder="Justification (obligatoire)" value={it.rationale} onChange={(e) => setIt(i, { rationale: e.target.value })} className="block w-full rounded border border-line bg-night-950/60 px-1.5 py-1 text-ink" />
              <button type="button" onClick={() => setInteractions(interactions.filter((_, j) => j !== i))} className="text-faint hover:text-ink">Retirer</button>
            </div>
          ))}
          <button type="button" disabled={measures.length < 2} onClick={addInteraction} className="rounded-md border border-line px-2.5 py-1 text-xs text-muted hover:text-ink disabled:opacity-40">Ajouter une interaction</button>
        </Card>

        <button type="button" onClick={run} disabled={busy} className="w-full rounded-md bg-accent px-3 py-2.5 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-60">
          {busy ? "Calcul…" : "Évaluer le scénario"}
        </button>
        {trace && <SaveScenario scenario={scenario} />}
      </div>

      <div className="min-w-0 space-y-4">
        {error && <Notice tone="critical" title="Entrée refusée">{error}</Notice>}
        {!res && !error && <Notice>Composez le scénario puis lancez l'évaluation. Le résultat affichera les alertes, les ajustements dus aux interactions, la consolidation et la trajectoire.</Notice>}
        {res && trace && (
          <>
            <Card title="Contrôles de cohérence" action={res.blocked ? <Badge tone="critical">Bloqué</Badge> : <Badge tone="good">Cohérent</Badge>}>
              {res.warnings.length ? (
                <ul className="space-y-2 text-sm">
                  {res.warnings.map((w, i) => (
                    <li key={i} className="flex gap-2"><Badge tone={w.level === "bloquant" ? "critical" : "warning"}>{w.level}</Badge><span className="text-muted">{w.message}</span></li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">Aucune alerte.</p>
              )}
            </Card>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Kpi label="Solde net des mesures (régime)" value={`${fmtSigned(res.consolidation.netBalance)} Md€`} />
              <Kpi label="Financement identifié" value={`${fmt(res.consolidation.identifiedFinancing)} Md€`} />
              <Kpi label={`Dette ${res.final.year}`} value={`${fmt(res.final.debtPct)} % PIB`} sub={`politique inchangée : ${fmt(res.final.baselineDebtPct)} %`} />
              <Kpi label={`Solde public ${res.final.year}`} value={`${fmtSigned(res.final.balancePct)} % PIB`} sub={`politique inchangée : ${fmtSigned(res.final.baselineBalancePct)} %`} />
            </div>

            <Card title="Écarts par rapport à la politique inchangée" subtitle={<>Résultats calculés <KindBadge kind="calcul" /> à partir de vos hypothèses <KindBadge kind="hypothese" />.</>}>
              <Table head={["Horizon", "Année", "Solde (Md€)", "Solde (pt PIB)", "Dette (Md€)", "Dette (pt PIB)"]} rows={res.deltas.map((d) => [`${d.horizon} an${d.horizon > 1 ? "s" : ""}`, d.year, fmtSigned(d.balanceDelta), fmtSigned(d.balancePctDelta, 2), fmtSigned(d.debtDelta), fmtSigned(d.debtPctDelta, 2)])} />
            </Card>

            {res.adjustments.length > 0 && (
              <Card title="Effets croisés appliqués" subtitle="Montants annuels en régime de croisière avant et après interaction.">
                <Table head={["Mesure", "Avant (Md€)", "Après (Md€)", "Justification"]} rows={res.adjustments.map((a) => [res.measures.find((m) => m.id === a.measureId)?.title ?? a.measureId, fmt(a.before, 2), fmt(a.after, 2), a.rationale])} />
              </Card>
            )}

            <Card title="Mesures consolidées">
              <Table head={["Réforme", "Mesure", "Type", "Certitude", "Montant (Md€/an)", "Assiettes"]} rows={res.measures.map((m) => [m.reformTitle, m.title, m.type, m.certainty, fmt(m.annualAmount, 2), m.baseKeys.join(", ") || "—"])} />
            </Card>

            <Card title="Traçabilité">
              <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-xs sm:grid-cols-[170px_1fr]">
                <dt className="text-faint">Calcul</dt><dd className="text-muted">futurs.scenario-national v{trace.calcVersion} · {new Date(trace.computedAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</dd>
                <dt className="text-faint">Empreinte des entrées</dt><dd className="break-all font-mono text-faint">{trace.inputHash}</dd>
                <dt className="text-faint">Empreinte du résultat</dt><dd className="break-all font-mono text-faint">{trace.resultHash}</dd>
                <dt className="text-faint">Limites</dt><dd className="text-muted">{trace.limits.join(" ")}</dd>
              </dl>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-line bg-night-850 p-3">
      <p className="text-[10px] uppercase tracking-wide text-faint">{label}</p>
      <p className="num mt-1 text-lg font-semibold text-ink">{value}</p>
      {sub && <p className="num text-[10px] text-faint">{sub}</p>}
    </div>
  );
}

/** Enregistrement du scénario dans un espace de travail (compte requis). */
function SaveScenario({ scenario }: { scenario: unknown }) {
  const [spaces, setSpaces] = useState<{ id: string; name: string; kind: string; role: string }[] | null>(null);
  const [ws, setWs] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    // Vérifie d'abord la session : pas de requête vouée à l'échec pour un visiteur.
    fetch("/api/v1/session").then((r) => r.json()).then((sj) => (sj.data?.user ? fetch("/api/v1/espaces").then((r) => r.json()) : { ok: false })).then((j) => {
      if (j.ok) {
        const writable = j.data.filter((w: { role: string }) => w.role !== "lecteur");
        setSpaces(writable);
        setWs(writable[0]?.id ?? "");
      } else setSpaces([]);
    }).catch(() => setSpaces([]));
  }, []);
  if (spaces === null) return null;
  if (!spaces.length) return <p className="text-xs text-faint"><Link href="/connexion" className="text-accent hover:underline">Connectez-vous</Link> pour enregistrer ce scénario dans un espace de travail.</p>;
  const save = async () => {
    const r = await fetch(`/api/v1/espaces/${ws}/scenarios`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: (scenario as { title: string }).title, calcId: "futurs.scenario-national", inputs: scenario }) });
    const j = await r.json();
    setMsg(j.ok ? "Scénario enregistré avec sa trace de calcul." : j.error.message);
  };
  return (
    <div className="flex items-center gap-2 text-xs">
      <select aria-label="Espace de travail" value={ws} onChange={(e) => setWs(e.target.value)} className="min-w-0 flex-1 rounded border border-line bg-night-950/60 px-1.5 py-1 text-ink">
        {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <button type="button" onClick={save} className="rounded-md border border-line px-2.5 py-1 text-muted hover:text-ink">Enregistrer</button>
      {msg && <span role="status" className="text-muted">{msg}</span>}
    </div>
  );
}
