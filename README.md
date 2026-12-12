This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Connexion en local

Copie les variables de connexion de Vercel dans \`.env.local\` pour activer Google en développement :

\`\`\`env
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=une-valeur-secrete-locale
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
\`\`\`

Dans les identifiants OAuth Google, ajoute aussi \`http://localhost:3000/api/auth/callback/google\` comme URI de redirection autorisée. L’URI Vercel seule ne permet pas une connexion sur localhost. Sans les deux variables Google, le bouton est masqué.

Les liens magiques nécessitent un SMTP (\`SMTP_URL\`, ou \`GMAIL_USER\` et \`GMAIL_APP_PASSWORD\`) ainsi qu’une adresse d’expédition (\`MAIL_FROM\` ou \`GMAIL_USER\`). En cas d’échec SMTP, l’écran affiche une erreur au lieu de confirmer qu’un e-mail a été envoyé.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
# familly-wishlist
# secret-santa
