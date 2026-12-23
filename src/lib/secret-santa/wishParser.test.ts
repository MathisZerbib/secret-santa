import { test } from "node:test";
import assert from "node:assert/strict";
import { parseWishes } from "./wishParser";

test("phrase libre → idées propres", () => {
  const w = parseWishes("un arbre à chat, une tomme de fromage, un masque FPV analogique de la marque Skyzone et un livre de cuisine (italienne) 30€");
  assert.deepEqual(w.map((x) => x.title), ["Arbre à chat", "Tomme de fromage", "Masque FPV analogique", "Livre de cuisine"]);
  assert.equal(w[0].category, "HOME");
  assert.equal(w[1].category, "FOOD");
  assert.equal(w[2].category, "TECH");
  assert.equal(w[2].description, "Marque Skyzone");
  assert.equal(w[3].description, "italienne");
  assert.equal(w[3].priceMax, 30);
});

test("listes à puces, fourchettes de prix", () => {
  const w = parseWishes("- des gants en cuir entre 40 et 60 €\n- Le dernier Dicker");
  assert.equal(w.length, 2);
  assert.equal(w[0].title, "Gants en cuir");
  assert.deepEqual([w[0].priceMin, w[0].priceMax], [40, 60]);
  assert.equal(w[1].title, "Dernier Dicker");
});
