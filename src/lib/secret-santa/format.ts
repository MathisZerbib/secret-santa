export const EVENT_STATUS: Record<string, { label: string; cls: string }> = {
  OPEN: { label: "En attente du tirage", cls: "bg-amber-100 text-amber-800" },
  DRAWN: { label: "Cadeau à préparer", cls: "bg-rose-100 text-santa-red" },
  DONE: { label: "Terminé", cls: "bg-stone-200 text-stone-700" },
};

export const EVENT_TYPES: Record<string, string> = {
  FRIENDS: "Amis",
  FAMILY: "Famille",
  COMPANY: "Entreprise",
  OTHER: "Autre",
};

export const CATEGORIES: Record<string, { label: string; emoji: string }> = {
  FASHION: { label: "Mode & accessoires", emoji: "👗" },
  BEAUTY: { label: "Beauté & bien-être", emoji: "💄" },
  HOME: { label: "Maison & décoration", emoji: "🏡" },
  CULTURE: { label: "Culture & loisirs", emoji: "📚" },
  FOOD: { label: "Gastronomie", emoji: "🍫" },
  TECH: { label: "High-tech", emoji: "🎧" },
  EXPERIENCE: { label: "Expériences", emoji: "🎟️" },
  OTHER: { label: "Autre", emoji: "🎁" },
};

const CURRENCY: Record<string, string> = { EUR: "€", USD: "$", GBP: "£", CHF: "CHF" };

export function formatBudget(min?: number | null, max?: number | null, currency = "EUR") {
  const c = CURRENCY[currency] ?? currency;
  if (min != null && max != null) return min === max ? `${min} ${c}` : `${min} à ${max} ${c}`;
  if (max != null) return `jusqu'à ${max} ${c}`;
  if (min != null) return `à partir de ${min} ${c}`;
  return "Budget libre";
}

export function formatDate(d: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("fr-FR", opts);
}

export function daysUntil(d: string | Date) {
  const ms = new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0);
  return Math.round(ms / 86_400_000);
}

/** « 2 dodos » : le compte à rebours comme le font les enfants. */
export function dodos(d: string | Date) {
  const n = daysUntil(d);
  if (n < 0) return "C'est passé";
  if (n === 0) return "C'est le jour J";
  return `${n} dodo${n > 1 ? "s" : ""}`;
}

/** Prix d'une envie, ou null s'il n'est pas renseigné. */
export function formatPrice(min?: number | null, max?: number | null) {
  return min == null && max == null ? null : formatBudget(min, max);
}

export function countdownLabel(d: string | Date) {
  const n = daysUntil(d);
  if (n > 1) return `J-${n}`;
  if (n === 1) return "Demain !";
  if (n === 0) return "C'est aujourd'hui !";
  return "Passé";
}

/** Adresse interne où renvoyer après la connexion ; tout ce qui sort du site retombe sur l'accueil. */
export const localPath = (v: unknown) => (typeof v === "string" && /^\/(?![/\\])/.test(v) && !/[\u0000-\u001f]/.test(v) ? v : "/accueil");
