/** Le prénom montré sur une liste partagée : jamais l'adresse e-mail, ni le nom de famille venu de Google. */
export function listName(u: { nickname: string | null; name: string | null }): string | null {
  return u.nickname?.trim() || u.name?.trim().split(/\s+/)[0] || null;
}

/** « de Mathis », « d'Anna ». */
export const ofName = (name: string) => `${/^[aeiouy]/i.test(name.normalize("NFD")) ? "d'" : "de "}${name}`;

/** « Les envies de Mathis », « Les envies d'Anna ». */
export function listTitle(name: string | null): string {
  if (!name) return "Une liste d'envies";
  return `Les envies ${ofName(name)}`;
}
