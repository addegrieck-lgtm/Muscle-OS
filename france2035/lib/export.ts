import { consolidate, type ConsolidationOptions } from "@/lib/engines/consolidation";
import { fmt, fmtSigned, PERIMETER_LABEL } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/reform-factory";
import type { Program, Reform } from "@/lib/types";

const TYPE = { depense: "Dépense", economie: "Économie", recette: "Recette" } as const;
const CERT = { certaine: "certaine", probable: "probable", incertaine: "incertaine" } as const;

const orTodo = (s: string) => (s.trim() ? s.trim() : "_À documenter._");
const list = (xs: string[]) => (xs.length ? xs.map((x) => `- ${x}`).join("\n") : "_À documenter._");

export function reformToMarkdown(r: Reform): string {
  const s = consolidate(r.measures);
  return [
    `## ${r.title}`,
    `Statut : **${STATUS_LABEL[r.status]}** · Domaine : ${r.domain} · Mise à jour : ${r.updatedAt.slice(0, 10)}`,
    `### 1. Problème identifié\n${orTodo(r.problem)}`,
    `### 2. Diagnostic\n${orTodo(r.diagnosis)}`,
    `### 3. Données disponibles\n${list(r.availableData)}`,
    `### 4. Solution proposée\n${orTodo(r.solution)}`,
    `### 5. Fonctionnement concret\n${orTodo(r.howItWorks)}`,
    `### 6. Faisabilité juridique\n${orTodo(r.legalFeasibility)}\n\nTextes nécessaires :\n${list(r.legalTexts)}`,
    `### 7. Faisabilité opérationnelle\n${orTodo(r.operationalFeasibility)}`,
    `### 8. Organismes concernés\n${list([...r.ministries.map((m) => `${m} (ministère responsable)`), ...r.bodies])}`,
    `### 9–12. Coûts, économies et financement`,
    r.measures.length
      ? [
          "| Mesure | Type | Périmètre | Certitude | Coût initial | Montant annuel | Montée en charge | Début |",
          "|---|---|---|---|---:|---:|---:|---:|",
          ...r.measures.map((m) => `| ${m.title} | ${TYPE[m.type]} | ${PERIMETER_LABEL[m.perimeter]} | ${CERT[m.certainty]} | ${fmt(m.initialCost)} Md€ | ${fmt(m.annualAmount)} Md€ | ${m.rampYears} an(s) | ${m.startYear} |`),
          "",
          `Impact net en régime de croisière (taux de réalisation 80 %, financements incertains exclus) : **${fmtSigned(s.netBalance)} Md€/an**.`,
        ].join("\n")
      : "_Aucune mesure chiffrée._",
    `\nFinancement : ${orTodo(r.financing)}`,
    `### 13. Conséquences économiques\n${orTodo(r.economicEffects)}`,
    `### 14. Conséquences sociales\n${orTodo(r.socialEffects)}`,
    `### 15. Risques\n${list(r.risks)}`,
    `### 16. Calendrier\n${r.timeline.length ? r.timeline.map((t) => `- ${t.year} : ${t.step}`).join("\n") : "_À documenter._"}`,
    `### 17. Indicateurs de réussite\n${r.indicators.length ? r.indicators.map((i) => `- ${i.name} (${i.unit}) : référence ${i.baseline ?? "n.d."} → cible ${i.target ?? "n.d."} en ${i.targetYear}`).join("\n") : "_À documenter._"}`,
    `### 18. Scénarios alternatifs\n${list(r.alternatives)}`,
  ].join("\n\n");
}

export function programToMarkdown(p: Program, o?: ConsolidationOptions): string {
  const all = p.reforms.flatMap((r) => r.measures);
  const s = consolidate(all, o);
  const header = [
    `# ${p.name}`,
    `Document généré par FRANCE 2035 le ${new Date().toISOString().slice(0, 10)}. Les montants sont des hypothèses de travail saisies par l'utilisateur ; ils ne constituent ni des données officielles ni des prévisions. Aucune réforme n'est validée tant que son statut ne l'indique pas.`,
    `## Budget consolidé (régime de croisière)`,
    `| Poste | Montant |`,
    `|---|---:|`,
    `| Dépenses nouvelles | ${fmt(s.newSpending)} Md€/an |`,
    `| Économies (brutes) | ${fmt(s.savings)} Md€/an |`,
    `| Recettes nouvelles (brutes) | ${fmt(s.newRevenue)} Md€/an |`,
    `| Financements identifiés (certains ou probables) | ${fmt(s.identifiedFinancing)} Md€/an |`,
    `| Financements incertains (exclus du solde) | ${fmt(s.uncertainFinancing)} Md€/an |`,
    `| Coûts ponctuels et de transition (total) | ${fmt(s.oneOffCosts)} Md€ |`,
    `| **Impact net sur le solde** | **${fmtSigned(s.netBalance)} Md€/an** |`,
    s.warnings.length ? `\n### Contrôles\n${s.warnings.map((w) => `- ${w.level === "bloquant" ? "⛔" : "⚠"} ${w.message}`).join("\n")}` : "\nAucun double comptage détecté.",
  ].join("\n");
  return [header, ...p.reforms.map(reformToMarkdown)].join("\n\n---\n\n");
}
