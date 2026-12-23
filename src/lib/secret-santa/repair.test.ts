import test from "node:test";
import assert from "node:assert/strict";
import { drawAssignments } from "./draw";
import { repairChain, type Edge } from "./repair";

const people = (ids: string[], household: Record<string, string> = {}) => ids.map((id) => ({ id, household: household[id] ?? null }));
const rand = (n: number) => Math.floor(Math.random() * n);
const apply = (edges: Edge[], gone: string, r: NonNullable<ReturnType<typeof repairChain>>) => [
  ...edges.filter(([a, b]) => a !== gone && b !== gone && !r.removed.some(([x]) => x === a)), ...r.added,
];
const complete = (edges: Edge[], ids: string[]) => {
  assert.deepEqual(edges.map(([g]) => g).sort(), [...ids].sort());
  assert.deepEqual(edges.map(([, r]) => r).sort(), [...ids].sort());
  for (const [g, r] of edges) assert.notEqual(g, r);
};

test("une seule personne change quand la chaîne peut se refermer", () => {
  const r = repairChain([["a", "b"], ["b", "c"], ["c", "a"]], "b", { participants: people(["a", "b", "c"]) }, new Set(), rand);
  assert.deepEqual(r, { removed: [], added: [["a", "c"]], relaxed: false });
});

test("deux personnes qui s'offraient mutuellement : celle qui reste rejoint une autre chaîne", () => {
  const edges: Edge[] = [["a", "b"], ["b", "a"], ["c", "d"], ["d", "c"]];
  const r = repairChain(edges, "b", { participants: people(["a", "b", "c", "d"]) }, new Set(["c"]), rand)!;
  complete(apply(edges, "b", r), ["a", "c", "d"]);
  // « c » a déjà ouvert son paquet : c'est « d » qui change.
  assert.deepEqual(r.removed, [["d", "c"]]);
});

test("un couple séparé le reste après un départ", () => {
  const edges: Edge[] = [["a", "b"], ["b", "c"], ["c", "d"], ["d", "e"], ["e", "a"]];
  const r = repairChain(edges, "b", { participants: people(["a", "b", "c", "d", "e"]), exclusions: [["c", "a"]] }, new Set(), rand)!;
  assert.equal(r.relaxed, false);
  assert.ok(r.added.every(([g, x]) => !(g === "a" && x === "c") && !(g === "c" && x === "a")));
  complete(apply(edges, "b", r), ["a", "c", "d", "e"]);
});

test("règles impossibles : tout le monde garde un cadeau, et on le signale", () => {
  const edges: Edge[] = [["a", "b"], ["b", "c"], ["c", "a"]];
  const r = repairChain(edges, "b", { participants: people(["a", "b", "c"]), exclusions: [["a", "c"]] }, new Set(), rand)!;
  assert.equal(r.relaxed, true);
  complete(apply(edges, "b", r), ["a", "c"]);
});

test("personne hors du tirage : rien à réparer", () => {
  assert.equal(repairChain([["a", "b"], ["b", "a"]], "z", { participants: people(["a", "b", "z"]) }, new Set(), rand), null);
});

test("2 000 groupes au hasard, avec foyers et départs successifs : toujours un tirage complet", () => {
  for (let i = 0; i < 2000; i++) {
    let ids = Array.from({ length: 4 + rand(9) }, (_, k) => `p${k}`);
    const homes = Object.fromEntries(ids.slice(0, 2).map((id) => [id, "maison"]));
    let edges = Array.from(drawAssignments({ participants: people(ids, homes) }));
    const opened = new Set(ids.filter(() => rand(2)));
    while (ids.length > 2) {
      const gone = ids[rand(ids.length)];
      const r = repairChain(edges, gone, { participants: people(ids, homes) }, opened, rand)!;
      assert.ok(r.added.length <= 2);
      edges = apply(edges, gone, r);
      ids = ids.filter((id) => id !== gone);
      complete(edges, ids);
    }
  }
});
