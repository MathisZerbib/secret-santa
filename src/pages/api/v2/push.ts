import { api, requireUser, prisma, HttpError, str } from "@/lib/secret-santa/server";
import { isPushEndpoint, vapidKeys } from "@/lib/secret-santa/push";

const MAX_DEVICES = 10;

export default api({
  // Clé publique avec laquelle le navigateur s'abonne.
  GET: async (req, res) => {
    await requireUser(req, res);
    return { key: vapidKeys().publicKey };
  },
  // Cet appareil appartient désormais à la personne connectée.
  POST: async (req, res) => {
    const u = await requireUser(req, res);
    const { endpoint, keys } = req.body ?? {};
    const p256dh = str(keys?.p256dh, 200);
    const auth = str(keys?.auth, 100);
    if (!isPushEndpoint(endpoint) || !p256dh || !auth) throw new HttpError(400, "Ce navigateur ne peut pas recevoir de notifications.");
    await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { userId: u.id, endpoint, p256dh, auth },
      update: { userId: u.id, p256dh, auth },
    });
    const old = await prisma.pushSubscription.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, skip: MAX_DEVICES, select: { id: true } });
    if (old.length) await prisma.pushSubscription.deleteMany({ where: { id: { in: old.map((d) => d.id) } } });
    return { ok: true };
  },
  DELETE: async (req, res) => {
    const u = await requireUser(req, res);
    await prisma.pushSubscription.deleteMany({ where: { userId: u.id, endpoint: String(req.body?.endpoint) } });
    return { ok: true };
  },
});
