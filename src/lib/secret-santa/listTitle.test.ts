import { test } from "node:test";
import assert from "node:assert/strict";
import { listName, listTitle } from "./listTitle";

test("le titre s'accorde avec le prénom", () => {
  assert.equal(listTitle("Mathis"), "Les envies de Mathis");
  assert.equal(listTitle("Anna"), "Les envies d'Anna");
  assert.equal(listTitle("Élodie"), "Les envies d'Élodie");
  assert.equal(listTitle(null), "Une liste d'envies");
});

test("le surnom passe avant le nom du compte, sans nom de famille", () => {
  assert.equal(listName({ nickname: "Mamie Jo", name: "Josette Martin" }), "Mamie Jo");
  assert.equal(listName({ nickname: null, name: "Josette Martin" }), "Josette");
  assert.equal(listName({ nickname: " ", name: null }), null);
});
