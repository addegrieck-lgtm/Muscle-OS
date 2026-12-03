"use client";

import { useMemo, useState } from "react";
import { LineChart } from "@/components/charts";
import { Card, Notice, Table } from "@/components/ui";
import { ADMINISTRATIONS } from "@/lib/data/state-ai";
import { buildAdminReform, type AdminReformSheet } from "@/lib/engines/admin-reform";
import { EXAMPLE_INPUTS, STRATEGIES, TASK_CATEGORIES, WORKFORCE_SCENARIOS, applyScenario, simulateWorkforce, validateInputs, type Strategy, type TaskCategory, type WorkforceInputs } from "@/lib/engines/workforce";
import { fmt, fmtEuros } from "@/lib/format";
import { loadProgram, saveProgram } from "@/lib/program-store";
import { newMeasure, newReform } from "@/lib/reform-factory";

const input = "w-full rounded-md border border-line bg-night-900 px-2.5 py-1.5 text-sm text-ink focus:border-accent focus:outline-none num";
const CATS: TaskCategory[] = ["A", "B", "C", "D"];
type Sc = keyof typeof WORKFORCE_SCENARIOS;

function Num({ label, value, onChange, step = 1, suffix }: { label: string; value: number; onChange: (v: number) => void; step?: number; suffix?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] text-muted">{label}{suffix && <span className="text-faint"> ({suffix})</span>}</span>
      <input type="number" step={step} min={0} className={input} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function WorkforceLab() {
  const [inputs, setInputs] = useState<WorkforceInputs>(EXAMPLE_INPUTS);
  const [scenario, setScenario] = useState<Sc>("central");
  const [admin, setAdmin] = useState<string>("fictive");
  const [added, setAdded] = useState<string | null>(null);
  const set = <K extends keyof WorkforceInputs>(k: K, v: WorkforceInputs[K]) => setInputs({ ...inputs, [k]: v });

  const effective = useMemo(() => applyScenario(inputs, scenario), [inputs, scenario]);
  const errors = validateInputs(effective);
  const result = useMemo(() => (errors.length ? null : simulateWorkforce(effective)), [effective, errors.length]);
  const byStrategy = useMemo(
    () => (errors.length ? null : (Object.keys(STRATEGIES) as Strategy[]).map((s) => ({ s, r: simulateWorkforce({ ...effective, strategy: s }) }))),
    [effective, errors.length],
  );

  const addToProgram = () => {
    if (!result) return;
    const y10 = result.years.at(-1)!;
    const steadyCosts = y10.costs;
    const adminName = ADMINISTRATIONS.find((a) => a.id === admin)?.name ?? "organisation fictive";
    const key = `masse-salariale:${admin}`;
    const r = newReform({
      title: `Transformation par l'IA — ${adminName}`,
      domain: "finances-publiques",
      problem: "Part importante de tâches administratives répétitives.",
      solution: `Automatisation (catégories A et B) avec stratégie « ${STRATEGIES[inputs.strategy].label} », scénario ${WORKFORCE_SCENARIOS[scenario].label.toLowerCase()}.`,
      financing: "Économies de masse salariale issues des seuls départs naturels non remplacés ; coûts technologiques inscrits en dépense.",
      risks: result.warnings,
      availableData: admin === "fictive" ? ["Paramètres d'exemple : aucune donnée réelle d'effectifs"] : [`Effectifs et coûts de ${adminName} : à collecter (non saisis dans la plateforme)`],
      measures: [
        newMeasure({ title: "Non-remplacement partiel des départs (masse salariale)", type: "economie", certainty: "probable", perimeter: "etat", annualAmount: +(y10.grossSavings / 1e9).toFixed(3), rampYears: Math.min(10, Math.max(1, effective.rampYears + 2)), startYear: 2027, baseKeys: [key], origin: "transformation-ia" }),
        newMeasure({ title: "Coûts récurrents des outils, de la sécurité et de l'équipe technique", type: "depense", perimeter: "etat", annualAmount: +(steadyCosts / 1e9).toFixed(3), initialCost: +((effective.infrastructureCost + effective.trainingPerFte * effective.headcount) / 1e9).toFixed(3), startYear: 2027, baseKeys: [], origin: "transformation-ia" }),
      ],
    });
    const p = loadProgram();
    saveProgram({ ...p, reforms: [...p.reforms, r] });
    setAdded(r.title);
  };

  return (
    <div className="space-y-6">
      <Card title="11.4 Simulateur de transformation des effectifs" subtitle="Organisation fictive par défaut : les valeurs d'exemple ne sont pas des données réelles. Remplacez-les par les données collectées de l'administration étudiée.">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1fr]">
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-line p-1" role="radiogroup" aria-label="Scénario">
              {(Object.keys(WORKFORCE_SCENARIOS) as Sc[]).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={scenario === k} onClick={() => setScenario(k)} className={`rounded-md px-2 py-1.5 text-xs ${scenario === k ? "bg-accent-soft text-ink" : "text-muted hover:text-ink"}`}>
                  {WORKFORCE_SCENARIOS[k].label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Num label="Effectif actuel" suffix="ETP" value={inputs.headcount} onChange={(v) => set("headcount", v)} />
              <Num label="Coût employeur moyen" suffix="€/an" value={inputs.avgEmployerCost} step={1000} onChange={(v) => set("avgEmployerCost", v)} />
              <Num label="Heures travaillées" suffix="h/ETP/an" value={inputs.hoursPerFte} onChange={(v) => set("hoursPerFte", v)} />
            </div>
            <div>
              <p className="mb-2 text-[11px] text-muted">Répartition du temps et taux d'automatisation à maturité (avant scénario)</p>
              <div className="grid grid-cols-4 gap-2">
                {CATS.map((c) => (
                  <div key={c} className="rounded-md border border-line/70 p-2" title={TASK_CATEGORIES[c].label}>
                    <p className="num text-sm font-semibold text-brass">{c}</p>
                    <label className="mt-1 block text-[10px] text-faint">
                      % du temps
                      <input type="number" min={0} max={100} className={input} value={inputs.taskShare[c]} onChange={(e) => set("taskShare", { ...inputs.taskShare, [c]: Number(e.target.value) })} />
                    </label>
                    <label className="mt-1 block text-[10px] text-faint">
                      automatisable
                      <input type="number" min={0} max={1} step={0.05} disabled={c === "D"} className={input} value={inputs.automationRate[c]} onChange={(e) => set("automationRate", { ...inputs.automationRate, [c]: Number(e.target.value) })} />
                    </label>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Num label="Outils IA" suffix="€/ETP/an" value={inputs.toolCostPerFte} step={50} onChange={(v) => set("toolCostPerFte", v)} />
              <Num label="Infrastructure initiale" suffix="€" value={inputs.infrastructureCost} step={100000} onChange={(v) => set("infrastructureCost", v)} />
              <Num label="Maintenance" suffix="part/an" value={inputs.maintenanceRate} step={0.01} onChange={(v) => set("maintenanceRate", v)} />
              <Num label="Formation" suffix="€/agent" value={inputs.trainingPerFte} step={100} onChange={(v) => set("trainingPerFte", v)} />
              <Num label="Cybersécurité" suffix="€/an" value={inputs.securityCost} step={50000} onChange={(v) => set("securityCost", v)} />
              <Num label="Recrutements techniques" suffix="ETP" value={inputs.techFte} onChange={(v) => set("techFte", v)} />
              <Num label="Coût d'un profil technique" suffix="€/an" value={inputs.techCost} step={1000} onChange={(v) => set("techCost", v)} />
              <Num label="Départs naturels" suffix="part/an" value={inputs.attritionRate} step={0.005} onChange={(v) => set("attritionRate", v)} />
              <Num label="Part des départs non remplacés" suffix="0–1" value={inputs.nonReplacementShare} step={0.05} onChange={(v) => set("nonReplacementShare", v)} />
            </div>
            <label className="block">
              <span className="mb-1 block text-[11px] text-muted">11.5 Stratégie de réorganisation</span>
              <select className={input} value={inputs.strategy} onChange={(e) => set("strategy", e.target.value as Strategy)}>
                {(Object.keys(STRATEGIES) as Strategy[]).map((s) => (
                  <option key={s} value={s}>{STRATEGIES[s].label}</option>
                ))}
              </select>
              <span className="mt-1 block text-[11px] text-faint">{STRATEGIES[inputs.strategy].description}</span>
            </label>
          </div>

          <div className="space-y-4">
            {errors.length > 0 && (
              <Notice tone="critical" title="Paramètres incohérents">
                {errors.join(" ")}
              </Notice>
            )}
            {result && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      ["Capacité libérée à maturité", `${fmt(result.capacityAtMaturityFte, 0)} ETP`, `${fmt(result.capacityShare * 100)} % du temps — n'est pas une économie`],
                      ["Postes non remplacés à 10 ans", `${fmt(result.years.at(-1)!.nonReplacedCumulative, 0)} ETP`, "par départs naturels uniquement"],
                      ["Économie nette à 10 ans (cumul)", fmtEuros(result.years.at(-1)!.cumulativeNet), result.breakEvenYear ? `retour à l'équilibre : année ${result.breakEvenYear}` : "pas de retour à l'équilibre sur 10 ans"],
                      ["Retour sur investissement à 10 ans", `${fmt(result.roi10 * 100, 0)} %`, "cumul net ÷ cumul des coûts"],
                    ] as const
                  ).map(([k, v, h]) => (
                    <div key={k} className="rounded-lg border border-line/70 bg-night-900/40 p-3">
                      <p className="text-[11px] text-muted">{k}</p>
                      <p className="num mt-1 text-lg font-semibold text-ink">{v}</p>
                      <p className="text-[10px] text-faint">{h}</p>
                    </div>
                  ))}
                </div>
                <LineChart
                  title="Capacité libérée et postes non remplacés"
                  unit="ETP"
                  decimals={0}
                  zeroBaseline
                  labels={result.years.map((y) => `A${y.year}`)}
                  series={[
                    { name: "Capacité libérée", values: result.years.map((y) => y.capacityFreedFte), slot: 1 },
                    { name: "Non-remplacements", values: result.years.map((y) => y.nonReplacedCumulative), slot: 3 },
                  ]}
                />
                {result.warnings.map((w) => (
                  <p key={w} className="text-xs text-warning">⚠ {w}</p>
                ))}
              </>
            )}
          </div>
        </div>
        {result && (
          <div className="mt-6">
            <Table
              caption="Projection à 1, 3, 5 et 10 ans"
              head={["Année", "Capacité libérée (ETP)", "Effectif", "Non remplacés cumulés", "Capacité réinvestie (ETP)", "Économie brute", "Coûts", "Net de l'année", "Cumul net", "Indice de délai*"]}
              rows={result.years
                .filter((y) => [1, 3, 5, 10].includes(y.year))
                .map((y) => [y.year, fmt(y.capacityFreedFte, 0), fmt(y.headcount, 0), fmt(y.nonReplacedCumulative, 0), fmt(y.reinvestedFte, 0), fmtEuros(y.grossSavings), fmtEuros(y.costs), fmtEuros(y.netSavings), fmtEuros(y.cumulativeNet), fmt(y.delayIndex, 0)])}
            />
            <p className="mt-2 text-[11px] text-faint">* Indice indicatif (100 = situation initiale), à demande constante, si la capacité réinvestie sert au traitement des dossiers. L'amélioration de la qualité de service doit être mesurée, non supposée.</p>
          </div>
        )}
      </Card>

      {byStrategy && (
        <Card title="11.5 Comparaison des stratégies de réorganisation" subtitle="Mêmes paramètres, scénario sélectionné, horizon 10 ans">
          <Table
            head={["Stratégie", "Effectif final", "Capacité réinvestie (ETP)", "Économie brute an 10", "Cumul net 10 ans", "Indice de délai an 10"]}
            rows={byStrategy.map(({ s, r }) => {
              const y = r.years.at(-1)!;
              return [STRATEGIES[s].label, fmt(y.headcount, 0), fmt(y.reinvestedFte, 0), fmtEuros(y.grossSavings), fmtEuros(y.cumulativeNet), fmt(y.delayIndex, 0)];
            })}
          />
          <p className="mt-3 text-xs text-muted">À intégrer dans toute décision : continuité du service public, besoins de présence physique, territoires ruraux, publics éloignés du numérique. Mutualisation et centres de traitement partagés : stratégies à modéliser lorsque les données de volumes par site seront disponibles.</p>
        </Card>
      )}

      {result && (
        <Card title="Alimenter le programme gouvernemental" subtitle="Les économies sont versées comme « probables », avec une assiette « masse-salariale » qui empêche le double comptage avec une autre mesure sur la même administration">
          <div className="flex flex-wrap items-end gap-3">
            <label className="block min-w-64">
              <span className="mb-1 block text-[11px] text-muted">Administration concernée</span>
              <select className={input} value={admin} onChange={(e) => setAdmin(e.target.value)}>
                <option value="fictive">Organisation fictive (exemple)</option>
                {ADMINISTRATIONS.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </label>
            <button type="button" onClick={addToProgram} className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90">Ajouter au programme</button>
          </div>
          {added && <p className="mt-3 text-sm text-[#53c556]">✓ Réforme « {added} » ajoutée au constructeur de programme (statut brouillon).</p>}
        </Card>
      )}
    </div>
  );
}

export function AdminReformBuilder() {
  const [intent, setIntent] = useState("Automatiser une partie du traitement documentaire des préfectures grâce à des agents IA.");
  const [sheet, setSheet] = useState<AdminReformSheet | null>(null);
  return (
    <Card title="11.9 Constructeur de réforme administrative" subtitle="Décrivez une intention : la plateforme assemble les éléments documentés (études pilotes, technologies, droit). Aucun chiffre n'est inventé : le budget se calcule dans le simulateur ci-dessus.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setSheet(buildAdminReform(intent));
        }}
        className="flex flex-col gap-3 md:flex-row"
      >
        <textarea aria-label="Intention de réforme" rows={2} value={intent} onChange={(e) => setIntent(e.target.value)} className="flex-1 rounded-md border border-line bg-night-900 px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none" />
        <button type="submit" className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90">Construire la fiche</button>
      </form>
      {sheet && (
        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-line/70 bg-night-900/40 p-4">
            <h3 className="text-sm font-medium text-ink">Diagnostic actuel</h3>
            <p className="mt-1 text-sm text-muted">{sheet.administration ? `Administration identifiée : ${sheet.administration}.` : "Administration non identifiée : précisez-la dans votre intention."} Effectifs, volumes et délais : à collecter (non disponibles dans la plateforme).</p>
            <h3 className="mt-4 text-sm font-medium text-ink">Processus à transformer</h3>
            {sheet.processes.length ? (
              <ul className="mt-1 space-y-1 text-sm text-muted">
                {sheet.processes.map((p) => (
                  <li key={p.name}><span className="num mr-2 text-brass">{p.category}</span>{p.name}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-faint">Aucune étude pilote correspondante : cartographie des processus à réaliser.</p>
            )}
            <h3 className="mt-4 text-sm font-medium text-ink">Technologies envisageables</h3>
            <p className="mt-1 text-sm text-muted">{sheet.technologies.map((t) => t.name).join(" ; ") || "À déterminer après cartographie."}</p>
            <h3 className="mt-4 text-sm font-medium text-ink">Budget, effectifs concernés, économies potentielles</h3>
            <p className="mt-1 text-sm text-muted">À calculer avec le simulateur d'effectifs à partir des données collectées ; les économies ne sont comptées qu'à travers les non-remplacements effectivement décidés.</p>
          </div>
          <div className="rounded-lg border border-line/70 bg-night-900/40 p-4">
            <h3 className="text-sm font-medium text-ink">Plan de déploiement</h3>
            <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-muted">
              {sheet.deployment.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ol>
            <h3 className="mt-4 text-sm font-medium text-ink">Étude juridique</h3>
            <ul className="mt-1 space-y-1 text-sm text-muted">
              {sheet.legal.map((l) => (
                <li key={l.id}>{l.title}</li>
              ))}
            </ul>
            <h3 className="mt-4 text-sm font-medium text-ink">Risques</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">
              {sheet.risks.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
            <h3 className="mt-4 text-sm font-medium text-ink">Indicateurs de réussite</h3>
            <p className="mt-1 text-sm text-muted">{sheet.indicators.join(" ; ")}</p>
            <h3 className="mt-4 text-sm font-medium text-ink">Données à collecter</h3>
            <p className="mt-1 text-sm text-muted">{sheet.dataNeeded.join(" ; ")}</p>
          </div>
        </div>
      )}
    </Card>
  );
}
