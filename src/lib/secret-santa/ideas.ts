import { frenchName, isFrench, webUrl, words } from "./products";

/** Une piste de produit précis, trouvée avec une seule recherche web, avant de lire les boutiques. */
export interface Idea {
  name: string;
  /** Ordre de grandeur en euros, lu dans l'extrait. La fiche donnera le prix vérifié. */
  price: number | null;
  /** Précisions demandées et lues dans l'annonce, absentes du nom : elles gardent la bonne variante. */
  spec?: string;
  /** La page où la piste a été vue : lue en premier si on la choisit. */
  url?: string;
}
export interface IdeaResult {
  ideas: Idea[];
  /** La demande désigne déjà un seul produit : inutile de faire choisir. */
  precise: boolean;
}
export interface SearchHit { url: string; title?: string; snippet?: string }

const MAX = 6;
const LISTING_URL = /\/(c|r|s|f|m|cat|collections?|brands?|marques?|auteurs?|evenements|comparateurs?|guides?|blog|boutique|shop\/?$)\/|categor|\/nsh?\d|[?&](page|q|search)=/i;
const NOT_A_NAME = /meilleur prix|moins cher|compar|guide|\bavis\b|\btests?\b|critique|nouveaut|retrait|category|catégorie|\bpage\b|\bsoldes?\b|promo|quand acheter|\btous? les\b|\btoutes les\b|%|résultats|livraison|voir |en savoir|univers|accessoires|\bexperts?\b|\bblog\b|\bprix\b|\bdès\b|articles? de|rupture|disparu|\bmonde\b|\ben ligne\b|à ne pas manquer|à dévorer|^(polars|romans|livres)\b|…$|€|\$|\?|https?:|\.(com|fr)\b/i;
// Pages en allemand, espagnol, italien… : le nom ne parlerait à personne.
const FOREIGN = (u: URL) => !isFrench(u) && (/\.(de|at|es|it|nl|pl|pt|dk|se)$/.test(u.hostname) || /^\/(de|at|es|it|nl|pl|pt|dk|se)(-\w+)?\//.test(u.pathname));
const PART = /\b(?:récepteurs?|receiver|hélices?|propellers?|moteurs?|motors?|batteries?|battery|coques?|étuis?|housses?|câbles?|supports?|chargeurs?|charger|protections?|protecteurs?|coussinets?|pièces? détachées?|spare parts?|frame kit)\b/i;
const EMPTY = /^(the|and|with|for|avec|sans|pour|sur|dans|par|un|une|des|du|de|la|le|les|d|l|en|a|et|ou|dernier|derniere|nouveau|nouvelle|petit|petite|grand|grande|beau|belle|paris|france|officiel|site|boutique|shop|online)$/;
/** Mots de rayon : ils ne distinguent pas deux produits. */
const GENERIC = /^(aspirateur|balai|fil|sans|audio|console|chaussures?|shoes|baskets|sneakers|vacuum|cleaner|one|color|noir|noire|black|blanc|blanche|white|acheter|gaming|pouces|inch)$/;

/** Fautes de frappe : « gerpc » reste proche de « GEPRC ». */
export function close(a: string, b: string): boolean {
  if (a === b) return true;
  // Un chiffre n'est jamais une faute : « XM5 » n'est pas « XM6 ».
  if (Math.min(a.length, b.length) < 4 || /\d/.test(a + b)) return false;
  if (a.startsWith(b) || b.startsWith(a)) return Math.abs(a.length - b.length) <= 2;
  const max = Math.min(a.length, b.length) >= 6 ? 2 : 1;
  if (Math.abs(a.length - b.length) > max) return false;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length] <= max;
}

const keywords = (s: string) => [...words(s)].filter((w) => !EMPTY.test(w));
/** Part des mots demandés que l'on retrouve dans un texte. */
function matched(wanted: string[], text: string): number {
  const found = keywords(text);
  return wanted.length ? wanted.filter((w) => found.some((f) => close(w, f))).length / wanted.length : 0;
}

/** Référence de modèle écrite dans un nom : « WH-1000XM5 », « 75192 ». */
const modelOf = (name: string) => name.toLowerCase().match(/\b(?=[a-z-]*\d)[a-z\d]+(?:-[a-z\d]+)*\b/g)?.map((m) => m.replace(/-/g, "")).filter((m) => m.length >= 5) ?? [];
const sameModel = (a: string, b: string) => {
  const model = modelOf(b);
  return modelOf(a).some((m) => model.includes(m));
};

