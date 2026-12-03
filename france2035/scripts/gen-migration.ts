/** Génère migrations/0001_socle.sql à partir de lib/core/schema.ts (npm run db:migration). */
import { writeFileSync } from "node:fs";
import { SCHEMA } from "@/lib/core/schema";
writeFileSync("migrations/0001_socle.sql", "-- Généré par scripts/gen-migration.ts depuis lib/core/schema.ts : ne pas modifier à la main.\n" + SCHEMA.map((s) => s + ";").join("\n") + "\n");
