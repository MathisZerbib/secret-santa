import { HttpError, api, prisma } from "@/lib/secret-santa/server";

export default api({
  // Visible sans compte tant que la liste est partagée.
  GET: async (req, res) => {
    const photo = await prisma.wishPhoto.findFirst({ where: { itemId: String(req.query.id), item: { user: { listCode: String(req.query.code) } } } });
    if (!photo) throw new HttpError(404, "Photo introuvable.");
    res.setHeader("Content-Type", photo.type);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, max-age=86400");
    res.status(200).send(photo.data);
  },
});
