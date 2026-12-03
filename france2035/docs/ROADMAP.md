# Avancement et feuille de route

## Phase 1 — Socle : réalisée
Projet, architecture, identité visuelle (bleu nuit, laiton discret), navigation en 12 entrées, responsive (vérifié à 390 px sans débordement), tableau de bord, registre des sources, modèle de données, schéma SQL.

## Phase 2 — Finances publiques : réalisée pour les agrégats
Fait : déficit, dette brute et nette, dépenses, recettes, prélèvements obligatoires, intérêts, solde par sous-secteur, dépenses par fonction, séries de dette 2019-2025 et de déficit (2020-2021 manquants).
Reste : recettes par impôt, dépenses fiscales, fraude, fiscalité des ménages et des entreprises, budget de l'État en comptabilité budgétaire, recettes en Md€, déficit 2020-2021.

## Phase 3 — Analyse et comparaison : socle réalisé
Fait : grille en 14 rubriques (dette), comparateur multicritère, fiches d'options, fiches de réforme.
Reste : rubriques « à documenter », évaluations sourcées des options, comparaisons internationales chiffrées (Eurostat COFOG, OCDE).

## Phase 4 — Simulateur : réalisée (modèle simplifié)
Reste : ajustements stock-flux, multiplicateurs dynamiques, solde structurel, effets distributifs (ménages, inégalités), trajectoires par sous-secteur.

## Phase 5 — Transformation de l'État par l'IA : réalisée sans données réelles
Reste : collecte des effectifs, coûts et volumes réels (RAP, bilans sociaux, rapports d'activité) ; analyses de tâches mesurées ; modélisation de la mutualisation ; tableau de bord de productivité alimenté.

## Phase 6 — Constructeur de programme : réalisé
Reste : calendrier visuel (Gantt), affectation budgétaire par mission LOLF, persistance serveur et partage.

## Phase 7 — Académie : 2 cours
Reste : un cours par domaine, graphiques pédagogiques, exercices chiffrés, entraînement oral assisté.

## Phases 8 et 9 — Extension et suivi
Fait : structure des 12 domaines ; suivi des observations par réforme.
Reste : données des domaines 02 à 12 ; collecte automatique et alertes ; étude OQTF chiffrée.

## Non implémenté (et présenté comme tel dans l'interface)
Collecte automatique, alertes de publication, extraction de tableaux PDF, vérification des références juridiques via Légifrance, authentification et journal d'audit serveur, sauvegardes serveur (le programme s'exporte en JSON).

## Vérifications réalisées pour la v0.1
`npm run check` (typecheck + 54 tests), `npm run build` (32 routes), parcours navigateur de toutes les pages sans erreur console, scénarios testés : double comptage bloqué, versement d'une mesure IA au programme et au simulateur, contradiction détectée à l'import, quiz, assistant.
