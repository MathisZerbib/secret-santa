import { api, requireUser, prisma, HttpError, str, displayName } from "@/lib/secret-santa/server";
import { withdraw } from "@/lib/secret-santa/withdraw";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/pages/api/auth/[...nextauth]";

async function findEvent(code: string) {
  const event = await prisma.event.findUnique({
    where: { inviteCode: code },
    include: {
      organizer: { select: { name: true, nickname: true } },
      _count: { select: { participants: { where: { status: "JOINED" } } } },
    },
  });
  if (!event) throw new HttpError(404, "Invitation introuvable ou expirée.");
  return event;
}

export default api({
  // Aperçu public de l'invitation (écran 07). Ne révèle ni e-mails ni tirages.
  GET: async (req, res) => {
    const e = await findEvent(String(req.query.code));
    const session = await getServerSession(req, res, authOptions);
    const claim = typeof req.query.p === "string" ? req.query.p : null;
    const claimed = claim
      ? await prisma.participant.findFirst({ where: { eventId: e.id, claimToken: claim, userId: null }, select: { displayName: true } })
      : null;
    const already = session?.user?.id
      ? await prisma.participant.findUnique({ where: { eventId_userId: { eventId: e.id, userId: session.user.id } } })
      : null;
    return {
      id: e.id,
      name: e.name,
      description: e.description,
      imageUrl: e.imageUrl,
      organizerName: displayName(e.organizer),
      exchangeDate: e.exchangeDate,
      signupDeadline: e.signupDeadline,
      budgetMin: e.budgetMin,
      budgetMax: e.budgetMax,
      currency: e.currency,
      location: e.location,
      isRemote: e.isRemote,
      status: e.status,
      joinedCount: e._count.participants,
      invitedAs: claimed?.displayName ?? null,
      alreadyJoined: already?.status === "JOINED",
    };
  },

  // Rejoindre (écran 08).
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    const e = await findEvent(String(req.query.code));
    const b = req.body ?? {};
    const prefs = str(b.giftPreferences, 1000);
    const joinData = { userId: user.id, status: "JOINED" as const, joinedAt: new Date(), ...(prefs ? { giftPreferences: prefs } : {}) };

    const existing = await prisma.participant.findUnique({ where: { eventId_userId: { eventId: e.id, userId: user.id } } });
    if (existing) {
      if (existing.status === "DECLINED" && e.status !== "OPEN") throw new HttpError(409, "Tu as quitté ce groupe et le tirage a été refait sans toi.");
      await prisma.participant.update({ where: { id: existing.id }, data: joinData });
      return { eventId: e.id };
    }
    // 1) lien personnel  2) même e-mail que l'invitation
    const claim = str(b.claimToken, 64);
    // Après le tirage, une place refusée n'existe plus.
    const still = e.status === "OPEN" ? {} : { status: { not: "DECLINED" as const } };
    const target =
      (claim && (await prisma.participant.findFirst({ where: { eventId: e.id, claimToken: claim, userId: null, ...still } }))) ||
      (user.email && (await prisma.participant.findFirst({ where: { eventId: e.id, email: user.email.toLowerCase(), userId: null, ...still } })));
    if (target) {
      await prisma.participant.update({ where: { id: target.id }, data: { ...joinData, claimToken: null } });
      return { eventId: e.id };
    }
    if (e.status !== "OPEN") throw new HttpError(409, "Le tirage a déjà eu lieu, les inscriptions sont fermées.");
    if (e.signupDeadline && e.signupDeadline < new Date()) throw new HttpError(409, "La date limite d'inscription est passée.");
    await prisma.participant.create({
      data: { eventId: e.id, displayName: displayName(user), email: user.email?.toLowerCase() ?? null, ...joinData },
    });
    return { eventId: e.id };
  },

  // Dire non, sans compte : le lien personnel suffit.
  DELETE: async (req) => {
    const e = await findEvent(String(req.query.code));
    const claim = str(req.query.p, 64);
    const target = claim && (await prisma.participant.findFirst({ where: { eventId: e.id, claimToken: claim, userId: null } }));
    if (!target) throw new HttpError(404, "Cette invitation n'est plus valable.");
    await withdraw(e.id, target.id);
    return { ok: true };
  },
});
