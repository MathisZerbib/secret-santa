import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { searchProduct } from "./productSearch";
import type { ProductResult } from "./products";

const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Faux moteur : la recherche rend `found`, chaque page répond après son délai, ou tombe en panne. */
function fake(found: string[], pages: Record<string, { ms: number; price?: number; down?: boolean }>, searchDown = false) {
  const read: string[] = [];
  globalThis.fetch = (async (at: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (at.includes("/search")) {
      await wait(20);
      return searchDown ? new Response("panne", { status: 503 }) : Response.json({ results: found.map((url) => ({ url })) });
    }
    const url = body.urls[0] as string;
    read.push(url);
    const p = pages[url];
    await wait(p.ms);
    if (p.down) return new Response("panne", { status: 503 });
    return Response.json({ results: [{ url, status: "ok", content: `${p.price} € ajouter au panier livraison`, image: `${url}.jpg`, structured: { is_shop_page: true, match: true, name: "Casque Sony XM5", summary: "Un casque pour la maison et le train.", category: "TECH", shop: "", price: p.price } }] });
  }) as typeof fetch;
  return read;
}
const [a, b, c] = ["https://a.fr/1", "https://b.fr/2", "https://c.fr/3"];

test("la fiche part dès la première boutique, sans bouger ensuite", async () => {
  const read = fake([a, b, c], { [a]: { ms: 90, price: 200 }, [b]: { ms: 10, price: 210 }, [c]: { ms: 40, price: 220 } });
  const seen: ProductResult[] = [];
  const last = await searchProduct("casque", null, null, { first: c, onPartial: (r) => seen.push(r) });
  assert.equal(read[0], c); // la page de la piste, avant même la recherche
  assert.equal(read.length, 3); // et une seule fois
  assert.deepEqual(seen.map((r) => r.options[0].offers.length), [1, 2, 3]);
  assert.equal(new Set(seen.map((r) => r.options[0].images[0])).size, 1);
  assert.equal(last.options[0].offers.length, 3);
});
test("une page en panne ne gêne pas les autres", async () => {
  fake([a, b], { [a]: { ms: 5, down: true }, [b]: { ms: 5, price: 210 } });
  assert.equal((await searchProduct("casque", null, null)).options[0].offers.length, 1);
});
test("tout en panne : une erreur, pas « rien trouvé »", async () => {
  fake([a], { [a]: { ms: 5, down: true } });
  await assert.rejects(searchProduct("casque", null, null));
  fake([], {}, true);
  await assert.rejects(searchProduct("casque", null, null));
});
