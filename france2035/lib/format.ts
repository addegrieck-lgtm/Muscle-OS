import type { DataKind, DataPoint, Reliability } from "@/lib/types";

const nf = (d: number) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });

export function fmt(v: number | null | undefined, decimals = 1): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return nf(decimals).format(v).replace(/ /g, " ");
}

export function fmtSigned(v: number, decimals = 1): string {
  return (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v), decimals);
}

export function decimalsFor(p: DataPoint): number {
  if (p.unit === "Md€") return Math.abs(p.value ?? 0) >= 1000 ? 1 : 1;
  return p.id.includes("taux-apparent") ? 2 : 1;
}

export function fmtPoint(p: DataPoint): string {
  if (p.value === null) return "non disponible";
  return `${fmt(p.value, decimalsFor(p))} ${p.unit}`;
}

export function fmtEuros(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e9) return `${fmt(v / 1e9, 2)} Md€`;
  if (a >= 1e6) return `${fmt(v / 1e6, 1)} M€`;
  if (a >= 1e3) return `${fmt(v / 1e3, 0)} k€`;
  return `${fmt(v, 0)} €`;
}

export const KIND_LABEL: Record<DataKind, string> = {
  officielle: "Donnée officielle",
  estimation: "Estimation",
  projection: "Projection",
  hypothese: "Hypothèse",
  calcul: "Calcul plateforme",
};

export const RELIABILITY_LABEL: Record<Reliability, string> = { elevee: "Fiabilité élevée", moyenne: "Fiabilité moyenne", faible: "Fiabilité faible" };

export const PERIMETER_LABEL: Record<string, string> = {
  etat: "État",
  odac: "ODAC",
  asso: "Sécurité sociale",
  apul: "Administrations locales",
  apu: "Ensemble des administrations publiques",
  economie: "Économie nationale",
  autre: "Autre",
};

export function fmtDate(d: string): string {
  const [y, m, day] = d.split("-");
  const months = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  if (!m) return y!;
  const month = months[Number(m) - 1];
  return day ? `${Number(day)} ${month} ${y}` : `${month} ${y}`;
}
