# Sécurité et préparation RGPD

## Mesures en place (v0.2)

| Domaine | Mesure |
|---|---|
| Mots de passe | PBKDF2-SHA256, 100 000 itérations, sel aléatoire (WebCrypto) ; 10 caractères minimum |
| Sessions | Jeton aléatoire de 32 octets ; seule son empreinte SHA-256 est stockée ; cookie `f35_session` HttpOnly, SameSite=Lax, Secure en HTTPS, 30 jours |
| CSRF | Toute écriture exige un en-tête `Origin` du même hôte (ou `Sec-Fetch-Site: same-origin`) |
| Limitation de débit | Connexion : 8 essais / 15 min ; inscription : 5 / heure par adresse IP (table `rate_limits`) |
| Autorisations | Vérifiées côté serveur à chaque requête (`lib/core/permissions.ts`) ; non-membre ⇒ 404 ; documents confidentiels réservés aux éditeurs et plus |
| Administration | Aucun compte administrateur par défaut : rôle attribué par la variable serveur `ADMIN_EMAILS` |
| Entrées | Validation zod de chaque corps de requête ; taille maximale 300 Ko ; imports de documents texte ≤ 200 000 caractères |
| En-têtes | CSP stricte (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), HSTS, nosniff, Referrer-Policy, Permissions-Policy |
| Secrets | Aucun secret dans le navigateur ; clés éventuelles (IA, futures API à clé) lues côté serveur seulement |
| Audit | Journal `audit_log` (connexion, inscription, création/modification/suppression, publication, membres, recalculs, export, suppression de compte) consultable par les administrateurs de l'espace |

## RGPD

- Données collectées : adresse électronique, nom affiché, empreinte du mot de passe, contenus créés par l'utilisateur, journal d'audit. Aucune donnée de suivi publicitaire, aucun cookie tiers.
- Droits : export complet (`GET /api/v1/moi/export`, bouton dans « Mon espace ») et suppression du compte (`DELETE /api/v1/moi`) qui efface l'espace personnel, les sessions et les appartenances.
- Page d'information : `/confidentialite`.

## Limites connues (à traiter avant un usage institutionnel réel)

- Pas de double authentification, pas de réinitialisation de mot de passe par courriel (aucun service d'envoi configuré).
- Pas de chiffrement applicatif des documents confidentiels (chiffrement au repos assuré par l'hébergeur).
- Localisation des données dans l'UE et durée de restauration D1 : options Cloudflare **à vérifier** dans sa documentation.
- `script-src 'unsafe-inline'` est requis par Next.js sans nonce ; une CSP à nonce est une amélioration possible.
- Aucune intégration avec des systèmes administratifs (FranceConnect, ProConnect, SI ministériels) : non disponible, non simulée.
