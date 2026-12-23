import test from "node:test";
import assert from "node:assert/strict";
import { canRetry } from "./mail";

test("un e-mail n'est retenté que si rien n'est parti", () => {
  assert.equal(canRetry({ code: "EENVELOPE", command: "MAIL FROM", responseCode: 421 }), true);
  assert.equal(canRetry({ code: "EAUTH", command: "AUTH PLAIN", responseCode: 454 }), true);
  assert.equal(canRetry({ code: "ETIMEDOUT", message: "Connection timeout" }), true);
  // Quota du jour dépassé, ou réponse perdue après l'envoi : réessayer ne sert à rien, ou ferait un doublon.
  assert.equal(canRetry({ code: "EMESSAGE", command: "DATA", responseCode: 550 }), false);
  assert.equal(canRetry({ code: "ETIMEDOUT", message: "Timeout" }), false);
  assert.equal(canRetry(undefined), false);
});
