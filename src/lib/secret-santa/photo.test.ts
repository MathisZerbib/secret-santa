import test from "node:test";
import assert from "node:assert/strict";
import { isOwnPhoto, MAX_PHOTO, photoPath, readPhoto } from "./photo";

const uri = (type: string, data: Buffer) => `data:image/${type};base64,${data.toString("base64")}`;
const webp = Buffer.concat([Buffer.from("RIFF0000WEBP"), Buffer.alloc(20)]);

test("accepte un WebP ou un JPEG", () => {
  assert.equal(readPhoto(uri("webp", webp))?.type, "image/webp");
  assert.equal(readPhoto(uri("jpeg", Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1])))?.type, "image/jpeg");
});
test("refuse un faux type, un SVG et une image trop lourde", () => {
  assert.equal(readPhoto(uri("webp", Buffer.from("<script>alert(1)</script>"))), null);
  assert.equal(readPhoto(uri("svg+xml", Buffer.from("<svg/>"))), null);
  assert.equal(readPhoto(uri("webp", Buffer.concat([webp, Buffer.alloc(MAX_PHOTO)]))), null);
});
test("reconnaît seulement l'adresse d'une photo gardée par l'app", () => {
  assert.ok(isOwnPhoto(photoPath("cmabc123", 1797997922370)));
  assert.ok(!isOwnPhoto("/api/v2/me"));
  assert.ok(!isOwnPhoto("//evil.test/api/v2/wishlist/a/photo?v=1"));
});
