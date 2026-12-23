import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarFile, calendarLinks } from "./calendar";

const event = { id: "e1", occasion: "NOEL" as const, name: "Noël, chez nous", description: "Ligne 1\nLigne 2", budgetMin: null, budgetMax: 25, currency: "EUR", location: "Chez Zoé & Max", isRemote: false };
const url = "https://exemple.fr/x";
const unfold = (ics: string) => ics.replace(/\r\n /g, "");

test("le fichier agenda échappe le texte une seule fois", () => {
  const ics = unfold(calendarFile(event, url, "2026-12-24"));
  assert.match(ics, /SUMMARY:Secret Santa : Noël\\, chez nous/);
  assert.match(ics, /DESCRIPTION:Ligne 1\\nLigne 2\\nBudget/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261224\r\nDTEND;VALUE=DATE:20261225/);
});

test("aucune ligne du fichier ne dépasse 75 octets, même avec des accents et des emojis", () => {
  const description = "Été 🎁 ".repeat(60).trim();
  const ics = calendarFile({ ...event, description }, url, "2026-12-24");
  for (const line of ics.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75, line);
  assert.ok(unfold(ics).includes(description));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
});

test("les liens gardent le titre, le texte et la journée entière, même au Nouvel An", () => {
  const links = calendarLinks(event, url, "2026-12-31", false);
  const google = new URL(links.google).searchParams;
  assert.equal(google.get("text"), "Secret Santa : Noël, chez nous");
  assert.equal(google.get("dates"), "20261231/20270101");
  assert.equal(google.get("details"), `Ligne 1\nLigne 2\nBudget : jusqu'à 25 €\n${url}`);
  assert.equal(google.get("location"), "Chez Zoé & Max");
  for (const [link, host] of [[links.outlook, "outlook.live.com"], [links.microsoft365, "outlook.office.com"]]) {
    const u = new URL(link);
    assert.equal(u.host, host);
    assert.equal(u.searchParams.get("startdt"), "2026-12-31");
    assert.equal(u.searchParams.get("enddt"), "2027-01-01");
    assert.ok(!link.includes("+"));
  }
  assert.equal(new URL(links.yahoo).searchParams.get("st"), "20261231");
  assert.equal(new URL(calendarLinks(event, url, "2026-12-31", true).outlook).searchParams.get("enddt"), "2026-12-31");
});

test("un échange à distance n'a pas de lieu", () => {
  const remote = { ...event, isRemote: true };
  assert.doesNotMatch(calendarFile(remote, url, "2026-12-24"), /LOCATION/);
  assert.equal(new URL(calendarLinks(remote, url, "2026-12-24", false).google).searchParams.get("location"), null);
});
