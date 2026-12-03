/** Préparation des tuiles du tableau de bord (côté serveur) à partir des vues d'indicateurs. */
import type { TileData } from "@/components/indicator-grid";
import { sourceShortName } from "@/lib/data/sources";
import { THEME_LABEL } from "@/lib/data/catalog";
import { STATUS_LABEL, fmtPeriod, type IndicatorView } from "@/lib/data/national";

const RATE_UNITS = new Set(["%", "% PIB", "% pop. active"]);

export function toTile(v: IndicatorView, sparkPoints = 12): TileData {
  const latest = v.latest;
  const prev = v.previous;
  const isRate = RATE_UNITS.has(v.def.unit);
  const change = latest && prev ? Math.round((latest.value - prev.value) * 10 ** v.def.decimals) / 10 ** v.def.decimals : null;
  const pts = v.primary?.points.slice(-sparkPoints) ?? [];
  const src = sourceShortName(v.primary?.spec.sourceId ?? "");
  return {
    id: v.def.id,
    label: v.def.label,
    theme: v.def.theme,
    themeLabel: THEME_LABEL[v.def.theme],
    unit: v.def.unit,
    decimals: v.def.decimals,
    kind: v.kind,
    available: v.available,
    value: latest?.value ?? null,
    period: latest?.period ?? null,
    periodLabel: latest ? fmtPeriod(latest.period) : null,
    status: latest?.status ?? null,
    statusLabel: latest ? STATUS_LABEL[latest.status] : null,
    change,
    changeUnit: isRate ? "pt" : v.def.unit,
    previousPeriod: prev ? fmtPeriod(prev.period) : null,
    spark: pts.map((p) => p.value),
    sparkFrom: pts[0] ? fmtPeriod(pts[0].period) : null,
    source: v.kind === "calcul" ? `Calcul plateforme (${src})` : src,
    sourceUpdatedAt: v.primary?.stored?.sourceUpdatedAt ?? null,
    retrievedAt: v.primary?.stored?.retrievedAt ?? null,
    error: v.primary?.stored?.lastError?.message ?? null,
  };
}
