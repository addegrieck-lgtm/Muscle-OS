import Link from "next/link";
import type { ReactNode } from "react";
import { getSource } from "@/lib/data/sources";
import { KIND_LABEL, PERIMETER_LABEL, RELIABILITY_LABEL, fmtDate, fmtPoint } from "@/lib/format";
import type { DataKind, DataPoint } from "@/lib/types";

export function PageHeader({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <header className="mb-8 max-w-4xl">
      <p className="text-[11px] uppercase tracking-[0.28em] text-brass">{kicker}</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink md:text-4xl">{title}</h1>
      {children && <div className="mt-3 text-[15px] leading-relaxed text-muted">{children}</div>}
    </header>
  );
}

export function Card({ title, subtitle, children, className = "", action }: { title?: string; subtitle?: ReactNode; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={`rounded-xl border border-line bg-night-850 p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            {title && <h2 className="text-[15px] font-semibold text-ink">{title}</h2>}
            {subtitle && <div className="mt-1 text-xs text-muted">{subtitle}</div>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const KIND_STYLE: Record<DataKind, string> = {
  officielle: "border-accent/40 text-[#8fc0f5]",
  estimation: "border-warning/40 text-warning",
  projection: "border-serious/40 text-serious",
  hypothese: "border-brass/50 text-brass",
  calcul: "border-series-3/40 text-[#4fd1b4]",
};

export function KindBadge({ kind }: { kind: DataKind }) {
  return <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${KIND_STYLE[kind]}`}>{KIND_LABEL[kind]}</span>;
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "warning" | "critical" | "accent" }) {
  const t = {
    neutral: "border-line text-muted",
    good: "border-good/40 text-[#53c556]",
    warning: "border-warning/40 text-warning",
    critical: "border-critical/50 text-[#f07070]",
    accent: "border-accent/40 text-[#8fc0f5]",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${t}`}>{children}</span>;
}

/** Ligne de provenance : source, publication, période, dates. */
export function Provenance({ p, compact = false }: { p: DataPoint; compact?: boolean }) {
  const s = getSource(p.sourceId);
  return (
    <div className="text-[11px] leading-relaxed text-faint">
      <span>{p.period}</span>
      <span aria-hidden> · </span>
      <a href={p.url} target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-2 hover:text-muted">
        {s?.organisation ?? p.sourceId}
      </a>
      {!compact && (
        <>
          <span aria-hidden> · </span>
          <span>publié {fmtDate(p.publishedAt)}</span>
          <span aria-hidden> · </span>
          <span>collecté {fmtDate(p.collectedAt)}</span>
        </>
      )}
    </div>
  );
}

export function StatTile({ p, label, href }: { p: DataPoint; label?: string; href?: string }) {
  // La tuile contient un lien vers la source : le lien vers la page de détail porte sur l'intitulé
  // (pas sur toute la tuile) pour éviter des liens imbriqués.
  return (
    <div className="flex h-full flex-col justify-between gap-3 rounded-xl border border-line bg-night-850 p-4 transition-colors hover:border-accent/40">
      <div className="flex items-start justify-between gap-2">
        {href ? (
          <Link href={href} className="text-xs text-muted underline-offset-2 hover:text-ink hover:underline">{label ?? p.label}</Link>
        ) : (
          <p className="text-xs text-muted">{label ?? p.label}</p>
        )}
        <KindBadge kind={p.kind} />
      </div>
      <p className="num text-2xl font-semibold tracking-tight text-ink">{fmtPoint(p)}</p>
      <Provenance p={p} compact />
    </div>
  );
}

/** Fiche complète d'une donnée : tous les champs exigés par le modèle. */
export function DataSheet({ p }: { p: DataPoint }) {
  const s = getSource(p.sourceId);
  const rows: [string, ReactNode][] = [
    ["Valeur", <span key="v" className="num font-medium text-ink">{fmtPoint(p)}</span>],
    ["Nature", <KindBadge key="k" kind={p.kind} />],
    ["Source", s ? `${s.organisation} — ${s.name}` : p.sourceId],
    ["Publication", p.publication],
    ["URL", <a key="u" href={p.url} target="_blank" rel="noreferrer" className="break-all text-accent underline-offset-2 hover:underline">{p.url}</a>],
    ["Date de publication", fmtDate(p.publishedAt)],
    ["Date de collecte", fmtDate(p.collectedAt)],
    ["Période statistique", p.period],
    ["Périmètre", PERIMETER_LABEL[p.perimeter] ?? p.perimeter],
    ["Méthodologie", p.methodology],
    ["Fiabilité", RELIABILITY_LABEL[p.reliability]],
  ];
  if (p.notes) rows.push(["Notes", p.notes]);
  if (p.revisions.length) rows.push(["Révisions", p.revisions.map((r) => `${r.value} (${r.publication}, ${fmtDate(r.publishedAt)})`).join(" ; ")]);
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[180px_1fr]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-xs text-faint sm:pt-0.5">{k}</dt>
          <dd className="text-muted">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Notice({ tone = "info", title, children }: { tone?: "info" | "warning" | "critical"; title?: string; children: ReactNode }) {
  const t = { info: "border-accent/30 bg-accent-soft/30", warning: "border-warning/30 bg-warning/5", critical: "border-critical/40 bg-critical/10" }[tone];
  const icon = { info: "ℹ", warning: "⚠", critical: "⛔" }[tone];
  return (
    <div role={tone === "critical" ? "alert" : "note"} className={`rounded-lg border px-4 py-3 text-sm leading-relaxed text-muted ${t}`}>
      {title && (
        <p className="mb-1 font-medium text-ink">
          <span aria-hidden className="mr-1.5">{icon}</span>
          {title}
        </p>
      )}
      {children}
    </div>
  );
}

export function Table({ head, rows, caption }: { head: ReactNode[]; rows: ReactNode[][]; caption?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        {caption && <caption className="mb-2 text-left text-xs text-faint">{caption}</caption>}
        <thead>
          <tr className="border-b border-line text-left text-xs text-faint">
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-3 py-2 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line/60 last:border-0">
              {r.map((c, j) => (
                <td key={j} className="num px-3 py-2 align-top text-muted">{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
