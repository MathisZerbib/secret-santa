import { api, requireUser, HttpError, int, jsonLines, str } from "@/lib/secret-santa/server";
import { addPhotos, searchIdeas } from "@/lib/secret-santa/productSearch";
import { amendSearch, cachedSearch, ideasKey } from "@/lib/secret-santa/searchCache";
import { searchKey } from "@/lib/secret-santa/wishes";

export const config = { maxDuration: 25, supportsResponseStreaming: true };

/** Des produits précis à proposer avant la recherche complète : les noms d'abord, puis une ligne à chaque photo trouvée. */
export default api({
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    const title = str(req.body?.title, 150);
    if (!title) throw new HttpError(400, "Écris d'abord ce que tu cherches.");
    const wants = str(req.body?.wants, 100) ?? "";
    const [max, min] = [int(req.body?.priceMax), int(req.body?.priceMin)];
    const key = ideasKey(searchKey({ title, wants, priceMax: max, priceMin: min, url: null }));
    const found = await cachedSearch({
      userId: user.id, key,
      fresh: 7, perDay: 120, isEmpty: (r) => !r.ideas.length,
      run: () => searchIdeas({ title, wants, max, min: min !== null && (max === null || min < max) ? min : null }),
    });
    const send = jsonLines(res);
    send(found);
    if (!found.precise) {
      try {
        if (await addPhotos(found.ideas, () => send(found))) await amendSearch(key, found);
      } catch (e) {
        console.error("Photos des pistes", e); // les noms sont partis, ils suffisent
      }
    }
    res.end();
  },
});
