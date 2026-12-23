import { api, requireUser, prisma, HttpError, int, str, url } from "@/lib/secret-santa/server";
import type { IdeaResult } from "@/lib/secret-santa/ideas";
import type { ProductResult } from "@/lib/secret-santa/products";
import { searchProduct } from "@/lib/secret-santa/productSearch";
import { cachedSearch, IDEAS } from "@/lib/secret-santa/searchCache";
import { searchKey } from "@/lib/secret-santa/wishes";

// Une recherche lit plusieurs boutiques, une dizaine de secondes : au-delà de la limite par défaut de Vercel.
export const config = { maxDuration: 30, supportsResponseStreaming: true };

/** La page d'une piste, seulement si le serveur l'a lui-même proposée : le cache est partagé, personne ne doit y glisser une adresse. */
async function ideaPage(v: unknown): Promise<string | null> {
  const { key, url: page } = (v ?? {}) as { key?: unknown; url?: unknown };
  if (typeof key !== "string" || typeof page !== "string") return null;
  const row = await prisma.productSearch.findFirst({ where: { query: (IDEAS + key).slice(0, 300) }, orderBy: { createdAt: "desc" } });
  return (row?.result as unknown as IdeaResult | undefined)?.ideas.some((i) => i.url === page) ? page : null;
}

/** Répond une fiche par ligne : la première dès qu'une boutique est lue, la dernière est complète. */
export default api({
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    const title = str(req.body?.title, 150);
    if (!title) throw new HttpError(400, "Écris d'abord ce que tu cherches.");
    const link = url(req.body?.url);
    const maxPrice = int(req.body?.priceMax);
    const send = (r: ProductResult) => {
      if (res.writableEnded || res.destroyed) return;
      // « no-transform » : sans compression, chaque ligne part tout de suite.
      if (!res.headersSent) res.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" });
      res.write(`${JSON.stringify(r)}\n`);
    };
    try {
      const result = await cachedSearch({
        userId: user.id, key: searchKey({ title, priceMax: maxPrice, url: link }),
        fresh: 2, // les prix bougent
        perDay: 40, isEmpty: (r) => !r.options.length,
        run: async () => searchProduct(title, link, maxPrice, { first: await ideaPage(req.body?.idea), onPartial: send }),
      });
      if (!result.options.length) throw new HttpError(404, "Rien trouvé.");
      send(result);
      res.end();
    } catch (e) {
      // Une fiche est déjà partie : elle reste valable, on s'arrête là.
      if (!res.headersSent) throw e;
      console.error("Recherche produit", e);
      res.end();
    }
  },
});
