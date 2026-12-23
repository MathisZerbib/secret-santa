import { test } from "node:test";
import assert from "node:assert/strict";
import { GIFT_IDEAS, hintSearches, pickGiftIdeas, tastes } from "./giftIdeas";
import { CATEGORIES } from "./format";

const titles = (w: Omit<Parameters<typeof pickGiftIdeas>[0], "seed">) => pickGiftIdeas({ seed: "Léa", ...w }).map((i) => i.title);

test("le catalogue est propre : titres uniques, rayons connus, prix dans l'ordre", () => {
  assert.equal(new Set(GIFT_IDEAS.map((i) => i.title)).size, GIFT_IDEAS.length);
  for (const i of GIFT_IDEAS) assert.ok(CATEGORIES[i.category] && i.min < i.max, i.title);
});

test("le budget écarte ce qui est trop cher ou trop petit", () => {
  for (const i of pickGiftIdeas({ seed: "a", budget: { min: 20, max: 30 } })) assert.ok(i.min < 30 && i.max >= 20, i.title);
  assert.ok(pickGiftIdeas({ seed: "a", budget: { min: null, max: 10 } }).length >= 6);
  assert.ok(pickGiftIdeas({ seed: "a", budget: { min: null, max: 100 } }).length > 60);
});

test("un indice ne garde que ce qui y répond, fautes de frappe et pluriels compris", () => {
  assert.ok(titles({ hint: "il aime le café" }).includes("Coffret dégustation de café"));
  assert.ok(titles({ hint: "les jeux" }).includes("Jeu de société d'ambiance"));
  assert.ok(titles({ hint: "randonée" }).includes("Lampe frontale"));
  assert.ok(titles({ hint: "la rando" }).includes("Lampe frontale"));
  assert.ok(titles({ hint: "thé" }).includes("Coffret de thés"));
  assert.ok(!titles({ hint: "mode" }).includes("Carte du monde à gratter"));
  assert.deepEqual(titles({ hint: "spéléologie" }), []);
});

test("ce que la personne n'aime pas n'est jamais proposé", () => {
  assert.deepEqual(tastes("J'adore les polars, mais je n'aime pas le café."), { likes: ["polar"], avoid: ["cafe"] });
  const list = titles({ about: "Allergique au chocolat, pas de parfum. J'adore les polars !" });
  assert.ok(!list.includes("Coffret de chocolats"));
  assert.ok(!list.includes("Bougie parfumée"));
  assert.ok(list.slice(0, 3).includes("Polar à lire d'une traite"));
});

test("à quelques jours de l'échange, ce qui se trouve le jour même passe devant", () => {
  assert.ok(pickGiftIdeas({ seed: "Léa", soon: true }).slice(0, 12).every((i) => i.fast));
});

test("la liste est stable pour un prénom, variée, et sans doublon", () => {
  assert.deepEqual(titles({}), titles({}));
  assert.notDeepEqual(titles({}), pickGiftIdeas({ seed: "Tom" }).map((i) => i.title));
  assert.ok(new Set(pickGiftIdeas({ seed: "Léa" }).slice(0, 6).map((i) => i.category)).size >= 4);
  assert.equal(new Set(titles({})).size, GIFT_IDEAS.length);
});

test("les mots tapés deviennent des recherches simples", () => {
  assert.deepEqual(hintSearches("la spéléologie"), ["Spéléologie"]);
  assert.deepEqual(hintSearches("il adore les polars, le thé et la rando"), ["Polars", "Thé", "Rando"]);
  assert.deepEqual(hintSearches("l'escalade, pas fan de café"), ["Escalade"]);
  assert.deepEqual(hintSearches("  "), []);
});
