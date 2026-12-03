import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Nav } from "@/components/nav";
import { LAST_UPDATE } from "@/lib/data/indicators";
import { fmtDate } from "@/lib/format";
import { SNAPSHOT } from "@/lib/data/national";

export const metadata: Metadata = {
  title: { default: "FRANCE 2035 — Laboratoire de transformation nationale", template: "%s · FRANCE 2035" },
  description: "Comprendre la France. Imaginer son avenir. Construire ses solutions. Plateforme indépendante d'analyse, de simulation et de construction de politiques publiques.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#070e1c", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen antialiased">
        <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-accent focus:px-3 focus:py-2 focus:text-white">
          Aller au contenu
        </a>
        <div className="lg:flex">
          <Nav />
          <div className="min-w-0 flex-1">
            <main id="contenu" className="fade-in mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-10">{children}</main>
            <footer className="mx-auto max-w-7xl border-t border-line px-4 py-6 text-xs text-faint md:px-8">
              FRANCE 2035 v0.2 — séries nationales collectées le {SNAPSHOT.collectedAt ? new Date(SNAPSHOT.collectedAt).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "—"} ; données saisies manuellement vérifiées le {fmtDate(LAST_UPDATE)}. Les simulations sont des ordres de grandeur conditionnels à des hypothèses explicites, jamais des prévisions officielles.
            </footer>
          </div>
        </div>
      </body>
    </html>
  );
}
