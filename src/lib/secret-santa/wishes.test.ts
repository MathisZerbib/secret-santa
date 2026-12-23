import { test } from "node:test";
import assert from "node:assert/strict";
import { parseWishes } from "./wishes";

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
