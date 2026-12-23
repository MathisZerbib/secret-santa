/** Fiches produit : on ne montre que ce qui a été lu sur une page de boutique. Sans réseau, testable. */
export interface Offer {
  shop: string;
  url: string;
  /** En euros. Null si le prix n'a pas été retrouvé sur la page de la boutique. */
  price: number | null;
}
export interface ProductSheetData {
  name: string;
  summary: string;
  category: string;
  images: string[];
  offers: Offer[];
}
/** Une demande précise donne une fiche ; une demande vague (« un arbre à chat ») donne plusieurs modèles au choix. */
export interface ProductResult {
  options: ProductSheetData[];
  /** Date de la recherche : les prix bougent. */
  checkedAt: string;
}
/** Ce que l'IA a compris d'une page (voir PAGE_SCHEMA dans productSearch.ts). */
export interface PageReading {
  url: string;
  text: string;
  /** Photo déclarée par la page, puis les autres images. */
  image?: string | null;
  images?: string[];
  answer?: Record<string, unknown> | null;
}

export const PRODUCT_CATEGORIES = ["FASHION", "BEAUTY", "HOME", "CULTURE", "FOOD", "TECH", "EXPERIENCE", "OTHER"];
const MAX_OFFERS = 4;
const MAX_OPTIONS = 4;

export const euros = (n: number) =>
  `${n.toLocaleString("fr-FR", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })} €`;

export function webUrl(v: unknown): URL | null {
  if (typeof v !== "string" || v.length > 2000) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u : null;
  } catch {
    return null;
  }
}
const host = (u: URL) => u.hostname.replace(/^www\./, "");
const text = (v: unknown, max: number) => {
  const t = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  return t.toLowerCase() === "null" ? "" : t.slice(0, max);
};
const amount = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 && v < 100_000 ? Math.round(v * 100) / 100 : null);
const cents = (n: number) => Math.round(n * 100) / 100;

/** Boutique française, ou page française d'une boutique étrangère. */
export const isFrench = (u: URL) => u.hostname.endsWith(".fr") || /(^|[/_-])fr([/_-]|$)/i.test(u.pathname) || /[?&](set_region|country|lang)=fr/i.test(u.search);

/** Une page en français, même sur un site en .com. */
const speaksFrench = (page: string) => (page.toLowerCase().match(/\b(livraison|panier|ajouter|en stock|expédi\w*|paiement|avis|voir|gratuite?|ttc)\b/g)?.length ?? 0) >= 2;

/** Retire le suivi publicitaire et les codes d'affiliation des autres. */
function cleanLink(u: URL): string {
  const c = new URL(u);
  for (const k of [...c.searchParams.keys()]) if (/^(utm_.*|aff.*|cmp|gclid|fbclid|msclkid|vid|from|ref|tag|wiz_.*|freelisting|abd)$/i.test(k)) c.searchParams.delete(k);
  return c.toString();
}

/** Tous les montants en euros écrits sur une page : « 1 299,90 € », « 239€00 », « € 239.00 », « 239 EUR ». Les prix hors taxe sont écartés. */
export function pagePrices(page: string): Set<number> {
  const found = new Set<number>();
  const t = page.replace(/[\u00a0\u2009\u202f]/g, " ");
  const NUM = "(?<![\\d.,])(\\d{1,3}(?:[ .,]\\d{3})+|\\d+)(?:[.,](\\d{1,2}))?(?!\\d)";
  const add = (m: RegExpMatchArray, c?: string) => {
    const n = Number(`${m[1].replace(/\D/g, "")}.${(c ?? "0").padEnd(2, "0")}`);
    const after = t.slice(m.index! + m[0].length, m.index! + m[0].length + 16);
    if (n > 0 && !/^[ (]*(HT\b|hors tax|tax excl|excl)/i.test(after)) found.add(n);
  };
  for (const m of t.matchAll(new RegExp(`${NUM} ?(?:€|EUR\\b|euros?\\b)(\\d{2})?(?!\\d)`, "gi"))) add(m, m[2] ?? m[3]);
  for (const m of t.matchAll(new RegExp(`(?:€|\\bEUR) ?${NUM}`, "gi"))) add(m, m[2]);
  return found;
}

/** Prix lu par l'IA, gardé seulement s'il est écrit sur la page. Un prix hors taxe est ramené au prix payé. */
export function checkedPrice(read: unknown, page: string): number | null {
  const price = amount(read);
  if (price === null) return null;
  const written = pagePrices(page);
  const withTax = cents(price * 1.2);
  return written.has(withTax) ? withTax : written.has(price) ? price : null;
}

/** Nom donné par l'IA s'il ressemble à l'adresse du site ; sinon elle a pu lire le nom d'un autre vendeur. */
function shopName(read: string, u: URL): string {
  const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, "");
  const site = host(u).split(".").slice(0, -1).filter((x) => !/^(com|co)$/.test(x)).at(-1) ?? host(u);
  const flat = plain(site);
  if (read && (plain(read).replace(/ /g, "").includes(flat) || plain(read).split(" ").some((w) => w.length > 2 && flat.includes(w)))) return read;
  return site.charAt(0).toUpperCase() + site.slice(1);
}

/** Nettoie des boutiques reçues de l'extérieur (navigateur ou recherche) : une par site, la moins chère d'abord. */
export function cleanOffers(v: unknown): Offer[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: Offer[] = [];
  for (const o of v.slice(0, 20) as Array<Record<string, unknown> | null>) {
    const u = webUrl(o?.url);
    if (!u || seen.has(host(u))) continue;
    seen.add(host(u));
    out.push({ shop: shopName(text(o?.shop, 60), u), url: u.toString(), price: amount(o?.price) });
  }
  return out.slice(0, MAX_OFFERS).sort((a, b) => (a.price ?? 1e9) - (b.price ?? 1e9));
}

