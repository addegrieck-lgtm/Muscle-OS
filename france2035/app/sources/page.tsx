import { Badge, Card, PageHeader, Table } from "@/components/ui";
import { aiConfig } from "@/lib/ai-config";
import { LAST_UPDATE } from "@/lib/data/indicators";
import { LEGAL_REFS } from "@/lib/data/legal";
import { SOURCES } from "@/lib/data/sources";
import { ASSUMPTION_DOCS, BASE_2025, SCENARIOS } from "@/lib/engines/budget";
import { EXAMPLE_INPUTS, WORKFORCE_SCENARIOS } from "@/lib/engines/workforce";
import { fmt, fmtDate } from "@/lib/format";

export const metadata = { title: "Sources et paramètres" };
export const dynamic = "force-dynamic";

export default function Page() {
  const cfg = aiConfig();
  return (
    <>
      <PageHeader kicker="Sources et paramètres" title="Transparence de la méthode">
        Sources, références juridiques, paramètres des modèles et configuration. Toute hypothèse utilisée dans un calcul est listée ici.
      </PageHeader>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Configuration">
          <Table
            head={["Élément", "État"]}
            rows={[
              ["Dernière actualisation des données", fmtDate(LAST_UPDATE)],
              ["Fournisseur IA", cfg ? <Badge key="a" tone="good">configuré — {cfg.model}</Badge> : <Badge key="b">non configuré — mode local</Badge>],
              ["Clé API", cfg?.apiKey ? "présente côté serveur (jamais transmise au navigateur)" : "aucune"],
              ["Stockage du programme et des imports", "navigateur de l'utilisateur (localStorage) ; base PostgreSQL / D1 prévue (db/schema.sql)"],
              ["Authentification", "aucune en v0.1 (application mono-utilisateur, aucune donnée serveur)"],
            ]}
          />
          <p className="mt-3 text-xs text-faint">Pour activer un modèle : définir AI_BASE_URL, AI_MODEL et éventuellement AI_API_KEY dans l'environnement du serveur (voir .env.example). Un modèle local via Ollama ne nécessite aucune clé.</p>
        </Card>
        <Card title="Année de base du simulateur" subtitle="Construite à partir des comptes 2025 de l'INSEE">
          <Table
            head={["Grandeur", "Valeur", "Nature"]}
            rows={[
              ["PIB nominal 2025", `${fmt(BASE_2025.gdp)} Md€`, "calcul (dette ÷ ratio)"],
              ["Dette fin 2025", `${fmt(BASE_2025.debt)} Md€`, "officielle"],
              ["Solde primaire 2025", `${fmt(BASE_2025.primaryBalance)} Md€`, "calcul (solde + intérêts)"],
              ["Taux apparent 2025", `${fmt(BASE_2025.apparentRate, 2)} %`, "calcul (intérêts ÷ dette fin 2024)"],
            ]}
          />
        </Card>
        <Card title="Hypothèses des scénarios budgétaires" subtitle="Conventions de la plateforme — pas des prévisions" className="xl:col-span-2">
          <Table
            head={["Hypothèse", ...Object.values(SCENARIOS).map((s) => s.label), "Explication"]}
            rows={(Object.keys(ASSUMPTION_DOCS) as (keyof typeof ASSUMPTION_DOCS)[]).map((k) => [
              ASSUMPTION_DOCS[k].label,
              ...Object.values(SCENARIOS).map((s) => String(s.assumptions[k]).replace(".", ",")),
              <span key="h" className="text-xs">{ASSUMPTION_DOCS[k].help}</span>,
            ])}
          />
        </Card>
        <Card title="Paramètres du simulateur d'effectifs" subtitle="Valeurs d'exemple pour une organisation fictive">
          <Table
            head={["Paramètre", "Valeur d'exemple"]}
            rows={[
              ["Effectif", `${EXAMPLE_INPUTS.headcount} ETP`],
              ["Coût employeur moyen", `${fmt(EXAMPLE_INPUTS.avgEmployerCost, 0)} €`],
              ["Heures annuelles", `${EXAMPLE_INPUTS.hoursPerFte} h (durée légale annuelle de référence)`],
              ["Répartition A/B/C/D", Object.values(EXAMPLE_INPUTS.taskShare).join(" / ") + " %"],
              ["Automatisable A/B/C/D", Object.values(EXAMPLE_INPUTS.automationRate).join(" / ")],
              ["Départs naturels", `${EXAMPLE_INPUTS.attritionRate * 100} %/an`],
              ...Object.values(WORKFORCE_SCENARIOS).map((s) => [`Scénario ${s.label}`, `automatisation ×${s.automationScale}, montée en charge ${s.rampYears} ans, coûts ×${s.costScale}`]),
            ]}
          />
        </Card>
        <Card title="Références juridiques" subtitle="Toutes à confirmer sur Légifrance / EUR-Lex (API non branchée)">
          <ul className="space-y-2 text-sm">
            {LEGAL_REFS.map((r) => (
              <li key={r.id}>
                <span className="text-ink">{r.title}</span> <Badge tone="warning">à confirmer</Badge>
                <p className="text-xs text-muted">{r.summary}</p>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Sources publiques" className="xl:col-span-2">
          <Table
            head={["Organisation", "Licence", "Accès", "Notes"]}
            rows={SOURCES.map((s) => [<a key="a" href={s.url} target="_blank" rel="noreferrer" className="text-ink hover:text-accent">{s.organisation}</a>, s.licence, s.api ? <a key="b" href={s.api.url} target="_blank" rel="noreferrer" className="break-all text-xs hover:text-accent">{s.api.url}</a> : "—", <span key="c" className="text-xs">{s.api?.notes}</span>])}
          />
        </Card>
      </div>
    </>
  );
}
