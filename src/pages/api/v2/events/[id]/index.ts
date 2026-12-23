import { api, requireUser, prisma, HttpError, loadEventFor, str, int, date, displayName } from "@/lib/secret-santa/server";

export default api({
  GET: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, me, isOrganizer } = await loadEventFor(String(req.query.id), user.id);
    const participants = await prisma.participant.findMany({
      where: { eventId: event.id },
      orderBy: { invitedAt: "asc" },
      include: { user: { select: { avatar: true, image: true, notifyEmail: true } } },
    });
    const exclusions = isOrganizer ? await prisma.exclusion.findMany({ where: { eventId: event.id } }) : [];
    return {
      event: {
        id: event.id,
        name: event.name,
        description: event.description,
        type: event.type,
        imageUrl: event.imageUrl,
        exchangeDate: event.exchangeDate,
        signupDeadline: event.signupDeadline,
        budgetMin: event.budgetMin,
        budgetMax: event.budgetMax,
        currency: event.currency,
        location: event.location,
        isRemote: event.isRemote,
        rules: event.rules,
        status: event.status,
        drawnAt: event.drawnAt,
        inviteCode: event.inviteCode,
        organizerName: displayName(event.organizer),
      },
      isOrganizer,
      ...(isOrganizer ? {
        emailRecipientCount: participants.filter((p) => p.status !== "DECLINED" && p.email && (!p.userId || p.user?.notifyEmail)).length,
      } : {}),
      me: me ? { id: me.id, status: me.status, household: me.household, giftPreferences: me.giftPreferences } : null,
      // Jamais d'information sur le tirage ici.
      participants: participants.map((p) => ({
        id: p.id,
        displayName: p.displayName,
        status: p.status,
        avatar: p.user?.avatar ?? p.user?.image ?? null,
        isMe: p.userId === user.id,
        hasAccount: !!p.userId,
        ...(isOrganizer ? { email: p.email, household: p.household, claimToken: p.userId ? null : p.claimToken } : {}),
      })),
      exclusions: exclusions.map((x) => [x.aId, x.bId]),
    };
  },

  PATCH: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, isOrganizer } = await loadEventFor(String(req.query.id), user.id);
    if (!isOrganizer) throw new HttpError(403, "Réservé à l'organisateur.");
    const b = req.body ?? {};
    if (b.status === "DONE") {
      await prisma.event.update({ where: { id: event.id }, data: { status: "DONE" } });
      return { ok: true };
    }
    if (event.status !== "OPEN") throw new HttpError(409, "Impossible de modifier après le tirage.");
    await prisma.event.update({
      where: { id: event.id },
      data: {
        ...(b.name !== undefined && { name: str(b.name, 120) ?? event.name }),
        ...(b.description !== undefined && { description: str(b.description, 2000) }),
        ...(b.exchangeDate !== undefined && { exchangeDate: date(b.exchangeDate) ?? event.exchangeDate }),
        ...(b.signupDeadline !== undefined && { signupDeadline: date(b.signupDeadline) }),
        ...(b.budgetMin !== undefined && { budgetMin: int(b.budgetMin) }),
        ...(b.budgetMax !== undefined && { budgetMax: int(b.budgetMax) }),
        ...(b.location !== undefined && { location: str(b.location, 300) }),
        ...(typeof b.imageUrl === "string" && { imageUrl: str(b.imageUrl, 500) }),
        ...(typeof b.isRemote === "boolean" && { isRemote: b.isRemote }),
        ...(b.rules !== undefined && { rules: str(b.rules, 2000) }),
      },
    });
    return { ok: true };
  },

  DELETE: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, isOrganizer } = await loadEventFor(String(req.query.id), user.id);
    if (!isOrganizer) throw new HttpError(403, "Réservé à l'organisateur.");
    await prisma.event.delete({ where: { id: event.id } });
    return { ok: true };
  },
});