const NOT_A_PHOTO = /logo|icon|decline|placeholder|sprite|banner|badge|payment|no-?(image|photo)|fr-default|\.(svg|gif)$/i;
export function photosOf(p: PageReading): string[] {
  const listed = new Set(p.images ?? []);
  const read = webUrl(p.answer?.image);
  const ok = read && (listed.has(String(p.answer?.image)) || /\.(jpe?g|png|webp|avif)$/i.test(read.pathname)) ? read : null;
  // Les autres images d'une page montrent souvent d'autres produits : seulement si la page ne déclare pas la sienne.
  return [webUrl(p.image), ok, ...(p.image ? [] : p.images ?? []).map(webUrl)].flatMap((u) => {
    if (!u || NOT_A_PHOTO.test(u.pathname)) return [];
    u.protocol = "https:"; // une image en http serait bloquée par le navigateur
    if (u.pathname.includes("/cdn/shop/")) u.searchParams.set("width", "900"); // Shopify : la vignette en grand
    return [u.toString()];
  });
}

export const words = (s: string) => new Set(s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((w) => w && !/^(a|de|du|la|le|les|et|pour|the)$/.test(w)));
/** « DJI O4 Pro » et « DJI O4 Air Unit Pro » : même objet, l'un des noms contient l'autre. */
function sameProduct(a: string, b: string): boolean {
  const [small, big] = [words(a), words(b)].sort((x, y) => x.size - y.size);
  return small.size >= 2 && [...small].every((w) => big.has(w)) && big.size - small.size <= 3;
}

/** Mots de boutiques étrangères qui restent parfois dans un nom. */
export const frenchName = (s: string) => s.replace(/\bdroh?nen?\b/gi, "Drone").replace(/\s*\b(?:kaufen|kopen|comprar|acquista|buy)\b/gi, "").trim();
/** Une boutique étrangère donne parfois un résumé dans sa langue : mieux vaut rien. */
const readsFrench = (s: string) => (s.match(/(?<!\p{L})(?:un|une|le|la|les|des|du|de|pour|avec|et|en|à|au|sans|qui)(?!\p{L})/giu)?.length ?? 0) >= 2 && !/\b(?:und|für|mit|der|das|the|and|with|para|con|voor|het)\b/i.test(s);

/** Un budget demandé écarte les boutiques plus chères, sauf s'il ne resterait rien. */
export function withinBudget(result: ProductResult, max: number | null): ProductResult {
  if (!max) return result;
  const options = result.options.flatMap((o) => {
    const offers = o.offers.filter((x) => x.price === null || x.price <= max);
    return offers.some((x) => x.price !== null) ? [{ ...o, offers }] : [];
  });
  return options.length ? { ...result, options } : result;
}

const shortName = (s: string) => (s.length > 80 ? s.slice(0, 80).replace(/\s+\S*$/, "") : s);

/** Pages lues, de la plus pertinente à la moins pertinente -> fiches à valider. */
export function buildResult(pages: PageReading[], now = new Date()): ProductResult {
  const good = pages.filter((p) => p.answer?.is_shop_page === true && p.answer.match === true && text(p.answer.name, 150) && webUrl(p.url));
  const french = good.filter((p) => isFrench(webUrl(p.url)!) || speaksFrench(p.text));
  // Les boutiques étrangères ne servent que s'il n'y a presque rien en France.
  const kept = french.length >= 2 ? french : [...french, ...good.filter((p) => !french.includes(p))];
  const priceOf = (p: PageReading) => checkedPrice(p.answer!.price, p.text);
  // Du simple au double, ce n'est plus le même article : autre taille, lot ou version.
  const near = (a: number | null, b: number | null) => a === null || b === null || Math.max(a, b) < 2 * Math.min(a, b);
  const groups: PageReading[][] = [];
  for (const p of kept) {
    const group = groups.find((g) => sameProduct(frenchName(String(g[0].answer!.name)), frenchName(String(p.answer!.name))) && g.every((q) => near(priceOf(q), priceOf(p))));
    if (group) group.push(p); else groups.push([p]);
  }
  // D'abord ce que vendent le plus de boutiques, puis ce qui a une photo.
  const hasPhoto = (g: PageReading[]) => Number(g.some((p) => photosOf(p).length > 0));
  const options = groups
    .sort((a, b) => b.length - a.length || hasPhoto(b) - hasPhoto(a))
    .slice(0, MAX_OPTIONS)
    .map((g): ProductSheetData => {
      const category = String(g[0].answer!.category);
      return {
        name: shortName(frenchName(text(g[0].answer!.name, 150))),
        summary: g.map((p) => text(p.answer!.summary, 400)).find(readsFrench) ?? "",
        category: PRODUCT_CATEGORIES.includes(category) ? category : "OTHER",
        // La première photo de chaque boutique d'abord, puis le reste.
        images: [...new Set([...g.flatMap((p) => photosOf(p).slice(0, 1)), ...g.flatMap(photosOf)])].slice(0, 5),
        offers: cleanOffers(g.map((p) => ({ shop: p.answer!.shop, url: cleanLink(webUrl(p.url)!), price: priceOf(p) }))),
      };
    });
  return { options, checkedAt: now.toISOString() };
}

/** Fourchette à enregistrer avec l'envie. */
export function offerRange(offers: Offer[]): { min: number | null; max: number | null } {
  const prices = offers.flatMap((o) => (o.price === null ? [] : [o.price]));
  return prices.length ? { min: Math.round(Math.min(...prices)), max: Math.round(Math.max(...prices)) } : { min: null, max: null };
}
