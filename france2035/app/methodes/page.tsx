import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, PageHeader, Table } from "@/components/ui";
import { CALCULATIONS } from "@/lib/calc/registry";
import { ROLE_LABEL, permissionMatrix } from "@/lib/core/permissions";
import { ENGINES } from "@/lib/engines/registry";
import { CalcRunner } from "./runner";

export const metadata: Metadata = { title: "Calculs et moteurs" };

const ENGINE_TONE = { operationnel: "good", partiel: "warning", prevu: "neutral" } as const;
const ENGINE_TEXT = { operationnel: "Opérationnel", partiel: "Partiel", prevu: "Prévu" } as const;
const ACTION_LABEL: Record<string, string> = {
  "workspace.read": "Consulter l'espace",
  "workspace.manage": "Gérer l'espace",
  "members.manage": "Gérer les membres",
  "content.create": "Créer des contenus",
  "content.edit": "Modifier des contenus",
  "content.delete": "Supprimer des contenus",
  "content.publish": "Publier dans l'espace citoyen",
  "confidential.read": "Lire les documents confidentiels",
  "audit.read": "Consulter le journal d'audit",
};

export default function MethodsPage() {
  return (
    <>
      <PageHeader kicker="Plateforme · Moteur de calcul" title="Calculs et moteurs">
        Chaque calcul est versionné et produit une trace complète : entrées, hypothèses (avec leur nature), formule, date, résultat, limites et empreintes SHA-256 qui prouvent la reproductibilité.
      </PageHeader>

      <Card title="Essayer un calcul traçable" subtitle="Exécuté par l'API centrale : POST /api/v1/calculs/dette.solde-stabilisant/executer">
        <CalcRunner />
      </Card>

      <h2 className="mb-3 mt-8 text-lg font-semibold text-ink">Registre des calculs</h2>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {CALCULATIONS.map((c) => (
          <section key={c.id} id={c.id} className="rounded-xl border border-line bg-night-850 p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-medium text-ink">{c.title}</h3>
              <span className="font-mono text-[11px] text-faint">{c.id} v{c.version}</span>
            </div>
            <p className="mt-1 text-xs text-muted">{c.description}</p>
            <p className="mt-2 rounded bg-night-950/60 px-2 py-1.5 font-mono text-[11px] leading-relaxed text-muted">{c.formula}</p>
            <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-faint">{c.limits.map((l) => <li key={l}>{l}</li>)}</ul>
          </section>
        ))}
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold text-ink">Les neuf moteurs</h2>
      <div className="space-y-3">
        {ENGINES.map((e) => (
          <section key={e.id} className="rounded-xl border border-line bg-night-850 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-medium text-ink"><span className="num mr-2 text-brass">{String(e.number).padStart(2, "0")}</span><Link href={e.route} className="hover:underline">{e.name}</Link></h3>
              <Badge tone={ENGINE_TONE[e.status]}>{ENGINE_TEXT[e.status]}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted">{e.purpose}</p>
            <div className="mt-3 grid grid-cols-1 gap-3 text-[11px] md:grid-cols-2 xl:grid-cols-4">
              <List title="Entrées" items={e.inputs} />
              <List title="Sorties" items={e.outputs} />
              <List title="Intégration" items={[...e.integrations, ...e.calcIds.map((c) => `calcul ${c}`)]} />
              <List title="Reste à faire" items={e.remaining} warn />
            </div>
          </section>
        ))}
      </div>

      <Card title="Rôles et permissions des espaces institutionnels" subtitle="Appliqués côté serveur. Un espace personnel n'a qu'un membre, son propriétaire, et ne peut pas être partagé." className="mt-8">
        <Table head={["Action", "Rôle minimal"]} rows={permissionMatrix().map((p) => [ACTION_LABEL[p.action] ?? p.action, ROLE_LABEL[p.minRole]])} />
      </Card>
    </>
  );
}

function List({ title, items, warn }: { title: string; items: string[]; warn?: boolean }) {
  return (
    <div>
      <p className="mb-1 uppercase tracking-wide text-faint">{title}</p>
      <ul className={`space-y-0.5 ${warn ? "text-warning/90" : "text-muted"}`}>{items.map((i) => <li key={i}>· {i}</li>)}</ul>
    </div>
  );
}