function clean(raw: string, wanted: string[], site: string): string {
  const parts = raw.replace(/[®™*_#\\\u200b]/g, "").replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").split(/\s*\|\s*|\s+[·•]\s+/);
  let name = parts.find((p) => matched(wanted, p) > 0) ?? parts[0];
  if (/amazon\./.test(site)) name = name.split(/\s*:\s/)[0];
  name = frenchName(name).replace(/\s+acheter en ligne$/i, "").replace(/\s+à (?:paris|lyon|marseille)$/i, "");
  const [sentence] = name.split(/\.\s+/);
  if (keywords(sentence).length >= 2) name = sentence;
  name = name.replace(/^\s*(?:acheter|achetez|achat|commandez|buy|shop|livre)\s+(?:(?:un modèle|le|la|les|un|une|des|du)\s+)?/i, "").replace(/\s+(?:à|au) (?:meilleur )?prix\b.*$/i, "");
  // « Nom - Boutique », « Nom - longue description » : seul le nom compte.
  const [head, ...tail] = name.split(/\s+[-–—]\s+/);
  name = tail.length && keywords(head).length >= 2 ? head : name.replace(/\s+[-–—]\s+[^-–—]*$/, (end) => (words(end).size <= 3 && [...words(end)].some((w) => site.includes(w)) ? "" : end));
  if (name.length > 45) {
    const short = name.replace(/^(.{12,}?)(?:,|\s+(?:avec|with|à réduction)\s).*$/i, "$1");
    if (modelOf(short).length >= modelOf(name).length && keywords(short).length >= 2) name = short;
  }
  if (name.length > 56) name = name.slice(0, 57).replace(/\s+\S*$/, "");
  // Le nom sera réécrit dans la phrase : rien ne doit la recouper en deux envies.
  name = name.replace(/\s+(?:et|ou|puis)\s+/gi, " & ").replace(/\.\s+/g, " ").replace(/\b([\p{L}\d]+) \1\b/giu, "$1").replace(/\s+(?:de|du|des|la|le|les|à|en|avec|pour|sur|dans|un|une|&)$/i, "").replace(/[,;]/g, " ").replace(/\s+/g, " ").replace(/^[\s\-–:.]+|[\s\-–:.]+$/g, "");
  const list = name.split(" ");
  if (list.length > 3 && list[0].toLowerCase() === list[list.length - 1].toLowerCase()) name = list.slice(0, -1).join(" ");
  return name.charAt(0).toUpperCase() + name.slice(1);
}

const euro = (s: string) => {
  const n = Number(s.replace(/[\s\u00a0\u202f]/g, "").replace(/[.,](?=\d{3}\b)/g, "").replace(",", "."));
  return n > 0 && n < 100_000 ? Math.round(n) : null;
};
/** Le prix d'un extrait, seulement s'il n'y en a qu'un : sinon rien ne dit lequel est le bon. */
function onlyPrice(text: string): number | null {
  const all = [...text.matchAll(/(?:€\s?(\d[\d\s\u00a0\u202f.,]*\d|\d))|(\d[\d\u00a0\u202f.,]*\d|\d)[\s\u00a0\u202f]?€/g)].map((m) => euro(m[1] ?? m[2]));
  const set = new Set(all.filter((n) => n !== null));
  return set.size === 1 ? [...set][0] : null;
}

/** Résultats d'une recherche web -> quelques produits précis, sans doublon, les plus cités et les sites français d'abord. */
export function findIdeas(query: string, hits: SearchHit[], { max = null, min = null, not = [], wants = "" }: { max?: number | null; min?: number | null; not?: string[]; wants?: string } = {}): IdeaResult {
  const wanted = keywords(query);
  const seen: Array<Idea & { score: number; fit: number; asked: string[] }> = [];
  let page: string | undefined;
  const options = keywords(wants);
  // Ce qu'un nom ajoute à la demande : « Dyson V15 Detect » et « Aspirateur sans fil Dyson V15 Detect » ajoutent « detect ».
  const rest = (name: string) => keywords(name).filter((w) => !GENERIC.test(w) && !wanted.some((q) => close(q, w))).sort().join(" ");
  const add = (raw: string, site: string, price: number | null, context: string, score: number, title = "") => {
    const name = clean(raw, wanted, site);
    const own = keywords(name);
    if (price && ((max && price > max) || (min && price < min))) return;
    if (not.some((n) => matched(keywords(n), name) === 1)) return;
    // Une pièce ou un accessoire, sauf si c'est ce qui est demandé.
    const part = name.match(PART)?.[0];
    if (part && !matched(keywords(part), query)) return;
    // « Montres Casio » : un rayon, pas un produit.
    if (own.some((w) => wanted.some((q) => w === `${q}s`)) && !/\d/.test(name)) return;
    if (name.length < 4 || own.length < 2 || NOT_A_NAME.test(name) || matched(wanted, `${name} ${context}`) < 0.5) return;
    const asked = options.filter((o) => matched([o], `${name} ${title} ${context}`));
    const fit = matched(wanted, `${name} ${title}`);
    // Aussi vague que la demande : ce n'est pas une piste.
    // « Casque sans fil », « GEPRC 5 pouces ».
    if (!rest(name.replace(/\b\d+ (?:pouces|inch)\b/gi, "")) && !own.some((w) => /\d/.test(w) && wanted.includes(w))) return;
    const twin = seen.find((s) => sameModel(s.name, name) || rest(s.name) === rest(name));
    if (!twin) { seen.push({ name, price, score, fit, asked, url: page }); return; }
    twin.score += 1;
    twin.fit = Math.max(twin.fit, fit);
    if (asked.length > twin.asked.length) twin.asked = asked;
    twin.price ??= price;
    twin.url ??= page;
    if (name.length < twin.name.length && modelOf(name).length >= modelOf(twin.name).length && matched(wanted, name) >= matched(wanted, twin.name)) twin.name = name;
  };
  hits.forEach((h, rank) => {
    const u = webUrl(h.url);
    if (!u || FOREIGN(u)) return;
    page = undefined;
    const [site, title, snippet] = [u.hostname.replace(/^www\./, ""), h.title ?? "", h.snippet ?? ""];
    const base = (isFrench(u) ? 3 : 0) - rank / 10;
    if (site === "cards.keenable.ai") {
      // Tableau d'offres : | Offre | Marchand | 299,00 € | Avis |
      for (const m of snippet.matchAll(/^\|\s*([^|]+?)\s*\|[^|]*\|\s*([\d\s\u00a0\u202f.,]+)[\s\u00a0\u202f]*€\s*\|/gm)) add(m[1], "", euro(m[2]), "", 3);
      return;
    }
    if (LISTING_URL.test(u.pathname + u.search) || NOT_A_NAME.test(clean(title, wanted, site))) {
      // Une page de rayon cite ses produits par des liens.
      let n = 0;
      for (const m of snippet.matchAll(/\[\s*([^\][]{6,140}?)\s*\]\([^)]+\)/g)) if (n < 4 && matched(wanted, m[1]) >= 0.5) { n++; add(m[1], site, null, "", base - 1 - n / 10); }
      return;
    }
    page = u.toString();
    add(title, site, onlyPrice(snippet), `${title} ${snippet.slice(0, 300)}`, base, `${title} ${u.pathname.replace(/[-/_]/g, " ")}`);
  });
  // Si des produits portent tous les mots demandés, les à-peu-près ne servent plus.
  const best = Math.max(0, ...seen.map((i) => i.fit));
  // Pareil pour les précisions : si des annonces les ont toutes, on ne montre qu'elles. Sinon elles passent devant.
  const most = options.length && seen.some((i) => i.asked.length === options.length && (best < 1 || i.fit === 1)) ? options.length : 0;
  const ideas = seen.filter((i) => (best < 1 || i.fit === 1) && i.asked.length >= most)
    // Avec un budget, un prix connu rassure : il passe devant.
    .sort((a, b) => (max || min ? Number(b.price !== null) - Number(a.price !== null) : 0) || b.asked.length - a.asked.length || b.score - a.score)
    // Un nom raccourci en route peut en rejoindre un autre.
    .filter((i, n, all) => all.findIndex((x) => rest(x.name) === rest(i.name)) === n).slice(0, MAX).map(({ name, price, asked, url }) => {
      const spec = asked.filter((o) => !matched([o], name)).join(" ");
      return { name, price, ...(spec ? { spec } : {}), ...(url ? { url } : {}) };
    });
  return { ideas, precise: wanted.length >= 2 && ideas.length === 1 && rest(ideas[0].name) === "" };
}
