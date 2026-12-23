import test from "node:test";
import assert from "node:assert/strict";
import { ADDRESS_MAX, addressCutoff, cleanAddress, isAddressNews } from "./address";

test("l'adresse garde ses lignes, sans blancs inutiles", () => {
  assert.equal(cleanAddress("  Camille Martin \r\n\n 12  rue des Lilas\n69003 Lyon  "), "Camille Martin\n12 rue des Lilas\n69003 Lyon");
});

test("une adresse incomplète ou trop longue est refusée", () => {
  for (const v of [null, 12, "", "chez moi", "12 rue des Lilas", "a\nb", `Camille\n${"x".repeat(ADDRESS_MAX)}`, "ligne\n".repeat(8)]) assert.equal(cleanAddress(v), null);
});

test("le Secret Santa est prévenu d'une nouvelle adresse, pas d'une faute corrigée aussitôt", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const ago = (min: number) => new Date(now.getTime() - min * 60_000);
  assert.equal(isAddressNews({ postalAddress: null, postalAddressAt: null }, "A", now), true);
  assert.equal(isAddressNews({ postalAddress: "A", postalAddressAt: ago(60) }, "A", now), false);
  assert.equal(isAddressNews({ postalAddress: "A", postalAddressAt: ago(2) }, "B", now), false);
  assert.equal(isAddressNews({ postalAddress: "A", postalAddressAt: ago(60) }, "B", now), true);
  assert.equal(isAddressNews({ postalAddress: "A", postalAddressAt: ago(60) }, null, now), false);
});

test("les adresses sont gardées 30 jours après l'échange", () => {
  assert.equal(addressCutoff(new Date("2027-01-24T17:00:00Z")).toISOString(), "2026-12-25T17:00:00.000Z");
});
