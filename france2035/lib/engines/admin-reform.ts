/**
 * Constructeur de réforme administrative (§11.9) : à partir d'une intention en langage naturel,
 * rapproche les études pilotes, technologies et références juridiques pertinentes, et produit une
 * fiche structurée. Fonctionne sans IA (correspondance de mots-clés) ; tout ce qui n'est pas connu
 * est marqué « à documenter ». Aucun chiffre n'est généré : le budget vient du simulateur.
 */
import { LEGAL_REFS } from "@/lib/data/legal";
import { ADMINISTRATIONS, PILOT_STUDIES, TECHNOLOGIES, type PilotStudy } from "@/lib/data/state-ai";

const KEYWORDS: Record<string, string[]> = {
  prefectures: ["prefecture", "titre", "sejour", "etranger", "permis", "carte grise"],
  dgfip: ["impot", "fiscal", "dgfip", "taxe", "comptab"],
  caf: ["caf", "allocation", "prestation familiale", "rsa", "logement"],
  cpam: ["cpam", "assurance maladie", "remboursement", "soin", "indemnite"],
  "france-travail": ["france travail", "chomage", "demandeur d'emploi", "pole emploi"],
  ministeres: ["ministere", "ressources humaines", "rh", "paie"],
  hopitaux: ["hopital", "hospital", "codage", "facturation"],
  collectivites: ["mairie", "commune", "municipal", "urbanisme", "etat civil", "collectivite"],
};

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function matchAdministration(intent: string): string | null {
  const t = norm(intent);
  let best: { id: string; score: number } | null = null;
  for (const [id, words] of Object.entries(KEYWORDS)) {
    const score = words.filter((w) => t.includes(w)).length;
    if (score > 0 && (!best || score > best.score)) best = { id, score };
  }
  return best?.id ?? null;
}

export interface AdminReformSheet {
  intent: string;
  administration: string | null;
  study: PilotStudy | null;
  processes: PilotStudy["processes"];
  technologies: typeof TECHNOLOGIES;
  legal: typeof LEGAL_REFS;
  dataNeeded: string[];
  deployment: string[];
  risks: string[];
  indicators: string[];
}

export function buildAdminReform(intent: string): AdminReformSheet {
  const adminId = matchAdministration(intent);
  const study = PILOT_STUDIES.find((s) => s.administration === adminId) ?? null;
  const techIds = new Set(study?.processes.flatMap((p) => p.technologies) ?? []);
  const t = norm(intent);
  if (t.includes("agent")) techIds.add("agents");
  if (t.includes("document") || t.includes("pieces")) ["ocr", "extraction"].forEach((x) => techIds.add(x));
  const legalIds = new Set([...(study?.legal ?? []), "rgpd", "ai-act", "cgfp"]);
  return {
    intent,
    administration: ADMINISTRATIONS.find((a) => a.id === adminId)?.name ?? null,
    study,
    processes: study?.processes ?? [],
    technologies: TECHNOLOGIES.filter((x) => techIds.has(x.id)),
    legal: LEGAL_REFS.filter((r) => legalIds.has(r.id)),
    dataNeeded: [...(study?.dataNeeded ?? ["Volumes de dossiers", "Temps de traitement par étape", "Effectifs affectés"]), "Coûts informatiques actuels"],
    deployment: [
      "Phase 0 — Cartographie des processus réels et mesure des temps (3 à 6 mois)",
      "Phase 1 — Pilote sur un site volontaire, avec groupe témoin, sur les seules tâches A et B",
      "Phase 2 — Évaluation indépendante : délais, qualité, erreurs, temps de contrôle humain, coûts",
      "Phase 3 — Généralisation progressive si les résultats mesurés le justifient",
      "Analyse d'impact relative à la protection des données (AIPD) et, le cas échéant, conformité « haut risque » avant tout déploiement",
    ],
    risks: [
      "Économies inférieures aux prévisions (temps de contrôle humain sous-estimé)",
      "Erreurs automatisées à grande échelle",
      "Exclusion des usagers éloignés du numérique",
      "Dépendance à un fournisseur ; réversibilité",
      "Sécurité des données et des modèles",
      "Acceptabilité par les agents : dialogue social nécessaire",
    ],
    indicators: ["Délai moyen de traitement", "Taux d'erreur et de recours", "Temps agent par dossier", "Satisfaction des usagers", "Coût complet par dossier", "Économies effectivement constatées en exécution budgétaire"],
  };
}
