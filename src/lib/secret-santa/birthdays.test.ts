import test from "node:test";
import assert from "node:assert/strict";
import { birthdayMessage, celebrates, dueBirthday, isDayOfYear, listCodeOf, nextBirthday, parseDay, type BirthdayState, type DueBirthday } from "./birthdays";

const lea: BirthdayState = { day: 6, month: 1, since: "2026-06-01", readyFor: null, lastReminder: null };
const kind = (s: Partial<BirthdayState>, today: string) => dueBirthday({ ...lea, ...s }, today)?.kind ?? null;

test("prochain anniversaire : aujourd'hui compte, l'année tourne, le 29 février se fête le 28", () => {
  assert.equal(nextBirthday(lea, "2026-12-23"), "2027-01-06");
  assert.equal(nextBirthday(lea, "2027-01-06"), "2027-01-06");
  assert.equal(nextBirthday(lea, "2027-01-07"), "2028-01-06");
  const leap = { day: 29, month: 2 };
  assert.equal(nextBirthday(leap, "2027-01-01"), "2027-02-28");
  assert.equal(nextBirthday(leap, "2027-03-01"), "2028-02-29");
  assert.equal(nextBirthday(leap, "2028-02-28"), "2028-02-29");
});

test("dates refusées", () => {
  assert.ok(isDayOfYear({ day: 29, month: 2 }));
  for (const d of [{ day: 30, month: 2 }, { day: 31, month: 4 }, { day: 0, month: 1 }, { day: 1, month: 13 }, { day: 1.5, month: 1 }, { day: "1", month: 1 }, null]) assert.equal(isDayOfYear(d), false);
  assert.deepEqual(parseDay("03-12"), { day: 12, month: 3 });
  assert.equal(parseDay(null), null);
});

test("deux semaines avant, trois jours avant, puis le jour même", () => {
  assert.equal(kind({}, "2026-12-22"), null);
  assert.equal(kind({}, "2026-12-23"), "tot");
  assert.equal(kind({}, "2027-01-02"), "tot");
  assert.equal(kind({}, "2027-01-03"), "bientot");
  assert.equal(kind({}, "2027-01-06"), "jour");
  assert.equal(kind({}, "2027-01-07"), null);
});

test("jamais deux fois le même, mais de nouveau l'année suivante ou si la date change", () => {
  const sent = { lastReminder: dueBirthday(lea, "2026-12-23")!.key };
  assert.equal(kind(sent, "2026-12-24"), null);
  assert.equal(kind(sent, "2027-01-03"), "bientot");
  assert.equal(kind(sent, "2027-12-24"), "tot");
  assert.equal(kind({ ...sent, day: 5 }, "2026-12-24"), "tot");
});

test("cadeau prêt : plus que le jour même, et seulement pour cette année", () => {
  const ready = { readyFor: "2027-01-06" };
  assert.equal(kind(ready, "2026-12-24"), null);
  assert.equal(kind(ready, "2027-01-04"), null);
  assert.equal(kind(ready, "2027-01-06"), "jour");
  assert.equal(kind(ready, "2027-12-24"), "tot");
});

test("une date notée tout près n'est pas rappelée dans la foulée", () => {
  assert.equal(kind({ since: "2026-12-26" }, "2026-12-27"), null);
  assert.equal(kind({ since: "2026-12-26" }, "2027-01-03"), "bientot");
  assert.equal(kind({ since: "2027-01-05" }, "2027-01-05"), null);
  assert.equal(kind({ since: "2027-01-05" }, "2027-01-06"), "jour");
});

test("le message mène à la liste, sinon aux idées", () => {
  const b: DueBirthday = { id: "b1", name: "Anna", year: 1997, kind: "tot", next: "2027-03-01", left: 14, list: { code: "abc", count: 2 } };
  const m = birthdayMessage([b]);
  assert.equal(m.title, "L'anniversaire d'Anna, c'est dans 14 jours");
  assert.equal(m.lines[0], "Anna fête ses 30 ans le 1er mars.");
  assert.equal(m.path, "/liste/abc");
  // Une liste vide ou arrêtée n'aide personne.
  assert.equal(birthdayMessage([{ ...b, list: { code: "abc", count: 0 } }]).path, "/anniversaires/b1");
  assert.match(birthdayMessage([{ ...b, list: null, kind: "bientot", left: 3 }]).lines[1], /^Pas encore de cadeau \? L'app te propose/);
  assert.equal(birthdayMessage([{ ...b, kind: "jour", left: 0 }]).path, "/anniversaires/b1");
  const two = birthdayMessage([b, { ...b, id: "b2", name: "Karim", year: null, left: 3 }]);
  assert.equal(two.path, "/anniversaires");
  assert.equal(two.lines[1], "Karim fête son anniversaire dans 3 jours.");
});

test("âge et lien collé", () => {
  assert.equal(celebrates(2026, "2027-01-06"), "fête son premier anniversaire");
  assert.equal(celebrates(2027, "2027-01-06"), "fête son anniversaire");
  assert.equal(listCodeOf("Voici ma liste d'envies : https://secret-santa-wishlist.vercel.app/liste/aB3_-xYz12Qw"), "aB3_-xYz12Qw");
  assert.equal(listCodeOf("https://amazon.fr/hz/wishlist/ls/ABC"), null);
});
