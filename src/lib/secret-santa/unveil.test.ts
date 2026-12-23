import test from "node:test";
import assert from "node:assert/strict";
import { canUnveil, isUnveiled } from "./unveil";

const e = { status: "DRAWN", exchangeDate: "2026-12-25T17:00:00Z" };
const at = (s: string) => new Date(s).getTime();

test("le secret tient jusqu'au jour de l'échange", () => {
  assert.equal(canUnveil(e, at("2026-12-24T18:00:00Z")), false);
  // 23 h 59 la veille, puis minuit, à l'heure de Paris.
  assert.equal(canUnveil(e, at("2026-12-24T22:59:00Z")), false);
  assert.equal(canUnveil(e, at("2026-12-24T23:00:00Z")), true);
  assert.equal(canUnveil(e, at("2026-12-25T07:00:00Z")), true);
  assert.equal(canUnveil({ ...e, status: "OPEN" }, at("2026-12-25T07:00:00Z")), false);
});
test("il se lève par l'organisateur, ou seul deux jours après", () => {
  assert.equal(isUnveiled(e, at("2026-12-25T20:00:00Z")), false);
  assert.equal(isUnveiled({ ...e, status: "DONE" }, at("2026-12-25T20:00:00Z")), true);
  assert.equal(isUnveiled(e, at("2026-12-27T17:00:00Z")), true);
  assert.equal(isUnveiled({ ...e, status: "OPEN" }, at("2027-01-05T17:00:00Z")), false);
});
