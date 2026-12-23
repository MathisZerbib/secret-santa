import type { Prisma } from "@prisma/client";
import { api, requireUser, prisma, HttpError, int, str, url } from "@/lib/secret-santa/server";
import { searchProduct } from "@/lib/secret-santa/productSearch";
import type { ProductResult } from "@/lib/secret-santa/products";
import { searchKey } from "@/lib/secret-santa/wishes";

// Une recherche lit plusieurs boutiques, une dizaine de secondes : au-delà de la limite par défaut de Vercel.
export const config = { maxDuration: 30 };

const DAY = 86_400_000;
const FRESH = 2 * DAY; // les prix bougent
const KEPT = 14 * DAY; // sert encore si la recherche est indisponible, avec sa date affichée
const PER_DAY = 40;

export default api({
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    const title = str(req.body?.title, 150);
    if (!title) throw new HttpError(400, "Écris d'abord ce que tu cherches.");
    const link = url(req.body?.url);
    const maxPrice = int(req.body?.priceMax);
    const key = searchKey({ title, priceMax: maxPrice, url: link });
    const none = () => new HttpError(404, "Rien trouvé.");

    // Cache partagé entre tous les utilisateurs.
    const known = await prisma.productSearch.findFirst({ where: { query: key, createdAt: { gt: new Date(Date.now() - KEPT) } }, orderBy: { createdAt: "desc" } });
    const cached = known && (known.result as unknown as ProductResult);
    if (known && cached && known.createdAt.getTime() > Date.now() - FRESH) {
      if (!cached.options.length) throw none();
      return cached;
    }
    const older = cached?.options.length ? cached : null;

    const today = await prisma.productSearch.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - DAY) } } });
    if (today >= PER_DAY) {
      if (older) return older;
      throw new HttpError(429, "Tu as beaucoup cherché aujourd'hui. La recherche revient demain.");
    }

    let result: ProductResult;
    try {
      result = await searchProduct(title, link, maxPrice);
    } catch (e) {
      console.error("Recherche produit", e);
      if (older) return older;
      throw new HttpError(502, "La recherche ne répond pas.");
    }
    // Même vide, le résultat est gardé : la recherche automatique ne la relance pas, et elle compte dans la limite du jour.
    await prisma.productSearch.create({ data: { userId: user.id, query: key, result: result as unknown as Prisma.InputJsonObject } });
    if (!result.options.length) throw none();
    return result;
  },
});
