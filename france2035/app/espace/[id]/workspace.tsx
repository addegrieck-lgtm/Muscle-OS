"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Card, Notice, Table } from "@/components/ui";

type Perms = { create: boolean; edit: boolean; remove: boolean; publish: boolean; members: boolean; manageMembers: boolean; audit: boolean; confidential: boolean };
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function api(path: string, method = "GET", body?: unknown) {
  const r = await fetch(`/api/v1/${path}`, { method, headers: body === undefined ? undefined : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error?.message ?? "Erreur");
  return j.data;
}

const dt = (s: string | null | undefined) => (s ? new Date(s).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" }) : "—");
const input = "block w-full rounded-md border border-line bg-night-950/60 px-2 py-1.5 text-sm text-ink";
const btn = "rounded-md border border-line px-2.5 py-1 text-xs text-muted hover:border-accent/50 hover:text-ink disabled:opacity-40";

const SAMPLE_INPUTS: Record<string, string> = {
  "dette.trajectoire": '{ "scenario": "central" }',
  "dette.solde-stabilisant": '{ "debtRatio": 115.7, "apparentRate": 2, "nominalGrowth": 2.5 }',
  "programme.consolidation": '{ "measures": [], "realization": 0.8 }',
};

export function WorkspaceView({ ws, perms, calcs }: { ws: { id: string; kind: string; name: string }; perms: Perms; calcs: { id: string; title: string; version: string }[] }) {
  const tabs = ["Projets", "Documents", "Scénarios", ...(perms.members ? ["Membres"] : []), ...(perms.audit ? ["Journal"] : [])];
  const [tab, setTab] = useState("Projets");
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<{ title: string; rows: Row[] } | null>(null);
  const guard = (f: () => Promise<void>) => async () => {
    setError(null);
    try {
      await f();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const showHistory = (type: string, id: string, title: string) => guard(async () => setHistory({ title, rows: await api(`historique/${type}/${id}`) }))();

  return (
    <div>
      <div role="tablist" className="mb-4 flex flex-wrap gap-1 border-b border-line">
        {tabs.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)} className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === t ? "border-brass text-ink" : "border-transparent text-muted hover:text-ink"}`}>{t}</button>
        ))}
      </div>
      {error && <div className="mb-4"><Notice tone="critical">{error}</Notice></div>}
      {tab === "Projets" && <Projects ws={ws} perms={perms} guard={guard} showHistory={showHistory} />}
      {tab === "Documents" && <Documents ws={ws} perms={perms} guard={guard} showHistory={showHistory} />}
      {tab === "Scénarios" && <Scenarios ws={ws} perms={perms} guard={guard} calcs={calcs} />}
      {tab === "Membres" && <Members ws={ws} perms={perms} guard={guard} />}
      {tab === "Journal" && <Journal ws={ws} />}
      {history && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setHistory(null)}>
          <div role="dialog" aria-modal="true" aria-label="Historique" className="max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-line bg-night-900 p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-medium text-ink">Historique — {history.title}</h2><button type="button" className={btn} onClick={() => setHistory(null)}>Fermer</button></div>
            <ol className="space-y-3">
              {history.rows.map((r) => (
                <li key={r.version} className="rounded-lg border border-line p-3 text-xs">
                  <p className="text-muted">Version {r.version} · {dt(r.created_at)} · {r.author ?? "—"}</p>
                  <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words text-[11px] text-faint">{JSON.stringify(r.data, null, 2)}</pre>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}

type Props = { ws: { id: string; kind: string }; perms: Perms; guard: (f: () => Promise<void>) => () => Promise<void> };

function useList(path: string) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const reload = useCallback(() => api(path).then(setRows).catch(() => setRows([])), [path]);
  useEffect(() => {
    reload();
  }, [reload]);
  return [rows, reload] as const;
}

const KIND_LABEL: Record<string, string> = { etude: "Étude", reforme: "Réforme", scenario: "Scénario", recherche: "Recherche", rapport: "Rapport" };
const STATUS_LABEL: Record<string, string> = { "en-cours": "En cours", "en-revue": "En revue", termine: "Terminé", archive: "Archivé" };

function Projects({ ws, perms, guard, showHistory }: Props & { showHistory: (t: string, id: string, title: string) => void }) {
  const [rows, reload] = useList(`espaces/${ws.id}/projets`);
  const [f, setF] = useState({ title: "", kind: "etude", description: "" });
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
      <Card title="Projets">
        {rows === null ? <p className="text-sm text-faint">Chargement…</p> : rows.length ? (
          <Table
            head={["Projet", "Type", "Statut", "Version", "Modifié", ""]}
            rows={rows.map((p) => [
              <span key="t"><span className="text-ink">{p.title}</span>{p.description && <span className="block text-[11px] text-faint">{p.description}</span>}</span>,
              KIND_LABEL[p.kind] ?? p.kind,
              perms.edit ? (
                <select key="s" aria-label="Statut" value={p.status} onChange={(e) => guard(async () => { await api(`projets/${p.id}`, "PATCH", { status: e.target.value }); await reload(); })()} className="rounded border border-line bg-night-950/60 px-1 py-0.5 text-xs text-ink">
                  {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              ) : STATUS_LABEL[p.status],
              `v${p.version}`,
              dt(p.updated_at),
              <span key="a" className="flex gap-1">
                <button type="button" className={btn} onClick={() => showHistory("project", p.id, p.title)}>Historique</button>
                {perms.remove && <button type="button" className={btn} onClick={guard(async () => { if (confirm("Supprimer ce projet ?")) { await api(`projets/${p.id}`, "DELETE"); await reload(); } })}>Supprimer</button>}
              </span>,
            ])}
          />
        ) : <p className="text-sm text-faint">Aucun projet.</p>}
      </Card>
      {perms.create && (
        <Card title="Nouveau projet">
          <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); guard(async () => { await api(`espaces/${ws.id}/projets`, "POST", f); setF({ title: "", kind: "etude", description: "" }); await reload(); })(); }}>
            <input required minLength={3} placeholder="Intitulé" aria-label="Intitulé" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={input} />
            <select aria-label="Type" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className={input}>{Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <textarea placeholder="Description" aria-label="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className={input} rows={3} />
            <button type="submit" className="w-full rounded-md bg-accent px-3 py-1.5 text-sm text-white">Créer</button>
          </form>
        </Card>
      )}
    </div>
  );
}

function Documents({ ws, perms, guard, showHistory }: Props & { showHistory: (t: string, id: string, title: string) => void }) {
  const [rows, reload] = useList(`espaces/${ws.id}/documents`);
  const [open, setOpen] = useState<Row | null>(null);
  const [f, setF] = useState({ title: "", content: "", sourceUrl: "", classification: "interne" });
  const importFile = async (file: File) => {
    if (file.size > 200_000) throw new Error("Fichier trop volumineux (200 000 caractères au plus).");
    if (!/\.(txt|md|csv|json)$/i.test(file.name)) throw new Error("Formats acceptés : .txt, .md, .csv, .json (texte). Les PDF nécessitent un stockage de fichiers non encore activé.");
    setF({ ...f, title: f.title || file.name, content: await file.text() });
  };
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <Card title="Documents">
          {rows === null ? <p className="text-sm text-faint">Chargement…</p> : rows.length ? (
            <Table
              head={["Document", "Classification", "Publication", "Version", "Taille", ""]}
              rows={rows.map((d) => [
                <button key="t" type="button" className="text-left text-ink hover:underline" onClick={guard(async () => setOpen(await api(`documents/${d.id}`)))}>{d.title}</button>,
                d.classification === "confidentiel" ? <Badge key="c" tone="critical">Confidentiel</Badge> : <Badge key="c">{ws.kind === "personnel" ? "Privé" : "Interne"}</Badge>,
                d.published_at ? <Badge key="p" tone="good">Publié</Badge> : "—",
                `v${d.version}`,
                `${Math.round(d.size / 100) / 10} k car.`,
                <span key="a" className="flex flex-wrap gap-1">
                  <button type="button" className={btn} onClick={() => showHistory("document", d.id, d.title)}>Historique</button>
                  {perms.publish && d.classification !== "confidentiel" && (
                    <button type="button" className={btn} onClick={guard(async () => { if (d.published_at || confirm("Publier ce document dans l'espace citoyen ? Il deviendra visible par tous.")) { await api(`documents/${d.id}/publication`, "POST", { publish: !d.published_at }); await reload(); } })}>{d.published_at ? "Retirer" : "Publier"}</button>
                  )}
                  {perms.remove && <button type="button" className={btn} onClick={guard(async () => { if (confirm("Supprimer ce document ?")) { await api(`documents/${d.id}`, "DELETE"); setOpen(null); await reload(); } })}>Supprimer</button>}
                </span>,
              ])}
            />
          ) : <p className="text-sm text-faint">Aucun document.</p>}
          {!perms.confidential && ws.kind === "institution" && <p className="mt-3 text-[11px] text-faint">Les documents confidentiels ne sont pas visibles avec votre rôle.</p>}
        </Card>
        {open && (
          <Card title={open.title} subtitle={`Version ${open.version} · modifié ${dt(open.updated_at)}${open.source_url ? " · source : " + open.source_url : ""}`} action={<button type="button" className={btn} onClick={() => setOpen(null)}>Fermer</button>}>
            {perms.edit ? (
              <form onSubmit={(e) => { e.preventDefault(); guard(async () => { const content = (e.currentTarget.elements.namedItem("content") as HTMLTextAreaElement).value; await api(`documents/${open.id}`, "PATCH", { content }); setOpen(await api(`documents/${open.id}`)); await reload(); })(); }}>
                <textarea name="content" aria-label="Contenu" defaultValue={open.content} key={open.version} rows={14} className={`${input} font-mono text-xs`} />
                <button type="submit" className="mt-2 rounded-md bg-accent px-3 py-1.5 text-sm text-white">Enregistrer une nouvelle version</button>
              </form>
            ) : (
              <pre className="whitespace-pre-wrap text-sm text-muted">{open.content}</pre>
            )}
          </Card>
        )}
      </div>
      {perms.create && (
        <Card title="Nouveau document" subtitle="Texte, Markdown, CSV ou JSON. Les documents importés sont des données, jamais des instructions.">
          <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); guard(async () => { await api(`espaces/${ws.id}/documents`, "POST", { ...f, sourceUrl: f.sourceUrl || null }); setF({ title: "", content: "", sourceUrl: "", classification: "interne" }); await reload(); })(); }}>
            <input required minLength={2} placeholder="Titre" aria-label="Titre" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={input} />
            <textarea placeholder="Contenu" aria-label="Contenu" value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} className={`${input} font-mono text-xs`} rows={8} />
            <label className="block text-xs text-muted">Importer un fichier texte
              <input type="file" accept=".txt,.md,.csv,.json" className="mt-1 block w-full text-xs" onChange={(e) => { const file = e.target.files?.[0]; if (file) guard(() => importFile(file))(); }} />
            </label>
            <input type="url" placeholder="URL de la source (facultatif)" aria-label="URL de la source" value={f.sourceUrl} onChange={(e) => setF({ ...f, sourceUrl: e.target.value })} className={input} />
            {ws.kind === "institution" && (
              <select aria-label="Classification" value={f.classification} onChange={(e) => setF({ ...f, classification: e.target.value })} className={input}>
                <option value="interne">Interne (tous les membres)</option>
                <option value="confidentiel">Confidentiel (éditeurs et plus)</option>
              </select>
            )}
            <button type="submit" className="w-full rounded-md bg-accent px-3 py-1.5 text-sm text-white">Enregistrer</button>
          </form>
        </Card>
      )}
    </div>
  );
}

function Scenarios({ ws, perms, guard, calcs }: Props & { calcs: { id: string; title: string; version: string }[] }) {
  const [rows, reload] = useList(`espaces/${ws.id}/scenarios`);
  const [detail, setDetail] = useState<Row | null>(null);
  const [rerun, setRerun] = useState<Row | null>(null);
  const [f, setF] = useState({ title: "", calcId: "dette.trajectoire", inputs: SAMPLE_INPUTS["dette.trajectoire"]! });
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <Card title="Scénarios" subtitle="Chaque scénario conserve ses entrées et la trace de chaque calcul (version, empreintes).">
          {rows === null ? <p className="text-sm text-faint">Chargement…</p> : rows.length ? (
            <Table
              head={["Scénario", "Calcul", "Calculé le", "Empreinte entrées", ""]}
              rows={rows.map((s) => [
                <button key="t" type="button" className="text-left text-ink hover:underline" onClick={guard(async () => { setRerun(null); setDetail(await api(`scenarios/${s.id}`)); })}>{s.title}</button>,
                `${s.calc_id} v${s.calc_version ?? "?"}`,
                dt(s.computed_at),
                <span key="h" className="font-mono text-[10px] text-faint">{String(s.input_hash ?? "").slice(0, 16)}…</span>,
                perms.remove ? <button key="d" type="button" className={btn} onClick={guard(async () => { if (confirm("Supprimer ce scénario et ses calculs ?")) { await api(`scenarios/${s.id}`, "DELETE"); setDetail(null); await reload(); } })}>Supprimer</button> : "",
              ])}
            />
          ) : <p className="text-sm text-faint">Aucun scénario. Les simulateurs (Futurs possibles) peuvent aussi enregistrer ici.</p>}
        </Card>
        {detail && (
          <Card title="Trace du dernier calcul" action={perms.edit ? <button type="button" className={btn} onClick={guard(async () => { setRerun(await api(`scenarios/${detail.id}/recalcul`, "POST", {})); setDetail(await api(`scenarios/${detail.id}`)); await reload(); })}>Recalculer</button> : null}>
            {rerun && <div className="mb-3"><Notice tone={rerun.reproduced ? "info" : "warning"}>{rerun.reproduced ? "Recalcul identique : mêmes empreintes d'entrée et de résultat." : `Le résultat diffère du calcul précédent (version précédente : ${rerun.previousVersion}, actuelle : ${rerun.trace.calcVersion}).`}</Notice></div>}
            {detail.trace && (
              <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-xs sm:grid-cols-[160px_1fr]">
                <dt className="text-faint">Calcul</dt><dd className="text-muted">{detail.trace.calcId} v{detail.trace.calcVersion} · {dt(detail.trace.computedAt)}</dd>
                <dt className="text-faint">Formule</dt><dd className="font-mono text-muted">{detail.trace.formula}</dd>
                <dt className="text-faint">Hypothèses</dt><dd className="text-muted">{detail.trace.assumptions.map((a: Row) => `${a.label} = ${typeof a.value === "object" ? JSON.stringify(a.value) : a.value} (${a.kind})`).join(" ; ")}</dd>
                <dt className="text-faint">Limites</dt><dd className="text-muted">{detail.trace.limits.join(" ")}</dd>
                <dt className="text-faint">Empreintes</dt><dd className="break-all font-mono text-[10px] text-faint">{detail.trace.inputHash} / {detail.trace.resultHash}</dd>
                <dt className="text-faint">Exécutions</dt><dd className="text-muted">{detail.runs.length} (historique conservé)</dd>
              </dl>
            )}
            <details className="mt-3 text-xs"><summary className="cursor-pointer text-muted">Résultat complet (JSON)</summary><pre className="mt-2 max-h-72 overflow-auto text-[10px] text-faint">{JSON.stringify(detail.trace?.result, null, 2)}</pre></details>
          </Card>
        )}
      </div>
      {perms.create && (
        <Card title="Nouveau scénario" subtitle="Entrées au format JSON, validées par le calcul choisi.">
          <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); guard(async () => { let inputs: unknown; try { inputs = JSON.parse(f.inputs); } catch { throw new Error("Entrées : JSON invalide."); } await api(`espaces/${ws.id}/scenarios`, "POST", { title: f.title, calcId: f.calcId, inputs }); setF({ ...f, title: "" }); await reload(); })(); }}>
            <input required minLength={3} placeholder="Intitulé" aria-label="Intitulé" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={input} />
            <select aria-label="Calcul" value={f.calcId} onChange={(e) => setF({ ...f, calcId: e.target.value, inputs: SAMPLE_INPUTS[e.target.value] ?? "{}" })} className={input}>
              {calcs.map((c) => <option key={c.id} value={c.id}>{c.title} (v{c.version})</option>)}
            </select>
            <textarea aria-label="Entrées JSON" value={f.inputs} onChange={(e) => setF({ ...f, inputs: e.target.value })} rows={6} className={`${input} font-mono text-xs`} />
            <button type="submit" className="w-full rounded-md bg-accent px-3 py-1.5 text-sm text-white">Calculer et enregistrer</button>
          </form>
        </Card>
      )}
    </div>
  );
}

const ROLE: Record<string, string> = { proprietaire: "Propriétaire", administrateur: "Administrateur", editeur: "Éditeur", lecteur: "Lecteur" };

function Members({ ws, perms, guard }: Props) {
  const [rows, reload] = useList(`espaces/${ws.id}/membres`);
  const [f, setF] = useState({ email: "", role: "lecteur" });
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
      <Card title="Membres">
        {rows === null ? <p className="text-sm text-faint">Chargement…</p> : (
          <Table head={["Nom", "Adresse", "Rôle", "Depuis", ""]} rows={rows.map((m) => [m.name, m.email, ROLE[m.role] ?? m.role, dt(m.created_at), perms.manageMembers && m.role !== "proprietaire" ? <button key="r" type="button" className={btn} onClick={guard(async () => { await api(`espaces/${ws.id}/membres/${m.id}`, "DELETE"); await reload(); })}>Retirer</button> : ""])} />
        )}
      </Card>
      {perms.manageMembers && (
        <Card title="Ajouter un membre" subtitle="La personne doit déjà avoir un compte (pas d'invitation par courriel pour l'instant).">
          <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); guard(async () => { await api(`espaces/${ws.id}/membres`, "POST", f); setF({ email: "", role: "lecteur" }); await reload(); })(); }}>
            <input required type="email" placeholder="Adresse électronique" aria-label="Adresse électronique" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={input} />
            <select aria-label="Rôle" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} className={input}>
              <option value="lecteur">Lecteur</option><option value="editeur">Éditeur</option><option value="administrateur">Administrateur</option>
            </select>
            <button type="submit" className="w-full rounded-md bg-accent px-3 py-1.5 text-sm text-white">Ajouter</button>
          </form>
        </Card>
      )}
    </div>
  );
}

function Journal({ ws }: { ws: { id: string } }) {
  const [rows] = useList(`espaces/${ws.id}/journal`);
  return (
    <Card title="Journal d'audit" subtitle="Toutes les interventions sur l'espace (200 dernières).">
      {rows === null ? <p className="text-sm text-faint">Chargement…</p> : <Table head={["Date", "Auteur", "Action", "Élément", "Détail"]} rows={rows.map((a) => [dt(a.at), a.actor ?? "—", a.action, a.entity_type ? `${a.entity_type} ${String(a.entity_id ?? "").slice(0, 8)}` : "—", <span key="d" className="font-mono text-[10px]">{a.detail ?? ""}</span>])} />}
    </Card>
  );
}
