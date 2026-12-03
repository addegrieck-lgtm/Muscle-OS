"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Sparkline } from "@/components/charts";
import { KindBadge } from "@/components/ui";
import { fmt, fmtSigned } from "@/lib/format";
import type { DataKind } from "@/lib/types";

export interface TileData {
  id: string;
  label: string;
  theme: string;
  themeLabel: string;
  unit: string;
  decimals: number;
  kind: DataKind;
  available: boolean;
  value: number | null;
  period: string | null;
  periodLabel: string | null;
  status: string | null;
  statusLabel: string | null;
  change: number | null;
  changeUnit: string;
  previousPeriod: string | null;
  spark: number[];
  sparkFrom: string | null;
  source: string;
  sourceUpdatedAt: string | null;
  retrievedAt: string | null;
  error: string | null;
}

function shortDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  // Fuseau explicite : rendu identique côté serveur et navigateur (pas d'erreur d'hydratation).
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Paris" });
}

export function IndicatorGrid({ tiles, themes }: { tiles: TileData[]; themes: { id: string; label: string }[] }) {
  const [theme, setTheme] = useState<string>("tous");
  const [view, setView] = useState<"tuiles" | "tableau">("tuiles");
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return tiles.filter((t) => (theme === "tous" || t.theme === theme) && (!n || t.label.toLowerCase().includes(n)));
  }, [tiles, theme, q]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Filtrer par thème" className="flex flex-wrap gap-1.5">
          {[{ id: "tous", label: "Tous" }, ...themes].map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={theme === t.id}
              onClick={() => setTheme(t.id)}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${theme === t.id ? "border-accent/60 bg-accent-soft/40 text-ink" : "border-line text-muted hover:text-ink"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrer…" aria-label="Filtrer les indicateurs" className="w-36 rounded-md border border-line bg-night-950/60 px-2.5 py-1 text-xs text-ink placeholder:text-faint" />
          <div role="group" aria-label="Affichage" className="flex overflow-hidden rounded-md border border-line text-xs">
            {(["tuiles", "tableau"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`px-2.5 py-1 ${view === v ? "bg-night-800 text-ink" : "text-muted"}`}>
                {v === "tuiles" ? "Tuiles" : "Tableau"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {view === "tuiles" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {shown.map((t) => (
            <article key={t.id} className="flex flex-col gap-2 rounded-xl border border-line bg-night-850 p-4 transition-colors hover:border-accent/40">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link href={`/indicateurs/${t.id}`} className="block text-[13px] font-medium text-ink underline-offset-2 hover:underline">
                    {t.label}
                  </Link>
                  <p className="text-[10px] uppercase tracking-wide text-faint">{t.themeLabel}</p>
                </div>
                <KindBadge kind={t.kind} />
              </div>
              {t.available && t.value !== null ? (
                <>
                  <div className="flex items-baseline gap-2">
                    <p className="num text-2xl font-semibold tracking-tight text-ink">
                      {fmt(t.value, t.decimals)} <span className="text-sm font-normal text-muted">{t.unit}</span>
                    </p>
                  </div>
                  <p className="num text-[11px] text-muted">
                    {t.periodLabel}
                    {t.change !== null && (
                      <span className="text-faint">
                        {" "}· {fmtSigned(t.change, t.decimals)} {t.changeUnit} vs {t.previousPeriod}
                      </span>
                    )}
                  </p>
                  <Sparkline values={t.spark} label={`Évolution de ${t.label} depuis ${t.sparkFrom}`} />
                  <p className="text-[10px] leading-relaxed text-faint">
                    {t.source} · màj source {shortDate(t.sourceUpdatedAt)} · collecté {shortDate(t.retrievedAt)}
                    {t.status && t.status !== "definitif" && t.status !== "inconnu" && <span className="text-warning"> · {t.statusLabel}</span>}
                  </p>
                </>
              ) : (
                <p className="text-sm text-warning">Non disponible{t.error ? ` : ${t.error}` : " (jamais collecté)"}</p>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-night-850">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Indicateurs nationaux</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs text-faint">
                {["Indicateur", "Valeur", "Période", "Évolution", "Nature", "Statut", "Source", "Màj source", "Collecte"].map((h) => (
                  <th key={h} scope="col" className="px-3 py-2 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => (
                <tr key={t.id} className="border-b border-line/60 last:border-0">
                  <td className="px-3 py-2"><Link href={`/indicateurs/${t.id}`} className="text-ink hover:underline">{t.label}</Link></td>
                  <td className="num px-3 py-2 text-ink">{t.value !== null ? `${fmt(t.value, t.decimals)} ${t.unit}` : "non disponible"}</td>
                  <td className="px-3 py-2 text-muted">{t.periodLabel ?? "—"}</td>
                  <td className="num px-3 py-2 text-muted">{t.change !== null ? `${fmtSigned(t.change, t.decimals)} ${t.changeUnit}` : "—"}</td>
                  <td className="px-3 py-2"><KindBadge kind={t.kind} /></td>
                  <td className="px-3 py-2 text-xs text-muted">{t.statusLabel ?? "—"}</td>
                  <td className="px-3 py-2 text-xs text-muted">{t.source}</td>
                  <td className="num px-3 py-2 text-xs text-muted">{shortDate(t.sourceUpdatedAt)}</td>
                  <td className="num px-3 py-2 text-xs text-muted">{shortDate(t.retrievedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!shown.length && <p className="mt-4 text-sm text-faint">Aucun indicateur ne correspond au filtre.</p>}
    </div>
  );
}
