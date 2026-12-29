# Secret Santa PWA — état d'avancement et direction

Document de passation pour continuer le développement (humain, Claude ou Codex).
Spécification fonctionnelle : 20 écrans (Bienvenue → Paramètres) définis par Mathis.

## Décisions prises
- **Objectif** : MVP utilisable pour **Noël 2026** (échange le 25/12). Tout ce qui n'est pas indispensable passe après.
- **Stack conservé** : Next.js 16 (Pages Router), Prisma + PostgreSQL (Neon), NextAuth, Tailwind, framer-motion. E-mails via **SMTP Gmail** (nodemailer, gratuit, sans nom de domaine).
- **App gratuite**. Plus de paywall Stripe dans la nouvelle app. Modèle économique futur : **affiliation** (écran 13 « Inspiration cadeaux »).
- **Ancienne app supprimée** (12/12) : pages `/dashboard`, `/group`, `/admin`, API legacy, Stripe, three.js, SendGrid, app router `src/app`, modèles `Gift`/`Recipient`/`SecretSantaGroup`/`AppManager` et champs Stripe de `User` (migration `20261212150000_remove_legacy`). Il ne reste que la PWA.
- **Interface en français**, mobile d'abord, navigation en 4 onglets : Accueil (`/accueil`), Groupes (`/evenements`), Envies (`/wishlist`), Profil (`/profil`).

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
- [x] `public/manifest.webmanifest`, `public/sw.js` (réseau d'abord, jamais de cache sur `/api`, page `offline.html`, handlers push prêts), icônes `public/icons/` et `favicon.*` (dessinées par `node scripts/icons.mjs`, ne pas les retoucher à la main ; renommer les fichiers à chaque nouveau dessin, sinon les téléphones gardent l'ancien), `_document.tsx`.
- [x] Auth : Google + **lien magique e-mail** (SMTP Gmail) + Apple (si `APPLE_ID`/`APPLE_SECRET`, et `NEXT_PUBLIC_APPLE_LOGIN=1` pour afficher le bouton). Page de connexion `/connexion` (aussi page d'erreur NextAuth).
- [x] Écrans : `/` landing marketing (héros velours, étapes, « même l'organisateur ne sait pas », fonctionnalités, catégories cadeaux, FAQ, CTA), `/connexion` (01-02, split velours/formulaire sur ordinateur), `/accueil` (04), `/evenements` (05, filtres), `/evenements/nouveau` (06, 5 étapes + import liste + exclusions), `/evenements/[id]` (gestion, partage lien/QR/WhatsApp, liens perso, relance, tirage), `/evenements/[id]/tirage` (09-10-12 : animation, révélation, wishlist + réservation discrète), `/rejoindre/[code]` (07-08), `/wishlist` (11), `/profil` (03-19-20 : avatar, notifs, déconnexion, suppression compte).
- [x] `next build` OK, `tsc` OK. Règle ESLint `react/no-unescaped-entities` désactivée (apostrophes françaises).

## Direction artistique « Papier cadeau » (23/12)
- Idée centrale : chaque groupe est un paquet, avec son papier. Le papier est choisi à la création, stocké dans `Event.imageUrl` (`paper:<id>`), sinon déduit de l'id. Il colore l'écran du groupe, l'invitation et le tirage. Définitions : `src/lib/secret-santa/papers.ts`.
- `Gift3D.tsx` : paquet 3D (s'ouvre, tremble, tourne au doigt). `Scraps` : chutes de papier à l'ouverture.
  - `lib/secret-santa/giftRenderer.ts` : petit moteur WebGL sans dépendance (boîte, couvercle, nœud en velours). Un seul contexte partagé, copié dans chaque `<canvas>`. Sans WebGL, l'image `cadeau.webp` s'affiche.
  - `useGiftMotion.ts` : arrivée, inertie, balancement, souplesse du nœud. La boucle s'arrête hors écran, image fixe si l'appareil demande moins d'animations.
- Tirage (23/12) : deux scènes, chacune avec une seule boucle d'animation.
  - `useUnwrap.ts` + `Unwrap.tsx` : ouverture du paquet. On tire sur le ruban (glisser, toucher ou bouton), le nœud se défait, le rideau rond se ferme, roulement, le couvercle s'envole et le prénom sort lettre par lettre. L'explosion attend la réponse de l'API ; si elle échoue, le paquet se referme.
  - `DrawCelebration.tsx` : tirage de l'organisateur. Les prénoms dansent, plongent, on mélange, puis un petit paquet par personne (12 au plus, le reste est compté). Son paquet grandit jusqu'à `restingPlace()`, la place exacte du paquet sur l'écran suivant : si la hauteur du texte de `Unwrap` change, changer aussi `COPY`.
  - `lib/secret-santa/stage.ts` : papiers (`PaperStorm`), rideau (`iris`), lettres (`leapLetters`), vibrations (Android seulement). `giftRenderer.paint()` dessine plusieurs paquets et un ruban dans un même canvas.
  - Son (23/12, refait le 29/12 : la première version, fabriquée par synthèse, sonnait « trop robotique » pour Mathis) : de vrais enregistrements CC0 de freesound.org (ruban, papier, tambour, cymbale, harpe, violon pincé), assemblés par `scripts/sons.py` dans `public/sons/paquet-1.mp3`, 320 Ko, téléchargé à l'ouverture d'une scène. Ne pas revenir à des sons de synthèse. `sounds.ts` les joue ; chaque son prend son heure de départ, donc `soundKit(ctx, sortie, await loadSounds(ctx))` marche aussi dans un `OfflineAudioContext`. `audio.ts` : un seul contexte, réveillé au premier geste (`_app`), en pause hors des deux scènes ou si l'app passe derrière. `play()` ne fait rien si le son est coupé. `SoundToggle` : réglage gardé sur l'appareil. La montée de harpe est toujours la même : ne pas jouer une note par lettre, la longueur du prénom s'entendrait. Sur iPhone, le mode silencieux coupe ces sons, c'est voulu.
  - Animations réduites : pas de rideau, de papiers ni de secousse, le prénom s'affiche directement.
- `pageTransitions.ts` : fondu entre les pages (View Transitions). Il enveloppe `router.change` de Next, à vérifier après une mise à jour de Next. L'ancienne page reste affichée jusqu'aux données de la suivante ; `useApi` garde les réponses en mémoire, vidées à chaque écriture.
- `Spinner.tsx` : chargement plein écran avec le paquet 3D.
- `Seo.tsx` : aperçu des liens partagés. Défaut dans `_app`, image du site dans `public/og/site.jpg`. `api/og/[code]` compose l'image d'une invitation (nom du groupe, hôte, date) sur `public/og/<papier>.jpg`. L'adresse d'un groupe (`/evenements/[id]`) a le même aperçu : `next.config.mjs` envoie les robots des messageries vers `partage/[id]`, l'écran des membres reste statique.
- `api/v2/entree` : retour de Google ou du lien e-mail. Enregistre l'accord et redirige aussitôt, sans repasser par `/connexion`.
- `vercel.json` : pas de prévisualisation pour les branches `claude/*`, pour garder le quota gratuit (100 déploiements par jour, tous projets confondus) à la production.
- `motion.tsx` : `Rising` (titres mot à mot), `Stagger` (blocs en cascade), `useSeen`. Styles dans la partie « Mouvement » de `globals.css`. `Toy` (Velvet.tsx) anime les objets en velours.
- Aplats francs, pas de verre dépoli ni de dégradé décoratif. Boutons « cousus » (`.stitch`), bords crantés (`.pinked`). Typo : Caprasimo (titres) + Figtree (texte). Tokens Tailwind `santa.*`.
- UI dans `ui.tsx`, sans Mantine : `Btn`, `Field`, `Input`, `Select`, `Toggle`, `Sheet` (dialog natif), `Confirm`, `useApi` (garde l'écran pendant un rechargement, signale les erreurs).
- Animations : une seule scène forte par écran ; `prefers-reduced-motion` respecté.
- React Bits : `ClickSpark` reste utilisé (page d'accueil publique) ; les autres composants ont laissé la place au paquet 3D.
- Fiches produit (`/wishlist` et accueil) : chaque envie est cherchée toute seule 1,1 s après la dernière frappe (`useHunts.ts`, TanStack Query : dédoublonnage, annulation, deux recherches à la fois). D'abord des **pistes** (`/api/v2/ideas`, `ideas.ts`) : une seule recherche web, 2 à 4 s, quelques produits nommés, fautes de frappe comprises (« gerpc » → GEPRC). Les 3 plus probables sont montrées en grand avec leur photo (`Ideas.tsx`) : la réponse est en flux, les noms d'abord, puis une ligne par photo (`addPhotos` : photo déclarée par la page, sinon une autre annonce du même produit, 1 à 4 s, 9 s au plus, emoji du rayon à défaut). Une taille demandée (« 5pouces », « 1to ») écarte les produits d'une autre taille. La photo touchée reste celle de la fiche. La recherche complète ne part que sur le produit choisi, ou directement si la demande est déjà précise, contient un lien ou n'a aucune piste. Le prix d'une piste (« ≈ ») vient de l'extrait, il n'est pas vérifié. La chip montre alors photo, prix et boutiques ; la toucher ouvre `ProductSheet.tsx`, à valider avant l'ajout. Une demande vague propose plusieurs modèles.
  - Pas d'écran d'attente : dès qu'une piste est choisie, la fiche s'affiche avec son nom et son prix « ≈ ». `/api/v2/products` répond en flux (NDJSON, une fiche par ligne) : chaque boutique est lue à part, celle de la piste en premier (première boutique en 2 à 5 s, tout en 10 s environ). L'envie peut être ajoutée avant la fin, les boutiques suivantes la rejoignent (`complete` dans `useHunts.ts`). Mathis veut une attente **douce** et qui ne se sent pas : ni secousse, ni textes pressants.
  - Champ libre de la fenêtre (`TweakBar.tsx`, `refine.ts`) : la personne écrit ses précisions (« elrs, dji o4 pro, moins de 600 € », « pas DJI », « moins cher »), elles s'ajoutent à la recherche de départ et s'enlèvent d'une touche ; ou elle cherche un autre produit à la place. Compris par des règles, sans IA. Mathis ne veut **pas** d'options ni de raccourcis tout faits. Une précision absente du nom du produit est ajoutée à la description (« À prendre avec : … ») pour le Secret Santa.
  - `productSearch.ts` : recherche web puis lecture des pages par IA avec **Keenable**, sans compte ni carte (Mathis a refusé Exa et Vercel AI Gateway). Limite par adresse IP ; si elle gêne, ajouter une clé gratuite dans `KEENABLE_API_KEY` suffit.
  - `products.ts` (testé) : un prix n'est affiché que s'il est écrit sur la page de la boutique ; boutiques françaises d'abord ; codes d'affiliation des autres retirés.
  - `ProductSearch` : cache partagé entre tous (clé `searchKey`), frais 2 jours, puis en secours jusqu'à 14 jours si Keenable ne répond plus. 40 recherches complètes et 120 de pistes hors cache par jour et par personne, résultats vides compris. Les pistes sont dans la même table, clé préfixée `idees:2:` (changer le numéro si le classement change), fraîches 7 jours (`searchCache.ts`). `WishlistItem.offers` : boutiques montrées aussi au Secret Santa.
  - Photos : `PhotoPicker.tsx` (photos trouvées, la sienne, lien ou collage), ouvert en touchant la photo dans la fiche, la liste ou « Modifier ». Une photo importée est réduite sur l'appareil (200 Ko max, `photo.ts`) et gardée dans Neon (`WishPhoto`), servie par `/api/v2/wishlist/[id]/photo` à son propriétaire et à son Secret Santa seulement. `WishlistItem.photos` garde les photos trouvées.
- Idées cadeaux (`GiftIdeas.tsx`, page du tirage) : quand la liste de la personne tirée est vide. Le catalogue est écrit à la main (`giftIdeas.ts`, testé) : affichage immédiat, sans IA ni réseau. Tri selon le budget du groupe, ce que la personne a écrit (goûts, mais aussi « je n'aime pas », « allergique à »), ce que tape le Secret Santa, et la date : à 3 jours ou moins, d'abord ce qui se trouve sans livraison (`fast`). Les fourchettes de prix sont des ordres de grandeur. Toucher une idée lance la recherche de pistes habituelle (`/api/v2/ideas`), dont le cache est partagé : les mêmes idées reviennent, donc peu d'appels.
- Affiliation (`shops.ts`, testé) : les boutons « Voir sur … » ouvrent la recherche de la boutique (Fnac, Decathlon et Nature & Découvertes vérifiées le 23/12 ; Amazon et Etsy à toucher une fois en vrai ; Cultura écartée, adresse invérifiable). Rien n'est rémunéré tant que ces variables Vercel sont absentes (redéployer après les avoir ajoutées) :
  - `NEXT_PUBLIC_AMAZON_TAG` : identifiant Partenaires Amazon (`monsite-21`), ajouté dans le lien.
  - `NEXT_PUBLIC_AWIN_ID` et `NEXT_PUBLIC_AWIN_SHOPS` (`fnac.com:1234,natureetdecouvertes.com:5678`) : éditeur Awin et numéros des marchands qui ont accepté l'app.
  - Actif depuis le 23/12 : identifiant Amazon `secretsantawi-21`. La mention obligatoire s'affiche seule à côté des liens rémunérés (`PaidNote`) et la phrase d'Amazon en bas de toutes les pages (`AmazonNote` : accueil, connexion, `AppShell`, confidentialité), sauf la création de groupe et les pages d'erreur. Elle est imposée mot pour mot et testée : ne pas la reformuler. Ne pas masquer un lien Amazon derrière une redirection, ni afficher un prix Amazon à côté d'un lien rémunéré (règles du programme).
  - Les produits « Repérés sur le web » viennent de Keenable et ne sont volontairement **pas** affiliés : ses conditions parlent d'usage interne et soumettent la publicité à son accord. Même prudence avant d'affilier `WishlistItem.offers`.
- Question anonyme (écran 14, `Questions.tsx`, `questions.ts`, `api/v2/events/[id]/questions`) : depuis l'écran du tirage, le Secret Santa écrit à la personne tirée ; elle répond (ou passe) sur la page du groupe. Règles à garder :
  - l'API ne renvoie jamais `askerId` ni la date à la personne interrogée ; l'e-mail à celui qui a demandé ne contient ni la réponse ni le prénom tiré ;
  - tout passe par l'attribution actuelle : si elle change, l'ancien Secret Santa ne lit plus rien et sa question sans réponse disparaît ;
  - 3 questions sans réponse à la fois, 20 par groupe ; l'app prévient si la question contient le prénom de celui qui la pose.
- Adresse postale (23/12, `PostalAddress.tsx`, `address.ts` testé, `postal.ts`) : dans un échange à distance (`Event.isRemote`, réglable aussi dans « Modifier le groupe »), chacun donne son adresse sur la page du groupe, son Secret Santa la lit sur l'écran du tirage. Règles à garder :
  - `Participant.postalAddress` ne sort que de `events/[id]` (la sienne) et `events/[id]/me` (la sienne et celle de la personne tirée). L'organisateur ne reçoit que `addressMissing`. Jamais dans un e-mail, une notification ou un journal ;
  - tout passe par l'attribution actuelle, comme les questions anonymes ;
  - effacée au départ du groupe, à la suppression du compte, et 30 jours après l'échange par `/api/cron/rappels` ;
  - le Secret Santa est prévenu quand l'adresse arrive ou change (notification, sinon e-mail). Un rappel `adresse` part dès 21 jours avant l'échange si elle manque.
- Liste partagée (23/12, `/liste/[code]`, `ShareList.tsx`, `sharedList.ts`, `api/v2/liste`) : depuis « Envies », un lien (`User.listCode`) montre sa liste sans compte, pour la famille ou un anniversaire. L'arrêter efface le code et les réservations des proches. Règles à garder :
  - la page ne contient que le prénom (surnom, sinon premier mot du nom), les envies et un papier ; jamais l'e-mail ni une réservation ;
  - un proche réserve sans compte : son appareil garde un code, la base son empreinte (`WishlistItem.takenKey`). Les réservations ne s'affichent qu'à la demande, car le propriétaire ouvre souvent son lien sans être connecté ; connecté, l'API les lui refuse ;
  - la réservation du Secret Santa (`reservedById`) n'est jamais révélée ici. Si un proche prend la même envie, c'est le Secret Santa qui est prévenu sur sa page (`alsoTaken`) ;
  - cadeau à plusieurs (`giftGroup.ts` testé, `GiftGroup.tsx`, table `GiftShare`) : chacun écrit son prénom et sa part, l'app n'encaisse rien. `takenKey` désigne alors la personne qui achète ; si elle part, l'achat passe à la plus ancienne. Mêmes règles de secret que `takenKey` pour `groupGoal` et `GiftShare`, et `key` ne sort jamais de l'API. `?groupe=<envie>` est le lien d'invitation : la page ne confirme rien avant qu'on touche « Voir qui participe ». À l'écran, on dit « cadeau commun », jamais « groupe », qui désigne déjà un groupe de Secret Santa. Supprimer l'envie supprime le groupe, sans prévenir personne (les proches n'ont pas de compte) ;
  - les liens « Chercher sur » passent par `shopLinks()`, donc affiliés dès que les codes existent. `offers` et `url`, qui peuvent venir de Keenable, ne le sont pas.
- Envies en langage naturel : `wishes.ts` (tri local, testé) et, en option, `wishAI.ts` (WebLLM sur l'appareil si WebGPU ; non testé sur un vrai GPU).

## Reste à faire (ordre conseillé pour Noël)
1. **Tester** le parcours complet sur un vrai téléphone (créer → inviter → rejoindre → tirage → révélation). Côté serveur, Google est vérifié (`/api/auth/providers` OK, `NEXTAUTH_URL` ajoutée en prod le 12/12). Vérifier que l'URI de redirection Google `https://secret-santa-wishlist.vercel.app/api/auth/callback/google` est autorisée dans la console Google.
2. Relire la page `/confidentialite` (courte et factuelle, pas validée par un juriste).
3. ~~Rappels automatiques~~ : fait, voir « Rappels automatiques ». Rien n'est envoyé si le tirage n'a pas été lancé à 2 jours de l'échange.
4. Supprimer les variables Vercel devenues inutiles (`STRIPE_*`, `SENDGRID_*`, `NEXT_PUBLIC_STRIPE_*`, `NEXT_PUBLIC_CLOUDFLARE_*`, `SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL`).
5. Étape 3 : espace groupe (15). Les messages au groupe ne sont gardés nulle part dans l'app, seulement dans l'e-mail.
6. Étape 4 : ouvrir les comptes d'affiliation (13, voir « Affiliation »), FAQ, politique de rétention, rate limiting sur `/api/v2/join`, tests de charge.

## Rappels automatiques (23/12)
- Chaque jour vers 10 h puis 10 h 30 (heure de Paris), Vercel appelle `/api/cron/rappels` (`schedules` dans `vercel.json`, gratuit). Relance à la main : Vercel > Observability > Schedules > « Run Schedule ».
- Quatre rappels, chacun une seule fois : paquet toujours fermé (dès le lendemain du tirage), liste d'envies vide (dans les 14 derniers jours, une fois pour tous les groupes), adresse manquante (échange à distance, dans les 21 derniers jours), échange dans 2 jours ou moins. Plusieurs rappels d'un même groupe tiennent dans un seul message. Règles et textes : `reminders.ts` (testé) ; envoi : `sendReminders.ts`.
- Table `Reminder` : le rappel est réservé avant l'envoi, donc pas de doublon si Vercel appelle deux fois ; il est rendu si rien n'est parti. La clé contient le tirage ou la date : un nouveau tirage ou une date changée redonne droit au rappel.
- Notification si un appareil est abonné, sinon e-mail (100 par passage au plus, pour laisser du quota Gmail aux connexions). Un passage s'arrête de lui-même avant les 60 s de l'offre gratuite ; le second prend la suite.
- `push.ts` : Web Push sans service tiers. Clés VAPID dérivées de `NEXTAUTH_SECRET`. Sur iPhone, il faut d'abord ajouter l'app à l'écran d'accueil. Activation : carte sur l'accueil et réglage du profil (`usePush.ts`, `Reminders.tsx`), propre à chaque appareil, coupée à la déconnexion.

## Notifications immédiates (23/12)
- `notify.ts` : tout envoi à une personne ou à un groupe passe par `notify` / `notifyGroup` (tirage, message au groupe, question et réponse anonymes, paquet refait, départ, date ou lieu changés, secret levé, merci). Notification si un appareil est abonné, sinon e-mail. Exceptions : `alwaysMail` (message au groupe, l'e-mail est le seul à le contenir en entier) et `skipPush` (la personne qui vient d'agir).
- Texte des notifications : il s'affiche sur l'écran verrouillé, donc jamais le prénom tiré ni une réponse.
- `mail.ts` : quatre connexions Gmail au plus, réutilisées puis fermées quand tout est parti ; un refus passager est retenté deux fois. Le tirage et la création d'un groupe rendent `missed`, les prénoms que rien n'a pu joindre, affichés à l'organisateur.
- Seuls l'invitation, le lien de connexion et les rappels (qui comptent leurs e-mails) appellent `sendMail` directement.

## Parcours simplifié (12/12)
- Création en 3 étapes (`/evenements/nouveau`) : l'organisateur est déjà dans la liste (bouton « Je ne joue pas »), alerte « C'est toi ? » s'il tape son prénom, e-mail facultatif, foyers retirés du formulaire (les exclusions suffisent), vérification en direct que les exclusions laissent un tirage possible.
- Page du groupe : guide « Où on en est » (une étape courante à la fois), carte « Je participe aussi » / « C'est moi » si l'organisateur n'est pas relié au tirage, carte « Règles du tirage » (foyers et exclusions visibles, retirables, ajout d'exclusion).
- Tirage impossible : `diagnose()` dans `draw.ts` explique pourquoi (ex. foyer > moitié du groupe) ; `GET /api/v2/events/[id]/draw` renvoie le diagnostic ; `POST` accepte `{ relax: true }` pour ignorer les foyers puis les exclusions si besoin. `draw.ts` utilise Web Crypto (fonctionne côté navigateur et serveur).
- En-tête collant de l'app : fond crème flouté + ombre au scroll (ne passe plus sur le texte).

## Désistement et jour J (23/12)
- `withdraw.ts` : tout départ passe par là (quitter, retirer, remplacer, refuser l'invitation par son lien personnel, supprimer son compte), avant ou après le tirage. L'événement est verrouillé en base pendant l'opération. `repair.ts` (testé) referme la chaîne : une personne change de destinataire, deux au plus, de préférence avec un paquet pas encore ouvert. Une remplaçante prend exactement la place. L'organisateur sait combien de paquets ont changé, jamais lesquels.
- Une attribution refaite est une nouvelle ligne `Assignment` (`revealedAt` vide). Tout ce qui s'y rattache disparaît avec l'ancienne.
- Un départ laisse le participant en `DECLINED` ; `loadEventFor` ne lui donne plus accès au groupe.
- Après le tirage, date, lieu, nom et papier restent modifiables (e-mail au groupe si date ou lieu changent), pas le budget.
- `unveil.ts` : statut `DONE` = secret levé, par l'organisateur dès le jour de l'échange, ou tout seul 48 h après. `/evenements/[id]/jour-j` : pari, ouverture (scène `Unwrap`), merci et photo (`GiftPhoto`), puis `Ribbon` (qui a gâté qui). Les souvenirs ne sont envoyés qu'après avoir ouvert le sien.

## « Mon cadeau est prêt » (23/12)
- `Assignment.readyAt`, écrit par la personne qui offre (`POST /api/v2/events/[id]/me`, action `ready`), réversible jusqu'à la levée du secret. Il faut avoir ouvert son paquet. Bouton sur la page du groupe et sous le tirage (`GiftReady.tsx`).
- L'organisateur ne reçoit que deux nombres (`gifts: { ready, total }`). Ne jamais y ajouter de nom, de date ni de notification à chaque cadeau prêt : l'heure suffirait à deviner qui. Les autres participants ne reçoivent rien.
- Un paquet refait après un désistement repart à « pas prêt », puisque la ligne `Assignment` est neuve.

## Jouer sans compte (23/12)
- `guest.ts` : le lien personnel crée un `User` invité (`guest`, sans e-mail) et une vraie session NextAuth. Envies, questions, notifications et jour J marchent donc sans cas particulier.
- Un invité = une seule place : le lien d'un groupe ne doit jamais ouvrir un autre groupe. Il ne crée pas de groupe et ne rejoint pas par le lien commun.
- `claimToken` reste rempli tant que la personne joue sans compte (`userId` l'est aussi) : le lien rouvre la place sur un autre appareil. Les liens des e-mails passent par `memberPath()` (`service.ts`), avec `vers=` pour l'écran d'arrivée. Ne pas se fier à `userId` pour savoir si quelqu'un a un compte.
- « Créer mon compte » : connexion, puis retour sur le lien avec `compte=1`. `mergeGuest` transfère place, envies et appareils, l'invité et l'ancien lien disparaissent.
- L'invité est effacé avec sa place (départ) ou avec le groupe (`deleteGuestsOf`).
- Le lien commun du groupe demande toujours un compte.

## Toute l'année (23/12)
- `Event.occasion` (Noël, anniversaire, départ, collègues, autre fête) donne l'ambiance du groupe : `noel` (inchangée) ou `fete` (cobalt, abricot, canard, soleil). Tout part de `occasions.ts` (testé) : libellés, exemples, papier proposé, mots, saison.
- Couleurs : variables `--s-*` de `globals.css`, choisies par `data-mood` sur `<html>`. Les classes `santa-*` suivent toutes seules : hors Noël, `santa-red` est cobalt et `santa-green` canard. Ne plus écrire de couleur en dur, sauf dans `papers.ts`.
- `papers.ts` : six papiers par ambiance ; ceux de `fete` ont leur propre ruban (`ribbon`, lu par le moteur 3D). Un nouveau papier demande aussi son image `public/og/<papier>.jpg`.
- `mood.tsx` : un écran de groupe pose son ambiance (`<AppShell mood>`), les pages sans groupe gardent celle en place. Sans rien, c'est la saison : Noël du 15 novembre au 25 décembre. La page `/` est refaite au plus une fois par heure (`getStaticProps`), elle change donc seule, sans déploiement.
- Hors Noël, la personne qui offre s'appelle « ami secret » (`WORDS`) ; « Secret Santa » reste le nom de l'app. Les objets en velours laissent la place à des paquets (`Toy`), la neige à des confettis.
- `DayField.tsx` remplace `<input type="date">` : passer de décembre à janvier y gardait l'année en cours, donc une date passée, refusée.

## Mettre dans mon agenda (23/12)
- `AddToCalendar.tsx`, `calendar.ts` (testé) : un choix par agenda, car aucun format ne s'ouvre partout. Google, Outlook, Microsoft 365 et Yahoo ont leur page déjà remplie ; Apple et les autres passent par un fichier `.ics`.
- `/api/agenda/<inviteCode>.ics` sert ce fichier sans session : l'iPhone n'ouvre pas un fichier fabriqué dans la page. N'y mettre que ce que montre déjà l'aperçu public de l'invitation, jamais un tirage ni une adresse postale.
- L'événement est une copie : si la date du groupe change, il faut l'ajouter de nouveau.

## Anniversaires des proches (23/12)
- `/anniversaires` : un carnet privé (table `Birthday`), accessible depuis l'accueil. Un proche n'a pas besoin de compte. Règles et textes : `birthdays.ts` (testé) ; envoi : `sendBirthdays.ts`.
- Trois rappels : 14 jours avant, 3 jours avant, le jour même. Ils partent avec les rappels quotidiens (`/api/cron/rappels`), après ceux des échanges et dans ce qui reste des 100 e-mails du passage. Plusieurs proches le même jour tiennent dans un seul message. « J'ai déjà son cadeau » (`readyFor`) coupe ceux d'avant le jour même, pour cette année seulement.
- Pas de doublon : `lastReminder` est réservé avant l'envoi, et rendu si rien n'est parti. Une date notée à moins de 14 jours ne déclenche pas de rappel dans la foulée.
- Le rappel ouvre la liste partagée du proche (`/liste/[code]`, liens affiliés) si elle existe et n'est pas vide, sinon `/anniversaires/[id]` : idées de cadeaux, et de quoi lui demander sa liste. Aucun lien de boutique dans un e-mail ni une notification.
- `Birthday.listCode` garde le code de la liste, pas l'identifiant de la personne : si elle arrête le partage, le lien meurt aussi dans les carnets, et un nouveau lien n'y apparaît pas tout seul.
- `User.listBirthday` (jour et mois, jamais l'année) : la personne l'ajoute elle-même à sa liste partagée, d'où ses proches se le font rappeler d'une touche (`?liste=<code>`). Effacé avec le lien. Ne pas montrer ailleurs une date venue d'un carnet, ni dire à un proche qu'on l'a noté.
- Né un 29 février : fêté le 28 les autres années.
- Un invité sans compte n'a pas de carnet : il serait effacé avec son groupe.

## Partager son déballage en vidéo (23/12)
- Bouton « Créer une vidéo » une fois le paquet ouvert (tirage et jour J) : `ShareStory.tsx`. La vidéo (story verticale, 1080 × 1920, 8,4 s, MP4 H.264, bruitages de `sounds.ts` en AAC, avec `@mediabunny/aac-encoder` chargé seulement si l'appareil ne sait pas l'encoder) est fabriquée sur l'appareil par `story.ts` : dessin image par image dans un canvas, puis WebCodecs et `mediabunny` (gratuit, chargé seulement à ce moment). Rien ne passe par le serveur.
- Règle à garder : `story.ts` ne reçoit jamais le prénom tiré, ni le nom du groupe. À la place du prénom, la vidéo écrit « Chut ! ».
- `story.ts` rejoue la scène de `useUnwrap.ts` à partir du temps, sans la partager : si l'ouverture change beaucoup d'allure, la vidéo est à revoir aussi. Textes entre 90 et 530 sur 640 de haut, le reste est couvert par les applis de story.
- On partage le fichier seul, sans texte ni lien joint, pour rester compatible avec les stories ; l'adresse est écrite dans la vidéo et le bouton « Lien de l'app » la copie, pour l'autocollant de lien des stories. Textes relus pour quelqu'un qui ne connaît pas l'app : à garder clairs sans contexte.
- Le bouton n'apparaît pas si l'appareil n'encode pas le H.264 (WebCodecs) ou n'a pas WebGL.

## Aperçu de sa page (29/12)
- `/wishlist/apercu`, ouvert depuis « Tes envies » : la personne voit sa page comme son Secret Santa la voit (mot, adresse, envies ou idées de cadeaux, budget du groupe). `ReceiverPage.tsx` est partagé avec le tirage : modifier la page du tirage modifie l'aperçu.
- Seulement ses propres données (`/events`, `/events/[id]`, `/wishlist`, `/me`), jamais `Assignment`. Réservations, « cadeau prêt » et questions sont montrés dans un état neutre écrit en dur, et la page le dit : ne jamais y brancher le vrai état.

## Points d'attention connus
- Supprimer un compte supprime aussi les événements qu'il organise (cascade) ; à revoir si on veut transférer l'organisation.
- Pas encore de tests d'API/E2E (seul l'algorithme est testé).

## Règles de confidentialité à respecter partout
- Un participant ne voit que **sa** propre attribution (`Assignment.giverId = moi`). L'organisateur **ne voit pas** les tirages.
- Le propriétaire d'une wishlist ne doit jamais voir `reservedById`, `takenKey`, `groupGoal` ni `GiftShare`.
- Les e-mails ne contiennent jamais le nom tiré.
- Participants ajoutés à la main : leur lien personnel `/rejoindre/<inviteCode>?p=<claimToken>` ouvre leur place, sans compte ou avec. Sans ce lien (ou un e-mail identique vérifié), on ne peut pas « réclamer » un nom. Qui a le lien peut ouvrir le paquet : l'organisateur l'a forcément, l'écran le lui rappelle.

## Base de données
- Depuis le 23/12 : **Neon** `neon-secret-santa` (gratuit, Francfort), reliée au projet Vercel par l'intégration Marketplace. Elle fournit `DATABASE_URL` (pooler, utilisée par l'app) et `DATABASE_URL_UNPOOLED` (migrations). Neon se met en veille puis se réveille seule.
- Pourquoi : l'ancien projet Supabase `secret-santa` (ref `sunxjteeqfgoacvfppxe`) a été mis en pause pour inactivité, et la limite de 2 projets gratuits actifs empêchait de le relancer. Toutes les pages connectées renvoyaient une erreur 500. Les anciens groupes et comptes y sont encore, en pause.
- Les fonctions Vercel tournent à Francfort (`vercel.json`), à côté de la base.
- `prisma migrate deploy` tourne au build : les previews migrent aussi cette base (une seule base pour tout).

## Variables d'environnement
`DATABASE_URL` et `DATABASE_URL_UNPOOLED` (Neon), `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID/SECRET`, `GMAIL_USER`, `GMAIL_APP_PASSWORD` (mot de passe d'application Google, production uniquement pour l'instant), `NEXT_PUBLIC_APP_URL`. `CRON_SECRET` (production, protège `/api/cron/rappels` ; sans elle, aucun rappel ne part). Optionnel : `NEXT_PUBLIC_AMAZON_TAG`, `NEXT_PUBLIC_AWIN_ID`, `NEXT_PUBLIC_AWIN_SHOPS`, `KEENABLE_API_KEY`, `MAIL_FROM_NAME`, `SMTP_URL`. Optionnel : `APPLE_ID`, `APPLE_SECRET` (connexion Apple activée seulement si présents).

## Avancement
- 2026-12-12 : étapes 1 et 2 (MVP) codées, base Supabase migrée, build Vercel vert. Landing `/` + page `/connexion` refaites, ancienne app supprimée, e-mails passés sur SMTP Gmail. PR #1 fusionnée sur main et déployée en prod. Ensuite : composants React Bits (landing, tirage, révélation, wishlist). Suivant : test sur téléphone (point 1).
- 2026-12-23 : refonte complète « Papier cadeau », passage de Supabase à Neon.
