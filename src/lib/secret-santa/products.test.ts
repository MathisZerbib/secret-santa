import { test } from "node:test";
import assert from "node:assert/strict";
import { buildResult, checkedPrice, cleanOffers, offerRange, pagePrices, withinBudget, type PageReading } from "./products";
import { pickPages } from "./productSearch";

const page = (url: string, name: string, price: number | undefined, text: string, more: Partial<PageReading> = {}, answer = {}): PageReading => ({
  url, text, ...more, answer: { is_shop_page: true, match: true, name, summary: "Caméra pour drone.", category: "TECH", shop: "", price, ...answer },
});

test("lit les prix écrits de toutes les façons, sauf hors taxe", () => {
  const p = pagePrices("Prix : 1\u202f299,90 € ou 239€00, € 45.50, 19 EUR, 1.099 €, 12,5 €, 207,50 € HT, €99.00 Tax excluded. Réf 777");
  assert.deepEqual([...p].sort((a, b) => a - b), [12.5, 19, 45.5, 239, 1099, 1299.9]);
});
test("un prix absent de la page n'est pas affiché, un prix hors taxe est corrigé", () => {
  assert.equal(checkedPrice(239, "239,00 €"), 239);
  assert.equal(checkedPrice(99, "249 €"), null);
  assert.equal(checkedPrice(207.5, "€249.00 Tax included. 207.50 €"), 249);
  assert.equal(checkedPrice("239", "239 €"), null);
});
test("une demande précise : une fiche, plusieurs boutiques, la moins chère d'abord", () => {
  const r = buildResult([
    page("https://a.fr/o4", "DJI O4 Air Unit Pro", 249, "249 €"),
    page("https://b.fr/o4", "DJI O4 Pro", 236.55, "236,55 €"),
    page("https://b.fr/o4-bis", "DJI O4 Pro", 300, "300 €"),
    page("https://c.de/o4", "DJI O4 Pro", 200, "200 €"),
  ]);
  assert.equal(r.options.length, 1);
  assert.deepEqual(r.options[0].offers.map((o) => [o.shop, o.price]), [["B", 236.55], ["A", 249]]);
  assert.deepEqual(offerRange(r.options[0].offers), { min: 237, max: 249 });
});
test("une demande vague : plusieurs modèles au choix", () => {
  const r = buildResult([page("https://a.fr/1", "Zoofari arbre à chat", 12, "12 €"), page("https://b.fr/1", "Arbre à chat Amaryllis L", 149, "149 €")]);
  assert.deepEqual(r.options.map((o) => o.name), ["Zoofari arbre à chat", "Arbre à chat Amaryllis L"]);
});
test("articles et accessoires écartés, étranger seulement à défaut", () => {
  assert.equal(buildResult([page("https://a.fr/test", "X Y", 1, "1 €", {}, { is_shop_page: false }), page("https://a.fr/antenne", "X Y", 1, "1 €", {}, { match: false }), { url: "https://z.fr", text: "" }]).options.length, 0);
  assert.equal(buildResult([page("https://c.de/o4", "DJI O4 Pro", 200, "200 €")]).options[0].offers.length, 1);
});
test("photos : celle de la page d'abord, en https, sans logo", () => {
  const r = buildResult([page("https://a.fr/o4", "DJI O4 Pro", 1, "", { image: "http://a.fr/o4.jpg", images: ["https://a.fr/logo-1.jpg", "https://a.fr/2.webp"] }, { image: "https://a.fr/recherche?q=o4" })]);
  assert.deepEqual(r.options[0].images, ["https://a.fr/o4.jpg"]);
  assert.deepEqual(buildResult([page("https://a.fr/o4", "DJI O4 Pro", 1, "", { images: ["https://a.fr/logo-1.jpg", "https://a.fr/2.webp"] })]).options[0].images, ["https://a.fr/2.webp"]);
});
test("les codes d'affiliation des autres sont retirés", () => {
  assert.equal(buildResult([page("https://a.fr/o4?aff=12&utm_source=x&taille=m", "DJI O4 Pro", 1, "")]).options[0].offers[0].url, "https://a.fr/o4?taille=m");
});
test("pages à lire : le lien donné, puis la France, deux par site", () => {
  assert.deepEqual(pickPages(["https://x.de/1", "https://youtube.com/w", "https://a.fr/1", "https://a.fr/2", "https://a.fr/3"], "https://moi.com/p"), ["https://moi.com/p", "https://a.fr/1", "https://a.fr/2", "https://x.de/1"]);
});
test("les liens dangereux sont refusés", () => assert.deepEqual(cleanOffers([{ shop: "x", url: "javascript:alert(1)" }, null, "a"]), []));
test("même nom mais prix du simple au double : deux fiches", () => {
  assert.equal(buildResult([page("https://a.fr/1", "Bougie Figuier", 40, "40 €"), page("https://b.fr/1", "Bougie Figuier", 190, "190 €")]).options.length, 2);
});
test("nom de boutique : celui de l'IA s'il correspond au site", () => {
  assert.deepEqual(cleanOffers([{ shop: "E.Leclerc", url: "https://www.carrefour.fr/p" }, { shop: "Boutique DJI Paris", url: "https://boutique.dji-paris.com/x" }, { shop: "", url: "https://store.dji.com/fr" }]).map((o) => o.shop), ["Carrefour", "Boutique DJI Paris", "Dji"]);
});
test("un résumé étranger est remplacé par le français, et le nom reste lisible", () => {
  const r = buildResult([
    page("https://a.com/1", "GEPRC Cinebot35 Drohne kaufen", 500, "500 €", {}, { summary: "Leistungsstarke Drohne für Filmaufnahmen mit ELRS." }),
    page("https://b.com/2", "GEPRC Cinebot35 Drone", 510, "510 €", {}, { summary: "Un drone pour filmer avec une image stable." }),
  ]);
  assert.deepEqual([r.options.length, r.options[0].name, r.options[0].summary], [1, "GEPRC Cinebot35 Drone", "Un drone pour filmer avec une image stable."]);
});
test("un budget écarte les boutiques trop chères, sauf s'il ne reste rien", () => {
  const r = buildResult([page("https://a.fr/1", "GEPRC Cinebot35", 458, "458 €"), page("https://b.fr/2", "GEPRC Cinebot35", 615, "615 €")]);
  assert.deepEqual(withinBudget(r, 600).options[0].offers.map((o) => o.price), [458]);
  assert.equal(withinBudget(r, 100), r);
});
