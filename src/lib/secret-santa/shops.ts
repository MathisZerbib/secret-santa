/** Où acheter une idée cadeau, et le code d'affiliation quand il est configuré. Ces identifiants sont publics : ils se lisent dans les liens. */
type ShopId = "amazon" | "fnac" | "cultura" | "etsy" | "nature" | "decathlon";
export interface ShopLink {
  shop: string;
  url: string;
  /** Un achat par ce lien rapporte une commission : il faut le dire à côté. */
  paid: boolean;
}
export interface Partners {
  /** Identifiant Partenaires Amazon, « monsite-21 ». */
  amazon?: string;
  /** Identifiant d'éditeur Awin. */
  awin?: string;
  /** Marchands Awin acceptés : « fnac.com:1234,cultura.com:5678 ». */
  awinShops?: string;
}

const SHOPS: Record<ShopId, { name: string; search: (q: string) => string }> = {
  amazon: { name: "Amazon", search: (q) => `https://www.amazon.fr/s?k=${q}` },
  fnac: { name: "Fnac", search: (q) => `https://www.fnac.com/SearchResult/ResultList.aspx?Search=${q}` },
  cultura: { name: "Cultura", search: (q) => `https://www.cultura.com/search/results?search_query=${q}` },
  etsy: { name: "Etsy", search: (q) => `https://www.etsy.com/fr/search?q=${q}` },
  nature: { name: "Nature & Découvertes", search: (q) => `https://www.natureetdecouvertes.com/recherche?q=${q}` },
  decathlon: { name: "Decathlon", search: (q) => `https://www.decathlon.fr/search?Ntt=${q}` },
};
const BY_CATEGORY: Record<string, ShopId[]> = {
  CULTURE: ["fnac", "cultura", "amazon"],
  TECH: ["fnac", "amazon"],
  HOME: ["amazon", "nature", "etsy"],
  FASHION: ["etsy", "amazon"],
  BEAUTY: ["nature", "etsy", "amazon"],
  FOOD: ["nature", "amazon"],
  EXPERIENCE: ["fnac", "amazon"],
  SPORT: ["decathlon", "amazon"],
};

// Next remplace ces noms au build : ils doivent être écrits en entier.
const PARTNERS: Partners = {
  amazon: process.env.NEXT_PUBLIC_AMAZON_TAG,
  awin: process.env.NEXT_PUBLIC_AWIN_ID,
  awinShops: process.env.NEXT_PUBLIC_AWIN_SHOPS,
};

/** Ajoute le code d'affiliation. Sans code pour cette boutique, le lien reste le même. */
export function withPartner(url: string, p: Partners = PARTNERS): { url: string; paid: boolean } {
  const u = new URL(url);
  const site = u.hostname.replace(/^www\./, "");
  if (site === "amazon.fr") {
    if (!/^[\w-]+-\d{2}$/.test(p.amazon ?? "")) return { url, paid: false };
    u.searchParams.set("tag", p.amazon!);
    return { url: u.toString(), paid: true };
  }
  const merchant = (p.awinShops ?? "").split(",").map((x) => x.trim().split(":")).find(([s]) => s === site)?.[1];
  if (!/^\d+$/.test(p.awin ?? "") || !/^\d+$/.test(merchant ?? "")) return { url, paid: false };
  return { url: `https://www.awin1.com/cread.php?awinmid=${merchant}&awinaffid=${p.awin}&ued=${encodeURIComponent(url)}`, paid: true };
}

/** Les boutiques qui vendent ce genre d'idée, ouvertes sur la bonne recherche. */
export function shopLinks(what: string, kind: string, p: Partners = PARTNERS): ShopLink[] {
  const q = encodeURIComponent(what.trim());
  return (BY_CATEGORY[kind] ?? ["amazon", "fnac", "etsy"]).map((id) => ({ shop: SHOPS[id].name, ...withPartner(SHOPS[id].search(q), p) }));
}
