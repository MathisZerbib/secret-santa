/** Affiner une recherche avec ses mots : « moins de 300 € et plus petit », « pas DJI », « pour débuter ». Sans IA ni réseau. */
import { takePrice, type ParsedWish } from "./wishes";

export interface Tweak {
  /** Ce que la personne a demandé, affiché tel quel. */
  label: string;
  wants?: string;
  max?: number;
  min?: number;
}

const UNIT = "(?:€|eur|cm|mm|m\\b|kg|g\\b|l\\b|cl|ml|pouces?|\"|ans?|mois|h\\b|heures?|w\\b|go|to\\b|mah|pi[eè]ces?|joueurs?|%)";
const LIMIT = "moins de|max(?:imum)?|jusqu['’]à|sous(?: les)?|budget(?: de)?|plus de|à partir de|min(?:imum)?|au[- ]dessus de|en dessous de|entre \\d+ et";
const BARE = new RegExp(`((?:${LIMIT})\\s*)(\\d+)(?![\\d.,]|\\s*${UNIT})`, "gi");
const BARE_AFTER = /(\d+)(\s*(?:max|maximum|maxi)\b)/gi;
const CHEAPER = /\b(?:(?:un peu |beaucoup |bien )?moins ch[eè]re?s?|trop ch[eè]re?s?|pas (?:trop )?ch[eè]re?s?)\b/i;
const FILLER = /^(?:(?:et|mais|plutôt|sinon|donc|alors|stp|je (?:le |la |les )?(?:veux|voudrais|cherche|préfère)|j['’]aimerais|il (?:le |me )?faut|c['’]est|quelque chose|un truc|un modèle|un produit|un peu|si possible|qui soit|de)(?:\s+|$))+/i;
/** « plus petit » n'est pas un mot de boutique, « compact » si. */
const MORE: Record<string, string> = { petit: "compact", petite: "compact", grand: "grand format", grande: "grand format", gros: "grand format", récent: "nouveau modèle", récente: "nouveau modèle" };

function shopWords(part: string): string {
  if (/^(?:mieux|(?:de )?meilleure? qualité|plus ch[eè]re?|(?:plus )?haut de gamme)$/i.test(part)) return "haut de gamme";
  if (/^trop (?:gros|grand)/i.test(part)) return "compact";
  if (/^trop petite?/i.test(part)) return "grand format";
  const more = part.match(/^plus (.+)$/i)?.[1];
  return more ? MORE[more.toLowerCase()] ?? more : part;
}

/** Un prix rond, un peu sous celui affiché. */
const below = (price: number) => {
  const step = price >= 200 ? 10 : price >= 40 ? 5 : 1;
  return Math.max(1, Math.floor((price * 0.85) / step) * step);
};

/** @param price le prix affiché en ce moment, pour comprendre « moins cher » */
export function parseTweaks(input: string, price: number | null): Tweak[] {
  const text = input.trim().slice(0, 120).replace(BARE, "$1$2 €").replace(BARE_AFTER, "$1 €$2").replace(/\b(sous(?: les)?|en dessous de|budget(?: de)?)(?=\s*\d)/gi, "moins de").replace(/au[- ]dessus de/gi, "plus de");
  const out: Tweak[] = [];
  const found = takePrice(text);
  if (found.max !== null) out.push({ label: found.min !== null && found.min < found.max ? `${found.min} à ${found.max} €` : `moins de ${found.max} €`, max: found.max, ...(found.min !== null && found.min < found.max ? { min: found.min } : {}) });
  else if (found.min !== null) out.push({ label: `plus de ${found.min} €`, min: found.min });
  let rest = found.text;
  if (CHEAPER.test(rest)) {
    rest = rest.replace(CHEAPER, " , ");
    if (found.max === null) out.push(price && price > 1 ? { label: `moins de ${below(price)} €`, max: below(price) } : { label: "pas cher", wants: "pas cher" });
  }
  for (const raw of rest.split(/[,;.!\n]+|\s+(?:et|mais)\s+/i)) {
    const part = raw.replace(/\s+/g, " ").trim().replace(FILLER, "").trim();
    if (part.length > 1) out.push({ label: part, wants: shopWords(part) });
  }
  return out;
}

/** Ajoute des critères. Un nouveau budget remplace l'ancien, un critère répété ne compte qu'une fois. */
export function addTweaks(list: Tweak[], more: Tweak[]): Tweak[] {
  return more.reduce((all, t) => {
    const budget = t.max !== undefined || t.min !== undefined;
    return [...all.filter((x) => (budget ? x.max === undefined && x.min === undefined : x.label.toLowerCase() !== t.label.toLowerCase())), t];
  }, list);
}

/** La même envie, avec ses critères : la recherche d'origine n'est jamais perdue. */
export function applyTweaks(from: ParsedWish, tweaks: Tweak[]): ParsedWish {
  if (!tweaks.length) return from;
  const budget = tweaks.find((t) => t.max !== undefined || t.min !== undefined);
  const wants = [from.wants, ...tweaks.map((t) => t.wants)].filter(Boolean).join(" ").slice(0, 100);
  return { ...from, url: null, ...(wants ? { wants } : {}), ...(budget ? { priceMin: budget.min ?? null, priceMax: budget.max ?? null } : {}) };
}

/** « pas DJI », « sauf Sony » : à écarter, car un moteur de recherche ignore la négation. */
export function splitNot(text: string): { text: string; not: string[] } {
  const not: string[] = [];
  const kept = text.replace(/(?<!\p{L})(?:pas (?:de |du |d['’])?|sauf |hors |autre (?:chose )?que )(?!(?:trop )?ch[eè]r)(\p{L}[\p{L}\d-]*)/giu, (_, w: string) => { not.push(w); return " "; });
  return { text: kept.replace(/\s+/g, " ").trim(), not };
}

/** « un casque Bose », « plutôt une montre » : l'article annonce un autre produit, pas une précision. */
export const isNewSearch = (text: string) => /^(?:(?:non|plutôt|en fait|finalement|je (?:veux|voudrais|cherche)|cherche)[ ,]+)*(?:une?|des|le|la|les) /i.test(text);

/** Les précisions que le nom du produit ne dit pas déjà, à montrer au Secret Santa qui achète. */
export function notSaid(tweaks: Tweak[], name: string): string[] {
  const flat = (s: string) => ` ${s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim()} `;
  return tweaks.filter((t) => t.wants && !flat(t.label).trim().split(" ").every((w) => flat(name).includes(` ${w} `))).map((t) => t.label);
}
