/**
 * Recherche web et lecture des pages par IA (Keenable). Gratuit, sans compte ni carte.
 * `KEENABLE_API_KEY` est facultative : une clé gratuite donne à l'app son propre quota
 * au lieu de celui, partagé, de l'adresse IP du serveur.
 */
import { findIdeas, type IdeaResult, type SearchHit } from "./ideas";
import { splitNot } from "./refine";
import { buildResult, isFrench, PRODUCT_CATEGORIES, webUrl, withinBudget, type ProductResult } from "./products";

const PAGES = 7;
const SKIP = /(^|\.)(keenable\.ai|youtube\.com|reddit\.com|facebook\.com|instagram\.com|tiktok\.com|pinterest\.\w+|wikipedia\.org|ebay\.\w+|leboncoin\.fr|vinted\.\w+|backmarket\.\w+|idealo\.\w+|ledenicheur\.fr|dealabs\.com|quechoisir\.org)$/;

const pageSchema = (wanted: string) => ({
  type: "object",
  required: ["is_shop_page", "match"],
  properties: {
    is_shop_page: { type: "boolean", description: "Vrai si cette page vend un produit précis et neuf. Faux pour un article, un test, un forum, un comparateur, une liste de produits ou de l'occasion." },
    match: { type: "boolean", description: `Vrai si le produit vendu est bien celui demandé : « ${wanted} ». Faux pour un accessoire, une pièce détachée ou une autre version.` },
    name: { type: "string", description: "Nom commercial court du produit, marque et modèle, sans la boutique ni les caractéristiques" },
    summary: { type: "string", description: "Toujours en français simple : ce que c'est et à quoi ça sert, 1 à 2 phrases, 30 mots maximum" },
    category: { type: "string", enum: PRODUCT_CATEGORIES, description: "CULTURE : livres, jeux, jouets, musique, sport. TECH : électronique. HOME : maison, animaux. EXPERIENCE : sorties, cours, voyages seulement" },
    shop: { type: "string", description: "Nom de la boutique" },
    price: { type: "number", description: "Prix actuel toutes taxes comprises, en euros. Pas le prix hors taxe ni le prix barré. Absent s'il n'est pas écrit en euros." },
    image: { type: "string", description: "Adresse complète de la photo principale du produit" },
  },
});

async function call<T>(endpoint: "search" | "fetch", body: unknown, timeout: number): Promise<T> {
  const key = process.env.KEENABLE_API_KEY;
  const res = await fetch(`https://api.keenable.ai/v1/${endpoint}${key ? "" : "/public"}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Keenable-Title": "gift-wishlist", ...(key ? { "X-API-Key": key } : {}) },
    signal: AbortSignal.timeout(timeout),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Keenable ${endpoint} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as T;
}

type Found = { results?: SearchHit[] };
type Read = { results?: Array<{ url: string; status: string; content?: string; image?: string | null; images?: Array<{ url: string }> | null; structured?: Record<string, unknown> | null }> };

/** Les pages à lire : celle donnée par la personne, puis les boutiques françaises, deux par site au plus. */
export function pickPages(found: string[], link: string | null): string[] {
  const perSite = new Map<string, number>();
  const urls = found.flatMap((v) => {
    const u = webUrl(v);
    if (!u || SKIP.test(u.hostname) || v === link) return [];
    const n = perSite.get(u.hostname) ?? 0;
    perSite.set(u.hostname, n + 1);
    return n < 2 ? [u] : [];
  });
  const sorted = [...urls.filter(isFrench), ...urls.filter((u) => !isFrench(u))].map(String);
  return [...(link ? [link] : []), ...sorted].slice(0, PAGES);
}

const shopping = (title: string, max: number | null, min: number | null = null) =>
  `${splitNot(title).text} acheter prix €${max ? ` moins de ${max} €` : min ? ` plus de ${min} €` : ""}`;

/** Des pistes précises en une seule recherche, sans lire de page. `wants` : les critères ajoutés en affinant. */
export async function searchIdeas({ title, wants, max, min }: { title: string; wants: string; max: number | null; min: number | null }): Promise<IdeaResult> {
  // Sans « livre », « polar » ramène des montres et des vestes polaires.
  const book = /\b(polars?|romans?|mangas?|bd)\b/i.test(title) && !/\blivres?\b/i.test(title);
  const all = `${book ? "livre " : ""}${title} ${wants}`.trim();
  const found = await call<Found>("search", { query: shopping(all, max, min), max_results: 15, snippet_max_length: 900 }, 8_000);
  const base = splitNot(title);
  return findIdeas(base.text || title, found.results ?? [], { max, min, not: splitNot(all).not, wants: splitNot(wants).text });
}

export async function searchProduct(title: string, link: string | null, maxPrice: number | null): Promise<ProductResult> {
  const found = await call<Found>("search", { query: shopping(title, maxPrice), max_results: 15, snippet_max_length: 180 }, 8_000);
  const urls = pickPages((found.results ?? []).map((r) => r.url), link);
  if (!urls.length) return buildResult([]);
  const read = await call<Read>("fetch", { urls, content: { schema: pageSchema(title), max_chars: 8000, images: 6 } }, 20_000);
  return withinBudget(buildResult((read.results ?? []).flatMap((r) => (r.status !== "ok" ? [] : [{
    url: r.url, text: r.content ?? "", image: r.image, images: (r.images ?? []).map((i) => i.url), answer: r.structured,
  }]))), maxPrice);
}
