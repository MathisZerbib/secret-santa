import { api, requireUser, HttpError, int, str } from "@/lib/secret-santa/server";
import { searchIdeas } from "@/lib/secret-santa/productSearch";
import { cachedSearch, IDEAS } from "@/lib/secret-santa/searchCache";
import { searchKey } from "@/lib/secret-santa/wishes";

export const config = { maxDuration: 15 };

/** Des produits précis à proposer avant la recherche complète. Une seule requête web, aucune page lue. */
export default api({
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    const title = str(req.body?.title, 150);
    if (!title) throw new HttpError(400, "Écris d'abord ce que tu cherches.");
    const maxPrice = int(req.body?.priceMax);
    return cachedSearch({
      userId: user.id, key: IDEAS + searchKey({ title, priceMax: maxPrice, url: null }),
      fresh: 7, perDay: 120, isEmpty: (r) => !r.ideas.length,
      run: () => searchIdeas(title, maxPrice),
    });
  },
});
