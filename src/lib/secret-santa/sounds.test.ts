import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { CLIPS } from "./sounds";

test("les enregistrements se suivent sans se chevaucher", () => {
  let end = 0;
  for (const [from, length] of Object.values(CLIPS)) {
    assert.ok(from - end > 0.1, "un silence sépare deux sons, un décodeur MP3 peut décaler un peu");
    end = from + length;
  }
});

test("le fichier des sons existe, et il est assez long", () => {
  const path = /const FILE = "([^"]+)"/.exec(readFileSync("src/lib/secret-santa/sounds.ts", "utf8"))![1];
  assert.ok(existsSync(`public${path}`));
  const [from, length] = Object.values(CLIPS).at(-1)!;
  // 112 kbit/s
  assert.ok(readFileSync(`public${path}`).length > (from + length) * 14000);
});
