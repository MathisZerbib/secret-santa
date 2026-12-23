import { test } from "node:test";
import assert from "node:assert/strict";
import { reachable, shorten } from "./notify";

test("un long message tient sur une notification, sans couper un emoji en deux", () => {
  assert.equal(shorten("On se retrouve\n\nà 18 h"), "On se retrouve à 18 h");
  assert.equal(shorten("🎁".repeat(10), 4), "🎁🎁🎁…");
});

const user = (notifyEmail: boolean, pushSubscriptions: number) => ({ email: "a@exemple.fr", notifyEmail, _count: { pushSubscriptions } });

test("on joint une personne par e-mail ou sur un appareil, selon ses choix", () => {
  assert.equal(reachable({ userId: null, email: "a@exemple.fr", user: null }), true);
  assert.equal(reachable({ userId: null, email: null, user: null }), false);
  assert.equal(reachable({ userId: "u", email: "a@exemple.fr", user: user(false, 0) }), false);
  assert.equal(reachable({ userId: "u", email: null, user: user(false, 1) }), true);
  assert.equal(reachable({ userId: "u", email: null, user: user(true, 0) }), true);
});
