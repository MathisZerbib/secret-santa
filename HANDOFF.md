# Secret Santa PWA — état d'avancement et direction

Document de passation pour continuer le développement (humain, Claude ou Codex).
Spécification fonctionnelle : 20 écrans (Bienvenue → Paramètres) définis par Mathis.

## Décisions prises
- **Objectif** : MVP utilisable pour **Noël 2026** (échange le 25/12). Tout ce qui n'est pas indispensable passe après.
- **Stack conservé** : Next.js 16 (Pages Router), Prisma + PostgreSQL Supabase, NextAuth, Tailwind, framer-motion. E-mails via **SMTP Gmail** (nodemailer, gratuit, sans nom de domaine).
- **App gratuite**. Plus de paywall Stripe dans la nouvelle app. Modèle économique futur : **affiliation** (écran 13 « Inspiration cadeaux »).
- **Ancienne app supprimée** (12/12) : pages `/dashboard`, `/group`, `/admin`, API legacy, Stripe, three.js, SendGrid, app router `src/app`, modèles `Gift`/`Recipient`/`SecretSantaGroup`/`AppManager` et champs Stripe de `User` (migration `20261212150000_remove_legacy`). Il ne reste que la PWA.
- **Interface en français**, mobile d'abord, navigation en 3 onglets : Accueil (`/accueil`), Mes Secret Santa (`/evenements`), Profil (`/profil`).

## Plan en 4 étapes
1. **Socle** : modèle de données, auth (e-mail + Google + Apple), PWA installable, navigation mobile.
2. **Parcours cœur MVP (écrans 01–12)** : création en 5 étapes, invitation (lien, QR, WhatsApp, e-mail), rejoindre, tirage avec contraintes, révélation, wishlist + réservation discrète.
3. **Engagement (14–18)** : notifications push/e-mail + rappels, messagerie anonyme, espace groupe, jour J, révélation finale, bilan.
4. **Conformité & lancement (13, 19, 20)** : RGPD (consentement, suppression compte, rétention), sécurité, paramètres, tests de charge, inspiration cadeaux + affiliation.

## Fait (branche `claude/project-thread-jm547f`)
**Données & logique**
- [x] `prisma/schema.prisma` : `Event`, `Participant` (+ `household`, `claimToken`), `Exclusion`, `Assignment`, `WishlistItem`, champs profil sur `User`. Migrations appliquées automatiquement au build Vercel.
- [x] `src/lib/secret-santa/draw.ts` : tirage (backtracking aléatoire, `crypto.randomInt`) : 1 cadeau offert/reçu, pas d'auto-attribution, exclusions bidirectionnelles, foyers, pas la même personne que l'édition précédente. `yarn test` (6 tests OK).
- [x] `service.ts` : `runDraw()` (transaction + verrou anti double tirage, min 3 participants, relâche « année précédente » si impossible), `sendInvitation()`. `mail.ts` : SMTP Gmail via nodemailer (`GMAIL_USER` + `GMAIL_APP_PASSWORD`, ~500 mails/jour), ou `SMTP_URL` pour tout autre fournisseur ; no-op si non configuré. `server.ts` : helpers API.

**API `/api/v2/*`** (toutes authentifiées sauf GET `join/[code]`)
- `events` GET (mes événements) / POST (création wizard) · `events/[id]` GET/PATCH/DELETE · `events/[id]/participants` POST (ajout) / PATCH (`remind`, `exclusion`, foyer) / DELETE · `events/[id]/draw` POST (organisateur) · `events/[id]/me` GET (MON tirage + wishlist du destinataire) / POST (`reveal`, `reserve`, `preferences`) · `join/[code]` GET (aperçu) / POST (rejoindre ou rattacher) · `wishlist`, `wishlist/[id]` · `me` GET/PATCH/DELETE (suppression RGPD).

