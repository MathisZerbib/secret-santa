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

Prisma utilise `DATABASE_URL` (l'app) et `DATABASE_URL_UNPOOLED` (migrations). En local, les deux peuvent pointer vers la même base. Le CLI Prisma 5 les lit depuis `.env`. `yarn build` applique les migrations à cette base.

## Commandes

```bash
yarn dev      # serveur local
yarn lint     # ESLint
yarn test     # tests (tirage, envies, agenda)
yarn build    # génération Prisma, migrations puis build Next.js
```

Le code Pages Router est dans `src/pages`, les composants dans `src/components` et le schéma/migrations dans `prisma`.
