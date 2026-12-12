# Secret Santa

PWA Secret Santa construite avec Next.js Pages Router, NextAuth, Prisma et PostgreSQL.

## Développement local

Prérequis : Node.js 20.9 ou plus récent et Yarn.

```bash
yarn install
yarn dev
```

L’application démarre sur [http://localhost:3000](http://localhost:3000).

Ajoute les variables d’authentification dans `.env.local` :

```env
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=une-valeur-secrete-locale
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

Pour utiliser Google en local, autorise aussi `http://localhost:3000/api/auth/callback/google` dans les URI de redirection du client OAuth. L’adresse Vercel seule ne permet pas la connexion depuis localhost.

Le lien magique nécessite un serveur SMTP (`SMTP_URL`, ou `GMAIL_USER` et `GMAIL_APP_PASSWORD`) et une adresse d’expédition (`MAIL_FROM` ou `GMAIL_USER`).

Prisma utilise `SUPABASE_URL`. Le CLI Prisma 5 lit cette variable depuis `.env` ; configure-la aussi pour les commandes Prisma. `yarn build` applique les migrations à la base indiquée par cette URL.

## Commandes

```bash
yarn dev      # serveur local
yarn lint     # ESLint
yarn test     # tests de l’algorithme de tirage
yarn build    # génération Prisma, migrations puis build Next.js
```

Le code Pages Router est dans `src/pages`, les composants dans `src/components` et le schéma/migrations dans `prisma`.
