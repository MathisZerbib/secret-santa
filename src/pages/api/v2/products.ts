import { api, requireUser, HttpError, int, str, url } from "@/lib/secret-santa/server";
import { searchProduct } from "@/lib/secret-santa/productSearch";
import { cachedSearch } from "@/lib/secret-santa/searchCache";
import { searchKey } from "@/lib/secret-santa/wishes";

// Une recherche lit plusieurs boutiques, une dizaine de secondes : au-delà de la limite par défaut de Vercel.
export const config = { maxDuration: 30 };

export default api({
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    const title = str(req.body?.title, 150);
    if (!title) throw new HttpError(400, "Écris d'abord ce que tu cherches.");
    const link = url(req.body?.url);
    const maxPrice = int(req.body?.priceMax);
    const result = await cachedSearch({
      userId: user.id, key: searchKey({ title, priceMax: maxPrice, url: link }),
      fresh: 2, // les prix bougent
      perDay: 40, isEmpty: (r) => !r.options.length,
      run: () => searchProduct(title, link, maxPrice),
    });
    if (!result.options.length) throw new HttpError(404, "Rien trouvé.");
    return result;
  },
});
