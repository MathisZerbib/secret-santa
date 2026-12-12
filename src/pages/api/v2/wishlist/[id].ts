import { api, requireUser, prisma, HttpError } from "@/lib/secret-santa/server";
import { parseItem } from "./index";

export default api({
  PATCH: async (req, res) => {
    const user = await requireUser(req, res);
    const data = parseItem(req.body ?? {});
    if (!data.title) throw new HttpError(400, "Donne un nom à ton idée cadeau.");
    const r = await prisma.wishlistItem.updateMany({ where: { id: String(req.query.id), userId: user.id }, data: { ...data, title: data.title } });
    if (!r.count) throw new HttpError(404, "Idée introuvable.");
    return { ok: true };
  },
  DELETE: async (req, res) => {
    const user = await requireUser(req, res);
    await prisma.wishlistItem.deleteMany({ where: { id: String(req.query.id), userId: user.id } });
    return { ok: true };
  },
});
