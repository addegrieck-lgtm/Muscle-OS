/**
 * Références juridiques utilisées par la plateforme.
 * `checked` indique si la référence a été contrôlée sur Légifrance / EUR-Lex depuis la plateforme :
 * en v0.1, l'API Légifrance (PISTE) n'est pas branchée ; toutes les références sont donc marquées
 * « à confirmer » même lorsqu'elles sont notoires. Aucune référence n'est inventée.
 */
export interface LegalRef {
  id: string;
  title: string;
  scope: "constitution" | "loi-organique" | "code" | "union-europeenne" | "international";
  summary: string;
  url: string;
  checked: boolean;
  topics: string[];
}

export const LEGAL_REFS: LegalRef[] = [
  { id: "const-34", title: "Constitution du 4 octobre 1958, article 34", scope: "constitution", summary: "Domaine de la loi : fixe notamment les règles relatives à l'assiette, au taux et aux modalités de recouvrement des impositions.", url: "https://www.legifrance.gouv.fr", checked: false, topics: ["finances", "reforme"] },
  { id: "const-40", title: "Constitution, article 40", scope: "constitution", summary: "Irrecevabilité des initiatives parlementaires qui diminueraient les ressources publiques ou créeraient ou aggraveraient une charge publique.", url: "https://www.legifrance.gouv.fr", checked: false, topics: ["finances", "reforme"] },
  { id: "const-47", title: "Constitution, articles 47 et 47-1", scope: "constitution", summary: "Procédure d'adoption des lois de finances et des lois de financement de la sécurité sociale.", url: "https://www.legifrance.gouv.fr", checked: false, topics: ["finances"] },
  { id: "lolf", title: "Loi organique n° 2001-692 du 1er août 2001 relative aux lois de finances (LOLF)", scope: "loi-organique", summary: "Cadre du budget de l'État : missions, programmes, performance, autorisations d'engagement et crédits de paiement.", url: "https://www.legifrance.gouv.fr", checked: false, topics: ["finances"] },
  { id: "ue-gouvernance", title: "Cadre européen de gouvernance budgétaire (traité sur le fonctionnement de l'UE, art. 126 ; pacte de stabilité et de croissance réformé en 2024)", scope: "union-europeenne", summary: "Procédure de déficit excessif, valeurs de référence de 3 % du PIB (déficit) et 60 % du PIB (dette), trajectoires de dépense nette.", url: "https://eur-lex.europa.eu", checked: false, topics: ["finances"] },
  { id: "rgpd", title: "Règlement (UE) 2016/679 (RGPD)", scope: "union-europeenne", summary: "Protection des données personnelles ; l'article 22 encadre les décisions fondées exclusivement sur un traitement automatisé.", url: "https://eur-lex.europa.eu", checked: false, topics: ["ia", "administration"] },
  { id: "ai-act", title: "Règlement (UE) 2024/1689 sur l'intelligence artificielle", scope: "union-europeenne", summary: "Classification des systèmes par niveau de risque ; obligations renforcées pour les systèmes à haut risque, dont certains usages dans l'accès aux services publics essentiels, la migration et la justice.", url: "https://eur-lex.europa.eu", checked: false, topics: ["ia", "administration", "immigration"] },
  { id: "crpa-algo", title: "Code des relations entre le public et l'administration — décisions fondées sur un traitement algorithmique", scope: "code", summary: "Obligation d'informer l'intéressé et de communiquer, à sa demande, les règles et principales caractéristiques du traitement (dispositions issues de la loi pour une République numérique de 2016).", url: "https://www.legifrance.gouv.fr", checked: false, topics: ["ia", "administration"] },
  { id: "info-libertes", title: "Loi n° 78-17 du 6 janvier 1978 relative à l'informatique, aux fichiers et aux libertés", scope: "code", summary: "Conditions dans lesquelles une décision administrative individuelle peut être prise sur le fondement d'un traitement automatisé.", url: "https://www.legifrance.gouv.fr", checked: false, topics: ["ia", "administration"] },
  { id: "cgfp", title: "Code général de la fonction publique", scope: "code", summary: "Statut des agents publics : recrutement, mobilité, formation, dialogue social. Encadre les redéploiements et les réorganisations.", url: "https://www.legifrance.gouv.fr", checked: false, topics: ["ia", "administration"] },
  { id: "ceseda", title: "Code de l'entrée et du séjour des étrangers et du droit d'asile (CESEDA)", scope: "code", summary: "Régime des titres de séjour, de l'asile, des obligations de quitter le territoire, de la rétention et de l'assignation à résidence.", url: "https://www.legifrance.gouv.fr", checked: false, topics: ["immigration"] },
  { id: "directive-retour", title: "Directive 2008/115/CE (« directive retour »)", scope: "union-europeenne", summary: "Normes communes pour le retour des ressortissants de pays tiers en séjour irrégulier : priorité au départ volontaire, garanties procédurales, conditions de rétention.", url: "https://eur-lex.europa.eu", checked: false, topics: ["immigration"] },
  { id: "cedh", title: "Convention européenne des droits de l'homme, articles 3, 8 et 13", scope: "international", summary: "Interdiction des traitements inhumains (et, par la jurisprudence, de l'éloignement vers un pays où la personne y serait exposée), droit au respect de la vie privée et familiale, droit à un recours effectif.", url: "https://www.echr.coe.int", checked: false, topics: ["immigration", "justice"] },
  { id: "geneve-33", title: "Convention de Genève de 1951 relative au statut des réfugiés, article 33", scope: "international", summary: "Principe de non-refoulement.", url: "https://www.unhcr.org", checked: false, topics: ["immigration"] },
  { id: "cide", title: "Convention internationale des droits de l'enfant", scope: "international", summary: "Intérêt supérieur de l'enfant ; fonde les protections particulières des mineurs en matière d'éloignement et de rétention.", url: "https://www.ohchr.org", checked: false, topics: ["immigration"] },
];
