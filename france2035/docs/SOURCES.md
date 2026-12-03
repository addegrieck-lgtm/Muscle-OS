# Sources publiques et collecte

## Méthode de la v0.1

Les 42 valeurs du jeu de référence (dont 2 non disponibles et 4 calculs de la plateforme) ont été reprises des publications INSEE citées (comptes des administrations publiques 2025, comptes de la Nation 2025, dépenses par fonction 2025, prix à la consommation, note de conjoncture de mars 2026), puis contrôlées par recherche documentaire le 3 décembre 2026. L'environnement de développement n'avait pas d'accès direct aux API statistiques : **les valeurs devront être reconfirmées automatiquement** lors du branchement des connecteurs ci-dessous.

Choix appliqués :
- divergence entre deux publications : la plus récente est retenue, l'autre est conservée dans `revisions` (ex. dette 2025 : 115,7 % en mai 2026 contre 115,6 % en mars 2026) ;
- valeur non vérifiée : `null` avec explication (déficit 2020 et 2021) ;
- jour de publication non vérifié : date au mois ou à l'année ;
- PIB 2025, solde primaire, taux apparent, « autres fonctions » : **calculs de la plateforme**, étiquetés comme tels.

## Connecteurs à brancher (sans clé)

| Source | Point d'accès | Séries prioritaires |
|---|---|---|
| INSEE BDM | `https://bdm.insee.fr/series/sdmx/data/SERIES_BDM/{idBank}` | Comptes des APU, PIB, IPC, chômage BIT (identifiants à relever sur insee.fr) |
| Eurostat | `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{dataset}` | `gov_10dd_edpt1` (déficit, dette), `gov_10a_exp` (COFOG), `gov_10a_main` |
| data.gouv.fr | `https://www.data.gouv.fr/api/1/datasets/` | Recherche de jeux (budget, sécurité, logement) |
| data.economie.gouv.fr | API Opendatasoft v2.1 | PLF, exécution budgétaire |
| DREES | API Opendatasoft | Protection sociale, santé |
| OCDE | `https://sdmx.oecd.org/public/rest/` | Comparaisons internationales |
| FMI | `https://www.imf.org/external/datamapper/api/v1/` | Projections (à étiqueter « projection ») |
| Banque mondiale | `https://api.worldbank.org/v2/` | Indicateurs de développement |

Avec clé (gratuite) : Banque de France Webstat, Légifrance via PISTE (indispensable pour passer les références juridiques à l'état « vérifié »).

Architecture prévue : un worker de collecte indépendant de l'interface (Cloudflare Worker planifié ou script Node) qui télécharge, valide avec `dataPointSchema`, compare à la valeur existante, crée une nouvelle version en cas de révision et lève une alerte en cas d'écart.
