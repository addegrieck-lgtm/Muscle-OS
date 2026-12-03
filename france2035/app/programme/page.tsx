import { PageHeader } from "@/components/ui";
import { Builder } from "./builder";

export const metadata = { title: "Constructeur de programme" };

export default function Page() {
  return (
    <>
      <PageHeader kicker="Constructeur de programme gouvernemental" title="Assembler un programme cohérent et financé">
        Créez des réformes, chiffrez leurs mesures, comparez des variantes et suivez le budget consolidé en temps réel. Le programme est enregistré dans votre navigateur uniquement ; exportez-le en Markdown ou en JSON pour le conserver ou le partager.
      </PageHeader>
      <Builder />
    </>
  );
}
