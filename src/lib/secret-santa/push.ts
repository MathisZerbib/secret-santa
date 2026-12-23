import { createECDH, createHmac } from "crypto";
import { sendNotification, WebPushError } from "web-push";
import { prisma } from "./server";
import { appUrl } from "./mail";

/**
 * Notifications Web Push, gratuites et sans compte : chaque navigateur a son propre service.
 * Les clés VAPID sont dérivées de NEXTAUTH_SECRET, donc rien à configurer. Si ce secret change,
 * chaque appareil se réabonne quand la personne rouvre son profil.
 */
let keys: { publicKey: string; privateKey: string } | null = null;
export function vapidKeys() {
  if (keys) return keys;
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET manquant.");
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(createHmac("sha256", secret).update("secret-santa:vapid").digest());
  keys = { publicKey: ecdh.getPublicKey("base64url"), privateKey: ecdh.getPrivateKey().toString("base64url") };
  return keys;
}

const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^jmt17\.google\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];

/** Le serveur écrit à cette adresse : seuls les services des navigateurs sont acceptés. */
export function isPushEndpoint(v: unknown): v is string {
  if (typeof v !== "string" || v.length > 1000) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.port && PUSH_HOSTS.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
}

/**
 * Notifie tous les appareils d'une personne. Vrai si au moins un service a accepté le message.
 * `now` : réveille un téléphone en veille, et attend trois jours un téléphone éteint.
 */
export async function sendPush(userId: string, message: { title: string; body: string; url: string }, { now = false } = {}): Promise<boolean> {
  const devices = await prisma.pushSubscription.findMany({ where: { userId } });
  const base = appUrl();
  const sent = await Promise.all(devices.map(async (d) => {
    try {
      await sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify(message), {
        TTL: now ? 3 * 86_400 : 86_400,
        urgency: now ? "high" : "normal",
        timeout: 10_000,
        vapidDetails: { subject: base.startsWith("https:") ? base : "https://example.com", ...vapidKeys() },
      });
      return true;
    } catch (e) {
      // 404 ou 410 : l'app a été désinstallée ou les notifications coupées.
      if (e instanceof WebPushError && [404, 410].includes(e.statusCode)) await prisma.pushSubscription.deleteMany({ where: { id: d.id } });
      else console.error("[push] échec d'envoi", e instanceof WebPushError ? e.statusCode : e);
      return false;
    }
  }));
  return sent.some(Boolean);
}
