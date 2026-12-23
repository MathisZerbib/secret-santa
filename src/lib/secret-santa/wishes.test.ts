import { test } from "node:test";
import assert from "node:assert/strict";
import { closedWishes, parseWishes, searchKey, wishText } from "./wishes";

const titles = (s: string) => parseWishes(s).map((w) => w.title);

test("découpe la phrase d'exemple", () => {
  const r = parseWishes("un arbre à chat, une tomme de fromage, un masque FPV analogique de la marque X");
  assert.deepEqual(r.map((w) => w.title), ["Arbre à chat", "Tomme de fromage", "Masque FPV analogique de la marque X"]);
  assert.deepEqual(r.map((w) => w.category), ["HOME", "FOOD", "TECH"]);
});
test("« et » ne coupe que devant un article", () => {
  assert.deepEqual(titles("un coffret thé et café et des chaussettes"), ["Coffret thé et café", "Chaussettes"]);
});
test("comprend les prix", () => {
  const r = parseWishes("des gants à 25 €, un plaid entre 30 et 40 euros, un roman (moins de 10€)");
  assert.deepEqual(r.map((w) => [w.title, w.priceMin, w.priceMax]), [["Gants", 25, 25], ["Plaid", 30, 40], ["Roman", null, 10]]);
});
test("garde les liens et retire les formules", () => {
  const r = parseWishes("J'aimerais bien une bougie https://exemple.fr/bougie,verte\nle dernier Joël Dicker");
  assert.equal(r[0].title, "Bougie");
  assert.equal(r[0].url, "https://exemple.fr/bougie");
  assert.equal(r.at(-1)?.title, "Le dernier Joël Dicker");
});
test("texte vide", () => assert.deepEqual(parseWishes("  , ; "), []));
test("pendant la frappe, aucune étiquette pour un mot inachevé", () => {
  assert.deepEqual(titles("un arbre à chat, une"), ["Arbre à chat"]);
  assert.deepEqual(titles("un polar à"), ["Polar"]);
  const text = "un arbre à chat, une tomme de fromage, un masque FPV et un polar à 10 €, ";
  const seen = new Set<string>();
  for (let n = 1, count = 0; n <= text.length; n++) {
    const wishes = parseWishes(text.slice(0, n));
    const closed = closedWishes(text.slice(0, n), wishes.length);
    assert.ok(closed >= count, "une étiquette affichée ne disparaît pas");
    count = closed;
    wishes.slice(0, closed).forEach((w) => seen.add(w.title));
  }
  assert.deepEqual([...seen], ["Arbre à chat", "Tomme de fromage", "Masque FPV", "Polar"]);
});
test("réécrire une envie garde son prix et son lien", () => {
  const text = "un polar à 10 €, un plaid entre 30 et 40 €, un roman à moins de 15 €, une lampe à plus de 20 €, une bougie https://exemple.fr/b";
  const once = parseWishes(text);
  assert.equal(once.length, 5);
  assert.deepEqual(parseWishes(once.map(wishText).join(", ")), once);
});
test("une même recherche garde la même clé de cache", () => {
  const key = (title: string, priceMax: number | null = null) => searchKey({ title, priceMax, url: null });
  assert.equal(key("DJI O4 Pro"), key(" dji  o4 pro"));
  assert.equal(key("Théière"), key("theiere"));
  assert.notEqual(key("DJI O4"), key("DJI O4 Pro"));
  assert.notEqual(key("Polar", 10), key("Polar"));
});
