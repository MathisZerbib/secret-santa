import { isUnveiled } from "@/lib/secret-santa/unveil";
import { withdraw } from "@/lib/secret-santa/withdraw";
import { api, requireUser, prisma, HttpError, loadEventFor, str } from "@/lib/secret-santa/server";

async function myAssignment(eventId: string, participantId: string) {
  return prisma.assignment.findFirst({
    where: { eventId, giverId: participantId },
    include: { receiver: { include: { user: { select: { id: true, avatar: true, image: true } } } } },
  });
}

export default api({
  // Ma propre attribution (écran 10) + la wishlist de mon destinataire (écran 12).
  GET: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, me } = await loadEventFor(String(req.query.id), user.id);
    if (!me) throw new HttpError(403, "Tu ne participes pas à ce tirage.");
    const summary = { id: event.id, name: event.name, imageUrl: event.imageUrl, exchangeDate: event.exchangeDate };
    if (event.status === "OPEN") return { drawn: false, event: summary };
    const a = await myAssignment(event.id, me.id);
    if (!a) return { drawn: true, event: summary, assignment: null };
    const items = a.receiver.user
      ? await prisma.wishlistItem.findMany({ where: { userId: a.receiver.user.id }, orderBy: { createdAt: "desc" } })
      : [];
    return {
      drawn: true,
      event: summary,
      assignment: {
        revealedAt: a.revealedAt,
        ready: !!a.readyAt,
        canSetReady: !isUnveiled(event),
        // Paquet refait après le tirage, parce que quelqu'un s'est désisté.
        remade: !a.revealedAt && !!event.drawnAt && a.createdAt.getTime() > event.drawnAt.getTime() + 2000,
        receiver: {
          displayName: a.receiver.displayName,
          avatar: a.receiver.user?.avatar ?? a.receiver.user?.image ?? null,
          giftPreferences: a.receiver.giftPreferences,
          hasAccount: !!a.receiver.user,
        },
        wishlist: items.map((i) => ({
          id: i.id,
          title: i.title,
          description: i.description,
          url: i.url,
          imageUrl: i.imageUrl,
          category: i.category,
          priceMin: i.priceMin,
          priceMax: i.priceMax,
          offers: i.offers,
          reservedByMe: i.reservedById === me.id,
          reservedByOther: !!i.reservedById && i.reservedById !== me.id,
        })),
      },
      budget: { min: event.budgetMin, max: event.budgetMax, currency: event.currency },
    };
  },

  // reveal | ready | reserve | preferences
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, me } = await loadEventFor(String(req.query.id), user.id);
    if (!me) throw new HttpError(403, "Tu ne participes pas à cet événement.");
    const b = req.body ?? {};
    if (b.action === "preferences") {
      await prisma.participant.update({ where: { id: me.id }, data: { giftPreferences: str(b.giftPreferences, 1000) } });
      return { ok: true };
    }
    const a = await myAssignment(event.id, me.id);
    if (!a) throw new HttpError(409, "Le tirage n'a pas encore eu lieu.");
    if (b.action === "reveal") {
      if (!a.revealedAt) await prisma.assignment.update({ where: { id: a.id }, data: { revealedAt: new Date() } });
      return { ok: true };
    }
    if (b.action === "ready") {
      if (typeof b.ready !== "boolean") throw new HttpError(400, "Action inconnue.");
      if (isUnveiled(event)) throw new HttpError(409, "L'échange est terminé.");
      // Le paquet a pu être refait entre-temps : on ne marque que celui qui a été ouvert.
      const { count } = await prisma.assignment.updateMany({ where: { id: a.id, revealedAt: { not: null } }, data: { readyAt: b.ready ? new Date() : null } });
      if (!count) throw new HttpError(409, "Ouvre d'abord ton paquet pour savoir à qui tu offres.");
      return { ok: true };
    }
    if (b.action === "reserve") {
      const item = await prisma.wishlistItem.findUnique({ where: { id: String(b.itemId) } });
      if (!item || !a.receiver.user || item.userId !== a.receiver.user.id) throw new HttpError(404, "Idée introuvable.");
      if (b.reserve) {
        const r = await prisma.wishlistItem.updateMany({ where: { id: item.id, reservedById: null }, data: { reservedById: me.id } });
        if (r.count === 0 && item.reservedById !== me.id) throw new HttpError(409, "Cette idée est déjà réservée.");
      } else {
        await prisma.wishlistItem.updateMany({ where: { id: item.id, reservedById: me.id }, data: { reservedById: null } });
      }
      return { ok: true };
    }
    throw new HttpError(400, "Action inconnue.");
  },

  // Quitter le groupe, avant ou après le tirage.
  DELETE: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, me } = await loadEventFor(String(req.query.id), user.id);
    if (!me) throw new HttpError(403, "Tu ne participes pas à cet événement.");
    await withdraw(event.id, me.id);
    return { ok: true };
  },
});
