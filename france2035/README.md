# FRANCE 2035

**Comprendre la France. Imaginer son avenir. Construire ses solutions.**

Plateforme indépendante d'intelligence, d'analyse, de simulation et de construction de politiques publiques françaises. Projet autonome dans le dépôt Muscle-OS (dossier `france2035/`).

## Démarrage

Prérequis : Node 22.

```sh
cd france2035
npm install
npm run dev        # http://localhost:3200
npm run check      # typecheck + 54 tests (calculs budgétaires, consolidation, effectifs, données, contenus, assistant)
npm run build && npm start
```

Mise en ligne gratuite sur Cloudflare Workers : voir [docs/HOSTING.md](docs/HOSTING.md) (`npm run cf:deploy` ou Workers Builds avec le répertoire racine `france2035`).

Aucune variable d'environnement, aucune clé, aucune base de données n'est nécessaire : l'application fonctionne entièrement en mode autonome. Un modèle d'IA est facultatif (voir `.env.example`).

## Ce qui fonctionne (v0.1)

| Module | État |
|---|---|
| Tableau de bord national | Indicateurs INSEE 2025 sourcés (dette, déficit, dépenses, recettes, intérêts, croissance, inflation, chômage), graphiques, dépenses par fonction, solde par sous-secteur |
| Domaine 01 — Finances publiques | Documenté : données, fiches complètes, dynamique de la dette, périmètres, cadre juridique |
| Domaines 02 à 12 | Structure, thèmes, indicateurs et sources à collecter ; données liées quand disponibles (santé, enseignement, défense, protection sociale) |
| Diagnostic | Grille en 14 rubriques (dette publique), étude pilote OQTF (structure, garanties, axes ; données à collecter) |
| Intelligence documentaire | Catalogue filtrable, fiche complète de chaque donnée, import CSV/JSON validé, détection des contradictions, registre de 18 sources |
| Comparateur | 6 familles d'options pour réduire le déficit, analyse multicritère pondérée (notes saisies par l'utilisateur), robustesse du classement |
| Simulateur budgétaire | Trajectoire 2026-2035, 3 scénarios, 9 hypothèses modifiables, effets à 1/3/5/10 ans, analyse de sensibilité, intégration du programme |
| Transformation de l'État par l'IA | Cartographie, taxonomie A/B/C/D, catalogue de 8 technologies, simulateur d'effectifs (3 scénarios, 3 stratégies), 9 études pilotes, cadre juridique, constructeur de réforme administrative, versement au programme |
| Constructeur de programme | Fiches en 18 rubriques, mesures chiffrées, statuts à 7 étapes, variantes et comparaison, budget consolidé en temps réel, blocage des doubles comptages, export Markdown/JSON, import |
| Académie | 2 cours en 6 niveaux, chiffres sourcés injectés, quiz, fiches, débats, oral, glossaire de 22 termes |
| Suivi | Observations sourcées par indicateur, écarts objectifs/résultats, économies constatées vs prévues, révision par variante |
| Assistant | Recherche documentaire locale citée (sans IA) ; modèle compatible OpenAI facultatif côté serveur |
| API | `GET /api/indicators`, `GET /api/sources`, `POST /api/simulate`, `POST /api/workforce`, `POST /api/assistant` |

Voir **[docs/ROADMAP.md](docs/ROADMAP.md)** pour ce qui reste à développer, et :
[Architecture](docs/ARCHITECTURE.md) · [Modèle de données et API](docs/DATA_MODEL.md) · [Sources](docs/SOURCES.md) · [Méthodes de calcul](docs/METHODS.md) · [Hébergement et coûts](docs/HOSTING.md)

## Principes

Ne jamais inventer de donnée, de source ou de référence juridique ; afficher les dates ; distinguer données officielles, estimations, projections, hypothèses et calculs ; distinguer économies certaines et potentielles, capacité libérée et économie budgétaire ; bloquer les doubles comptages ; ne favoriser aucun parti.
