import { test } from "node:test";
import assert from "node:assert/strict";
import { amazonNotice, shopLinks, withPartner } from "./shops";

test("sans code configuré, les liens restent simples et rien n'est annoncé comme rémunéré", () => {
  for (const s of shopLinks("Puzzle 1000 pièces", "CULTURE", {})) assert.ok(!s.paid && !/tag=|awin/.test(s.url), s.url);
  assert.ok(shopLinks("Puzzle 1000 pièces", "CULTURE", {}).every((s) => s.url.endsWith("Puzzle%201000%20pi%C3%A8ces")));
});

test("Amazon reçoit l'identifiant de partenaire, dans le lien lui-même", () => {
  const amazon = shopLinks("Plaid", "HOME", { amazon: "monsite-21" }).find((s) => s.shop === "Amazon")!;
  assert.deepEqual(amazon, { shop: "Amazon", url: "https://www.amazon.fr/s?k=Plaid&tag=monsite-21", paid: true });
});

test("les marchands Awin passent par le lien de suivi, les autres non", () => {
  const p = { awin: "9999", awinShops: "fnac.com:12, decathlon.fr:34" };
  assert.deepEqual(withPartner("https://www.decathlon.fr/x?a=1&b=2", p), { url: "https://www.awin1.com/cread.php?awinmid=34&awinaffid=9999&ued=https%3A%2F%2Fwww.decathlon.fr%2Fx%3Fa%3D1%26b%3D2", paid: true });
  assert.equal(withPartner("https://www.etsy.com/fr/", p).paid, false);
});

test("un code mal recopié est ignoré plutôt que de casser le lien", () => {
  assert.equal(withPartner("https://www.amazon.fr/s?k=a", { amazon: "mon site" }).paid, false);
  assert.equal(withPartner("https://www.fnac.com/", { awin: "12", awinShops: "fnac.com:abc" }).paid, false);
});

test("la phrase imposée par Amazon est exacte, et absente sans identifiant valable", () => {
  assert.equal(amazonNotice({ amazon: "monsite-21" }), "En tant que Partenaire Amazon, je réalise un bénéfice sur les achats remplissant les conditions requises.");
  assert.equal(amazonNotice({}), "");
});

test("une boutique déjà montrée à côté n'est pas proposée une deuxième fois", () => {
  const shops = shopLinks("Polar", "CULTURE", { amazon: "monsite-21" }, ["https://www.amazon.fr/dp/123", "pas une adresse"]);
  assert.deepEqual(shops.map((s) => s.shop), ["Fnac"]);
});
