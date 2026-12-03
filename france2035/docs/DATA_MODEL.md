# Modèle de données et API

Source de vérité : `lib/types.ts` (schémas zod). Équivalent SQL : `db/schema.sql`.

## DataPoint — une valeur statistique

| Champ | Rôle |
|---|---|
| `id`, `indicator`, `label` | Identifiant unique, indicateur (clé de comparaison), libellé |
| `value`, `unit` | Valeur (ou `null` si non disponible, avec `notes` obligatoires) et unité |
| `sourceId`, `url`, `publication` | Source du registre, page exacte, intitulé de la publication |
| `publishedAt`, `collectedAt` | Date de publication (`AAAA`, `AAAA-MM` ou `AAAA-MM-JJ` selon la précision vérifiée), date de collecte |
| `period`, `methodology`, `perimeter` | Période statistique, méthode, périmètre (État, ODAC, ASSO, APUL, APU, économie) |
| `kind` | `officielle` · `estimation` · `projection` · `hypothese` · `calcul` |
| `reliability`, `notes`, `revisions[]` | Fiabilité, avertissements, historique des valeurs publiées antérieurement |

Deux DataPoints de même `indicator`, `period`, `perimeter` et `unit` mais de valeurs différentes sont signalés comme contradiction.

## Measure — une mesure chiffrée

Montants en Md€ toujours positifs ; `type` (`depense`, `economie`, `recette`) donne le sens. `certainty` (`certaine`, `probable`, `incertaine`) détermine la prise en compte : certaine 100 %, probable × taux de réalisation, incertaine exclue (ou × 50 % du taux si l'utilisateur l'inclut). `baseKeys` identifie les assiettes budgétaires : deux économies/recettes sur la même assiette = double comptage bloquant. `origin: "transformation-ia"` interdit la certitude « certaine ».

## Reform — fiche en 18 rubriques

Problème, diagnostic, données disponibles, solution, fonctionnement, faisabilité juridique (+ textes), faisabilité opérationnelle, organismes et ministères, mesures (coûts, économies), financement, conséquences économiques et sociales, risques, calendrier, indicateurs (référence, cible, année), alternatives, observations (suivi). Statut en 7 étapes, n'avançant que d'une étape à la fois.

## API

| Route | Méthode | Description |
|---|---|---|
| `/api/indicators` | GET | Jeu de données complet avec provenance ; filtres `?indicator=` `?kind=` |
| `/api/sources` | GET | Registre des sources et références juridiques |
| `/api/simulate` | POST | `{ scenario?, assumptions?, measures? }` → trajectoires avec/sans mesures, écarts à 1/3/5/10 ans, sensibilité, consolidation |
| `/api/workforce` | POST | `{ scenario?, inputs? }` → simulation de transformation des effectifs |
| `/api/assistant` | POST | `{ question, mode? }` → réponse citée (`local` ou `modele`) ; GET : état du fournisseur |

Exemple :

```sh
curl -X POST localhost:3200/api/simulate -H 'content-type: application/json' \
  -d '{"scenario":"prudent","measures":[{"id":"m","title":"Économie test","domain":"finances","type":"economie","perimeter":"apu","certainty":"probable","initialCost":0,"annualAmount":20,"rampYears":3,"transitionCost":0,"startYear":2027,"baseKeys":["test"]}]}'
```
