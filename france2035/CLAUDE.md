# FRANCE 2035 — consignes pour Claude

- Projet autonome dans le dépôt Muscle-OS : Next.js 15, TypeScript, Tailwind 4, vitest. Voir `README.md` et `docs/`.
- **Ne jamais inventer** de donnée, de source, de date de publication ou de référence juridique. Une valeur non vérifiée vaut `null` avec une note ; une date non vérifiée au jour près s'écrit `AAAA-MM` ou `AAAA`.
- Toute donnée passe par `lib/data/indicators.ts` (schéma `dataPointSchema`) ; les textes citent les chiffres par `{{identifiant}}`, jamais en dur.
- Les calculs budgétaires vivent dans `lib/engines/` et sont couverts par des tests : toute modification de calcul s'accompagne d'un test.
- Vérifier avant de proposer une fusion : `npm run check` et `npm run build`.
