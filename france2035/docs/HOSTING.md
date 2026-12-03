# Hébergement, IA et coûts

## Mise en ligne sur Cloudflare Workers (gratuit)

Le projet est prêt : adaptateur OpenNext (`open-next.config.ts`), configuration `wrangler.jsonc` (Worker `france2035`), scripts `cf:build`, `cf:preview`, `cf:deploy`. Build testé dans le moteur Workers local (workerd) : toutes les pages et les 5 API répondent.

### Première mise en ligne (une fois, depuis votre compte Cloudflare)

1. Tableau de bord Cloudflare → **Workers & Pages** → **Créer** → **Importer un dépôt** → autoriser GitHub et choisir `addegrieck-lgtm/Muscle-OS`.
2. Paramètres du projet :
   - Nom du projet : `france2035` (doit être identique au champ `name` de `wrangler.jsonc`) ;
   - Branche de production : `main` (ou la branche `claude/france-2035-platform-bmdjvc` pour un premier essai) ;
   - **Répertoire racine : `france2035`** ;
   - Commande de build : `npx opennextjs-cloudflare build` ;
   - Commande de déploiement : `npx opennextjs-cloudflare deploy` ;
   - Variable de build : `NODE_VERSION` = `22`.
3. **Enregistrer et déployer**. L'adresse publique s'affiche à la fin : `https://france2035.<votre-sous-domaine>.workers.dev`.

Ensuite, chaque push sur la branche de production redéploie automatiquement ; les autres branches peuvent obtenir des URL d'aperçu (option « builds pour les branches hors production »).

### Alternative en ligne de commande

```sh
cd france2035
npx wrangler login          # ouvre le navigateur pour autoriser le compte
npm run cf:deploy           # build OpenNext puis déploiement
```

### Facultatif : assistant avec un modèle d'IA

Workers & Pages → `france2035` → Paramètres → Variables et secrets : `AI_BASE_URL`, `AI_MODEL` (texte) et `AI_API_KEY` (**secret**). `keep_vars` empêche les déploiements de les effacer. Un modèle Ollama sur votre ordinateur n'est pas joignable depuis Cloudflare : il faut un point d'accès public. Sans ces variables, l'assistant fonctionne en mode local.

### À savoir

- Les pages portent `noindex` : la plateforme n'est pas référencée par les moteurs de recherche tant que ce réglage n'est pas retiré (`app/layout.tsx`).
- Aucune donnée n'est stockée côté serveur : programme et imports restent dans le navigateur de chaque visiteur.
- Offre gratuite Workers : un quota quotidien de requêtes et une limite de temps CPU par requête (vérifier les valeurs actuelles sur la page de tarification Cloudflare). Les simulations sont légères (calculs de quelques millisecondes).
- Test local dans le moteur Workers : `npm run cf:preview` (http://localhost:8787).

## Autres options

- **Base de données** (phase ultérieure) : Cloudflare D1 (SQLite, offre gratuite limitée en stockage et en lectures quotidiennes) ou PostgreSQL (Neon, Supabase : offres gratuites avec mise en veille). Schéma : `db/schema.sql`.

## IA

- **Aucune API payante n'est nécessaire** : l'assistant fonctionne en mode local.
- **IA locale** : `ollama serve` puis `AI_BASE_URL=http://localhost:11434/v1`, `AI_MODEL=<modèle installé>`.
- **Fournisseur externe** : tout service compatible « chat completions » ; `AI_API_KEY` reste côté serveur. Coût proportionnel au volume de questions (≈ 8 passages de contexte par question).

## Quand le projet grandit

Collecte planifiée (Cron Triggers), base de données pour le multi-utilisateur, authentification, stockage de documents (R2) pour l'import de rapports PDF, recherche vectorielle (pgvector ou Vectorize) : chacun de ces services a une offre gratuite plafonnée, au-delà de laquelle la facturation devient proportionnelle à l'usage.
