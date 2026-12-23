/** Jours de calendrier, écrits « 2027-01-16 » comme un champ date. Toujours à l'heure de l'appareil. */
const pad = (n: number) => String(n).padStart(2, "0");
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dayOf = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (iso: string, n: number) => { const d = dayOf(iso); d.setDate(d.getDate() + n); return isoDay(d); };
export const addMonths = (month: string, n: number) => { const [y, m] = month.split("-").map(Number); return isoDay(new Date(y, m - 1 + n, 1)).slice(0, 7); };

/** Les jours d'un mois (« 2027-01 »), précédés des cases vides jusqu'au lundi. */
export function monthGrid(month: string): Array<string | null> {
  const first = dayOf(`${month}-01`);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return [...Array.from({ length: (first.getDay() + 6) % 7 }, () => null), ...Array.from({ length: last }, (_, i) => `${month}-${pad(i + 1)}`)];
}
