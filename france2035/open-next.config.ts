import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Configuration minimale, gratuite : pas de cache incrémental distant (R2/KV).
// Les pages de contenu sont pré-rendues au build ; seules les API sollicitent le calcul.
export default defineCloudflareConfig();
