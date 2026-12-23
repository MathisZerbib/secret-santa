/** Le jour J : quand le secret peut être levé, et quand il se lève tout seul. */

const HOUR = 3_600_000;
/** Sans geste de l'organisateur, le secret se lève deux jours après l'échange. */
export const AUTO_UNVEIL_MS = 48 * HOUR;

interface Dated { status: string; exchangeDate: Date | string }

/** Le secret est levé : chacun peut savoir qui l'a gâté. */
export function isUnveiled(e: Dated, now = Date.now()) {
  return e.status === "DONE" || (e.status === "DRAWN" && now >= new Date(e.exchangeDate).getTime() + AUTO_UNVEIL_MS);
}

/** L'organisateur peut lever le secret le jour de l'échange, pas la veille : la date est enregistrée à 18 h, donc la journée commence 18 h plus tôt. */
export function canUnveil(e: Dated, now = Date.now()) {
  return e.status === "DRAWN" && now >= new Date(e.exchangeDate).getTime() - 18 * HOUR;
}
