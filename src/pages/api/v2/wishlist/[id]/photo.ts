import { api, requireUser, prisma, HttpError } from "@/lib/secret-santa/server";

export default api({
  // Visible par son propriétaire et par la personne qui l'a tiré au sort, comme le reste de la liste.
  GET: async (req, res) => {
    const user = await requireUser(req, res);
    const photo = await prisma.wishPhoto.findFirst({
      where: {
        itemId: String(req.query.id),
        item: { user: { OR: [{ id: user.id }, { participations: { some: { receiving: { giver: { userId: user.id } } } } }] } },
      },
    });
    if (!photo) throw new HttpError(404, "Photo introuvable.");
    res.setHeader("Content-Type", photo.type);
    res.setHeader("X-Content-Type-Options", "nosniff");
    // L'adresse change à chaque nouvelle photo.
    res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
    res.status(200).send(photo.data);
  },
});
