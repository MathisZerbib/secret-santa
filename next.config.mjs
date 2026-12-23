/** Robots qui fabriquent les aperçus de liens (iMessage se présente comme facebookexternalhit, Signal comme WhatsApp). */
const PREVIEW_BOTS = "facebookexternalhit|Facebot|WhatsApp/|Twitterbot|TelegramBot|Slackbot|Discordbot|LinkedInBot|Pinterestbot|SkypeUriPreview|Iframely|Embedly";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // L'écran d'un groupe reste statique, donc instantané. Seuls ces robots reçoivent sa version avec le nom du groupe.
  async rewrites() {
    return {
      beforeFiles: ["/evenements/:id", "/evenements/:id/tirage", "/evenements/:id/jour-j"].map((source) => ({
        source,
        has: [{ type: "header", key: "user-agent", value: `.*(?:${PREVIEW_BOTS}).*` }],
        destination: "/partage/:id",
      })),
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
