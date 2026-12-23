import Head from "next/head";

export const SITE = (process.env.NEXT_PUBLIC_APP_URL || "https://secret-santa-wishlist.vercel.app").replace(/\/$/, "");

interface Props {
  title: string;
  description: string;
  /** Chemin de la page, seulement si elle a une adresse publique stable. */
  path?: string;
  image?: string;
  imageAlt?: string;
}

/** Aperçu d'un lien partagé (WhatsApp, iMessage, réseaux). Les clés laissent une page remplacer l'aperçu par défaut posé dans _app. */
export function Seo({ title, description, path, image = "/og/site.jpg", imageAlt = "Trois paquets cadeaux et la question : qui offre à qui ? Mystère." }: Props) {
  const src = `${SITE}${image}`;
  return (
    <Head>
      <meta key="description" name="description" content={description} />
      <meta key="og:type" property="og:type" content="website" />
      <meta key="og:site_name" property="og:site_name" content="Secret Santa" />
      <meta key="og:locale" property="og:locale" content="fr_FR" />
      <meta key="og:title" property="og:title" content={title} />
      <meta key="og:description" property="og:description" content={description} />
      {path && <meta key="og:url" property="og:url" content={`${SITE}${path}`} />}
      <meta key="og:image" property="og:image" content={src} />
      <meta key="og:image:type" property="og:image:type" content="image/jpeg" />
      <meta key="og:image:width" property="og:image:width" content="1200" />
      <meta key="og:image:height" property="og:image:height" content="630" />
      <meta key="og:image:alt" property="og:image:alt" content={imageAlt} />
      <meta key="twitter:card" name="twitter:card" content="summary_large_image" />
      <meta key="twitter:title" name="twitter:title" content={title} />
      <meta key="twitter:description" name="twitter:description" content={description} />
      <meta key="twitter:image" name="twitter:image" content={src} />
    </Head>
  );
}
