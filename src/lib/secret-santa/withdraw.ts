import { randomBytes, randomInt } from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma, HttpError } from "./server";
import { escapeHtml } from "./mail";
import { contactUser, notify } from "./notify";
import { repairChain, type Edge } from "./repair";
import { memberPath, sendInvitation } from "./service";
import { isUnveiled } from "./unveil";

interface Replacement { name: string; email: string | null }
interface Outcome {
  /** Combien de personnes ont un nouveau paquet. Jamais lesquelles : l'organisateur ne doit rien deviner. */
  changed: number;
  relaxed: boolean;
  newId: string | null;
}

/** Un départ et un tirage au même instant se marcheraient dessus : l'un attend l'autre. */
async function lockEvent(tx: Prisma.TransactionClient, eventId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
  const event = await tx.event.findUnique({ where: { id: eventId }, include: { exclusions: true } });
  if (!event) throw new HttpError(404, "Événement introuvable.");
  return event;
}

/**
 * Quelqu'un s'en va, de lui-même ou retiré par l'organisateur, avant ou après le tirage.
 * Après le tirage, la chaîne est refermée, ou la remplaçante prend exactement sa place.
 */
export async function withdraw(eventId: string, participantId: string, { replacement, byOrganizer = false }: { replacement?: Replacement; byOrganizer?: boolean } = {}): Promise<Outcome> {
  const done = await prisma.$transaction(async (tx) => {
    const event = await lockEvent(tx, eventId);
    if (isUnveiled(event)) throw new HttpError(409, "L'échange est terminé, le groupe ne change plus.");
    const gone = await tx.participant.findFirst({ where: { id: participantId, eventId, status: { not: "DECLINED" } } });
    if (!gone) throw new HttpError(404, "Cette personne ne fait déjà plus partie du groupe.");

    let newId: string | null = null;
    if (replacement) {
      if (replacement.email && (await tx.participant.findUnique({ where: { eventId_email: { eventId, email: replacement.email } } })))
        throw new HttpError(409, "Cette adresse e-mail est déjà dans la liste.");
      const added = await tx.participant.create({
        data: { eventId, displayName: replacement.name, email: replacement.email, claimToken: randomBytes(12).toString("base64url") },
      });
      newId = added.id;
    }

    const affected: string[] = [];
    let relaxed = false;
    if (event.status === "DRAWN") {
      const all = await tx.assignment.findMany({ where: { eventId } });
      const mine = all.filter((a) => a.giverId === gone.id || a.receiverId === gone.id);
      if (mine.length) {
        let removed: Edge[] = [];
        let added: Edge[];
        if (newId) {
          added = mine.map((a) => (a.giverId === gone.id ? [newId!, a.receiverId] : [a.giverId, newId!]));
        } else {
          if (all.length < 3) throw new HttpError(409, "Vous n'êtes plus que deux : il faut remplacer cette personne, ou supprimer le groupe.");
          const people = await tx.participant.findMany({ where: { eventId, status: { not: "DECLINED" } }, select: { id: true, household: true } });
          const fix = repairChain(
            all.map((a) => [a.giverId, a.receiverId]), gone.id,
            { participants: people, exclusions: event.exclusions.map((x) => [x.aId, x.bId]) },
            new Set(all.filter((a) => a.revealedAt).map((a) => a.giverId)), (n) => randomInt(n)
          );
          if (!fix) throw new HttpError(409, "Impossible de refermer le tirage sans cette personne. Remplace-la plutôt.");
          ({ removed, added, relaxed } = fix);
        }
        const stale = all.filter((a) => mine.includes(a) || removed.some(([g]) => g === a.giverId));
        // Un cadeau réservé pour quelqu'un qu'on n'a plus redevient libre.
        for (const a of stale) {
          const receiver = await tx.participant.findUnique({ where: { id: a.receiverId }, select: { userId: true } });
          if (receiver?.userId) await tx.wishlistItem.updateMany({ where: { userId: receiver.userId, reservedById: a.giverId }, data: { reservedById: null } });
        }
        await tx.assignment.deleteMany({ where: { id: { in: stale.map((a) => a.id) } } });
        await tx.assignment.createMany({ data: added.map(([giverId, receiverId]) => ({ eventId, giverId, receiverId, createdAt: new Date() })) });
        affected.push(...added.map(([g]) => g).filter((id) => id !== newId));
      }
    }

    // Avant le tirage, un prénom retiré par l'organisateur disparaît. Sinon on garde la trace du départ.
    if (byOrganizer && event.status === "OPEN") await tx.participant.delete({ where: { id: gone.id } });
    else {
      await tx.participant.update({ where: { id: gone.id }, data: { status: "DECLINED", claimToken: null, giftPreferences: null, postalAddress: null, postalAddressAt: null } });
      await tx.exclusion.deleteMany({ where: { eventId, OR: [{ aId: gone.id }, { bId: gone.id }] } });
    }
    // Un invité n'existe que par sa place dans ce groupe.
    if (gone.userId) await tx.user.deleteMany({ where: { id: gone.userId, guest: true } });
    return { affected, relaxed, newId, gone };
  }, { timeout: 15_000 });

  await tellPeople(eventId, done.affected, byOrganizer ? null : done.gone.displayName, done.gone.userId);
  if (done.newId) await sendInvitation(eventId, done.newId);
  return { changed: done.affected.length, relaxed: done.relaxed, newId: done.newId };
}

/** Prévient les personnes au paquet refait, et l'organisateur si le départ ne vient pas de lui. */
async function tellPeople(eventId: string, affected: string[], leaver: string | null, leaverUserId: string | null) {
  const event = await prisma.event.findUnique({ where: { id: eventId }, include: { organizer: contactUser } });
  if (!event) return;
  const people = affected.length ? await prisma.participant.findMany({ where: { id: { in: affected } }, include: { user: contactUser } }) : [];
  const notices = people.map((p) =>
    notify(p, {
      path: memberPath(event.id, event.inviteCode, p.claimToken, "/tirage"),
      push: { title: "Ton paquet a changé", body: `Quelqu'un ne participe plus à « ${event.name} ». Ouvre ton nouveau paquet pour savoir à qui tu offres.` },
      mail: {
        occasion: event.occasion,
        subject: `🎁 Ton paquet a changé dans « ${event.name} »`,
        title: "Un nouveau paquet t'attend",
        body: `Quelqu'un ne participe plus à <b>${escapeHtml(event.name)}</b>, et ton tirage a dû être refait. Oublie le prénom d'avant : ouvre ton nouveau paquet pour savoir à qui tu offres.`,
        cta: "Ouvrir mon nouveau paquet",
      },
    })
  );
  if (leaver && event.organizerId !== leaverUserId) {
    const next = event.status === "DRAWN" ? "Le tirage s'est refermé tout seul : chacun offre et reçoit toujours un cadeau." : "Tu peux inviter quelqu'un d'autre à sa place.";
    notices.push(notify({ userId: event.organizerId, email: null, user: event.organizer }, {
      path: `/evenements/${event.id}`,
      push: { title: `${leaver} ne participe plus`, body: `« ${event.name} ». ${next}` },
      mail: {
        occasion: event.occasion,
        subject: `${leaver} ne participe plus à « ${event.name} »`,
        title: `${leaver} ne participe plus`,
        body: `${escapeHtml(leaver)} vient de quitter <b>${escapeHtml(event.name)}</b>. ${next}`,
        cta: "Voir le groupe",
      },
    }));
  }
  await Promise.all(notices);
}
