import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarFile } from "./calendar";

test("le fichier agenda échappe le texte une seule fois", () => {
  const ics = calendarFile({ id: "e1", occasion: "NOEL", name: "Noël, chez nous", description: "Ligne 1\nLigne 2", exchangeDate: "2026-12-24T17:00:00.000Z", budgetMin: null, budgetMax: 25, currency: "EUR", location: null }, "https://exemple.fr/x");
  assert.match(ics, /SUMMARY:Secret Santa : Noël\\, chez nous/);
  assert.match(ics, /DESCRIPTION:Ligne 1\\nLigne 2\\nBudget/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261224\r\nDTEND;VALUE=DATE:20261225/);
});
