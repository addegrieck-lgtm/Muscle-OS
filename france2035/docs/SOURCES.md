# Sources publiques et collecte

## Méthode de la v0.1

Les 42 valeurs du jeu de référence (dont 2 non disponibles et 4 calculs de la plateforme) ont été reprises des publications INSEE citées (comptes des administrations publiques 2025, comptes de la Nation 2025, dépenses par fonction 2025, prix à la consommation, note de conjoncture de mars 2026), puis contrôlées par recherche documentaire le 3 décembre 2026. L'environnement de développement n'avait pas d'accès direct aux API statistiques : **les valeurs devront être reconfirmées automatiquement** lors du branchement des connecteurs ci-dessous.

Choix appliqués :
- divergence entre deux publications : la plus récente est retenue, l'autre est conservée dans `revisions` (ex. dette 2025 : 115,7 % en mai 2026 contre 115,6 % en mars 2026) ;
- valeur non vérifiée : `null` avec explication (déficit 2020 et 2021) ;
- jour de publication non vérifié : date au mois ou à l'année ;
- PIB 2025, solde primaire, taux apparent, « autres fonctions » : **calculs de la plateforme**, étiquetés comme tels.

## Moteur de sources (v0.2) — état vérifié le 2026-12-03

Chaque connecteur (`lib/connectors/registry.ts`) déclare son mode d'accès et une sonde réelle. Le statut affiché est le résultat de la dernière exécution de la sonde (`data/collected/connectors.json`, page `/donnees`), jamais une déclaration.

| Source | Accès | Statut vérifié | Détail |
|---|---|---|---|
| INSEE (BDM, SDMX) | API sans clé | **opérationnel** | Séries chômage BIT, PIB trimestriel, dette trimestrielle |
| Eurostat | API JSON-stat | **opérationnel** | Comptes nationaux, APU (PDE), HICP, emploi, productivité, population |
| Banque mondiale | API | **opérationnel** | Contrôle (population) |
| FMI (DataMapper) | API | **opérationnel** | Projections de dette (étiquetées « projection ») |
| OCDE (SDMX) | API SDMX-CSV | **opérationnel** | Chômage harmonisé mensuel |
| Direction du Budget | Catalogue Opendatasoft (data.economie.gouv.fr) | **opérationnel (catalogue)** | Recherche de jeux PLF ; séries pas encore intégrées |
| DG Trésor | Catalogue Opendatasoft | **opérationnel (catalogue)** | 23 jeux listés ; séries pas encore intégrées |
| DREES | Catalogue Opendatasoft | **opérationnel (catalogue)** | 265 jeux listés ; séries pas encore intégrées |
| Banque de France (Webstat) | API | **clé requise** | Catalogue lisible ; observations soumises à une clé gratuite non configurée |
| data.gouv.fr | API | **échec** | Connexion interrompue depuis l'environnement de développement ; à revérifier depuis Cloudflare |
| Assemblée nationale | Portail open data | **catalogue seulement** | Fichiers ZIP, pas d'API d'interrogation |
| Sénat | Portail open data | **catalogue seulement** | Fichiers non indexés |
| Cour des comptes | — | **sans API** | Veille manuelle des rapports |
| France Stratégie | — | **sans API** | Veille manuelle |
| Commission européenne (AMECO, prévisions) | — | **sans API vérifiée** | Veille manuelle |

## Collecte

`npm run collect` vérifie les 15 connecteurs, télécharge les 19 séries du catalogue (`lib/data/catalog.ts` : 13 indicateurs, séries principales, de contrôle et de projection), valide chaque observation (période, statut de publication : définitif, provisoire, estimé, rupture…), contrôle l'identité de la série renvoyée (série INSEE arrêtée refusée), puis fusionne dans `data/collected/indicators.json` : valeur modifiée ⇒ ancienne valeur archivée dans `revisions` ; échec ⇒ données précédentes conservées et erreur affichée. Dernière exécution : 19/19 séries collectées.

Conversions appliquées et documentées : millions → milliards (`scale`). Le solde commercial est un **calcul de la plateforme** (exportations P6 − importations P7, Eurostat), Eurostat ne publiant pas l'agrégat B11 pour la France dans ce jeu.

## Historique : méthode de la v0.1


Les 42 valeurs du jeu de référence (dont 2 non disponibles et 4 calculs de la plateforme) ont été reprises des publications INSEE citées (comptes des administrations publiques 2025, comptes de la Nation 2025, dépenses par fonction 2025, prix à la consommation, note de conjoncture de mars 2026), puis contrôlées par recherche documentaire le 3 décembre 2026. L'environnement de développement n'avait pas d'accès direct aux API statistiques : **les valeurs devront être reconfirmées automatiquement** lors du branchement des connecteurs ci-dessous.

Choix appliqués :
- divergence entre deux publications : la plus récente est retenue, l'autre est conservée dans `revisions` (ex. dette 2025 : 115,7 % en mai 2026 contre 115,6 % en mars 2026) ;
- valeur non vérifiée : `null` avec explication (déficit 2020 et 2021) ;
- jour de publication non vérifié : date au mois ou à l'année ;
- PIB 2025, solde primaire, taux apparent, « autres fonctions » : **calculs de la plateforme**, étiquetés comme tels.

