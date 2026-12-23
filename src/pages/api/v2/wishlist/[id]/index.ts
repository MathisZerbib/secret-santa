import { api, requireUser, prisma, HttpError } from "@/lib/secret-santa/server";
import { parseItem, savePhoto } from "../index";

export default api({
  PATCH: async (req, res) => {
    const user = await requireUser(req, res);
    const b = req.body ?? {};
    const id = String(req.query.id);
    if (!(await prisma.wishlistItem.count({ where: { id, userId: user.id } }))) throw new HttpError(404, "Idée introuvable.");
    // Changer seulement la photo, sans renvoyer toute l'envie.
    if (Object.keys(b).every((k) => k === "imageUrl")) {
      await prisma.$transaction((db) => savePhoto(db, id, b.imageUrl));
      return { ok: true };
    }
    const data = parseItem(b);
    // Les boutiques trouvées après l'ajout : rien d'autre ne change.
    if (Object.keys(b).length && Object.keys(b).every((k) => ["offers", "photos", "priceMin", "priceMax"].includes(k))) {
      const { offers, photos, priceMin, priceMax } = data;
      await prisma.wishlistItem.update({ where: { id }, data: { offers, photos, priceMin, priceMax } });
      return { ok: true };
    }
    const title = data.title;
    if (!title) throw new HttpError(400, "Donne un nom à ton idée cadeau.");
    await prisma.$transaction(async (db) => {
      await db.wishlistItem.update({ where: { id }, data: { ...data, title } });
      await savePhoto(db, id, b.imageUrl);
    });
    return { ok: true };
  },
  DELETE: async (req, res) => {
    const user = await requireUser(req, res);
    await prisma.wishlistItem.deleteMany({ where: { id: String(req.query.id), userId: user.id } });
    return { ok: true };
  },
});
