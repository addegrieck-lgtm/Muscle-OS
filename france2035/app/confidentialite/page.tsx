import type { Metadata } from "next";
import { Card, Notice, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Confidentialité et sécurité" };

export default function PrivacyPage() {
  return (
    <>
      <PageHeader kicker="Plateforme" title="Confidentialité et sécurité">
        Ce que la plateforme conserve, pourquoi, et comment vous gardez la main. Document de préparation à la conformité RGPD : il ne remplace pas l'avis d'un délégué à la protection des données.
      </PageHeader>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Données conservées">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
            <li>Compte : adresse électronique, nom affiché, empreinte du mot de passe (jamais le mot de passe), rôle, date de création.</li>
            <li>Sessions : empreinte SHA-256 du jeton, date d'expiration (30 jours), navigateur déclaré (200 caractères au plus).</li>
            <li>Contenus que vous créez : projets, documents, scénarios et traces de calcul, avec leur historique de versions.</li>
            <li>Journal d'audit : actions effectuées dans les espaces (qui, quoi, quand), pour la traçabilité exigée par les espaces institutionnels.</li>
            <li>Limitation des tentatives de connexion : empreinte combinant adresse et adresse IP, conservée 15 minutes à 1 heure.</li>
          </ul>
          <p className="mt-3 text-xs text-faint">Aucun traceur publicitaire, aucune revente, aucun partage avec des tiers. Le simulateur de programme non connecté stocke vos réformes uniquement dans votre navigateur.</p>
        </Card>
        <Card title="Vos droits">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
            <li>Accès et portabilité : « Exporter mes données » (JSON) dans Mon espace.</li>
            <li>Effacement : « Supprimer mon compte » supprime le laboratoire personnel, les sessions et les notifications, et efface nom et adresse. Les contributions aux espaces institutionnels restent à l'institution, sans identité rattachée.</li>
            <li>Rectification : modification des contenus à tout moment (chaque version est conservée dans l'historique de l'espace).</li>
          </ul>
        </Card>
        <Card title="Séparation des espaces">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
            <li>Espace personnel : un seul membre, aucun partage possible ; rien n'est publié sans action explicite.</li>
            <li>Espaces institutionnels : accès par rôle (lecteur, éditeur, administrateur, propriétaire), documents confidentiels réservés aux éditeurs et plus ; un non-membre ne peut même pas savoir qu'un espace existe.</li>
            <li>Espace citoyen : données publiques sourcées et documents explicitement publiés.</li>
          </ul>
        </Card>
        <Card title="Mesures de sécurité">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
            <li>Permissions vérifiées côté serveur à chaque requête ; entrées validées (schémas zod) ; corps de requête limités.</li>
            <li>Cookie de session HttpOnly, Secure, SameSite=Lax ; écritures refusées si l'origine diffère (protection CSRF).</li>
            <li>Mots de passe : PBKDF2-SHA256, 100 000 itérations, sel aléatoire ; comparaison en temps constant.</li>
            <li>En-têtes de sécurité (CSP, X-Frame-Options, nosniff, Referrer-Policy) ; clés d'API uniquement côté serveur, jamais dans le navigateur.</li>
            <li>Hébergement : Cloudflare Workers et D1 (Union européenne non garantie sur l'offre gratuite — voir limites).</li>
          </ul>
        </Card>
      </div>
      <div className="mt-6 space-y-3">
        <Notice tone="warning" title="Limites actuelles">
          Pas de double authentification, pas de réinitialisation de mot de passe par courriel, pas de chiffrement applicatif des documents (chiffrement au repos assuré par l'hébergeur). La localisation des données D1 dans l'Union européenne et la durée de restauration (« Time Travel ») dépendent des options proposées par Cloudflare : à vérifier dans sa documentation avant tout usage institutionnel. Export manuel de la base documenté dans docs/HOSTING.md.
        </Notice>
      </div>
    </>
  );
}
