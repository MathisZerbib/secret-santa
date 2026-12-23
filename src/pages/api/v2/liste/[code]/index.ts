import type { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/pages/api/auth/[...nextauth]";
import { parseDay } from "@/lib/secret-santa/birthdays";
import { MAX_MEMBERS, readAmount, type TakenState } from "@/lib/secret-santa/giftGroup";
import { listName } from "@/lib/secret-santa/listTitle";
import { HttpError, api, prisma, str } from "@/lib/secret-santa/server";
import { deviceKey } from "@/lib/secret-santa/sharedList";

export type Taken = Record<string, TakenState>;

const select = {
  id: true, takenKey: true, groupGoal: true,
  shares: { orderBy: [{ createdAt: "asc" }, { key: "asc" }], select: { key: true, name: true, amount: true } },
} satisfies Prisma.WishlistItemSelect;
type Row = Prisma.WishlistItemGetPayload<{ select: typeof select }>;

/** Ce que voit cet appareil. Les empreintes (`key`) restent ici. */
function show(i: Row, key: string): Taken {
  if (i.shares.length) return { [i.id]: { goal: i.groupGoal ?? 0, members: i.shares.map((s) => ({ name: s.name, amount: s.amount, me: s.key === key, buyer: s.key === i.takenKey })) } };
  return i.takenKey ? { [i.id]: i.takenKey === key ? "me" : "other" } : {};
}

/** Réservations d'une liste partagée, sans compte. look | take | leave | join | buy */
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
      const which: Prisma.WishlistItemWhereInput = typeof b.itemId === "string" ? { id: b.itemId } : b.all === true ? { takenKey: { not: null } } : { OR: [{ takenKey: key }, { shares: { some: { key } } }] };
      const items = await prisma.wishlistItem.findMany({ where: { AND: [{ userId: owner.id }, which] }, select });
      return Object.assign({}, ...items.map((i) => show(i, key))) as Taken;
    }
    if (!["take", "leave", "join", "buy"].includes(b.action)) throw new HttpError(400, "Action inconnue.");

    const id = String(b.itemId);
    return prisma.$transaction(async (tx) => {
      // Deux proches qui touchent la même envie en même temps passent l'un après l'autre.
      await tx.$queryRaw`SELECT "id" FROM "WishlistItem" WHERE "id" = ${id} FOR UPDATE`;
      const read = () => tx.wishlistItem.findFirst({ where: { id, user: { listCode: code } }, select }); // Relu ici : le partage a pu s'arrêter entre-temps.
      const item = await read();
      if (!item) throw new HttpError(404, "Cette envie n'est plus dans la liste.");
      const update = (data: Prisma.WishlistItemUpdateInput) => tx.wishlistItem.update({ where: { id }, data, select: { id: true } });
      const mine = item.shares.find((s) => s.key === key);

      if (b.action === "take") {
        // Une envie déjà réservée par le Secret Santa reste prenable : le dire ici le révélerait au propriétaire. C'est le Secret Santa qui est prévenu.
        if (!item.takenKey) await update({ takenKey: key });
      } else if (b.action === "leave") {
        if (mine) {
          await tx.giftShare.delete({ where: { itemId_key: { itemId: id, key } } });
          const [next] = item.shares.filter((s) => s.key !== key);
          // L'achat passe à la personne présente depuis le plus longtemps. Sans personne, l'envie redevient libre.
          if (!next) await update({ takenKey: null, groupGoal: null });
          else if (item.takenKey === key) await update({ takenKey: next.key });
        } else if (item.takenKey === key) await update({ takenKey: null });
      } else if (b.action === "buy") {
        if (!mine) throw new HttpError(409, "Dis d'abord combien tu mets.");
        await update({ takenKey: key });
      } else if (item.shares.length || !item.takenKey || item.takenKey === key) {
        const name = str(b.name, 40);
        const amount = readAmount(b.amount);
        const goal = readAmount(b.goal);
        if (!name) throw new HttpError(400, "Écris ton prénom, pour que les autres sachent qui participe.");
        if (!amount) throw new HttpError(400, "Écris un montant d'au moins 1 €.");
        if (!mine && item.shares.length >= MAX_MEMBERS) throw new HttpError(400, `Vous êtes déjà ${MAX_MEMBERS} à participer, c'est le maximum.`);
        if (!item.shares.length) {
          if (!goal) throw new HttpError(400, "Indique le prix du cadeau.");
          await update({ takenKey: key, groupGoal: goal });
        } else if (goal && item.takenKey === key) await update({ groupGoal: goal }); // Seule la personne qui achète corrige le prix.
        await tx.giftShare.upsert({ where: { itemId_key: { itemId: id, key } }, create: { itemId: id, key, name, amount }, update: { name, amount } });
      } // Sinon quelqu'un l'offre déjà seul : la réponse le dit.
      return show((await read())!, key);
    });
  },
});
