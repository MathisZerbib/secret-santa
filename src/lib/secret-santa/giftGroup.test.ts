import { test } from "node:test";
import assert from "node:assert/strict";
import { progress, progressText, readAmount, worthSharing, type GiftGroup } from "./giftGroup";

const group = (goal: number, ...amounts: number[]): GiftGroup => ({ goal, members: amounts.map((amount, i) => ({ name: `P${i}`, amount, me: i === 0, buyer: i === 0 })) });

test("les parts s'additionnent et disent ce qui manque", () => {
  assert.deepEqual(progress(group(230, 50, 80)), { total: 130, left: 100, percent: 56 });
  assert.equal(progressText(group(230, 50, 80)), "Il manque 100 €");
  assert.equal(progressText(group(100, 60, 40)), "Le compte y est");
  assert.equal(progressText(group(100, 60, 55)), "Le compte y est, avec 15 € de trop");
});

test("la barre n'est pleine que si le compte y est", () => {
  assert.equal(progress(group(1000, 999)).percent, 99);
  assert.equal(progress(group(100, 300)).percent, 100);
});

test("un montant se lit comme on l'écrit", () => {
  assert.equal(readAmount("40"), 40);
  assert.equal(readAmount(" 1 200 € "), 1200);
  assert.equal(readAmount("39,90"), 40);
  for (const bad of ["", "0", "-5", "abc", null, undefined, {}, 1e9, Infinity]) assert.equal(readAmount(bad), null);
});

test("on ne propose pas de se grouper pour une petite envie", () => {
  assert.equal(worthSharing({ priceMin: null, priceMax: 10 }), false);
  assert.equal(worthSharing({ priceMin: 20, priceMax: 70 }), true);
  assert.equal(worthSharing({ priceMin: null, priceMax: null }), true);
});
