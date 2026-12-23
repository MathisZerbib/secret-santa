import { test } from "node:test";
import assert from "node:assert/strict";
import { crackleSamples, noiseSamples, rollSamples } from "./sounds";

const RATE = 44100;

test("les sons fabriqués ne saturent pas et sont les mêmes partout", () => {
  for (const make of [() => rollSamples(RATE), () => noiseSamples(RATE), () => crackleSamples(RATE, 0.5, () => 3000)]) {
    const a = make();
    assert.ok(a.every((v) => Number.isFinite(v) && Math.abs(v) <= 1));
    assert.ok(a.some((v) => Math.abs(v) > 0.5));
    assert.deepEqual(a, make());
  }
});

test("le roulement boucle sans trou", () => {
  const roll = rollSamples(RATE);
  const win = Math.round(RATE * 0.05);
  const loud = (from: number) => { let s = 0; for (let i = 0; i < win; i++) s += roll[(from + i) % RATE] ** 2; return Math.sqrt(s / win); };
  const all = Array.from({ length: 20 }, (_, i) => loud(i * win));
  const seam = loud(RATE - Math.round(win / 2));
  assert.ok(seam > Math.min(...all) * 0.6 && seam < Math.max(...all) * 1.6);
});
