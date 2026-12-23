import { api, requireUser, prisma, HttpError, loadEventFor } from "@/lib/secret-santa/server";
import { canSeeWall } from "@/lib/secret-santa/souvenirs";

export default api({
  // Photo d'un cadeau reçu : pour le groupe seulement, une fois le secret levé.
  GET: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, me } = await loadEventFor(String(req.query.id), user.id);
    if (!(await canSeeWall(event, me?.id))) throw new HttpError(403, "Découvre d'abord ton Secret Santa.");
    const photo = await prisma.giftPhoto.findFirst({ where: { assignmentId: String(req.query.gift), assignment: { eventId: event.id } } });
    if (!photo) throw new HttpError(404, "Photo introuvable.");
    res.setHeader("Content-Type", photo.type);
    res.setHeader("X-Content-Type-Options", "nosniff");
    // L'adresse change à chaque nouvelle photo.
    res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
    res.status(200).send(photo.data);
  },
});
