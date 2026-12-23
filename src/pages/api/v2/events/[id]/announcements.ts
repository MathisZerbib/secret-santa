import { api, requireUser, prisma, HttpError, loadEventFor } from "@/lib/secret-santa/server";
import { personalPath } from "@/lib/secret-santa/service";
import { escapeHtml } from "@/lib/secret-santa/mail";
import { contactUser, notifyGroup, reachable } from "@/lib/secret-santa/notify";

const MAX_MESSAGE_LENGTH = 1200;
const ANNOUNCEMENT_COOLDOWN_MS = 60_000;

export default api({
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, isOrganizer } = await loadEventFor(String(req.query.id), user.id);
    if (!isOrganizer) throw new HttpError(403, "Seul l'organisateur peut écrire au groupe.");

    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!message) throw new HttpError(400, "Écris un message avant de l'envoyer.");
    if (message.length > MAX_MESSAGE_LENGTH) throw new HttpError(400, "Le message est trop long (1 200 caractères maximum).");

    const people = await prisma.participant.findMany({ where: { eventId: event.id, status: { not: "DECLINED" } }, include: { user: contactUser } });
    if (!people.some(reachable)) throw new HttpError(409, "Personne dans le groupe ne peut être prévenu pour le moment.");

    const sentAt = new Date();
    const canSend = await prisma.event.updateMany({
      where: {
        id: event.id,
        organizerId: user.id,
        OR: [
          { lastAnnouncementAt: null },
          { lastAnnouncementAt: { lt: new Date(sentAt.getTime() - ANNOUNCEMENT_COOLDOWN_MS) } },
        ],
      },
      data: { lastAnnouncementAt: sentAt },
    });
    if (canSend.count !== 1) throw new HttpError(429, "Attends une minute avant d'envoyer un autre message au groupe.");

    const safeMessage = escapeHtml(message).replace(/\r\n|\r|\n/g, "<br/>");
    const exchangeDate = event.exchangeDate.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    const { total, sent } = await notifyGroup(event.id, (p) => ({
      path: p.userId ? `/evenements/${event.id}` : personalPath(p.inviteCode, p.claimToken),
      push: { title: `Message pour « ${event.name} »`, body: message },
      mail: {
        subject: `Message du groupe « ${event.name} » · Secret Santa`,
        title: `Un mot pour « ${event.name} »`,
        body: `${safeMessage}<br/><br/><span style="color:#756968">Échange prévu le ${escapeHtml(exchangeDate)}.</span>`,
        text: `${message}\n\nÉchange prévu le ${exchangeDate}.`,
        cta: "Ouvrir mon Secret Santa",
      },
      // Le message n'est gardé nulle part dans l'app, et la notification le coupe.
      alwaysMail: true,
      skipPush: p.userId === user.id,
    }));

    if (sent === 0) {
      await prisma.event.updateMany({
        where: { id: event.id, organizerId: user.id, lastAnnouncementAt: sentAt },
        data: { lastAnnouncementAt: null },
      });
    }

    return { sent, failed: total - sent, recipientCount: total, sentAt: sentAt.toISOString() };
  },
});
