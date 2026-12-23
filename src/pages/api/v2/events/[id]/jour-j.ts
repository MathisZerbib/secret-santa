import { api, requireUser, prisma, HttpError, loadEventFor, displayName, str } from "@/lib/secret-santa/server";
import { escapeHtml } from "@/lib/secret-santa/mail";
import { contactUser, notify } from "@/lib/secret-santa/notify";
import { readPhoto } from "@/lib/secret-santa/photo";
import { memberPath } from "@/lib/secret-santa/service";
import { souvenirs } from "@/lib/secret-santa/souvenirs";
import { isUnveiled } from "@/lib/secret-santa/unveil";

const person = { include: { user: { select: { avatar: true, image: true, ...contactUser.select } } } } as const;
const received = (participantId: string) => prisma.assignment.findUnique({ where: { receiverId: participantId }, include: { giver: person, photo: { select: { updatedAt: true } } } });

export default api({
  // Qui m'a gâté ? Le prénom ne part d'ici qu'une fois le secret levé et le paquet ouvert.
  GET: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, me, isOrganizer } = await loadEventFor(String(req.query.id), user.id);
    const base = { event: { id: event.id, name: event.name, imageUrl: event.imageUrl, occasion: event.occasion, exchangeDate: event.exchangeDate, organizerName: displayName(event.organizer) }, isOrganizer };
    if (!isUnveiled(event)) return { ...base, unveiled: false };
    const mine = me && (await received(me.id));
    const open = !mine || !!mine.unveiledAt;
    const others = mine && !open
      ? await prisma.participant.findMany({ where: { eventId: event.id, status: { not: "DECLINED" }, id: { not: me.id } }, orderBy: { displayName: "asc" }, include: { user: { select: { avatar: true, image: true } } } })
      : [];
    return {
      ...base,
      unveiled: true,
      mine: mine ? {
        open,
        candidates: others.map((p) => ({ id: p.id, name: p.displayName, avatar: p.user?.avatar ?? p.user?.image ?? null })),
      } : null,
      souvenirs: open ? await souvenirs(event.id, me?.id) : null,
    };
  },

  POST: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, me } = await loadEventFor(String(req.query.id), user.id);
    if (!isUnveiled(event)) throw new HttpError(409, "Le secret n'est pas encore levé.");
    const mine = me && (await received(me.id));
    if (!mine) throw new HttpError(403, "Tu ne faisais pas partie de ce tirage.");
    const b = req.body ?? {};

    // J'ouvre, avec ou sans pari. Le pari ne change plus ensuite.
    if (b.action === "open") {
      let guessed = mine.guessedId;
      if (!mine.unveiledAt) {
        const guess = str(b.guessId, 40);
        const known = guess && guess !== me.id && (await prisma.participant.count({ where: { id: guess, eventId: event.id } }));
        guessed = known ? guess : null;
        await prisma.assignment.updateMany({ where: { id: mine.id, unveiledAt: null }, data: { unveiledAt: new Date(), guessedId: guessed } });
      }
      return { name: mine.giver.displayName, avatar: mine.giver.user?.avatar ?? mine.giver.user?.image ?? null, right: guessed === mine.giverId };
    }

    // Un mot et une photo, visibles par tout le groupe.
    if (b.action === "thanks") {
      if (!mine.unveiledAt) throw new HttpError(409, "Découvre d'abord ton Secret Santa.");
      const thanks = str(b.thanks, 400);
      const photo = b.photo ? readPhoto(b.photo) : null;
      if (b.photo && !photo) throw new HttpError(400, "Cette photo est illisible ou trop lourde.");
      if (!thanks && !photo && !(mine.photo && b.photo === undefined)) throw new HttpError(400, "Écris un mot ou ajoute une photo.");
      if (photo) await prisma.giftPhoto.upsert({ where: { assignmentId: mine.id }, create: { assignmentId: mine.id, ...photo }, update: photo });
      else if (b.photo === null) await prisma.giftPhoto.deleteMany({ where: { assignmentId: mine.id } });
      await prisma.assignment.update({ where: { id: mine.id }, data: { thanks } });
      // Une seule fois, même si le mot est corrigé ensuite.
      const first = await prisma.assignment.updateMany({ where: { id: mine.id, thankedAt: null }, data: { thankedAt: new Date() } });
      if (first.count) await notify(mine.giver, {
        path: memberPath(event.id, event.inviteCode, mine.giver.claimToken, "/jour-j"),
        push: { title: `${me.displayName} te dit merci`, body: thanks ? `« ${thanks} »` : "Une photo de ton cadeau t'attend." },
        mail: {
          occasion: event.occasion,
          subject: `💌 ${me.displayName} te dit merci`,
          title: `${me.displayName} te dit merci`,
          body: `${thanks ? `« ${escapeHtml(thanks).replace(/\r\n|\r|\n/g, "<br/>")} »` : "Une photo de ton cadeau t'attend."}<br/><br/>${escapeHtml(event.name)}`,
          cta: "Voir les souvenirs du groupe",
        },
      });
      return { ok: true };
    }
    throw new HttpError(400, "Action inconnue.");
  },
});
