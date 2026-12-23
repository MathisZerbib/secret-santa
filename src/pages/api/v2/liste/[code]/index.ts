import { getServerSession } from "next-auth/next";
import { authOptions } from "@/pages/api/auth/[...nextauth]";
import { parseDay } from "@/lib/secret-santa/birthdays";
import { listName } from "@/lib/secret-santa/listTitle";
import { HttpError, api, prisma } from "@/lib/secret-santa/server";
import { deviceKey } from "@/lib/secret-santa/sharedList";

/** Ce qu'un proche sait d'une envie : prise par lui, ou par quelqu'un d'autre. */
export type Taken = Record<string, "me" | "other">;

/** Réservations d'une liste partagée, sans compte. look | take | leave */
export default api({
  // De quoi noter l'anniversaire de cette personne : rien que la page ne montre déjà.
  GET: async (req) => {
    const owner = await prisma.user.findUnique({ where: { listCode: String(req.query.code) }, select: { name: true, nickname: true, listBirthday: true } });
    if (!owner) throw new HttpError(404, "Cette liste n'est plus partagée.");
    return { name: listName(owner), birthday: parseDay(owner.listBirthday) };
  },
  POST: async (req, res) => {
    const code = String(req.query.code);
    const b = req.body ?? {};
    const key = deviceKey(b.key);
    const owner = await prisma.user.findUnique({ where: { listCode: code }, select: { id: true } });
    if (!owner) throw new HttpError(404, "Cette liste n'est plus partagée.");
    const session = await getServerSession(req, res, authOptions);
    if (session?.user?.id === owner.id) throw new HttpError(403, "C'est ta liste : ce que tes proches réservent reste une surprise.");

    if (b.action === "look") {
      // Sans demande explicite, seulement ses propres réservations : le propriétaire peut ouvrir son lien sans être connecté.
      const items = await prisma.wishlistItem.findMany({ where: { userId: owner.id, takenKey: b.all === true ? { not: null } : key }, select: { id: true, takenKey: true } });
      return Object.fromEntries(items.map((i) => [i.id, i.takenKey === key ? "me" : "other"])) satisfies Taken;
    }
    const where = { id: String(b.itemId), userId: owner.id };
    if (b.action === "take") {
      const item = await prisma.wishlistItem.findFirst({ where, select: { id: true } });
      if (!item) throw new HttpError(404, "Cette envie n'est plus dans la liste.");
      await prisma.wishlistItem.updateMany({ where: { ...where, takenKey: null }, data: { takenKey: key } });
      // Une envie déjà réservée par le Secret Santa reste prenable : le dire ici le révélerait au propriétaire. C'est le Secret Santa qui est prévenu.
      const mine = await prisma.wishlistItem.count({ where: { ...where, takenKey: key } });
      return { [item.id]: mine ? "me" : "other" } satisfies Taken;
    }
    if (b.action === "leave") {
      await prisma.wishlistItem.updateMany({ where: { ...where, takenKey: key }, data: { takenKey: null } });
      return {} satisfies Taken;
    }
    throw new HttpError(400, "Action inconnue.");
  },
});
