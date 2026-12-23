import test from "node:test";
import assert from "node:assert/strict";
import { daysBetween, dueReminders, reminderMessage, type ReminderState } from "./reminders";

const at = (s: string) => new Date(s);
const christmas = at("2026-12-25T17:00:00Z");
const base: ReminderState = { drawn: true, exchangeDate: christmas, assignment: { id: "a1", createdAt: at("2026-12-10T12:00:00Z"), revealedAt: at("2026-12-11T12:00:00Z") }, emptyWishesSince: null, noAddressSince: null };
const kinds = (s: Partial<ReminderState>, now: string) => dueReminders({ ...base, ...s }, at(now)).map((d) => d.kind);
const closed = { ...base.assignment!, revealedAt: null };

test("les jours se comptent à l'heure de Paris", () => {
  // 23 h 30 UTC le 23 : on est déjà le 24 à Paris.
  assert.equal(daysBetween(at("2026-12-23T23:30:00Z"), christmas), 1);
  assert.equal(daysBetween(at("2026-12-23T22:30:00Z"), christmas), 2);
});

test("échange proche : à 2 jours, rattrapé la veille, jamais le jour même", () => {
  assert.deepEqual(kinds({}, "2026-12-22T09:00:00Z"), []);
  assert.deepEqual(kinds({}, "2026-12-23T09:00:00Z"), ["echange"]);
  assert.deepEqual(kinds({}, "2026-12-24T09:00:00Z"), ["echange"]);
  assert.deepEqual(kinds({}, "2026-12-25T09:00:00Z"), []);
  assert.deepEqual(kinds({ drawn: false, assignment: null }, "2026-12-23T09:00:00Z"), []);
});

test("paquet fermé : à partir du lendemain du tirage, jusqu'au jour J", () => {
  assert.deepEqual(kinds({ assignment: closed }, "2026-12-10T20:00:00Z"), []);
  assert.deepEqual(kinds({ assignment: closed }, "2026-12-11T09:00:00Z"), ["paquet"]);
  assert.deepEqual(kinds({ assignment: closed }, "2026-12-25T09:00:00Z"), ["paquet"]);
  assert.deepEqual(kinds({ assignment: closed }, "2026-12-26T09:00:00Z"), []);
});

test("liste vide : dans les 14 derniers jours, pas le jour de l'arrivée", () => {
  const s = { emptyWishesSince: at("2026-12-01T12:00:00Z") };
  assert.deepEqual(kinds(s, "2026-12-10T09:00:00Z"), []);
  assert.deepEqual(kinds(s, "2026-12-11T09:00:00Z"), ["envies"]);
  assert.deepEqual(kinds({ emptyWishesSince: at("2026-12-15T07:00:00Z") }, "2026-12-15T09:00:00Z"), []);
});

test("adresse manquante : dès 21 jours avant, pour avoir le temps de poster", () => {
  const s = { noAddressSince: at("2026-11-20T12:00:00Z") };
  assert.deepEqual(kinds(s, "2026-12-03T09:00:00Z"), []);
  assert.deepEqual(kinds(s, "2026-12-04T09:00:00Z"), ["adresse"]);
  assert.deepEqual(kinds(s, "2026-12-25T09:00:00Z"), []);
  const m = reminderMessage(["adresse", "envies"], { name: "Famille", occasion: "FETE", exchangeDate: christmas, location: null }, true, at("2026-12-12T09:00:00Z"));
  assert.equal(m.target, "adresse");
  assert.match(m.lines[0], /^Ton ami secret a besoin/);
  assert.equal(m.lines.length, 2);
});

test("un nouveau tirage ou une nouvelle date redonne droit au rappel", () => {
  const key = (s: Partial<ReminderState>, now: string) => dueReminders({ ...base, ...s }, at(now))[0].key;
  assert.notEqual(key({ assignment: closed }, "2026-12-15T09:00:00Z"), key({ assignment: { ...closed, id: "a2" } }, "2026-12-15T09:00:00Z"));
  assert.notEqual(key({}, "2026-12-23T09:00:00Z"), key({ exchangeDate: at("2026-12-26T17:00:00Z") }, "2026-12-24T09:00:00Z"));
});

test("tout tient dans un seul message", () => {
  const event = { name: "Famille", occasion: "NOEL" as const, exchangeDate: christmas, location: "Lyon" };
  const all = reminderMessage(["paquet", "echange", "envies"], event, false, at("2026-12-23T09:00:00Z"));
  assert.equal(all.target, "tirage");
  assert.equal(all.lines.length, 3);
  assert.match(all.lines[0], /dans 2 jours, vendredi 25 décembre \(Lyon\)/);
  // Le paquet a déjà eu son rappel, mais il est toujours fermé : le message de l'échange le redit.
  assert.equal(reminderMessage(["echange"], event, false, at("2026-12-24T09:00:00Z")).target, "tirage");
  const ready = reminderMessage(["echange"], event, true, at("2026-12-24T09:00:00Z"));
  assert.equal(ready.target, "groupe");
  assert.match(ready.lines[0], /demain.*Ton cadeau est prêt \?/);
  // On ne redemande pas à quelqu'un qui l'a déjà dit.
  assert.doesNotMatch(reminderMessage(["echange"], event, true, at("2026-12-24T09:00:00Z"), true).lines[0], /prêt/);
  assert.equal(reminderMessage(["envies"], event, true, at("2026-12-15T09:00:00Z")).target, "envies");
});
