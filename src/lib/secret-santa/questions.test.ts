import { test } from "node:test";
import assert from "node:assert/strict";
import { namesAsker } from "./questions";

test("une question signée par mégarde est repérée, sans tenir compte des accents ni des majuscules", () => {
  assert.equal(namesAsker("Tu fais quelle taille ? Bisous, Chloe", "Chloé Martin"), true);
  assert.equal(namesAsker("C'est HUGO, quelle pointure ?", "hugo"), true);
});

test("un prénom caché dans un autre mot ne compte pas", () => {
  assert.equal(namesAsker("Tu préfères marcher ou courir ?", "Marc"), false);
  assert.equal(namesAsker("Tu fais quelle taille ?", "Chloé"), false);
  assert.equal(namesAsker("A ou B ?", "A"), false);
});
