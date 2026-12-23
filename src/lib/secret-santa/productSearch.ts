/**
 * Recherche web et lecture des pages par IA (Keenable). Gratuit, sans compte ni carte.
 * `KEENABLE_API_KEY` est facultative : une clé gratuite donne à l'app son propre quota
 * au lieu de celui, partagé, de l'adresse IP du serveur.
 */
import { findIdeas, likeness, mentions, TOP, type Idea, type IdeaResult, type SearchHit } from "./ideas";
import { splitNot } from "./refine";
import { buildResult, isFrench, photosOf, PRODUCT_CATEGORIES, webUrl, withinBudget, type PageReading, type ProductResult } from "./products";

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

async function call<T>(endpoint: "search" | "fetch", body: unknown, timeout: number, stop?: AbortSignal): Promise<T> {
  const key = process.env.KEENABLE_API_KEY;
  const res = await fetch(`https://api.keenable.ai/v1/${endpoint}${key ? "" : "/public"}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Keenable-Title": "gift-wishlist", ...(key ? { "X-API-Key": key } : {}) },
    signal: stop ? AbortSignal.any([AbortSignal.timeout(timeout), stop]) : AbortSignal.timeout(timeout),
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

const PATIENCE = 9_000; // au-delà, la piste reste sans photo jusqu'à la prochaine visite
const SLOW = 2_500; // une page plus lente que ça : on cherche la photo ailleurs en même temps

const NO_PHOTO = /(^|\.)(keenable\.ai|youtube\.com|reddit\.com|facebook\.com|instagram\.com|tiktok\.com)$/;

/** La photo d'une page, sans lecture par IA : une à deux secondes. */
async function pagePhoto(url: string, name: string): Promise<string | null> {
  const got = await call<Read>("fetch", { urls: [url], content: { max_chars: 100, images: 6 } }, 6_000);
  const r = got.results?.[0];
  if (r?.status !== "ok") return null;
  // Si la page ne déclare pas sa photo, une bannière peut venir en premier : l'adresse doit parler du produit.
  const [declared] = photosOf({ url, text: "", image: r.image });
  return declared ?? photosOf({ url, text: "", images: (r.images ?? []).map((x) => x.url) }).find((u) => mentions(name, new URL(u).pathname)) ?? null;
}

type Photo = { image: string; url: string };
async function photoOf(idea: Idea): Promise<Photo | null> {
  const from = async (url: string): Promise<Photo> => {
    const image = await pagePhoto(url, idea.name);
    if (!image) throw new Error("page sans photo");
    return { image, url };
  };
  const elsewhere = async () => {
    const found = await call<Found>("search", { query: `${idea.name} ${idea.shop ?? ""}`.trim(), max_results: 10, snippet_max_length: 180 }, 6_000);
    const same = (found.results ?? []).map((h) => ({ url: h.url, like: likeness(idea.name, h) })).filter((h) => h.like >= 0.5 && h.url !== idea.url && !NO_PHOTO.test(webUrl(h.url)?.hostname ?? "keenable.ai")).sort((a, b) => b.like - a.like);
    return Promise.any(same.slice(0, 4).map((h) => from(h.url)));
  };
  const own = idea.url ? from(idea.url) : Promise.reject(new Error("piste sans page"));
  const late = new Promise<null>((resolve) => { setTimeout(() => resolve(null), SLOW); });
  const first = await Promise.race([own.catch(() => null), late]);
  // Une lecture bloquée passe souvent au deuxième essai.
  return first ?? Promise.any([own, elsewhere(), ...(idea.url ? [from(idea.url)] : [])]).catch(() => null);
}

/** Complète les premières pistes avec leur photo. `onPhoto` est appelé à chaque réponse. Rend vrai si quelque chose a changé. */
export async function addPhotos(ideas: Idea[], onPhoto: () => void): Promise<boolean> {
  const missing = ideas.slice(0, TOP).filter((i) => i.image === undefined);
  await Promise.all(missing.map(async (idea) => {
    const photo = await Promise.race([photoOf(idea), new Promise<undefined>((resolve) => { setTimeout(() => resolve(undefined), PATIENCE); })]);
    if (photo === undefined) return;
    // Deux produits avec la même photo : c'est l'image du site, pas celle du produit.
    idea.image = photo && !ideas.some((i) => i.image === photo.image) ? photo.image : null;
    if (idea.image) idea.url ??= photo?.url;
    onPhoto();
  }));
  return missing.length > 0;
}

const ENOUGH = 11_000; // après ce délai, deux boutiques suffisent : on n'attend plus les pages lentes

/**
 * Chaque boutique est lue à part, et `onPartial` reçoit la fiche dès la première, puis à chaque nouvelle.
 * `first` : la page où la piste choisie a été vue, lue sans attendre la recherche.
 */
export async function searchProduct(title: string, link: string | null, maxPrice: number | null, { first = null, onPartial }: { first?: string | null; onPartial?: (r: ProductResult) => void } = {}): Promise<ProductResult> {
  const stop = new AbortController();
  const pages: PageReading[] = [];
  const start = Date.now();
  let failed: unknown = null;
  let finish = () => {};
  const enough = new Promise<void>((resolve) => { finish = resolve; });
  // Dans l'ordre d'arrivée : la photo et le nom déjà montrés ne changent pas en route.
  const current = () => withinBudget(buildResult(pages), maxPrice);
  const check = () => {
    if (Date.now() - start >= ENOUGH && (current().options[0]?.offers.length ?? 0) >= 2) finish();
  };
  const read = async (url: string) => {
    try {
      const got = await call<Read>("fetch", { urls: [url], content: { schema: pageSchema(title), max_chars: 8000, images: 6 } }, 20_000, stop.signal);
      const r = got.results?.[0];
      if (stop.signal.aborted || !r || r.status !== "ok") return;
      pages.push({ url: r.url, text: r.content ?? "", image: r.image, images: (r.images ?? []).map((x) => x.url), answer: r.structured });
      const now = current();
      if (now.options.length) onPartial?.(now);
      check();
    } catch (e) {
      if (!stop.signal.aborted) failed = e;
    }
  };

  const known = webUrl(first);
  const early = [...new Set([link, known && !SKIP.test(known.hostname) ? first : null].filter((u) => u !== null))];
  const reading = early.map(read);
  const timer = setTimeout(check, ENOUGH);
  try {
    const found = await call<Found>("search", { query: shopping(title, maxPrice), max_results: 15, snippet_max_length: 180 }, 8_000).catch((e) => {
      if (!early.length) throw e;
      failed = e;
      return { results: [] } as Found;
    });
    const more = pickPages((found.results ?? []).map((r) => r.url), link).filter((u) => !early.includes(u)).slice(0, PAGES - early.length);
    await Promise.race([Promise.all([...reading, ...more.map(read)]), enough]);
  } finally {
    clearTimeout(timer);
    stop.abort();
  }
  // Aucune page lue à cause d'une panne : ce n'est pas « rien trouvé ».
  if (!pages.length && failed) throw failed;
  return current();
}
