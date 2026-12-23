import { test } from "node:test";
import assert from "node:assert/strict";
import { close, findIdeas, type SearchHit } from "./ideas";
import { parseWishes, wishText } from "./wishes";

const hit = (url: string, title: string, snippet = ""): SearchHit => ({ url, title, snippet });
const names = (q: string, hits: SearchHit[], max?: number) => findIdeas(q, hits, { max }).ideas.map((i) => i.name);

test("une faute de frappe retrouve la marque, un chiffre n'est jamais une faute", () => {
  assert.ok(close("gerpc", "geprc"));
  assert.ok(!close("xm5", "xm6"));
  assert.ok(!close("75313", "75331"));
});

test("« drone gerpc » propose des modèles nommés, avec le prix du tableau d'offres", () => {
  const r = findIdeas("Drone gerpc", [
    hit("https://cards.keenable.ai/x", "Offres", "| Offer | Merchant | Price | Rating |\n| --- | --- | --- | --- |\n| GEPRC Racer FPV Racing Drone PNP | Shop | 299,00 € | |"),
    hit("https://www.studiosport.fr/drone-geprc-cinelog35.html", "Drone GEPRC CineLog35 V2 | StudioSport", "En stock 611 €"),
    hit("https://exemple.fr/c/drones", "Tous les drones FPV", "Pas de lien ici"),
  ]);
  assert.deepEqual(r.ideas, [{ name: "GEPRC Racer FPV Racing Drone PNP", price: 299 }, { name: "Drone GEPRC CineLog35 V2", price: 611, url: "https://www.studiosport.fr/drone-geprc-cinelog35.html" }]);
  assert.equal(r.precise, false);
});

test("rayons, comparatifs et sites étrangers écartés, doublons réunis", () => {
  assert.deepEqual(names("Dyson v15", [
    hit("https://a.fr/p/1", "Dyson V15 Detect"),
    hit("https://b.fr/p/2", "Aspirateur sans fil Dyson V15 Detect"),
    hit("https://c.fr/p/3", "Dyson V15 : le comparatif au meilleur prix"),
    hit("https://d.de/p/4", "Dyson V15 Submarine kaufen"),
  ]), ["Dyson V15 Detect"]);
  assert.deepEqual(names("Montre casio", [hit("https://a.fr/p/1", "Montres Casio Homme"), hit("https://a.fr/p/2", "Montre Casio F-91W")]), ["Montre Casio F-91W"]);
});

test("un prix n'est montré que s'il est seul, et le budget est respecté", () => {
  const hits = [hit("https://a.fr/p/1", "Casque Sony WH-CH720N", "99 € au lieu de 149 €"), hit("https://b.fr/p/2", "Casque Sony WH-1000XM5", "280 €")];
  assert.deepEqual(findIdeas("Casque sony", hits).ideas.map((i) => i.price), [null, 280]);
  assert.deepEqual(names("Casque sony", hits, 100), ["Casque Sony WH-CH720N"]);
});

test("une demande déjà précise ne fait pas choisir", () => {
  assert.equal(findIdeas("Dji o4 pro", [hit("https://a.fr/p/1", "DJI O4 Pro")]).precise, true);
  assert.equal(findIdeas("Dji o4 pro", [hit("https://a.fr/p/1", "DJI O4 Pro"), hit("https://b.fr/p/2", "DJI O4 Pro Air Unit Lite")]).precise, false);
});

test("un nom choisi reste une seule envie une fois réécrit dans la phrase", () => {
  for (const name of names("Coffret joel dicker", [hit("https://a.fr/p/1", "Coffret Joël Dicker, un roman et un carnet. Edition Noël"), hit("https://b.fr/p/2", "Coffret Joël Dicker Harry Quebert et les Baltimore")])) {
    const back = parseWishes(wishText({ title: name, category: "CULTURE", priceMin: null, priceMax: 40, url: null }));
    assert.deepEqual([back.length, back[0].title, back[0].priceMax], [1, name, 40]);
  }
});

test("les pièces détachées sont écartées, sauf si on les demande", () => {
  const hits = [hit("https://a.fr/p/1", "Récepteur GEPRC ELRS Nano"), hit("https://b.fr/p/2", "GEPRC Cinebot35 ELRS")];
  assert.deepEqual(names("Drone geprc elrs", hits), ["GEPRC Cinebot35 ELRS"]);
  assert.ok(names("Récepteur geprc elrs", hits).includes("Récepteur GEPRC ELRS Nano"));
});
