# Secret Santa PWA — état d'avancement et direction

Document de passation pour continuer le développement (humain, Claude ou Codex).
Spécification fonctionnelle : 20 écrans (Bienvenue → Paramètres) définis par Mathis.

## Décisions prises
- **Objectif** : MVP utilisable pour **Noël 2026** (échange le 25/12). Tout ce qui n'est pas indispensable passe après.
- **Stack conservé** : Next 14 (pages router), Prisma + Postgres Supabase, NextAuth, SendGrid, Tailwind + composants shadcn (`src/components/ui`).
- **App gratuite**. Plus de paywall Stripe dans la nouvelle app. Modèle économique futur : **affiliation** (écran 13 « Inspiration cadeaux »).
- **Approche additive** : la nouvelle PWA vit à côté de l'ancienne app (`/dashboard`, `/group/[id]`, modèles `Recipient`/`Gift`/`SecretSantaGroup`), qui n'est pas modifiée. On pourra la supprimer une fois la PWA en ligne.
- **Interface en français**, mobile d'abord, navigation en 3 onglets : Accueil (`/accueil`), Mes Secret Santa (`/evenements`), Profil (`/profil`).

## Plan en 4 étapes
1. **Socle** : modèle de données, auth (e-mail + Google + Apple), PWA installable, navigation mobile.
2. **Parcours cœur MVP (écrans 01–12)** : création en 5 étapes, invitation (lien, QR, WhatsApp, e-mail), rejoindre, tirage avec contraintes, révélation, wishlist + réservation discrète.
3. **Engagement (14–18)** : notifications push/e-mail + rappels, messagerie anonyme, espace groupe, jour J, révélation finale, bilan.
4. **Conformité & lancement (13, 19, 20)** : RGPD (consentement, suppression compte, rétention), sécurité, paramètres, tests de charge, inspiration cadeaux + affiliation.

## Fait
- [x] `prisma/schema.prisma` : modèles `Event`, `Participant`, `Exclusion`, `Assignment`, `WishlistItem` + champs profil sur `User`. Migration additive : `prisma/migrations/20261212120000_pwa_secret_santa/migration.sql` (à appliquer : `npx prisma migrate deploy`).
- [x] `src/lib/secret-santa/draw.ts` : algorithme de tirage (backtracking aléatoire, `crypto.randomInt`). Garantit 1 cadeau offert/reçu par personne, pas d'auto-attribution, exclusions bidirectionnelles, foyers (`household`), interdiction de l'attribution de l'année précédente. Tests : `yarn test` (6 tests OK).
- [x] `src/lib/secret-santa/server.ts` : helpers API (`api()`, `requireUser`, validation, `loadEventFor`).
- [x] `src/lib/secret-santa/mail.ts` : envoi SendGrid avec gabarit HTML (no-op si non configuré).
- [x] `src/lib/secret-santa/service.ts` : `runDraw()` (transaction + verrou anti double tirage, relâche la contrainte « année précédente » si impossible, e-mail sans jamais révéler le nom), `sendInvitation()`.

## Reste à faire (ordre conseillé)
Voir la section « Avancement » en bas, mise à jour au fil de l'eau.

## Règles de confidentialité à respecter partout
- Un participant ne voit que **sa** propre attribution (`Assignment.giverId = moi`). L'organisateur **ne voit pas** les tirages.
- Le propriétaire d'une wishlist ne doit jamais voir `reservedById`.
- Les e-mails ne contiennent jamais le nom tiré.
- Participants ajoutés à la main sans compte : ils rattachent leur compte via un lien personnel `/rejoindre/<inviteCode>?p=<claimToken>` (ou e-mail identique). Sans ça, on ne peut pas « réclamer » un nom (sinon on verrait son tirage).

## Variables d'environnement
`SUPABASE_URL` (Postgres), `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID/SECRET`, `SENDGRID_API_KEY`, `SENDGRID_FROM_EMAIL`, `SENDGRID_FROM_NAME`, `NEXT_PUBLIC_APP_URL`. Optionnel : `APPLE_ID`, `APPLE_SECRET` (connexion Apple activée seulement si présents).

## Avancement
- 2026-12-12 : étape 1 en cours (schéma, tirage, helpers serveur faits). Suivant : routes API `/api/v2/*`, puis écrans.
