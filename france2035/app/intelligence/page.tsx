import { Badge, Card, PageHeader, Table } from "@/components/ui";
import { DATA_POINTS, LAST_UPDATE } from "@/lib/data/indicators";
import { SOURCES } from "@/lib/data/sources";
import { fmtDate } from "@/lib/format";
import { Catalogue, Importer } from "./client";

export const metadata = { title: "Intelligence documentaire" };

export default function Page() {
  return (
    <>
      <PageHeader kicker="Moteur 1 — Intelligence nationale" title="Collecte, vérification et historisation des données">
        Catalogue des données intégrées, import de fichiers validé, détection des contradictions et état réel de la collecte. Les documents importés sont traités comme des données à analyser, jamais comme des instructions.
      </PageHeader>
      <Card title="État de la collecte" subtitle={`Jeu de données de référence : ${DATA_POINTS.length} valeurs, actualisé le ${fmtDate(LAST_UPDATE)}`}>
        <Table
          head={["Fonction", "État", "Détail"]}
          rows={[
            ["Recherche documentaire", <Badge key="1" tone="good">Opérationnel</Badge>, "Assistant documentaire local sur les données, cours, glossaire et études"],
            ["Importation de fichiers (CSV, JSON)", <Badge key="2" tone="good">Opérationnel</Badge>, "Validation stricte du modèle de données, stockage local dans le navigateur"],
            ["Historisation et révisions", <Badge key="3" tone="good">Opérationnel</Badge>, "Champ « révisions » par donnée ; date de collecte et de publication"],
            ["Comparaison entre années, détection des évolutions", <Badge key="4" tone="good">Opérationnel</Badge>, "Variations calculées sur les séries"],
            ["Recherche de contradictions", <Badge key="5" tone="good">Opérationnel</Badge>, "Même indicateur, période et périmètre avec des valeurs divergentes"],
            ["Collecte automatique (INSEE BDM, Eurostat, data.gouv)", <Badge key="6" tone="warning">À brancher</Badge>, "Connecteurs documentés (docs/SOURCES.md) ; non actifs en v0.1"],
            ["Extraction de tableaux depuis PDF", <Badge key="7">Non implémenté</Badge>, "Prévu côté serveur (outil d'extraction open source)"],
            ["Alertes de publication", <Badge key="8">Non implémenté</Badge>, "Prévu : calendriers de diffusion INSEE et flux RSS"],
          ]}
        />
      </Card>
      <div className="mt-6">
        <Catalogue />
      </div>
      <div className="mt-6">
        <Importer />
      </div>
      <Card title="Registre des sources" subtitle={`${SOURCES.length} sources publiques prioritaires`} className="mt-6">
        <Table
          head={["Source", "Type", "Accès machine", "Clé", "Intégration"]}
          rows={SOURCES.map((s) => [
            <a key="a" href={s.url} target="_blank" rel="noreferrer" className="text-ink hover:text-accent">{s.organisation}</a>,
            s.kind,
            s.api ? <span key="b" className="text-xs">{s.api.format}</span> : <span key="c" className="text-faint">consultation des publications</span>,
            s.api ? (s.api.requiresKey ? "requise" : "non") : "—",
            s.integration,
          ])}
        />
      </Card>
    </>
  );
}
