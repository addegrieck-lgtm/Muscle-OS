# Architecture

## Choix

- **Next.js 15 (App Router) + TypeScript strict + Tailwind 4** : pages serveur statiques pour le contenu sourcé, composants client pour les outils interactifs (simulateurs, constructeur).
- **Aucune dépendance graphique** : graphiques SVG maison (`components/charts.tsx`), palette validée pour le daltonisme sur le fond bleu nuit, vue tableau pour chaque graphique.
- **Moteurs de calcul purs** (`lib/engines/*`) : sans dépendance à l'interface, testés unitairement, réutilisés par les pages et par les API.
- **Données de référence versionnées** (`lib/data/*`) et validées par zod au chargement : une donnée mal formée fait échouer le build et les tests.
- **Données de l'utilisateur dans son navigateur** (localStorage), validées à la lecture ; aucune donnée personnelle côté serveur en v0.1.
- **IA facultative** et interchangeable : tout fournisseur compatible « chat completions » (Ollama local, vLLM, fournisseur externe), configuré par variables serveur.

## Structure

```
france2035/
├── app/                        Pages (une par entrée de navigation) et API
│   ├── page.tsx                Tableau de bord national
│   ├── diagnostic/             Analyse des problèmes + étude pilote OQTF
│   ├── domaines/[slug]/        12 domaines nationaux
│   ├── intelligence/           Catalogue, import, contradictions, registre des sources
│   ├── comparateur/            Fiches d'options + analyse multicritère
│   ├── simulateur/             Simulateur budgétaire
│   ├── transformation-ia/      Moteur 8 (cartographie → constructeur de réforme administrative)
│   ├── programme/              Constructeur de programme
│   ├── academie/[slug]/        Cours en 6 niveaux, quiz
│   ├── suivi/                  Suivi et évaluation
│   ├── sources/                Sources, paramètres, configuration
│   ├── assistant/              Assistant documentaire
│   └── api/                    indicators, sources, simulate, workforce, assistant
├── components/                 UI réutilisable (cartes, tuiles sourcées, graphiques, texte à références)
├── lib/
│   ├── types.ts                Modèle de données (zod) : Source, DataPoint, Measure, Reform, Program
│   ├── data/                   Données et référentiels : indicateurs, sources, domaines, droit, académie, IA, études
│   ├── engines/                budget, consolidation, workforce, multicriteria, intelligence, assistant, admin-reform
│   ├── export.ts               Export Markdown du programme
│   ├── reform-factory.ts       Création de réformes/mesures, statuts
│   └── program-store.ts        Persistance locale du programme
├── db/schema.sql               Schéma PostgreSQL/D1 pour la phase « base de données »
├── tests/                      54 tests vitest
└── docs/
```

## Flux des données

```
Publications officielles ──(saisie vérifiée v0.1 / collecte auto à venir)──► lib/data/indicators.ts (zod)
        │                                                                             │
        ▼                                                                             ▼
 Tableau de bord, domaines, académie ({{id}})                       Année de base du simulateur (BASE_2025)
                                                                                      │
 Constructeur de programme ◄── Transformation IA (mesures « probables », assiette)    │
        │  consolidation + doubles comptages                                          │
        └──────────────────────────────► Simulateur (trajectoire, scénarios, sensibilité)
```

## Sécurité

En-têtes de sécurité (nosniff, DENY, Referrer-Policy, Permissions-Policy) ; clés IA lues côté serveur uniquement (`lib/ai-config.ts` marqué `server-only`) ; validation zod de toutes les entrées d'API et des imports ; les documents importés et les passages transmis au modèle sont traités comme des données, jamais comme des instructions (consigne explicite dans le prompt système) ; repli automatique en mode local si le fournisseur IA échoue, avec journalisation serveur.

## Socle v0.2

```
app/api/v1/[[...path]]/route.ts ──► lib/api/router.ts (routage, validation zod, CSRF, cookies, erreurs)
                                          │
                                          ▼
                                    lib/core/services.ts (règles métier : comptes, espaces, documents,
                                          │               scénarios, révisions, notifications, audit)
                     ┌────────────────────┼─────────────────────┐
                     ▼                    ▼                     ▼
           lib/core/permissions.ts   lib/calc/*            lib/core/db.ts ──► Cloudflare D1 (binding DB)
           (matrice rôles/actions)   (moteur traçable)      schéma : lib/core/schema.ts, migrations/
```

- **Une seule API** (`/api/v1/...`) consommée par les pages client ; les pages serveur appellent les services directement (`lib/core/session.ts`). Les anciennes routes `/api/*` de la v0.1 restent en place.
- **Base** : Cloudflare D1, schéma auto-créé (idempotent) au premier accès ; tests sur SQLite (`node:sqlite`) avec le même SQL (`tests/helpers/sqlite.ts`).
- **Séparation des données** : `workspaces.kind` = `personnel` (un seul membre, partage impossible) ou `institution` ; aucune donnée d'espace n'est lisible hors appartenance (réponse 404 pour ne pas révéler l'existence) ; seule une action explicite `publier` rend un document public, et jamais un document `confidentiel`. Les données publiques (indicateurs) sont des fichiers versionnés en lecture seule.
- **Moteur de sources** : `lib/connectors/` (types, HTTP avec délais et reprises, analyseurs JSON-stat / SDMX-XML / SDMX-CSV / Banque mondiale / FMI / Opendatasoft, registre des 15 sources et sondes de vérification). Le script `scripts/collect.ts` collecte le catalogue `lib/data/catalog.ts` et fusionne dans l'instantané versionné `data/collected/indicators.json` (révisions archivées, échec ⇒ conservation des données précédentes et alerte).
- **Moteur de calcul** : `lib/calc/engine.ts` (exécution, JSON canonique, empreintes SHA-256 des entrées et du résultat) et `lib/calc/registry.ts` (calculs versionnés). Indépendant de l'interface : utilisé par les pages, l'API, les scénarios enregistrés et le tableau de bord (indicateur dérivé).
- **9 moteurs** : contrats dans `lib/engines/registry.ts` (entrées, sorties, calculs utilisés, intégrations, travail restant) ; un test vérifie que chaque moteur pointe vers une page et des calculs existants.
