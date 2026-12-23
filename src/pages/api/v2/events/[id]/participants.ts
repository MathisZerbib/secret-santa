import { randomBytes } from "crypto";
import { api, requireUser, prisma, HttpError, loadEventFor, str, email } from "@/lib/secret-santa/server";
import { sendInvitation } from "@/lib/secret-santa/service";
import { withdraw } from "@/lib/secret-santa/withdraw";

async function organizerOpenEvent(req: Parameters<Parameters<typeof api>[0][string] & {}>[0], res: Parameters<Parameters<typeof api>[0][string] & {}>[1]) {
  const user = await requireUser(req, res);
  const ctx = await loadEventFor(String(req.query.id), user.id);
  if (!ctx.isOrganizer) throw new HttpError(403, "Réservé à l'organisateur.");
  return { user, ...ctx };
}

export default api({
  // Ajouter un participant à la main.
  POST: async (req, res) => {
    const { event } = await organizerOpenEvent(req, res);
    if (event.status !== "OPEN") throw new HttpError(409, "Le tirage a déjà eu lieu.");
    const name = str(req.body?.name, 100);
    if (!name) throw new HttpError(400, "Le prénom est obligatoire.");
    const mail = email(req.body?.email);
    if (mail && (await prisma.participant.findUnique({ where: { eventId_email: { eventId: event.id, email: mail } } })))
      throw new HttpError(409, "Cette personne est déjà dans la liste.");
    const p = await prisma.participant.create({
      data: {
        eventId: event.id,
        displayName: name,
        email: mail,
        household: str(req.body?.household, 60),
        claimToken: randomBytes(12).toString("base64url"),
      },
    });
    if (mail) await sendInvitation(event.id, p.id);
    return { id: p.id };
  },

  // Modifier le foyer, relancer une invitation, ou gérer les exclusions.
  PATCH: async (req, res) => {
    const { event } = await organizerOpenEvent(req, res);
    const b = req.body ?? {};
    if (b.action === "remind") {
      const pending = await prisma.participant.findMany({
        where: { eventId: event.id, status: "INVITED", email: { not: null }, ...(b.participantId ? { id: b.participantId } : {}) },
      });
      const sent = await Promise.all(pending.map((p) => sendInvitation(event.id, p.id)));
      return { sent: sent.filter(Boolean).length };
    }
    // Quelqu'un d'autre prend la place, avec le même destinataire.
    if (b.action === "replace") {
      const name = str(b.name, 100);
      if (!name) throw new HttpError(400, "Écris le prénom de la personne qui prend la place.");
      const mail = email(b.email);
      if (str(b.email) && !mail) throw new HttpError(400, "Cette adresse e-mail n'est pas valide.");
      const { changed, newId } = await withdraw(event.id, String(b.participantId), { byOrganizer: true, replacement: { name, email: mail } });
      return { changed, id: newId };
    }
    if (event.status !== "OPEN") throw new HttpError(409, "Le tirage a déjà eu lieu.");
    if (b.action === "exclusion") {
      const [aId, bId] = [String(b.aId), String(b.bId)];
      const ok = await prisma.participant.count({ where: { eventId: event.id, id: { in: [aId, bId] } } });
      if (ok !== 2 || aId === bId) throw new HttpError(400, "Participants invalides.");
      if (b.remove) {
        await prisma.exclusion.deleteMany({ where: { eventId: event.id, OR: [{ aId, bId }, { aId: bId, bId: aId }] } });
      } else {
        await prisma.exclusion.upsert({
          where: { eventId_aId_bId: { eventId: event.id, aId, bId } },
          create: { eventId: event.id, aId, bId },
          update: {},
        });
      }
      return { ok: true };
    }
    if (b.participantId) {
      await prisma.participant.updateMany({
        where: { id: String(b.participantId), eventId: event.id },
        data: { household: str(b.household, 60) },
      });
      return { ok: true };
    }
    throw new HttpError(400, "Action inconnue.");
  },

  // Retirer un participant. Après le tirage, la chaîne se referme sans lui.
  DELETE: async (req, res) => {
    const { event } = await organizerOpenEvent(req, res);
    const { changed, relaxed } = await withdraw(event.id, String(req.query.participantId), { byOrganizer: true });
    return { changed, relaxed };
  },
});
