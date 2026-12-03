/** Structure de navigation, partagée par la barre latérale et la recherche globale. */
export interface NavItem {
  href: string;
  label: string;
  keywords?: string;
}
export interface NavGroup {
  id: "citoyen" | "laboratoire" | "espaces" | "plateforme";
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "citoyen",
    label: "Espace citoyen",
    items: [
      { href: "/", label: "Tableau de bord national", keywords: "indicateurs pib dette chômage inflation" },
      { href: "/diagnostic", label: "Diagnostic de la France" },
      { href: "/domaines", label: "Domaines nationaux" },
      { href: "/comparateur", label: "Comparateur de réformes" },
      { href: "/suivi", label: "Suivi des résultats" },
      { href: "/publications", label: "Analyses publiées", keywords: "documents publics" },
      { href: "/academie", label: "Académie FRANCE 2035", keywords: "cours quiz" },
    ],
  },
  {
    id: "laboratoire",
    label: "Laboratoire",
    items: [
      { href: "/simulateur", label: "Simulateur économique", keywords: "dette trajectoire" },
      { href: "/futurs", label: "Futurs possibles", keywords: "scénario national combinaison réformes" },
      { href: "/programme", label: "Constructeur de programme", keywords: "réformes mesures" },
      { href: "/transformation-ia", label: "Transformation de l'État par l'IA", keywords: "effectifs automatisation" },
      { href: "/intelligence", label: "Intelligence documentaire", keywords: "import contradictions" },
      { href: "/assistant", label: "Assistant documentaire" },
    ],
  },
  {
    id: "espaces",
    label: "Espaces de travail",
    items: [
      { href: "/espace", label: "Mon espace personnel", keywords: "laboratoire privé projets documents" },
      { href: "/institutions", label: "Espaces institutionnels", keywords: "collectivités administrations chercheurs" },
    ],
  },
  {
    id: "plateforme",
    label: "Plateforme",
    items: [
      { href: "/donnees", label: "Données et connecteurs", keywords: "insee eurostat api collecte sources" },
      { href: "/methodes", label: "Calculs et moteurs", keywords: "formules traçabilité versions" },
      { href: "/sources", label: "Sources et paramètres" },
      { href: "/confidentialite", label: "Confidentialité et sécurité", keywords: "rgpd données personnelles" },
    ],
  },
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })));