**PWA & écrans** (pages router uniquement, ~150 kB de JS au premier chargement)
- [x] `public/manifest.webmanifest`, `public/sw.js` (réseau d'abord, jamais de cache sur `/api`, page `offline.html`, handlers push prêts), icônes `public/icons/`, `_document.tsx`.
- [x] Auth : Google + **lien magique e-mail** (SMTP Gmail) + Apple (si `APPLE_ID`/`APPLE_SECRET`, et `NEXT_PUBLIC_APPLE_LOGIN=1` pour afficher le bouton). Page de connexion `/connexion` (aussi page d'erreur NextAuth).
- [x] Écrans : `/` landing marketing (héros velours, étapes, « même l'organisateur ne sait pas », fonctionnalités, catégories cadeaux, FAQ, CTA), `/connexion` (01-02, split velours/formulaire sur ordinateur), `/accueil` (04), `/evenements` (05, filtres), `/evenements/nouveau` (06, 5 étapes + import liste + exclusions), `/evenements/[id]` (gestion, partage lien/QR/WhatsApp, liens perso, relance, tirage), `/evenements/[id]/tirage` (09-10-12 : animation, révélation, wishlist + réservation discrète), `/rejoindre/[code]` (07-08), `/wishlist` (11), `/profil` (03-19-20 : avatar, notifs, déconnexion, suppression compte).
- [x] `next build` OK, `tsc` OK. Règle ESLint `react/no-unescaped-entities` désactivée (apostrophes françaises).

## Direction artistique « Christmas Pop & Soft 3D » (fait)
- Rouge velours = couleur signature (`.velvet`), vert sapin = respiration (`.velvet-green`), grain tissu (`.grain`), verre dépoli pour l'UI (`.glass` sur fond rouge, `.glass-light` sur fond crème) : `src/styles/globals.css`.
- Typo : Bodoni Moda (titres éditoriaux, gros chiffres `J-13`, classe `font-display`) + Manrope (texte), via `next/font` dans `_app.tsx`.
- Tokens Tailwind `santa.*` (`red #b3121f`, `dark`, `cream #f6efe7`, `green`, `pine`, `pink #f4b6c2`, `gold`, `ink`).
- Composants : `Display` (sur-titre + titre Bodoni), `VelvetHero`, boutons `primary/cream/glass/green` dans `ui.tsx` ; paillettes `Sparkles` et visuels de catégories `CATEGORY_ART` dans `Illustrations.tsx`. Les illustrations principales viennent des objets 3D velours dans `public/noel/`.
- Animations : transitions de page (AnimatePresence dans `_app`), onglet actif « pilule » animé, cadeau qui tremble puis s'ouvre, boules qui tombent à la révélation, ruban qui se dessine.
- **Composants React Bits** (`src/components/bits/`, copiés depuis DavidHDev/react-bits variante ts-tailwind, licence MIT + Commons Clause, en-tête de crédit dans chaque fichier ; adaptés : `motion/react` → `framer-motion`, syntaxe Tailwind v4 → v3) : `FlipCard`, `Shuffle`, `TearTicket`, `ClickSpark`, `Aurora`, `AnimatedList`, `Folder`. L’ancienne roulette `OptionWheel` a été supprimée.
  - Landing : étiquette cadeau qui se retourne (FlipCard + Shuffle d'un prénom fictif + ClickSpark), liste animée de participants fictifs, pochette d'envies (Folder).
  - Tirage organisateur (`/evenements/[id]`) : animation plein écran de Noël pendant le calcul côté serveur ; elle ne révèle aucune attribution. Participants en AnimatedList.
  - Révélation (`/evenements/[id]/tirage`) : ticket à ouvrir (TearTicket), étiquette FlipCard enrichie, puis envies détaillées et réservables du destinataire en Folder vert.
  - Wishlist : pochette Folder « Mes envies » avec titre, catégorie et prix ; chaque objet ouvre une fiche avec description, prix, lien, photo et réservation si nécessaire.
  - Accueil : envies du destinataire déjà révélé d’abord, puis les envies personnelles ; chaque objet ouvre la même fiche détaillée.
- `GiftTag.tsx` : `TagPaper` (étiquette papier), `TagString`, `WaxSeal`.
- Règles design suivies (skills `impeccable` de pbakaus et `frontend-design` d'Anthropic) : pas de sur-titres en capitales, pas de « → » dans les boutons, pas de grilles de cartes à icônes identiques, une seule animation orchestrée par écran, démos marquées « Exemple ».
- **Objets velours 3D** (assets de Mathis, 12/12) : `public/noel/*.webp` (16 objets détourés, WebP q94 à résolution native ~300-450 px), composant `Velvet` (`src/components/pwa/Velvet.tsx`, `<Velvet name="cadeau" width={140} />`). Utilisés sur la landing, la connexion, l'accueil, l'invitation, le tirage, les cartes d'événement et les états vides (`<Empty art="sapin" />`). Pour rester nets sur Retina, ne pas dépasser la moitié de la largeur source ; pour de plus grands formats, il faut des sources en 1024-2048 px.

## Reste à faire (ordre conseillé pour Noël)
1. **Tester** le parcours complet sur un vrai téléphone (créer → inviter → rejoindre → tirage → révélation). Côté serveur, Google est vérifié (`/api/auth/providers` OK, `NEXTAUTH_URL` ajoutée en prod le 12/12). Vérifier que l'URI de redirection Google `https://secret-santa-wishlist.vercel.app/api/auth/callback/google` est autorisée dans la console Google.
2. Enregistrer l'acceptation des CGU côté serveur après la 1ʳᵉ connexion (`PATCH /api/v2/me { acceptTerms: true }`) + pages CGU / confidentialité.
3. Rappels automatiques (cron Vercel) : date limite d'inscription, J-7 et J-1 de l'échange.
4. Supprimer les variables Vercel devenues inutiles (`STRIPE_*`, `SENDGRID_*`, `NEXT_PUBLIC_STRIPE_*`, `NEXT_PUBLIC_CLOUDFLARE_*`, `SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL`).
5. Étape 3 : notifications push (web-push + abonnement), messagerie anonyme (écran 14), espace groupe (15), jour J (16), révélation finale (17), bilan + « nouvelle édition » qui pré-remplit `previousEditionId` (18).
6. Étape 4 : inspiration cadeaux + liens d'affiliation (13), FAQ, politique de rétention, rate limiting sur `/api/v2/join`, tests de charge.

## Parcours simplifié (12/12)
- Création en 3 étapes (`/evenements/nouveau`) : l'organisateur est déjà dans la liste (bouton « Je ne joue pas »), alerte « C'est toi ? » s'il tape son prénom, e-mail facultatif, foyers retirés du formulaire (les exclusions suffisent), vérification en direct que les exclusions laissent un tirage possible.
- Page du groupe : guide « Où on en est » (une étape courante à la fois), carte « Je participe aussi » / « C'est moi » si l'organisateur n'est pas relié au tirage, carte « Règles du tirage » (foyers et exclusions visibles, retirables, ajout d'exclusion).
- Tirage impossible : `diagnose()` dans `draw.ts` explique pourquoi (ex. foyer > moitié du groupe) ; `GET /api/v2/events/[id]/draw` renvoie le diagnostic ; `POST` accepte `{ relax: true }` pour ignorer les foyers puis les exclusions si besoin. `draw.ts` utilise Web Crypto (fonctionne côté navigateur et serveur).
- En-tête collant de l'app : fond crème flouté + ombre au scroll (ne passe plus sur le texte).

## Wishlist en langage naturel (23/12)
- Carte « Écris tes envies comme tu les dirais » sur `/wishlist` (`src/components/pwa/QuickWishes.tsx`) : la phrase devient des idées relues et modifiables (titre, catégorie, précision) avant ajout.
- Découpage gratuit et local : `src/lib/secret-santa/wishParser.ts` (virgules, « et », puces, prix, « de la marque X », catégorie par mots-clés), testé.
- Option « Affiner avec l'IA » si WebGPU est présent : `wishAI.ts` charge WebLLM (`@mlc-ai/web-llm`, modèle `Qwen2.5-0.5B-Instruct-q4f16_1-MLC`) à la demande, sortie JSON contrainte par schéma ; en cas d'échec on garde le découpage. Non testé sur GPU réel (pas de GPU en CI).
- Correctif : le `Select` (Mantine NativeSelect) masquait sa valeur à cause du padding ; hauteur fixée.

## Points d'attention connus
- Supprimer un compte supprime aussi les événements qu'il organise (cascade) ; à revoir si on veut transférer l'organisation.
- Après le tirage, un participant ne peut plus être retiré (procédure de remplacement à concevoir).
- Pas encore de tests d'API/E2E (seul l'algorithme est testé).

## Règles de confidentialité à respecter partout
- Un participant ne voit que **sa** propre attribution (`Assignment.giverId = moi`). L'organisateur **ne voit pas** les tirages.
- Le propriétaire d'une wishlist ne doit jamais voir `reservedById`.
- Les e-mails ne contiennent jamais le nom tiré.
- Participants ajoutés à la main sans compte : ils rattachent leur compte via un lien personnel `/rejoindre/<inviteCode>?p=<claimToken>` (ou e-mail identique). Sans ça, on ne peut pas « réclamer » un nom (sinon on verrait son tirage).

## Base de données
- L'ancien projet Supabase (2024) n'existe plus. Nouveau projet Supabase **`secret-santa`** (ref `sunxjteeqfgoacvfppxe`, eu-west-3, org Vercel de Mathis), créé le 12/12/2026.
- Connexion Prisma via le **session pooler** avec un rôle dédié `prisma` (recommandation Supabase), stockée dans `SUPABASE_URL` sur Vercel (toutes cibles). Hôte : `aws-0-eu-west-3.pooler.supabase.com:5432`, user `prisma.sunxjteeqfgoacvfppxe`.
- Migrations appliquées (11) au build Vercel le 12/12. RLS activé sans policy sur toutes les tables `public` (accès uniquement serveur via le rôle `prisma`, qui a `bypassrls`). Pense à activer RLS sur toute nouvelle table.
- Les migrations sont appliquées au build (`prisma migrate deploy` dans `yarn build`) : attention, les previews de PR migrent aussi cette base (une seule base pour tout).

## Variables d'environnement
`SUPABASE_URL` (Postgres), `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID/SECRET`, `GMAIL_USER`, `GMAIL_APP_PASSWORD` (mot de passe d'application Google, production uniquement pour l'instant), `NEXT_PUBLIC_APP_URL`. Optionnel : `MAIL_FROM_NAME`, `SMTP_URL`. Optionnel : `APPLE_ID`, `APPLE_SECRET` (connexion Apple activée seulement si présents).

## Avancement
- 2026-12-12 : étapes 1 et 2 (MVP) codées, base Supabase migrée, build Vercel vert. Landing `/` + page `/connexion` refaites, ancienne app supprimée, e-mails passés sur SMTP Gmail. PR #1 fusionnée sur main et déployée en prod. Ensuite : composants React Bits (landing, tirage, révélation, wishlist). Suivant : test sur téléphone (point 1).
