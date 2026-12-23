import assert from "node:assert/strict";
import { test } from "node:test";
import { OCCASION, OCCASIONS, defaultDate, moodOf, occasionOn, seasonMood } from "./occasions";
import { PAPERS, paperById, paperFor } from "./papers";

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

test("la saison de Noël s'arrête le 25 décembre au soir", () => {
  assert.equal(seasonMood(at(2026, 11, 14)), "fete");
  assert.equal(seasonMood(at(2026, 11, 15)), "noel");
  assert.equal(seasonMood(at(2026, 12, 25)), "noel");
  assert.equal(seasonMood(at(2026, 12, 26)), "fete");
});

test("un échange début janvier est encore un Noël, pas mi-janvier", () => {
  assert.equal(occasionOn(at(2027, 1, 3)), "NOEL");
  assert.equal(occasionOn(at(2027, 1, 16)), "FETE");
  assert.equal(occasionOn(at(2026, 12, 28)), "NOEL");
});

test("la date proposée est toujours à venir, et proche hors Noël", () => {
  for (const now of [at(2026, 12, 23), at(2026, 12, 25), at(2026, 12, 28), at(2027, 6, 1)]) {
    for (const o of OCCASIONS) assert.ok(defaultDate(o, now).setHours(23) >= now.getTime(), `${o} ${now}`);
    const days = (defaultDate("FETE", now).getTime() - now.getTime()) / 86_400_000;
    assert.ok(days <= 28);
    assert.equal(defaultDate("FETE", now).getDay(), 6);
  }
  assert.equal(defaultDate("NOEL", at(2026, 12, 24)).getFullYear(), 2026);
  assert.equal(defaultDate("NOEL", at(2026, 12, 25)).getFullYear(), 2027);
});

test("chaque occasion a un papier de son ambiance", () => {
  for (const o of OCCASIONS) {
    assert.equal(paperById(OCCASION[o].paper)?.mood, moodOf(o));
    for (const id of ["a", "b7", "cmxyz"]) assert.equal(paperFor({ id, occasion: o }).mood, moodOf(o));
  }
  assert.equal(new Set(PAPERS.map((p) => p.id)).size, PAPERS.length);
});
