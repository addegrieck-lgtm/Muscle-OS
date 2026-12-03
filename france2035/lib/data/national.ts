/**
 * Vue « tableau de bord national » : assemble le catalogue et l'instantané collecté.
 * Ne produit aucune valeur : une série jamais collectée donne un indicateur « non disponible ».
 */
import snapshotJson from "@/data/collected/indicators.json";
import connectorsJson from "@/data/collected/connectors.json";
import { difference } from "@/lib/calc/registry";
import type { ObsStatus } from "@/lib/connectors/types";
import type { VerificationResult } from "@/lib/connectors/registry";
import { CATALOG, type IndicatorDef, type SeriesSpec } from "@/lib/data/catalog";
import { snapshotSchema, type Revision, type StoredSeries } from "@/lib/data/snapshot";
import type { DataKind } from "@/lib/types";

export const SNAPSHOT = snapshotSchema.parse(snapshotJson);
export const CONNECTOR_CHECKS = connectorsJson as { checkedAt: string; results: VerificationResult[] };

export interface ViewPoint {
  period: string;
  value: number;
  status: ObsStatus;
  kind: DataKind;
}

export interface ViewSeries {
  spec: Pick<SeriesSpec, "key" | "label" | "unit" | "role" | "sourceId" | "note">;
  points: ViewPoint[];
  stored: Omit<StoredSeries, "observations" | "revisions"> | null;
  revisions: Revision[];
}

export interface IndicatorView {
  def: IndicatorDef;
  kind: DataKind;
  latest: ViewPoint | null;
  previous: ViewPoint | null;
  primary: ViewSeries | null;
  others: ViewSeries[];
  /** Pour un indicateur calculé : les séries composantes et l'identifiant du calcul. */
  components: ViewSeries[];
  available: boolean;
}

function round(v: number, d = 6) {
  return Math.round(v * 10 ** d) / 10 ** d;
}

function toView(spec: SeriesSpec, kindOverride?: (period: string) => DataKind): ViewSeries {
  const s = SNAPSHOT.series[spec.key];
  const { observations = [], revisions = [], ...stored } = s ?? ({} as Partial<StoredSeries>);
  return {
    spec: { key: spec.key, label: spec.label, unit: spec.unit, role: spec.role, sourceId: spec.sourceId, note: spec.note },
    points: observations.map((o) => ({ period: o.period, value: round(o.value * spec.scale), status: o.status, kind: kindOverride?.(o.period) ?? spec.kind })),
    stored: s ? (stored as ViewSeries["stored"]) : null,
    revisions: revisions.map((r) => ({ ...r, previousValue: round(r.previousValue * spec.scale), newValue: round(r.newValue * spec.scale) })),
  };
}

export function buildIndicator(def: IndicatorDef): IndicatorView {
  if (def.derived) {
    const a = toView({ ...def.derived.a, scale: 1 });
    const b = toView({ ...def.derived.b, scale: 1 });
    const values = difference.run({ a: a.points, b: b.points, scale: def.derived.a.scale, aRef: def.derived.a.key, bRef: def.derived.b.key });
    const statusOf = (p: string) => {
      const sa = a.points.find((x) => x.period === p)?.status;
      const sb = b.points.find((x) => x.period === p)?.status;
      return sa === "provisoire" || sb === "provisoire" ? "provisoire" : sa === "definitif" && sb === "definitif" ? "definitif" : "inconnu";
    };
    const points: ViewPoint[] = values.map((v) => ({ ...v, status: statusOf(v.period) as ObsStatus, kind: "calcul" }));
    const primary: ViewSeries = { spec: { key: def.id, label: def.label, unit: def.unit, role: "principale", sourceId: def.derived.a.sourceId }, points, stored: a.stored, revisions: [] };
    return {
      def,
      kind: "calcul",
      latest: points.at(-1) ?? null,
      previous: points.at(-2) ?? null,
      primary,
      others: [],
      components: [toView(def.derived.a), toView(def.derived.b)],
      available: points.length > 0,
    };
  }
  const main = def.series.find((s) => s.role === "principale");
  const primary = main ? toView(main) : null;
  const lastOfficial = primary?.points.at(-1)?.period ?? "";
  const others = def.series
    .filter((s) => s !== main)
    // Projections : seules les périodes postérieures à la dernière donnée officielle sont des projections.
    .map((s) => (s.role === "projection" ? toView(s, (p) => (p > lastOfficial ? "projection" : "estimation")) : toView(s)));
  return {
    def,
    kind: main?.kind ?? "officielle",
    latest: primary?.points.at(-1) ?? null,
    previous: primary?.points.at(-2) ?? null,
    primary,
    others,
    components: [],
    available: !!primary?.points.length,
  };
}

export function nationalIndicators(): IndicatorView[] {
  return CATALOG.map(buildIndicator);
}

export function getIndicatorView(id: string): IndicatorView | null {
  const def = CATALOG.find((d) => d.id === id);
  return def ? buildIndicator(def) : null;
}

/** Dernière valeur publiée d'une série de contrôle (ex. chômage trimestriel plus récent). */
export function latestOf(v: ViewSeries | undefined): ViewPoint | null {
  return v?.points.at(-1) ?? null;
}

export function fmtPeriod(p: string): string {
  const t = p.match(/^(\d{4})-T([1-4])$/);
  if (t) return `${t[2]}${t[2] === "1" ? "er" : "e"} trim. ${t[1]}`;
  const m = p.match(/^(\d{4})-(\d{2})$/);
  if (m) return `${["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."][Number(m[2]) - 1]} ${m[1]}`;
  return p;
}

export const STATUS_LABEL: Record<ObsStatus, string> = {
  definitif: "définitif",
  provisoire: "provisoire",
  estime: "estimé par la source",
  rupture: "rupture de série",
  "definition-differente": "définition différente",
  inconnu: "statut non précisé par la source",
};
