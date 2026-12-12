import { test } from "node:test";
import assert from "node:assert/strict";
import { drawAssignments, DrawImpossibleError, diagnose } from "./draw";

const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}` }));

function check(map: Map<string, string>, ids: string[]) {
  assert.equal(map.size, ids.length);
  assert.deepEqual(Array.from(map.keys()).sort(), [...ids].sort());
  assert.deepEqual(Array.from(map.values()).sort(), [...ids].sort());
  for (const [g, r] of Array.from(map)) assert.notEqual(g, r);
}

test("chacun offre et reçoit exactement une fois, sans auto-attribution", () => {
  for (let n = 2; n <= 30; n++) {
    for (let k = 0; k < 20; k++) {
      const p = people(n);
      check(drawAssignments({ participants: p }), p.map((x) => x.id));
    }
  }
});

test("respecte les exclusions dans les deux sens", () => {
  const p = people(6);
  for (let k = 0; k < 200; k++) {
    const m = drawAssignments({ participants: p, exclusions: [["p0", "p1"], ["p2", "p3"]] });
    check(m, p.map((x) => x.id));
    assert.notEqual(m.get("p0"), "p1");
    assert.notEqual(m.get("p1"), "p0");
    assert.notEqual(m.get("p2"), "p3");
    assert.notEqual(m.get("p3"), "p2");
  }
});

test("respecte les foyers", () => {
  const p = [
    { id: "a", household: "Martin" }, { id: "b", household: "martin " },
    { id: "c", household: "Durand" }, { id: "d", household: "Durand" },
    { id: "e" }, { id: "f" },
  ];
  for (let k = 0; k < 200; k++) {
    const m = drawAssignments({ participants: p });
    assert.notEqual(m.get("a"), "b");
    assert.notEqual(m.get("b"), "a");
    assert.notEqual(m.get("c"), "d");
    assert.notEqual(m.get("d"), "c");
  }
});

test("évite le destinataire de l'année précédente", () => {
  const p = people(5);
  const last: Array<[string, string]> = [["p0", "p1"], ["p1", "p2"], ["p2", "p3"], ["p3", "p4"], ["p4", "p0"]];
  for (let k = 0; k < 200; k++) {
    const m = drawAssignments({ participants: p, forbiddenDirected: last });
    for (const [g, r] of last) assert.notEqual(m.get(g), r);
  }
});

test("signale un tirage impossible", () => {
  assert.throws(() => drawAssignments({ participants: people(1) }), DrawImpossibleError);
  assert.throws(
    () => drawAssignments({ participants: people(2), exclusions: [["p0", "p1"]] }),
    DrawImpossibleError
  );
  // Foyer de 3 sur 4 personnes : impossible.
  assert.throws(
    () => drawAssignments({ participants: [
      { id: "a", household: "x" }, { id: "b", household: "x" }, { id: "c", household: "x" }, { id: "d" },
    ] }),
    DrawImpossibleError
  );
});

test("reste rapide sur un grand groupe contraint", () => {
  const p = people(300).map((x, i) => ({ ...x, household: `h${Math.floor(i / 4)}` }));
  const t = Date.now();
  check(drawAssignments({ participants: p }), p.map((x) => x.id));
  assert.ok(Date.now() - t < 2000);
});

test("diagnostic : un foyer de 4 sur 6 bloque le tirage et on propose d'ignorer les foyers", () => {
  const p = [
    { id: "a", household: "Duo" }, { id: "b", household: "Duo" },
    { id: "c", household: "Martin" }, { id: "d", household: "Martin" }, { id: "e", household: "Martin" }, { id: "f", household: "Martin" },
  ];
  const d = diagnose({ participants: p });
  assert.equal(d.feasible, false);
  assert.equal(d.fix, "households");
  assert.match(d.reasons[0], /Martin.*4 personnes sur 6/);
  assert.equal(diagnose({ participants: people(5) }).feasible, true);
  assert.equal(diagnose({ participants: people(3), exclusions: [["p0", "p1"]] }).fix, "exclusions");
});
