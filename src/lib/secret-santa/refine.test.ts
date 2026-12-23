import { test } from "node:test";
import assert from "node:assert/strict";
import { addTweaks, applyTweaks, isNewSearch, notSaid, parseTweaks, splitNot } from "./refine";
import { findIdeas } from "./ideas";
import { parseWishes, searchKey, wishText } from "./wishes";

const drone = parseWishes("drone geprc")[0];

test("un budget se dit de toutes les façons, avec ou sans €", () => {
  for (const s of ["moins de 300 €", "moins de 300", "300 max", "sous les 300 euros", "budget 300", "jusqu'à 300€", "300 €"])
    assert.deepEqual(parseTweaks(s, 515).map((t) => [t.max, t.min]), [[300, undefined]], s);
  assert.deepEqual(parseTweaks("entre 200 et 300", null)[0], { label: "200 à 300 €", max: 300, min: 200 });
  assert.equal(parseTweaks("plus de 200 €", null)[0].min, 200);
  assert.deepEqual(parseTweaks("moins de 25 cm", null), [{ label: "moins de 25 cm", wants: "moins de 25 cm" }]);
});
test("« moins cher » part du prix affiché", () => {
  assert.equal(parseTweaks("Moins cher", 515)[0].max, 430);
  assert.equal(parseTweaks("c'est trop cher", 30)[0].max, 25);
  assert.equal(parseTweaks("moins cher", null)[0].wants, "pas cher");
});
test("plusieurs critères dans une phrase", () => {
  assert.deepEqual(parseTweaks("je veux moins de 300 € et plus petit, pour débuter", 515).map((t) => t.max ?? t.wants), [300, "compact", "pour débuter"]);
});
test("les critères s'ajoutent sans perdre la recherche, un budget remplace l'autre", () => {
  const one = addTweaks([], parseTweaks("moins de 300 €, pour débuter", null));
  const two = addTweaks(one, parseTweaks("moins de 200 €", null));
  assert.deepEqual(two.map((t) => t.label), ["pour débuter", "moins de 200 €"]);
  const w = applyTweaks(drone, two);
  assert.deepEqual([w.title, w.wants, w.priceMax], ["Drone geprc", "pour débuter", 200]);
  assert.equal(applyTweaks(drone, []), drone);
  // Fermer la fenêtre réécrit la phrase : la recherche affinée reste en cache.
  assert.equal(searchKey(parseWishes(wishText(w))[0]), searchKey(w));
});
test("« pas DJI » écarte la marque", () => {
  assert.deepEqual(splitNot("drone pas DJI"), { text: "drone", not: ["DJI"] });
  assert.deepEqual(splitNot("casque sans fil pas cher"), { text: "casque sans fil pas cher", not: [] });
  const hits = [{ url: "https://a.fr/p/1", title: "Drone DJI Mini 4K" }, { url: "https://b.fr/p/2", title: "Drone Potensic Atom 2" }];
  assert.deepEqual(findIdeas("drone", hits, { not: ["DJI"] }).ideas.map((i) => i.name), ["Drone Potensic Atom 2"]);
});
test("« elrs, dji o4 pro » : la bonne variante, et la précision suit le produit choisi", () => {
  const tweaks = parseTweaks("elrs, dji o4 pro", 515);
  const wants = applyTweaks(drone, tweaks).wants!;
  assert.equal(wants, "elrs dji o4 pro");
  const hits = [
    { url: "https://a.fr/p/1", title: "GEPRC Vapor-D5 O4 Pro TBS Nano RX", snippet: "DJI O4 Pro, récepteur TBS. 515 €" },
    { url: "https://b.fr/p/2", title: "GEPRC Cinebot35 DJI O4 Pro", snippet: "Récepteur ELRS 2.4G. 441 €" },
  ];
  assert.deepEqual(findIdeas("Drone geprc", hits, { wants }).ideas, [{ name: "GEPRC Cinebot35 DJI O4 Pro", price: 441, spec: "elrs", url: "https://b.fr/p/2" }]);
  assert.deepEqual(notSaid(tweaks, "GEPRC Cinebot35 DJI O4 Pro"), ["elrs"]);
});
test("un article annonce un autre produit", () => {
  assert.ok(isNewSearch("un casque bose"));
  assert.ok(isNewSearch("non, plutôt une montre"));
  assert.ok(!isNewSearch("elrs, dji o4 pro"));
});
