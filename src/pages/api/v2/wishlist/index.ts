import { Prisma } from "@prisma/client";
import { isOwnPhoto, photoPath, readPhoto } from "@/lib/secret-santa/photo";
import { cleanOffers, webUrl } from "@/lib/secret-santa/products";
import { api, requireUser, prisma, HttpError, str, int, url } from "@/lib/secret-santa/server";

export const CATEGORIES = ["FASHION", "BEAUTY", "HOME", "CULTURE", "FOOD", "TECH", "EXPERIENCE", "OTHER"] as const;

const offersJson = (v: unknown) => {
  const offers = cleanOffers(v);
  return offers.length ? (offers as unknown as Prisma.InputJsonArray) : Prisma.DbNull;
};

const photosJson = (v: unknown) => {
  const photos = [...new Set((Array.isArray(v) ? v : []).flatMap((u) => webUrl(u)?.toString() ?? []))].slice(0, 8);
  return photos.length ? photos : Prisma.DbNull;
};

/** Enregistre la photo de l'envie : la sienne (image envoyée), un lien, ou rien. Absente ou inchangée : on n'y touche pas. */
export async function savePhoto(db: Prisma.TransactionClient, itemId: string, v: unknown) {
  if (v === undefined || isOwnPhoto(v)) return;
  if (typeof v === "string" && v.startsWith("data:")) {
    const photo = readPhoto(v);
    if (!photo) throw new HttpError(400, "Cette photo est illisible ou trop lourde.");
    await db.wishPhoto.upsert({ where: { itemId }, create: { itemId, ...photo }, update: photo });
    await db.wishlistItem.update({ where: { id: itemId }, data: { imageUrl: photoPath(itemId, Date.now()) } });
    return;
  }
  await db.wishPhoto.deleteMany({ where: { itemId } });
  await db.wishlistItem.update({ where: { id: itemId }, data: { imageUrl: url(v) } });
}

export function parseItem(b: Record<string, unknown>) {
  return {
    title: str(b.title, 150),
    description: str(b.description, 1000),
    url: url(b.url),
    category: (CATEGORIES as readonly string[]).includes(String(b.category)) ? (b.category as (typeof CATEGORIES)[number]) : "OTHER",
    priceMin: int(b.priceMin),
    priceMax: int(b.priceMax),
    // Absent : on ne touche pas aux boutiques déjà enregistrées.
    ...(b.offers === undefined ? {} : { offers: offersJson(b.offers) }),
    ...(b.photos === undefined ? {} : { photos: photosJson(b.photos) }),
  };
}

export default api({
  GET: async (req, res) => {
    const user = await requireUser(req, res);
    // `reservedById` n'est jamais renvoyé au propriétaire : la surprise reste intacte.
    return prisma.wishlistItem.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, description: true, url: true, imageUrl: true, category: true, priceMin: true, priceMax: true, offers: true, photos: true },
    });
  },
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    const data = parseItem(req.body ?? {});
    if (!data.title) throw new HttpError(400, "Donne un nom à ton idée cadeau.");
    const count = await prisma.wishlistItem.count({ where: { userId: user.id } });
    if (count >= 100) throw new HttpError(400, "Ta liste est pleine (100 idées max).");
    const title = data.title;
    return prisma.$transaction(async (db) => {
      const item = await db.wishlistItem.create({ data: { ...data, title, userId: user.id } });
      await savePhoto(db, item.id, req.body.imageUrl);
      return { id: item.id };
    });
  },
});
