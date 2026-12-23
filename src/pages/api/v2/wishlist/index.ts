import { Prisma } from "@prisma/client";
import { cleanOffers } from "@/lib/secret-santa/products";
import { api, requireUser, prisma, HttpError, str, int, url } from "@/lib/secret-santa/server";

export const CATEGORIES = ["FASHION", "BEAUTY", "HOME", "CULTURE", "FOOD", "TECH", "EXPERIENCE", "OTHER"] as const;

const offersJson = (v: unknown) => {
  const offers = cleanOffers(v);
  return offers.length ? (offers as unknown as Prisma.InputJsonArray) : Prisma.DbNull;
};

export function parseItem(b: Record<string, unknown>) {
  return {
    title: str(b.title, 150),
    description: str(b.description, 1000),
    url: url(b.url),
    imageUrl: url(b.imageUrl),
    category: (CATEGORIES as readonly string[]).includes(String(b.category)) ? (b.category as (typeof CATEGORIES)[number]) : "OTHER",
    priceMin: int(b.priceMin),
    priceMax: int(b.priceMax),
    // Absent : on ne touche pas aux boutiques déjà enregistrées.
    ...(b.offers === undefined ? {} : { offers: offersJson(b.offers) }),
  };
}

export default api({
  GET: async (req, res) => {
    const user = await requireUser(req, res);
    // `reservedById` n'est jamais renvoyé au propriétaire : la surprise reste intacte.
    return prisma.wishlistItem.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, description: true, url: true, imageUrl: true, category: true, priceMin: true, priceMax: true, offers: true },
    });
  },
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    const data = parseItem(req.body ?? {});
    if (!data.title) throw new HttpError(400, "Donne un nom à ton idée cadeau.");
    const count = await prisma.wishlistItem.count({ where: { userId: user.id } });
    if (count >= 100) throw new HttpError(400, "Ta liste est pleine (100 idées max).");
    const item = await prisma.wishlistItem.create({ data: { ...data, title: data.title, userId: user.id } });
    return { id: item.id };
  },
});
