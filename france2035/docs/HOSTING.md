# Hébergement, IA et coûts

## Options gratuites

- **Développement / prototype** : `npm run dev`, aucun service externe.
- **Cloudflare Workers via OpenNext** (comme `lumeance/`) : ajouter `@opennextjs/cloudflare` et `wrangler`, puis `opennextjs-cloudflare build && deploy`. Offre gratuite : 100 000 requêtes/jour pour les Workers (limites à vérifier sur la page de tarification Cloudflare au moment du déploiement). Les pages de contenu sont statiques ; seules les API `simulate`, `workforce` et `assistant` sollicitent le calcul.
- **Base de données** (phase ultérieure) : Cloudflare D1 (SQLite, offre gratuite limitée en stockage et en lectures quotidiennes) ou PostgreSQL (Neon, Supabase : offres gratuites avec mise en veille). Schéma : `db/schema.sql`.

## IA

- **Aucune API payante n'est nécessaire** : l'assistant fonctionne en mode local.
- **IA locale** : `ollama serve` puis `AI_BASE_URL=http://localhost:11434/v1`, `AI_MODEL=<modèle installé>`.
- **Fournisseur externe** : tout service compatible « chat completions » ; `AI_API_KEY` reste côté serveur. Coût proportionnel au volume de questions (≈ 8 passages de contexte par question).

## Quand le projet grandit

Collecte planifiée (Cron Triggers), base de données pour le multi-utilisateur, authentification, stockage de documents (R2) pour l'import de rapports PDF, recherche vectorielle (pgvector ou Vectorize) : chacun de ces services a une offre gratuite plafonnée, au-delà de laquelle la facturation devient proportionnelle à l'usage.
