/** Photos personnelles d'une envie : envoyées réduites par le navigateur, gardées en base (table WishPhoto). */
export const MAX_PHOTO = 200_000; // octets

/** Lit une image envoyée en data URI. Null si ce n'est pas un vrai WebP ou JPEG, ou si elle est trop lourde. */
export function readPhoto(v: unknown): { type: string; data: Buffer } | null {
  const m = typeof v === "string" && v.length < MAX_PHOTO * 1.4 ? v.match(/^data:image\/(webp|jpeg);base64,([A-Za-z0-9+/]+=*)$/) : null;
  if (!m) return null;
  const data = Buffer.from(m[2], "base64");
  // Le contenu fait foi, pas le type annoncé.
  const real = m[1] === "webp" ? data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP" : data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  return real && data.length <= MAX_PHOTO ? { type: `image/${m[1]}`, data } : null;
}

export const photoPath = (itemId: string, version: number) => `/api/v2/wishlist/${itemId}/photo?v=${version}`;
export const isOwnPhoto = (v: unknown) => typeof v === "string" && /^\/api\/v2\/wishlist\/[a-z0-9]+\/photo\?v=\d+$/.test(v);
