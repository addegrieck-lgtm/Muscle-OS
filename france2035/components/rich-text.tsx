import { Fragment } from "react";
import { DATA_POINTS } from "@/lib/data/indicators";
import { getSource } from "@/lib/data/sources";
import { KIND_LABEL, fmtPoint } from "@/lib/format";

/**
 * Rend un texte contenant des références {{identifiant}} : chaque chiffre est injecté depuis le jeu
 * de données avec un lien vers sa source. Une référence inconnue est signalée visiblement plutôt
 * que remplacée par une valeur.
 */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/(\{\{[a-z0-9.-]+\}\})/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\{\{([a-z0-9.-]+)\}\}$/);
        if (!m) return <Fragment key={i}>{part}</Fragment>;
        const p = DATA_POINTS.find((d) => d.id === m[1]);
        if (!p) return <mark key={i} className="rounded bg-critical/20 px-1 text-[#f07070]">[donnée introuvable : {m[1]}]</mark>;
        const s = getSource(p.sourceId);
        return (
          <span key={i} className="whitespace-nowrap">
            <strong className="num font-semibold text-ink" title={`${KIND_LABEL[p.kind]} — ${p.period} — ${p.publication}`}>
              {fmtPoint(p)}
            </strong>
            <a href={p.url} target="_blank" rel="noreferrer" className="ml-0.5 align-super text-[10px] text-accent hover:underline" aria-label={`Source : ${s?.organisation}, ${p.publication}`}>
              [{s?.organisation ?? p.sourceId}{p.kind === "calcul" ? ", calcul" : ""}]
            </a>
          </span>
        );
      })}
    </>
  );
}

/** Liste des identifiants référencés dans un texte (utilisée par les tests). */
export function referencedIds(text: string): string[] {
  return [...text.matchAll(/\{\{([a-z0-9.-]+)\}\}/g)].map((m) => m[1]!);
}
