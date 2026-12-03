/**
 * Recherche globale : pages, indicateurs, domaines, cours, glossaire, sources, connecteurs, calculs.
 * Index construit à partir des contenus réels de la plateforme (aucun résultat fabriqué).
 */
import { CALCULATIONS } from "@/lib/calc/registry";
import { CONNECTORS } from "@/lib/connectors/registry";
import { GLOSSARY, LESSONS } from "@/lib/data/academy";
import { CATALOG, THEME_LABEL } from "@/lib/data/catalog";
import { DOMAINS } from "@/lib/data/domains";
import { SOURCES } from "@/lib/data/sources";
import { ALL_NAV_ITEMS } from "@/lib/navigation";

export interface SearchItem {
  type: "page" | "indicateur" | "domaine" | "cours" | "glossaire" | "source" | "connecteur" | "calcul";
  title: string;
  subtitle: string;
  href: string;
  text: string;
}

export function normalize(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9%€ ]+/g, " ").replace(/\s+/g, " ").trim();
}

let INDEX: (SearchItem & { n: string })[] | null = null;

export function searchIndex(): (SearchItem & { n: string })[] {
  if (INDEX) return INDEX;
  const items: SearchItem[] = [
    ...ALL_NAV_ITEMS.map((i) => ({ type: "page" as const, title: i.label, subtitle: i.group, href: i.href, text: i.keywords ?? "" })),
    ...CATALOG.map((d) => ({ type: "indicateur" as const, title: d.label, subtitle: `Indicateur · ${THEME_LABEL[d.theme]}`, href: `/indicateurs/${d.id}`, text: `${d.definition} ${d.methodology}` })),
    ...DOMAINS.map((d) => ({ type: "domaine" as const, title: d.title, subtitle: `Domaine ${d.number}`, href: `/domaines/${d.slug}`, text: `${d.short} ${d.topics.join(" ")}` })),
    ...LESSONS.map((l) => ({ type: "cours" as const, title: l.title, subtitle: "Cours de l'Académie", href: `/academie/${l.slug}`, text: l.summary })),
    ...GLOSSARY.map((g) => ({ type: "glossaire" as const, title: g.term, subtitle: "Glossaire", href: `/academie#glossaire`, text: g.definition })),
    ...SOURCES.map((s) => ({ type: "source" as const, title: s.organisation, subtitle: s.name, href: "/sources", text: s.kind })),
    ...CONNECTORS.map((c) => ({ type: "connecteur" as const, title: `${c.organisation} — ${c.label}`, subtitle: "Connecteur de données", href: `/donnees#${c.id}`, text: c.capability })),
    ...CALCULATIONS.map((c) => ({ type: "calcul" as const, title: c.title, subtitle: `Calcul ${c.id} v${c.version}`, href: `/methodes#${c.id}`, text: c.description })),
  ];
  INDEX = items.map((i) => ({ ...i, n: normalize(`${i.title} ${i.subtitle} ${i.text}`) }));
  return INDEX;
}

export function globalSearch(q: string, limit = 12): SearchItem[] {
  const terms = normalize(q).split(" ").filter((t) => t.length >= 2);
  if (!terms.length) return [];
  return searchIndex()
    .map((i) => {
      const t = normalize(i.title);
      let score = 0;
      for (const term of terms) {
        if (!i.n.includes(term)) return null;
        score += t.startsWith(term) ? 6 : t.includes(term) ? 4 : 1;
      }
      return { i, score };
    })
    .filter((x): x is { i: SearchItem & { n: string }; score: number } => !!x)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ i: { n: _n, ...rest } }) => rest);
}
