import type { Prisma } from "@prisma/client";
import { api, requireUser, prisma, HttpError, int, str, url } from "@/lib/secret-santa/server";
import { searchProduct } from "@/lib/secret-santa/productSearch";
import type { ProductResult } from "@/lib/secret-santa/products";

// Une recherche lit plusieurs boutiques, une dizaine de secondes : au-delà de la limite par défaut de Vercel.
export const config = { maxDuration: 30 };

const DAY = 86_400_000;
const FRESH = 2 * DAY;
const PER_DAY = 40;

export default api({
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    const title = str(req.body?.title, 150);
    if (!title) throw new HttpError(400, "Écris d'abord ce que tu cherches.");
    const link = url(req.body?.url);
    const maxPrice = int(req.body?.priceMax);
    const key = [title.toLowerCase().replace(/\s+/g, " "), maxPrice ?? "", link ?? ""].join("|").slice(0, 300);

    const known = await prisma.productSearch.findFirst({ where: { query: key, createdAt: { gt: new Date(Date.now() - FRESH) } }, orderBy: { createdAt: "desc" } });
    if (known) return known.result;

    const today = await prisma.productSearch.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - DAY) } } });
    if (today >= PER_DAY) throw new HttpError(429, "Tu as beaucoup cherché aujourd'hui. La recherche revient demain.");

    let result: ProductResult;
    try {
      result = await searchProduct(title, link, maxPrice);
    } catch (e) {
      console.error("Recherche produit", e);
      throw new HttpError(502, "La recherche ne répond pas.");
    }
    if (!result.options.length) throw new HttpError(404, "Rien trouvé.");
    await prisma.productSearch.create({ data: { userId: user.id, query: key, result: result as unknown as Prisma.InputJsonObject } });
    return result;
  },
});
