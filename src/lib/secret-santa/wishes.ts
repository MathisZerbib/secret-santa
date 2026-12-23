/** Transforme une phrase libre en idées cadeaux. Sans IA ni réseau : tout reste modifiable ensuite. */
export interface ParsedWish {
  title: string;
  category: string;
  priceMin: number | null;
  priceMax: number | null;
  url: string | null;
  /** Critères ajoutés en affinant (« pour débuter »), à part du titre. */
  wants?: string;
}

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/[’]/g, "'");

const KEYWORDS: Array<[string, RegExp]> = [
  ["EXPERIENCE", /\b(ateliers?|stages?|cours|concerts?|spectacles?|billets?|places? (de|pour)|week-?end|voyages?|restaurants?|restos?|massages?|spa|musees?|abonnements?|escape game|saut en|initiation)\b/],
  ["TECH", /\b(casque|ecouteurs?|enceinte|fpv|drone|clavier|souris|chargeur|batterie|montre connectee|console|manette|usb|ssd|liseuse|tablette|webcam|micro|led|imprimante|telephone|gps|appareil photo|objectif)\b/],
  ["CULTURE", /\b(livres?|romans?|bd|mangas?|polars?|recueil|vinyles?|disques?|albums?|jeux?|puzzles?|legos?|dvd|blu-?ray|carnets?|stylos?|peinture|aquarelle|guitare|ballon|raquette|tapis de yoga|joel dicker)\b/],
  ["FOOD", /\b(chocolats?|thes?|cafes?|fromages?|tomme|vins?|bieres?|whisky|rhum|champagne|miel|confitures?|epices?|huile d'olive|biscuits?|bonbons?|saucissons?|foie gras|caramels?|sauces?)\b/],
  ["BEAUTY", /\b(parfums?|cremes?|savons?|bain|maquillage|rouge a levres|vernis|shampoings?|huile essentielle|masque visage|soins?|rasoir|baume)\b/],
  ["FASHION", /\b(gants?|echarpes?|bonnets?|pulls?|chaussettes?|chaussons?|t-?shirts?|chemises?|robes?|sacs?|ceintures?|bijoux?|colliers?|bracelets?|boucles? d'oreilles?|bagues?|lunettes|baskets|chaussures|casquettes?|portefeuille|montre|pyjamas?|veste|manteau)\b/],
  ["HOME", /\b(bougies?|plaids?|coussins?|plantes?|vases?|lampes?|tasses?|mugs?|assiettes?|poeles?|cocotte|couteaux?|planche|draps?|serviettes?|tapis|cadres?|affiches?|horloge|arbre a chat|theiere|cafetiere|gourde|outils?|perceuse)\b/],
];

export function guessCategory(text: string): string {
  const t = fold(text);
  return KEYWORDS.find(([, re]) => re.test(t))?.[0] ?? "OTHER";
}

const CUR = "(?:€|euros?|eur)";
const NUM = "(\\d+)(?:[.,]\\d+)?";

export function takePrice(text: string): { text: string; min: number | null; max: number | null } {
  const rules: Array<[RegExp, (a: number, b: number) => [number | null, number | null]]> = [
    [new RegExp(`[(,]?\\s*(?:entre|de|à)?\\s*${NUM}\\s*${CUR}?\\s*(?:-|–|à|et)\\s*${NUM}\\s*${CUR}\\s*\\)?`, "i"), (a, b) => [Math.min(a, b), Math.max(a, b)]],
    [new RegExp(`\\(?\\s*(?:à )?(?:moins de|max(?:imum)?|jusqu['’]à)\\s*${NUM}\\s*${CUR}\\s*\\)?`, "i"), (a) => [null, a]],
    [new RegExp(`\\(?\\s*(?:à )?(?:plus de|à partir de|min(?:imum)?)\\s*${NUM}\\s*${CUR}\\s*\\)?`, "i"), (a) => [a, null]],
    [new RegExp(`\\(?\\s*(?:à |pour |environ |autour de |vers |dans les |~)*${NUM}\\s*${CUR}(?:\\s*(?:max|maximum))?\\s*\\)?`, "i"), (a) => [a, a]],
  ];
  for (const [re, pick] of rules) {
    const m = text.match(re);
    if (!m) continue;
    const [min, max] = pick(Number(m[1]), Number(m[2]));
    return { text: text.replace(m[0], " "), min, max };
  }
  return { text, min: null, max: null };
}

const DET = "(?:un|une|des|du|de la|de l['’]|le|la|les|l['’]|mon|ma|mes|d['’])";
const INTRO = /^(?:et |puis |aussi |sinon |ou |j['’]aimerais(?: bien| avoir)*|je voudrais(?: bien| avoir)*|je veux|j['’]ai envie d(?:e |['’])|il me faudrait|pour noël|peut-être)\s*/i;

// Bouts de phrase en cours d'écriture : « une » n'est pas une envie, « polar à » s'arrête à « polar ».
const ONLY_DET = new RegExp(`^${DET}$`, "i");
const DANGLING = /\s+(?:et|ou|puis|à|de|du|des|un|une|pour|avec|en|d['’])$/i;

/** Clé du cache des recherches, partagé entre tous : « DJI O4 Pro » et « dji  o4 pro » n'en font qu'une. */
export function searchKey({ title, wants, priceMin = null, priceMax, url }: Pick<ParsedWish, "title" | "wants" | "priceMax" | "url"> & { priceMin?: number | null }): string {
  const words = fold(`${title} ${wants ?? ""}`).replace(/[^\p{L}\p{N}+&.]+/gu, " ").trim();
  return [words || title.trim(), priceMax ?? "", url ?? "", ...(priceMin && (priceMax === null || priceMin < priceMax) ? [`>${priceMin}`] : [])].join("|").slice(0, 300);
}

/** L'inverse de parseWishes : réécrit une envie sans perdre son prix ni son lien. */
export function wishText({ title, wants, priceMin: min, priceMax: max, url }: ParsedWish): string {
  const price = min !== null && max !== null ? (min === max ? `à ${min} €` : `entre ${min} et ${max} €`) : max !== null ? `à moins de ${max} €` : min !== null ? `à plus de ${min} €` : "";
  return [`${title} ${wants ?? ""}`.trim().replace(/[,;\n•]+/g, " "), price, url].filter(Boolean).join(" ");
}

/** Nombre d'envies déjà terminées dans la phrase : la dernière est peut-être encore en train de s'écrire. */
export function closedWishes(input: string, total: number): number {
  const end = Math.max(...[...",;\n•"].map((c) => input.lastIndexOf(c)));
  return Math.max(0, total - 1, end < 0 ? 0 : parseWishes(input.slice(0, end + 1)).length);
}

export function parseWishes(input: string): ParsedWish[] {
  const urls: string[] = [];
  const safe = input.replace(/https?:\/\/[^\s,;]+/gi, (u) => ` \u0001${urls.push(u) - 1}\u0001 `).replace(/(\d),(\d)/g, "$1.$2");
  const rough = safe.split(/[\n;,•]+|\.\s+(?=\p{Lu})/u);
  // « et » ne sépare deux idées que s'il est suivi d'un article : « thé et café » reste entier.
  const parts = rough.flatMap((p) => p.split(new RegExp(`\\s+(?:et|puis|ou)\\s+(?=${DET}(?:\\s|(?<=['’])))`, "i")));
  const out: ParsedWish[] = [];
  for (const raw of parts) {
    const link = raw.match(/\u0001(\d+)\u0001/);
    const url = link ? urls[Number(link[1])] : null;
    const priced = takePrice(raw.replace(/\u0001\d+\u0001/g, " "));
    let title = priced.text.replace(/\s+/g, " ").replace(/^[\s\-–*.:]+|[\s\-–.:!]+$/g, "");
    for (let prev = ""; prev !== title; ) {
      prev = title;
      title = title.replace(INTRO, "");
    }
    title = title.replace(/^(?:(?:une?|des|du|de la)\s+|(?:de l|d)['’]\s*)/i, "");
    for (let prev = ""; prev !== title; ) {
      prev = title;
      title = title.replace(DANGLING, "");
    }
    if (ONLY_DET.test(title)) title = "";
    if (!title && url) {
      try { title = new URL(url).hostname.replace(/^www\./, ""); } catch { /* lien invalide : ignoré */ }
    }
    if (title.length < 2) {
      const last = out[out.length - 1];
      if (last && priced.max !== null && last.priceMax === null) Object.assign(last, { priceMin: priced.min, priceMax: priced.max });
      continue;
    }
    out.push({
      title: (title.charAt(0).toUpperCase() + title.slice(1)).slice(0, 150),
      category: guessCategory(title),
      priceMin: priced.min,
      priceMax: priced.max,
      url,
    });
  }
  return out.slice(0, 20);
}
