import { prisma } from "./server";
import { appUrl, sendMail } from "./mail";
import type { Occasion } from "./occasions";
import { sendPush } from "./push";

/** De quoi joindre une personne, avec ou sans compte. */
interface Contact {
  userId: string | null;
  email: string | null;
  user: { email: string | null; notifyEmail: boolean; _count: { pushSubscriptions: number } } | null;
}
export const contactUser = { select: { email: true, notifyEmail: true, _count: { select: { pushSubscriptions: true } } } } as const;

export interface Notice {
  /** Écran ouvert par la notification et par le bouton de l'e-mail. */
  path: string;
  /** S'affiche sur l'écran verrouillé : jamais un prénom tiré ni une réponse. */
  push: { title: string; body: string };
  mail: { occasion: Occasion; subject: string; title: string; body: string; text?: string; cta: string; why?: string };
  /** L'e-mail part aussi quand la notification est passée, si lui seul contient tout. */
  alwaysMail?: boolean;
  /** La personne vient de faire l'action elle-même : pas de notification, l'e-mail suffit. */
  skipPush?: boolean;
}

const BODY_MAX = 400;
/** Le téléphone coupe lui-même l'affichage ; cette limite garde le message sous les 4 Ko permis. */
export function shorten(s: string, max = BODY_MAX) {
  const chars = Array.from(s.replace(/\s+/g, " ").trim());
  return chars.length > max ? `${chars.slice(0, max - 1).join("").trimEnd()}…` : chars.join("");
}

/** Adresse de cette personne, ou null si elle n'en a pas ou refuse les e-mails. */
function mailbox(p: Contact) {
  return p.userId && !p.user?.notifyEmail ? null : p.email ?? p.user?.email ?? null;
}

export function reachable(p: Contact) {
  return !!mailbox(p) || !!p.user?._count.pushSubscriptions;
}

/** Notification sur les appareils abonnés, sinon e-mail. Vrai si l'un des deux est parti. */
export async function notify(p: Contact, n: Notice): Promise<boolean> {
  const to = mailbox(p);
  const push = async () => !!p.userId && !!p.user?._count.pushSubscriptions && !n.skipPush
    && sendPush(p.userId, { title: n.push.title, body: shorten(n.push.body), url: n.path }, { now: true });
  const mail = async () => {
    if (!to) return false;
    const { cta, ...rest } = n.mail;
    return sendMail({ to, ...rest, cta: { label: cta, href: appUrl(n.path) } });
  };
  if (n.alwaysMail) return (await Promise.all([push(), mail()])).some(Boolean);
  return (await push()) || mail();
}

/** Prévient tout le groupe, une personne à la fois, en respectant les préférences de chacun. */
export async function notifyGroup(eventId: string, notice: (p: { userId: string | null; claimToken: string | null; inviteCode: string }) => Notice, { except }: { except?: string } = {}) {
  const people = await prisma.participant.findMany({
    where: { eventId, status: { not: "DECLINED" } },
    include: { user: contactUser, event: { select: { inviteCode: true } } },
  });
  const targets = people.filter((p) => reachable(p) && (!p.userId || p.userId !== except));
  const sent = await Promise.all(targets.map((p) => notify(p, notice({ userId: p.userId, claimToken: p.claimToken, inviteCode: p.event.inviteCode }))));
  return { total: targets.length, sent: sent.filter(Boolean).length, missed: targets.filter((_, n) => !sent[n]).map((p) => p.displayName) };
}
