import { api, requireUser, prisma, HttpError, loadEventFor, str, int, date, displayName } from "@/lib/secret-santa/server";
import { escapeHtml } from "@/lib/secret-santa/mail";
import { deleteGuestsOf } from "@/lib/secret-santa/guest";
import { contactUser, notifyGroup, reachable } from "@/lib/secret-santa/notify";
import { memberPath } from "@/lib/secret-santa/service";
import { canUnveil, isUnveiled } from "@/lib/secret-santa/unveil";
import { isOccasion, moodOf, OCCASION, WORDS } from "@/lib/secret-santa/occasions";

export default api({
  GET: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, me, isOrganizer } = await loadEventFor(String(req.query.id), user.id);
    const participants = await prisma.participant.findMany({
      where: { eventId: event.id },
      orderBy: { invitedAt: "asc" },
      include: { user: { select: { avatar: true, image: true, guest: true, ...contactUser.select } } },
    });
    // Dit seulement s'il me reste à découvrir qui m'a gâté, jamais qui.
    const santaWaiting = !!me && isUnveiled(event) && (await prisma.assignment.count({ where: { receiverId: me.id, unveiledAt: null } })) > 0;
    const drawn = event.status !== "OPEN";
    const mine = me && drawn ? await prisma.assignment.findUnique({ where: { giverId: me.id }, select: { revealedAt: true, readyAt: true } }) : null;
    // Deux totaux, jamais de noms ni de dates : l'organisateur ne doit pas savoir qui est en retard.
    const gifts = isOrganizer && drawn
      ? await prisma.assignment.aggregate({ where: { eventId: event.id }, _count: { _all: true, readyAt: true } }).then(({ _count }) => ({ ready: _count.readyAt, total: _count._all }))
      : null;
    const exclusions = isOrganizer ? await prisma.exclusion.findMany({ where: { eventId: event.id } }) : [];
    return {
      event: {
        id: event.id,
        name: event.name,
        description: event.description,
        type: event.type,
        imageUrl: event.imageUrl,
        occasion: event.occasion,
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
        unveiled: isUnveiled(event),
        canUnveil: canUnveil(event),
      },
      isOrganizer,
      ...(isOrganizer ? {
        gifts,
        recipientCount: participants.filter((p) => p.status !== "DECLINED" && reachable(p)).length,
      } : {}),
      me: me ? { id: me.id, status: me.status, household: me.household, giftPreferences: me.giftPreferences, postalAddress: event.isRemote ? me.postalAddress : null, santaWaiting, giftReady: mine?.revealedAt ? !!mine.readyAt : null } : null,
      // Jamais d'information sur le tirage ici.
      participants: participants.map((p) => ({
        id: p.id,
        displayName: p.displayName,
        status: p.status,
        avatar: p.user?.avatar ?? p.user?.image ?? null,
        isMe: p.userId === user.id,
        hasAccount: !!p.user && !p.user.guest,
        ...(isOrganizer ? { email: p.email, household: p.household, claimToken: p.claimToken,
          // L'organisateur sait qui relancer, il ne lit jamais une adresse.
          addressMissing: event.isRemote && p.status === "JOINED" && !p.postalAddress } : {}),
      })),
      exclusions: exclusions.map((x) => [x.aId, x.bId]),
    };
  },

  PATCH: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, isOrganizer } = await loadEventFor(String(req.query.id), user.id);
    if (!isOrganizer) throw new HttpError(403, "Réservé à l'organisateur.");
    const b = req.body ?? {};
    // Lever le secret : chacun peut enfin savoir qui l'a gâté.
    if (b.status === "DONE") {
      if (!canUnveil(event)) throw new HttpError(409, "Le secret se lève le jour de l'échange, pas avant.");
      const { count } = await prisma.event.updateMany({ where: { id: event.id, status: "DRAWN" }, data: { status: "DONE" } });
      if (count) await notifyGroup(event.id, (p) => ({
        path: memberPath(event.id, p.inviteCode, p.claimToken, "/jour-j"),
        push: { title: "Le secret est levé", body: `Qui t'a gâté dans « ${event.name} » ? Fais ton pari avant d'ouvrir.` },
        mail: {
          occasion: event.occasion,
          subject: `${OCCASION[event.occasion].emoji} Qui t'a gâté dans « ${event.name} » ?`,
          title: "Le secret est levé",
          body: `Tu peux enfin savoir qui était ton ${WORDS[moodOf(event.occasion)].santa} dans <b>${escapeHtml(event.name)}</b>. Fais ton pari avant d'ouvrir.`,
          cta: `Découvrir mon ${WORDS[moodOf(event.occasion)].santa}`,
        },
      }), { except: user.id });
      return { ok: true };
    }
    if (isUnveiled(event)) throw new HttpError(409, "L'échange est terminé, le groupe ne change plus.");
    const drawn = event.status !== "OPEN";
    const newDate = b.exchangeDate !== undefined ? date(b.exchangeDate) ?? event.exchangeDate : event.exchangeDate;
    const moved = newDate.getTime() !== event.exchangeDate.getTime();
    // Une date passée lèverait le secret sans prévenir.
    if (drawn && moved && newDate.getTime() < Date.now() - 20 * 3_600_000) throw new HttpError(400, "Choisis une date à venir.");
    const remote = typeof b.isRemote === "boolean" ? b.isRemote : event.isRemote;
    const switched = remote !== event.isRemote;
    const place = remote ? null : b.location !== undefined ? str(b.location, 300) : event.location;
    await prisma.event.update({
      where: { id: event.id },
      data: {
        ...(b.name !== undefined && { name: str(b.name, 120) ?? event.name }),
        ...(b.description !== undefined && { description: str(b.description, 2000) }),
        ...(b.exchangeDate !== undefined && { exchangeDate: newDate }),
        ...(b.signupDeadline !== undefined && { signupDeadline: date(b.signupDeadline) }),
        // Les cadeaux sont peut-être déjà achetés : le budget ne bouge plus après le tirage.
        ...(!drawn && b.budgetMin !== undefined && { budgetMin: int(b.budgetMin) }),
        ...(!drawn && b.budgetMax !== undefined && { budgetMax: int(b.budgetMax) }),
        ...((b.location !== undefined || remote) && { location: place }),
        ...(typeof b.imageUrl === "string" && { imageUrl: str(b.imageUrl, 500) }),
        ...(isOccasion(b.occasion) && { occasion: b.occasion }),
        ...(typeof b.isRemote === "boolean" && { isRemote: b.isRemote }),
        ...(b.rules !== undefined && { rules: str(b.rules, 2000) }),
      },
    });
    if (drawn && (moved || switched || place !== event.location)) {
      const day = newDate.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
      const news = !switched ? "" : remote ? ` Il se fait maintenant à distance : les cadeaux partent par la poste. Donne ton adresse dans le groupe, seul ton ${WORDS[moodOf(event.occasion)].santa} la verra.` : " Finalement, les cadeaux ne partent plus par la poste : vous vous retrouvez.";
      await notifyGroup(event.id, (p) => ({
        path: memberPath(event.id, p.inviteCode, p.claimToken),
        push: { title: "Le rendez-vous a changé", body: `« ${event.name} » a lieu le ${day}${place ? `, ${place}` : ""}.${news} Ton tirage ne change pas.` },
        mail: {
          occasion: event.occasion,
          subject: `📅 Du changement pour « ${event.name} »`,
          title: "Le rendez-vous a changé",
          body: `L'échange de <b>${escapeHtml(event.name)}</b> a lieu le <b>${day}</b>${place ? `, <b>${escapeHtml(place)}</b>` : ""}.${news} Ton tirage, lui, ne change pas.`,
          cta: "Voir le groupe",
        },
      }), { except: user.id });
    }
    return { ok: true };
  },

  DELETE: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, isOrganizer } = await loadEventFor(String(req.query.id), user.id);
    if (!isOrganizer) throw new HttpError(403, "Réservé à l'organisateur.");
    await deleteGuestsOf({ id: event.id });
    await prisma.event.delete({ where: { id: event.id } });
    return { ok: true };
  },
});
