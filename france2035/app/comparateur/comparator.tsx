"use client";

import { useMemo, useState } from "react";
import { Card, Notice } from "@/components/ui";
import { CRITERIA, EQUAL_WEIGHTS, rankStability, scoreAll, type CriterionId, type Scores, type Weights } from "@/lib/engines/multicriteria";
import { fmt } from "@/lib/format";

const empty = (): Scores => Object.fromEntries(CRITERIA.map((c) => [c.id, null])) as Scores;

export function Comparator({ options }: { options: { id: string; title: string }[] }) {
  const [weights, setWeights] = useState<Weights>(EQUAL_WEIGHTS);
  const [scores, setScores] = useState<Record<string, Scores>>(() => Object.fromEntries(options.map((o) => [o.id, empty()])));
  const list = options.map((o) => ({ id: o.id, scores: scores[o.id]! }));
  const results = useMemo(() => scoreAll(list, weights), [list, weights]);
  const stability = useMemo(() => rankStability(list, weights), [list, weights]);
  const anyScore = results.some((r) => r.score !== null);
  const setScore = (opt: string, c: CriterionId, v: string) => setScores({ ...scores, [opt]: { ...scores[opt]!, [c]: v === "" ? null : Number(v) } });

  return (
    <Card title="Analyse multicritère" subtitle="Vous attribuez les notes (1 = défavorable, 5 = favorable) et les pondérations ; la plateforme calcule, sans désigner de gagnant.">
      <Notice title="Pourquoi les notes sont vides">
        Noter une politique est une appréciation qui doit s'appuyer sur des évaluations. La plateforme ne pré-remplit aucune note afin de ne pas présenter un jugement comme un fait. Les critères non notés sont exclus du calcul et la couverture est affichée.
      </Notice>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[860px] border-collapse text-xs">
          <thead>
            <tr className="border-b border-line text-left text-faint">
              <th className="px-2 py-2 font-medium">Critère</th>
              <th className="px-2 py-2 font-medium">Poids</th>
              {options.map((o) => (
                <th key={o.id} className="px-2 py-2 font-medium text-ink">{o.title}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CRITERIA.map((c) => (
              <tr key={c.id} className="border-b border-line/50">
                <th scope="row" className="px-2 py-1.5 text-left font-normal text-muted">{c.label}</th>
                <td className="px-2 py-1.5">
                  <input aria-label={`Poids ${c.label}`} type="range" min={0} max={3} step={0.5} value={weights[c.id]} onChange={(e) => setWeights({ ...weights, [c.id]: Number(e.target.value) })} className="w-24" />
                  <span className="num ml-1 text-ink">{fmt(weights[c.id], 1)}</span>
                </td>
                {options.map((o) => (
                  <td key={o.id} className="px-2 py-1.5">
                    <select aria-label={`${o.title} — ${c.label}`} value={scores[o.id]![c.id] ?? ""} onChange={(e) => setScore(o.id, c.id, e.target.value)} className="rounded border border-line bg-night-900 px-1.5 py-1 text-ink">
                      <option value="">—</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-t border-line">
              <th scope="row" className="px-2 py-2 text-left font-medium text-ink" colSpan={2}>Score pondéré (couverture)</th>
              {results.map((r) => (
                <td key={r.id} className="num px-2 py-2 text-ink">
                  {r.score === null ? "—" : fmt(r.score, 2)} <span className="text-faint">({fmt(r.coverage * 100, 0)} %)</span>
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" className="px-2 py-2 text-left font-medium text-ink" colSpan={2}>Robustesse du classement</th>
              {options.map((o) => (
                <td key={o.id} className="num px-2 py-2 text-muted">{anyScore ? `${fmt((stability[o.id] ?? 0) * 100, 0)} %` : "—"}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-faint">
        Robustesse : part de 500 tirages de pondérations (chaque poids multiplié par un facteur entre 0,5 et 1,5) où l'option obtient le meilleur score. Un écart faible entre scores avec une robustesse partagée signifie que le classement dépend surtout de vos pondérations. Les incertitudes sur les notes elles-mêmes ne sont pas modélisées.
      </p>
    </Card>
  );
}
