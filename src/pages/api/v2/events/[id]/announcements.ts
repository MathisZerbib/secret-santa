import { api, requireUser, prisma, HttpError, loadEventFor } from "@/lib/secret-santa/server";
import { personalPath } from "@/lib/secret-santa/service";
import { appUrl, escapeHtml, sendMail } from "@/lib/secret-santa/mail";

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

    const participants = await prisma.participant.findMany({
      where: { eventId: event.id, status: { not: "DECLINED" }, email: { not: null } },
      include: { user: { select: { notifyEmail: true } } },
    });
    const recipients = participants.filter((participant) => !participant.userId || participant.user?.notifyEmail);
    if (recipients.length === 0) throw new HttpError(409, "Personne dans le groupe ne peut recevoir d'e-mail pour le moment.");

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
    const deliveries = await Promise.all(recipients.map((participant) => {
      const email = participant.email!;
      const destination = participant.userId
        ? appUrl(`/evenements/${event.id}`)
        : appUrl(personalPath(event.inviteCode, participant.claimToken));
      return sendMail({
        to: email,
        subject: `Message du groupe « ${event.name} » · Secret Santa`,
        title: `Un mot pour « ${event.name} »`,
        body: `${safeMessage}<br/><br/><span style="color:#756968">Échange prévu le ${escapeHtml(exchangeDate)}.</span>`,
        text: `${message}\n\nÉchange prévu le ${exchangeDate}.`,
        cta: { label: "Ouvrir mon Secret Santa", href: destination },
      });
    }));

    const sent = deliveries.filter(Boolean).length;
    if (sent === 0) {
      await prisma.event.updateMany({
        where: { id: event.id, organizerId: user.id, lastAnnouncementAt: sentAt },
        data: { lastAnnouncementAt: null },
      });
    }

    return { sent, failed: deliveries.length - sent, recipientCount: deliveries.length, sentAt: sentAt.toISOString() };
  },
});
