import { api, requireUser, prisma, HttpError, str, int, date, email, newInviteCode, displayName } from "@/lib/secret-santa/server";
import { isUnveiled } from "@/lib/secret-santa/unveil";
import { sendInvitation } from "@/lib/secret-santa/service";
import { randomBytes } from "crypto";
import { isOccasion } from "@/lib/secret-santa/occasions";

const TYPES = ["FRIENDS", "FAMILY", "COMPANY", "OTHER"] as const;

export default api({
  // Liste des événements où je suis organisateur ou participant.
  GET: async (req, res) => {
    const user = await requireUser(req, res);
    const events = await prisma.event.findMany({
      where: {
        OR: [{ organizerId: user.id }, { participants: { some: { userId: user.id, status: { not: "DECLINED" } } } }],
      },
      orderBy: { exchangeDate: "asc" },
      include: {
        organizer: { select: { name: true, nickname: true } },
        _count: { select: { participants: { where: { status: { not: "DECLINED" } } } } },
        participants: { where: { userId: user.id }, select: { id: true, status: true, giving: { select: { revealedAt: true, readyAt: true, receiverId: true } }, receiving: { select: { giverId: true, unveiledAt: true } },
          questionsReceived: { where: { answeredAt: null }, select: { askerId: true } },
          questionsAsked: { where: { answeredAt: { not: null }, seenAt: null }, select: { targetId: true } } } },
      },
    });
    return events.map((e) => ({
      id: e.id,
      name: e.name,
      imageUrl: e.imageUrl,
      occasion: e.occasion,
      type: e.type,
      status: e.status,
      exchangeDate: e.exchangeDate,
      budgetMin: e.budgetMin,
      budgetMax: e.budgetMax,
      currency: e.currency,
      organizerName: displayName(e.organizer),
      isOrganizer: e.organizerId === user.id,
      participantCount: e._count.participants,
      myStatus: e.participants[0]?.status ?? null,
      hasRevealed: !!e.participants[0]?.giving?.revealedAt,
      giftReady: !!e.participants[0]?.giving?.readyAt,
      unveiled: isUnveiled(e),
      // Mon Secret Santa m'attend encore, une fois le secret levé.
      santaWaiting: isUnveiled(e) && !!e.participants[0]?.receiving && !e.participants[0].receiving.unveiledAt,
      questionCount: e.status === "DRAWN" ? e.participants[0]?.questionsReceived.filter((q) => q.askerId === e.participants[0].receiving?.giverId).length ?? 0 : 0,
      answerCount: e.participants[0]?.questionsAsked.filter((q) => q.targetId === e.participants[0].giving?.receiverId).length ?? 0,
    }));
  },

  // Création (écran 06, 5 étapes envoyées en une fois).
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    if (user.guest) throw new HttpError(403, "Il te faut un compte pour organiser. Crée-le depuis ton profil, tu ne perds rien.");
    const b = req.body ?? {};
    const name = str(b.name, 120);
    const exchangeDate = date(b.exchangeDate);
    const previousEditionId = str(b.previousEditionId, 40);
    if (!name) throw new HttpError(400, "Le nom de l'événement est obligatoire.");
    if (!exchangeDate) throw new HttpError(400, "La date de l'échange est obligatoire.");
    if (previousEditionId) {
      const previousEdition = await prisma.event.findFirst({
        where: { id: previousEditionId, organizerId: user.id },
        select: { exchangeDate: true },
      });
      if (!previousEdition) throw new HttpError(400, "Cette édition précédente est introuvable.");
      if (previousEdition.exchangeDate >= exchangeDate) throw new HttpError(400, "L'édition précédente doit avoir eu lieu avant ce nouvel échange.");
    }
    const budgetMin = int(b.budgetMin);
    const budgetMax = int(b.budgetMax);
    if (budgetMin != null && budgetMax != null && budgetMin > budgetMax)
      throw new HttpError(400, "Le budget minimum dépasse le maximum.");

    const rawParticipants: Array<{ name?: string; email?: string; household?: string }> = Array.isArray(b.participants)
      ? b.participants.slice(0, 500)
      : [];
    const organizerParticipates = b.organizerParticipates !== false;

    const seen = new Set<string>();
    const people: Array<{ displayName: string; email: string | null; household: string | null }> = [];
    for (const raw of rawParticipants) {
      const p = { displayName: str(raw.name, 100), email: email(raw.email), household: str(raw.household, 60) };
      // On garde l'index d'origine pour les exclusions (null = ignoré).
      if (!p.displayName || (p.email && (seen.has(p.email) || p.email === user.email?.toLowerCase()))) {
        people.push(null as never);
        continue;
      }
      if (p.email) seen.add(p.email);
      people.push({ ...p, displayName: p.displayName });
    }

    const { event, ids, organizerPid } = await prisma.$transaction(async (tx) => {
      const event = await tx.event.create({
        data: {
          name,
          description: str(b.description, 2000),
          type: TYPES.includes(b.type) ? b.type : "FRIENDS",
          occasion: isOccasion(b.occasion) ? b.occasion : "NOEL",
          imageUrl: str(b.imageUrl, 500),
          exchangeDate,
          signupDeadline: date(b.signupDeadline),
          budgetMin,
          budgetMax,
          currency: (str(b.currency, 3) ?? "EUR").toUpperCase(),
          location: str(b.location, 300),
          isRemote: !!b.isRemote,
          rules: str(b.rules, 2000),
          avoidPreviousEdition: b.avoidPreviousEdition !== false,
          previousEditionId,
          inviteCode: newInviteCode(),
          organizerId: user.id,
        },
      });
      let organizerPid: string | undefined;
      if (organizerParticipates) {
        const o = await tx.participant.create({
          data: {
            eventId: event.id,
            displayName: displayName(user),
            email: user.email?.toLowerCase() ?? null,
            userId: user.id,
            status: "JOINED",
            joinedAt: new Date(),
            household: str(b.organizerHousehold, 60),
          },
        });
        organizerPid = o.id;
      }
      const ids: Array<string | undefined> = [];
      for (const p of people) {
        if (!p) { ids.push(undefined); continue; }
        const c = await tx.participant.create({
          data: { ...p, eventId: event.id, claimToken: randomBytes(12).toString("base64url") },
        });
        ids.push(c.id);
      }
      // Exclusions : paires d'index dans `participants` (-1 = organisateur).
      const at = (i: number) => (i === -1 ? organizerPid : ids[i]);
      const pairs = (Array.isArray(b.exclusions) ? b.exclusions : [])
        .map((pair: unknown) => (Array.isArray(pair) ? [at(Number(pair[0])), at(Number(pair[1]))] : []))
        .filter((pair: Array<string | undefined>): pair is [string, string] => !!pair[0] && !!pair[1] && pair[0] !== pair[1]);
      if (pairs.length) {
        await tx.exclusion.createMany({
          data: pairs.map(([aId, bId]: [string, string]) => ({ eventId: event.id, aId, bId })),
        });
      }
      return { event, ids, organizerPid };
    });

    // Les invitations qui ne sont pas parties, pour que l'organisateur envoie le lien lui-même.
    let missed: string[] = [];
    if (b.sendInvitations !== false) {
      const invited = people.flatMap((p, n) => (p?.email && ids[n] ? [{ id: ids[n], name: p.displayName }] : []));
      const sent = await Promise.all(invited.map((p) => sendInvitation(event.id, p.id)));
      missed = invited.filter((_, n) => !sent[n]).map((p) => p.name);
    }
    void organizerPid;
    return { id: event.id, inviteCode: event.inviteCode, missed };
  },
});
