/** Adresse postale d'un échange à distance. Aucun accès à la base ici : voir postal.ts. */

export const ADDRESS_MAX = 300;
const MAX_LINES = 7;
const DAY_MS = 86_400_000;
/** Un colis peut arriver en retard : l'adresse reste lisible ce temps-là après l'échange, puis elle est effacée. */
export const ADDRESS_KEPT_DAYS = 30;
/** Une faute corrigée dans la foulée ne vaut pas un deuxième message. */
const QUIET_MS = 10 * 60_000;

/** Une ligne par ligne d'enveloppe, sans blancs inutiles. Null si ça ne ressemble pas à une adresse complète. */
export function cleanAddress(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const lines = v.split(/\r\n|\r|\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const text = lines.join("\n");
  return lines.length >= 2 && lines.length <= MAX_LINES && text.length >= 10 && text.length <= ADDRESS_MAX ? text : null;
}

/** Faut-il prévenir le Secret Santa ? Oui pour une première adresse ou un vrai changement. */
export function isAddressNews(before: { postalAddress: string | null; postalAddressAt: Date | null }, next: string | null, now: Date) {
  if (!next || next === before.postalAddress) return false;
  return !before.postalAddress || !before.postalAddressAt || now.getTime() - before.postalAddressAt.getTime() > QUIET_MS;
}

/** Les adresses des échanges plus anciens que cette date sont à effacer. */
export const addressCutoff = (now: Date) => new Date(now.getTime() - ADDRESS_KEPT_DAYS * DAY_MS);
