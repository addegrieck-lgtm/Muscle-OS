# Méthodes de calcul

## Simulateur budgétaire (`lib/engines/budget.ts`)

Année de base 2025 (INSEE) : dette 3 460,5 Md€ ; PIB implicite 2 990,9 Md€ (dette ÷ 115,7 %) ; solde primaire −87,8 Md€ (−152,5 + 64,7) ; taux apparent 1,96 % (64,7 ÷ dette fin 2024).

Pour chaque année t :

```
PIB tendanciel_t = PIB_{t-1} × (1+g) × (1+π)
PIB_t            = PIB tendanciel_t − m × mesures_t
intérêts_t       = r_app,t × Dette_{t-1}
r_app,t+1        = r_app,t + part_refinancée × (r_marginal − r_app,t)
primaire_t       = s × PIB tendanciel_t + mesures_t + ε × (PIB_t − PIB tendanciel_t)
solde_t          = primaire_t − intérêts_t ;  Dette_t = Dette_{t-1} − solde_t
```

`mesures_t` est la somme des profils des mesures (montée en charge linéaire, coûts ponctuels, taux de réalisation). Solde primaire stabilisant : s* = d (r − γ)/(1 + γ).

Scénarios (conventions de la plateforme) : voir la page « Sources et paramètres ». La semi-élasticité 0,6 est un ordre de grandeur des estimations européennes, **à vérifier** avant toute publication.

Limites : pas d'ajustement stock-flux ; multiplicateur constant et effet de niveau contemporain (pas de dynamique) ; taux indépendants de la dette ; solde primaire tendanciel figé en part du PIB (dérive paramétrable) ; pas de distinction de périmètre dans la trajectoire (ensemble des APU).

## Consolidation (`lib/engines/consolidation.ts`)

Dépense : −(montant + coûts ponctuels). Économie/recette : montant × coefficient de certitude − coûts ponctuels. Contrôles : double comptage par assiette (bloquant), économie IA « certaine » (bloquant), absence d'assiette (attention), montant nul (attention).

## Transformation des effectifs (`lib/engines/workforce.ts`)

Capacité libérée = effectif × Σ(part du temps × taux d'automatisation) × montée en charge. Départs = effectif × taux de départs. Non-remplacements (stratégie dédiée) = min(départs × part non remplacée, capacité libérée − non-remplacements cumulés). Économie brute = non-remplacements cumulés × coût employeur. Coûts = outils × effectif × montée en charge + infrastructure et formation (an 1) + maintenance (ans suivants) + cybersécurité + équipe technique. Aucune économie sans non-remplacement ; aucun licenciement modélisé ; catégorie D jamais automatisable.

## Analyse multicritère (`lib/engines/multicriteria.ts`)

Score = moyenne pondérée des critères notés ; couverture = part des poids notés. Robustesse = part de 500 tirages déterministes de pondérations (×0,5 à ×1,5) où l'option arrive en tête.

## Moteur de calcul traçable (`lib/calc/`)

Chaque calcul déclare `id`, `version`, `formula`, `limits`, un validateur d'entrées et ses hypothèses. `runCalculation` produit une `CalcTrace` (voir DATA_MODEL.md) avec empreintes SHA-256 : un même calcul sur les mêmes entrées est reproductible à l'octet près. Calculs enregistrés (v1.0.0) : `indicateur.difference`, `dette.trajectoire`, `dette.solde-stabilisant`, `programme.consolidation`, `effectifs.transformation`, `futurs.scenario-national`. Toute modification de formule impose une nouvelle version et un test.

## Laboratoire des futurs possibles (`lib/engines/futures.ts`)

Combine des réformes (issues du programme) sur une base nationale, applique des interactions déclarées par l'utilisateur (facteur multiplicatif + justification obligatoire) et évalue les effets à 1/3/5/10 ans sur 7 objectifs nationaux. Contrôles : double comptage (même assiette, bloquant), réforme dupliquée, interaction invalide ou circulaire, mesures de sens opposé sur un même objectif (contradiction signalée), objectif non atteint. Les effets croisés ne sont jamais inventés : sans interaction déclarée, les effets s'additionnent et la limite est affichée.
