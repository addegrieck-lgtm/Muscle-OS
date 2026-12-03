"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { fmt } from "@/lib/format";

export interface Series {
  name: string;
  /** Une valeur par abscisse ; null = donnée manquante (trou dans la courbe, jamais interpolé). */
  values: (number | null)[];
  /** Emplacement de couleur catégorielle (1–3), attribué dans un ordre fixe. */
  slot?: 1 | 2 | 3;
  dashed?: boolean;
}

const SLOT = { 1: "var(--color-series-1)", 2: "var(--color-series-2)", 3: "var(--color-series-3)" } as const;

function niceTicks(min: number, max: number, count = 5): number[] {
  const span = max - min || 1;
  const step0 = span / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? 10 * mag;
  const start = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 0.5; v += step) ticks.push(Number(v.toFixed(10)));
  return ticks;
}

export function LineChart({
  labels,
  series,
  unit,
  title,
  decimals = 1,
  zeroBaseline = false,
  height = 260,
}: {
  labels: (string | number)[];
  series: Series[];
  unit: string;
  title: string;
  decimals?: number;
  zeroBaseline?: boolean;
  height?: number;
}) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [showTable]);
  const H = height;
  const pad = { l: 44, r: series.length > 1 ? 16 + Math.max(...series.map((s) => s.name.length)) * 6.4 : 16, t: 14, b: 28 };
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const allPositive = all.every((v) => v >= 0);
  const lo = Math.min(...all, zeroBaseline ? 0 : Infinity);
  const hi = Math.max(...all, zeroBaseline ? 0 : -Infinity);
  const ticks = useMemo(() => niceTicks(zeroBaseline && allPositive ? 0 : lo - (hi - lo) * 0.05, hi + (hi - lo) * 0.05), [lo, hi, zeroBaseline, allPositive]);
  const yMin = ticks[0]!;
  const yMax = ticks.at(-1)!;
  const x = (i: number) => pad.l + (labels.length === 1 ? 0 : (i * (W - pad.l - pad.r)) / (labels.length - 1));
  const y = (v: number) => pad.t + ((yMax - v) * (H - pad.t - pad.b)) / (yMax - yMin || 1);

  // Étiquettes directes en bout de courbe seulement si elles ne se chevauchent pas (sinon : légende seule).
  const ends = series.map((s) => [...s.values].reverse().find((v) => v !== null) ?? null);
  const endLabels = series.length > 1 && series.length <= 4 && ends.every((a, i) => ends.every((b, j) => i === j || a === null || b === null || Math.abs(y(a) - y(b)) >= 14));
  if (!endLabels) pad.r = 16;
  // Une étiquette d'abscisse toutes les ~44 px au minimum.
  const labelEvery = Math.max(1, Math.ceil((labels.length * 44) / Math.max(1, W - pad.l - pad.r))); // y ne dépend pas de pad.r : on peut ajuster la marge droite après coup

  const path = (vals: (number | null)[]) => {
    let d = "";
    let pen = false;
    vals.forEach((v, i) => {
      if (v === null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  };

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (labels.length - 1));
    setHover(Math.max(0, Math.min(labels.length - 1, i)));
  };

  return (
    <figure className="w-full">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-xs text-muted">
          {title} <span className="text-faint">({unit})</span>
        </figcaption>
        <div className="flex items-center gap-3">
          {series.length > 1 && (
            <ul className="flex flex-wrap gap-3 text-[11px] text-muted" aria-label="Légende">
              {series.map((s, i) => (
                <li key={s.name} className="flex items-center gap-1.5">
                  <svg width="16" height="8" aria-hidden>
                    <line x1="0" y1="4" x2="16" y2="4" stroke={SLOT[s.slot ?? ((i + 1) as 1 | 2 | 3)]} strokeWidth="2" strokeDasharray={s.dashed ? "4 3" : undefined} />
                  </svg>
                  {s.name}
                </li>
              ))}
            </ul>
          )}
          <button type="button" onClick={() => setShowTable((t) => !t)} className="rounded border border-line px-2 py-0.5 text-[11px] text-muted hover:text-ink">
            {showTable ? "Graphique" : "Tableau"}
          </button>
        </div>
      </div>
      {showTable ? (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-line text-left text-faint">
                <th className="px-2 py-1 font-medium">Période</th>
                {series.map((s) => (
                  <th key={s.name} className="px-2 py-1 text-right font-medium">{s.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {labels.map((l, i) => (
                <tr key={String(l)} className="border-b border-line/50">
                  <td className="px-2 py-1 text-muted">{l}</td>
                  {series.map((s) => (
                    <td key={s.name} className="num px-2 py-1 text-right text-ink">{s.values[i] === null ? "n.d." : fmt(s.values[i], decimals)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative" ref={box}>
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img" aria-labelledby={`${id}-t`}>
            <title id={`${id}-t`}>{`${title} (${unit})`}</title>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#4a5a7a" : "#1f2c47"} strokeWidth="1" />
                <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#7d8ba4" className="num">
                  {fmt(t, Math.abs(yMax - yMin) < 10 ? 1 : 0)}
                </text>
              </g>
            ))}
            {labels.map((l, i) =>
              (i % labelEvery === 0 && labels.length - 1 - i >= labelEvery) || i === labels.length - 1 ? (
                <text key={String(l)} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#7d8ba4" className="num">
                  {l}
                </text>
              ) : null,
            )}
            {series.map((s, si) => {
              const color = SLOT[s.slot ?? ((si + 1) as 1 | 2 | 3)];
              const lastIdx = s.values.reduce<number>((acc, v, i) => (v !== null ? i : acc), -1);
              return (
                <g key={s.name}>
                  <path d={path(s.values)} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? "5 4" : undefined} />
                  {s.values.map((v, i) => (v !== null && (labelEvery === 1 || i === lastIdx) ? <circle key={i} cx={x(i)} cy={y(v)} r="3.5" fill={color} stroke="var(--color-night-850)" strokeWidth="2" /> : null))}
                  {endLabels && lastIdx >= 0 && (
                    <text x={x(lastIdx) + 8} y={y(s.values[lastIdx]!) + 4} fontSize="11" fill="#c5cfdf">
                      {s.name}
                    </text>
                  )}
                </g>
              );
            })}
            {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="#5d6e8e" strokeWidth="1" />}
            <rect x={pad.l - 10} y={0} width={W - pad.l - pad.r + 20} height={H} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
          </svg>
          {hover !== null && (
            <div
              className="pointer-events-none absolute top-2 z-10 min-w-36 rounded-md border border-line bg-night-950/95 px-3 py-2 text-xs shadow-lg"
              style={{ left: `${(x(hover) / W) * 100}%`, transform: x(hover) > W / 2 ? "translateX(calc(-100% - 10px))" : "translateX(10px)" }}
            >
              <p className="mb-1 font-medium text-ink">{labels[hover]}</p>
              {series.map((s, si) => (
                <p key={s.name} className="flex items-center justify-between gap-4 text-muted">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2 w-2 rounded-full" style={{ background: SLOT[s.slot ?? ((si + 1) as 1 | 2 | 3)] }} />
                    {s.name}
                  </span>
                  <span className="num text-ink">{s.values[hover] === null ? "n.d." : `${fmt(s.values[hover], decimals)} ${unit}`}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </figure>
  );
}

export function BarList({ items, unit, title, decimals = 1 }: { items: { label: string; value: number; note?: string }[]; unit: string; title: string; decimals?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...items.map((i) => Math.abs(i.value)), 1);
  return (
    <figure>
      <figcaption className="mb-3 text-xs text-muted">
        {title} <span className="text-faint">({unit})</span>
      </figcaption>
      <ul className="space-y-2.5">
        {items.map((it, i) => (
          <li key={it.label} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} className="relative">
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-muted">{it.label}</span>
              <span className="num text-ink">{fmt(it.value, decimals)} {unit}</span>
            </div>
            <div className="h-2 rounded-full bg-night-700/60">
              <div className="h-2 rounded-r-[4px] rounded-l-full" style={{ width: `${(Math.abs(it.value) / max) * 100}%`, background: it.value < 0 ? "var(--color-series-2)" : "var(--color-series-1)", opacity: hover === null || hover === i ? 1 : 0.55 }} />
            </div>
            {hover === i && it.note && <p className="mt-1 text-[11px] text-faint">{it.note}</p>}
          </li>
        ))}
      </ul>
    </figure>
  );
}

/**
 * Mini-courbe d'évolution (tuiles du tableau de bord). Les valeurs manquantes interrompent le tracé.
 * Aucun axe : la tuile affiche la période et la valeur exactes ; le détail est sur la fiche.
 */
export function Sparkline({ values, label, height = 36 }: { values: number[]; label: string; height?: number }) {
  if (values.length < 2) return <div style={{ height }} className="text-[10px] text-faint">Historique insuffisant</div>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const W = 100;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, height - 3 - ((v - min) / span) * (height - 6)] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`).join("");
  const last = pts.at(-1)!;
  return (
    <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" role="img" aria-label={label} className="block w-full" style={{ height }}>
      {min < 0 && max > 0 && <line x1={0} x2={W} y1={height - 3 - ((0 - min) / span) * (height - 6)} y2={height - 3 - ((0 - min) / span) * (height - 6)} stroke="var(--color-line)" strokeWidth={1} vectorEffect="non-scaling-stroke" strokeDasharray="2 2" />}
      <path d={d} fill="none" stroke="var(--color-series-1)" strokeWidth={1.75} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r={2.2} fill="var(--color-series-1)" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
