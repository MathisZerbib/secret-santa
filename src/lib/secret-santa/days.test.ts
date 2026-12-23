import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, addMonths, monthGrid } from "./days";

test("après décembre vient janvier de l'année suivante", () => {
  assert.equal(addMonths("2026-12", 1), "2027-01");
  assert.equal(addMonths("2027-01", -1), "2026-12");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("la grille commence un lundi et contient tout le mois", () => {
  const jan = monthGrid("2027-01"); // le 1er est un vendredi
  assert.deepEqual(jan.slice(0, 5), [null, null, null, null, "2027-01-01"]);
  assert.equal(jan.at(-1), "2027-01-31");
  assert.equal(monthGrid("2028-02").at(-1), "2028-02-29");
});
