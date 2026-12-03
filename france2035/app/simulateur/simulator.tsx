"use client";

import { useMemo, useState } from "react";
import { LineChart } from "@/components/charts";
import { Card, Notice, Table } from "@/components/ui";
import { ASSUMPTION_DOCS, BASE_2025, SCENARIOS, compareToBaseline, project, sensitivity, type Assumptions, type ScenarioId } from "@/lib/engines/budget";
import { consolidate } from "@/lib/engines/consolidation";
import { getPoint } from "@/lib/data/indicators";
import { fmt, fmtSigned } from "@/lib/format";
import { useProgram } from "@/lib/program-store";
import type { Measure } from "@/lib/types";

const KEYS = Object.keys(ASSUMPTION_DOCS) as (keyof Assumptions)[];

export function Simulator() {
  const [scenario, setScenario] = useState<ScenarioId>("central");
  const [a, setA] = useState<Assumptions>(SCENARIOS.central.assumptions);
  const [program] = useProgram();
  const [useProgramMeasures, setUseProgramMeasures] = useState(true);
  const [testEffort, setTestEffort] = useState(0);

  const programMeasures = program.reforms.flatMap((r) => r.measures);
  const measures: Measure[] = useMemo(() => {
    const list = useProgramMeasures ? [...programMeasures] : [];
    if (testEffort !== 0)
      list.push({ id: "test", title: "Effort de test", domain: "finances", type: testEffort > 0 ? "economie" : "depense", perimeter: "apu", certainty: "certaine", initialCost: 0, annualAmount: Math.abs(testEffort), rampYears: 1, transitionCost: 0, startYear: 2026, baseKeys: ["test"], origin: "manuel" });
    return list;
  }, [useProgramMeasures, programMeasures, testEffort]);

  const { baseline, withReforms, deltas } = useMemo(() => compareToBaseline(BASE_2025, a, measures), [a, measures]);
  const sens = useMemo(() => sensitivity(BASE_2025, a, measures), [a, measures]);
  const scenarioPaths = useMemo(() => (["prudent", "central", "ambitieux"] as const).map((k) => project(BASE_2025, { ...SCENARIOS[k].assumptions, includeUncertain: a.includeUncertain }, measures)), [measures, a.includeUncertain]);
  const consolidation = consolidate(programMeasures, { realization: a.realization, includeUncertain: a.includeUncertain });
  const years = [BASE_2025.year, ...baseline.map((r) => r.year)];
  const base0 = (BASE_2025.debt / BASE_2025.gdp) * 100;
  const bal0 = -getPoint("apu.deficit.2025.pib").value!;
  const hasMeasures = measures.length > 0;

  const pickScenario = (id: ScenarioId) => {
    setScenario(id);
    setA(SCENARIOS[id].assumptions);
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[340px_1fr]">
      <div className="space-y-6">
        <Card title="Scénario" subtitle="Jeux d'hypothèses de la plateforme (conventions, non des prévisions)">
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-line p-1" role="radiogroup" aria-label="Scénario">
            {(Object.keys(SCENARIOS) as ScenarioId[]).map((id) => (
              <button key={id} type="button" role="radio" aria-checked={scenario === id} onClick={() => pickScenario(id)} className={`rounded-md px-2 py-1.5 text-xs ${scenario === id ? "bg-accent-soft text-ink" : "text-muted hover:text-ink"}`}>
                {SCENARIOS[id].label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-faint">{SCENARIOS[scenario].description}</p>
        </Card>
        <Card title="Hypothèses" subtitle="Modifiez une hypothèse : le scénario devient personnalisé">
          <div className="space-y-4">
            {KEYS.map((k) => {
              const doc = ASSUMPTION_DOCS[k];
              if (k === "includeUncertain")
                return (
                  <label key={k} className="flex items-start gap-2 text-sm text-muted">
                    <input type="checkbox" checked={a.includeUncertain} onChange={(e) => setA({ ...a, includeUncertain: e.target.checked })} className="mt-1" />
                    <span>
                      {doc.label}
                      <span className="block text-[11px] text-faint">{doc.help}</span>
                    </span>
                  </label>
                );
              const v = a[k] as number;
              return (
                <div key={k}>
                  <label className="flex justify-between text-xs text-muted" htmlFor={`a-${k}`}>
                    <span>{doc.label}</span>
                    <span className="num text-ink">{doc.unit === "part" ? `${Math.round(v * 100)} %` : `${fmt(v, doc.step < 0.1 ? 2 : 1)} ${doc.unit}`}</span>
                  </label>
                  <input id={`a-${k}`} type="range" min={doc.min} max={doc.max} step={doc.step} value={v} onChange={(e) => setA({ ...a, [k]: Number(e.target.value) })} className="w-full" />
                  <p className="text-[11px] text-faint">{doc.help}</p>
                </div>
              );
            })}
          </div>
        </Card>
        <Card title="Mesures simulées">
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={useProgramMeasures} onChange={(e) => setUseProgramMeasures(e.target.checked)} />
            Intégrer mon programme ({programMeasures.length} mesure(s))
          </label>
          {useProgramMeasures && programMeasures.length > 0 && (
            <p className="mt-2 text-xs text-faint">
              Impact net en régime de croisière : {fmtSigned(consolidation.netBalance)} Md€/an. {consolidation.blocked && <span className="text-[#f07070]">⛔ Doubles comptages à corriger dans le constructeur.</span>}
            </p>
          )}
          <label htmlFor="test" className="mt-4 flex justify-between text-xs text-muted">
            <span>Effort de test permanent dès 2026</span>
            <span className="num text-ink">{fmtSigned(testEffort, 0)} Md€/an</span>
          </label>
          <input id="test" type="range" min={-50} max={150} step={5} value={testEffort} onChange={(e) => setTestEffort(Number(e.target.value))} className="w-full" />
          <p className="text-[11px] text-faint">Positif = économie certaine ; négatif = dépense nouvelle. Pour explorer un ordre de grandeur sans créer de réforme.</p>
        </Card>
      </div>

      <div className="space-y-6">
        <Card title="Ratio de dette publique" subtitle={hasMeasures ? "Politique inchangée et trajectoire avec mesures, scénario sélectionné" : "Politique inchangée : solde primaire 2025 maintenu en part du PIB"}>
          <LineChart
            title="Dette publique"
            unit="% du PIB"
            labels={years}
            series={[
              { name: "Politique inchangée", values: [base0, ...baseline.map((r) => r.debtPct)], slot: 1, dashed: hasMeasures },
              ...(hasMeasures ? [{ name: "Avec mesures", values: [base0, ...withReforms.map((r) => r.debtPct)], slot: 3 as const }] : []),
            ]}
          />
        </Card>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card title="Solde public" subtitle="Scénario sélectionné">
            <LineChart
              title="Solde public"
              unit="% du PIB"
              labels={years}
              zeroBaseline
              series={[
                { name: "Politique inchangée", values: [bal0, ...baseline.map((r) => r.balancePct)], slot: 1, dashed: hasMeasures },
                ...(hasMeasures ? [{ name: "Avec mesures", values: [bal0, ...withReforms.map((r) => r.balancePct)], slot: 3 as const }] : []),
              ]}
            />
          </Card>
          <Card title="Les trois scénarios" subtitle="Ratio de dette avec les mêmes mesures">
            <LineChart
              title="Dette publique par scénario"
              unit="% du PIB"
              labels={years}
              series={scenarioPaths.map((rows, i) => ({ name: SCENARIOS[(["prudent", "central", "ambitieux"] as const)[i]!].label, values: [base0, ...rows.map((r) => r.debtPct)], slot: ([2, 1, 3] as const)[i] }))}
            />
          </Card>
        </div>
        {hasMeasures && (
          <Card title="Effet des mesures à 1, 3, 5 et 10 ans" subtitle="Écart à la trajectoire à politique inchangée (même scénario)">
            <Table
              head={["Horizon", "Année", "Solde (Md€)", "Solde (pt PIB)", "Dette (Md€)", "Dette (pt PIB)"]}
              rows={deltas.map((d) => [`${d.horizon} an${d.horizon > 1 ? "s" : ""}`, d.year, fmtSigned(d.balanceDelta), fmtSigned(d.balancePctDelta, 2), fmtSigned(d.debtDelta, 0), fmtSigned(d.debtPctDelta, 2)])}
            />
          </Card>
        )}
        <Card title="Trajectoire détaillée" subtitle={hasMeasures ? "Avec mesures" : "Politique inchangée"}>
          <Table
            head={["Année", "PIB (Md€)", "Mesures (Md€)", "Solde primaire", "Intérêts", "Taux apparent", "Solde (Md€)", "Solde (% PIB)", "Dette (Md€)", "Dette (% PIB)"]}
            rows={withReforms.map((r) => [r.year, fmt(r.gdp, 0), fmtSigned(r.reformImpact), fmt(r.primaryBalance), fmt(r.interest), `${fmt(r.apparentRate, 2)} %`, fmt(r.balance), fmt(r.balancePct), fmt(r.debt, 0), fmt(r.debtPct)])}
          />
          <p className="mt-2 text-[11px] text-faint">Toutes les valeurs postérieures à 2025 sont des projections de la plateforme.</p>
        </Card>
        <Card title="Analyse de sensibilité" subtitle={`Ratio de dette en 2035 — référence : ${fmt(sens.reference)} % du PIB. Une hypothèse varie à la fois.`}>
          <div className="space-y-3">
            {sens.rows.map((r) => {
              const span = 25;
              const pos = (v: number) => `${50 + ((v - sens.reference) / span) * 50}%`;
              return (
                <div key={r.parameter} className="grid grid-cols-[150px_1fr] items-center gap-3 text-xs">
                  <span className="text-muted">{r.parameter}</span>
                  <div className="relative h-7" title={`${r.low.label} → ${fmt(r.low.debtPct)} % ; ${r.high.label} → ${fmt(r.high.debtPct)} %`}>
                    <div className="absolute inset-y-3 left-0 right-0 h-px bg-line" />
                    <div className="absolute inset-y-0 left-1/2 w-px bg-faint/50" />
                    <div className="absolute top-2 h-3 rounded-sm bg-series-1/70" style={{ left: `min(${pos(r.low.debtPct)}, ${pos(r.high.debtPct)})`, width: `${(Math.abs(r.high.debtPct - r.low.debtPct) / span) * 50}%` }} />
                    <span className="num absolute -top-0.5 text-[10px] text-faint" style={{ left: pos(r.low.debtPct), transform: "translateX(-50%)" }}>{r.low.label}: {fmt(r.low.debtPct, 0)}</span>
                    <span className="num absolute top-4 text-[10px] text-faint" style={{ left: pos(r.high.debtPct), transform: "translateX(-50%)" }}>{r.high.label}: {fmt(r.high.debtPct, 0)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
        <Notice tone="warning" title="Limites du modèle">
          Modèle comptable simplifié : pas d'ajustements stock-flux, multiplicateur constant et effet de niveau contemporain, pas de réaction des taux à la dette ni de la politique monétaire, solde primaire tendanciel figé en part du PIB. Les hypothèses de scénario sont des conventions de la plateforme. Année de base : comptes 2025 de l'INSEE (PIB implicite et solde primaire calculés).
        </Notice>
      </div>
    </div>
  );
}
