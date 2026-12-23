import type { NextApiRequest, NextApiResponse } from "next";
import { randomBytes } from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma, HttpError } from "./server";

/**
 * Jouer sans compte : le lien personnel ouvre une session sur un `User` invité (`guest`), sans e-mail.
 * Un invité ne vaut que pour une seule place : le lien d'un groupe n'ouvre jamais les autres groupes de la personne.
 * Le lien reste valable (`claimToken` gardé), pour revenir depuis un autre appareil.
 */
const SESSION_DAYS = 30;

/** Le même nom de cookie que NextAuth, qui lit ensuite cette session comme les autres. */
const secure = () => (process.env.NEXTAUTH_URL ? process.env.NEXTAUTH_URL.startsWith("https://") : !!process.env.VERCEL);
const cookieName = () => `${secure() ? "__Secure-" : ""}next-auth.session-token`;

/** Une place encore libre, ou tenue par un invité : son lien personnel l'ouvre. */
export const unclaimed = { OR: [{ userId: null }, { user: { guest: true } }] } satisfies Prisma.ParticipantWhereInput;

/** Ouvre la place de ce lien sur cet appareil, à la place de la session en cours. */
export async function openAsGuest(req: NextApiRequest, res: NextApiResponse, eventId: string, claimToken: string, giftPreferences: string | null) {
  const sessionToken = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await prisma.$transaction(async (tx) => {
    // Deux touches de suite ne doivent pas créer deux invités.
    await tx.$queryRaw`SELECT "id" FROM "Participant" WHERE "claimToken" = ${claimToken} FOR UPDATE`;
    const place = await tx.participant.findFirst({ where: { eventId, claimToken, status: { not: "DECLINED" }, ...unclaimed } });
    if (!place) throw new HttpError(404, "Ce lien personnel n'est plus valable. Demande le nouveau à la personne qui organise.");
    let { userId } = place;
    if (!userId) {
      const guest = await tx.user.create({ data: { guest: true, nickname: place.displayName.slice(0, 60), termsAcceptedAt: new Date() } });
      userId = guest.id;
      await tx.participant.update({ where: { id: place.id }, data: { userId, status: "JOINED", joinedAt: new Date(), ...(giftPreferences ? { giftPreferences } : {}) } });
    }
    await tx.session.create({ data: { sessionToken, userId, expires } });
  });
  const old = req.cookies[cookieName()];
  if (old) await prisma.session.deleteMany({ where: { sessionToken: old } });
  res.setHeader("Set-Cookie", `${cookieName()}=${sessionToken}; Path=/; Expires=${expires.toUTCString()}; HttpOnly; SameSite=Lax${secure() ? "; Secure" : ""}`);
}

/** L'invité prend un vrai compte : sa place, ses envies et ses appareils le suivent, puis l'invité disparaît. */
export async function mergeGuest(tx: Prisma.TransactionClient, guestId: string, userId: string) {
  // Son lien de liste partagée le suit aussi, sauf si le compte a déjà des envies ou un lien : elles deviendraient visibles sans accord.
  const guest = await tx.user.findUnique({ where: { id: guestId }, select: { listCode: true, listBirthday: true } });
  if (guest?.listCode && !(await tx.wishlistItem.count({ where: { userId } }))) {
    await tx.user.update({ where: { id: guestId }, data: { listCode: null } });
    await tx.user.updateMany({ where: { id: userId, listCode: null }, data: { listCode: guest.listCode, listBirthday: guest.listBirthday } });
  }
  await tx.wishlistItem.updateMany({ where: { userId: guestId }, data: { userId } });
  await tx.pushSubscription.updateMany({ where: { userId: guestId }, data: { userId } });
  await tx.participant.updateMany({ where: { userId: guestId }, data: { userId, claimToken: null } });
  await tx.user.deleteMany({ where: { id: guestId, guest: true } });
}

/** À appeler avant d'effacer des groupes : un invité n'existe que par le sien. */
export const deleteGuestsOf = (event: Prisma.EventWhereInput) => prisma.user.deleteMany({ where: { guest: true, participations: { some: { event } } } });
