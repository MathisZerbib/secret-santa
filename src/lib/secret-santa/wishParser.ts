/**
 * Transforme une phrase libre (« un arbre à chat, une tomme de fromage, un masque FPV de la marque X »)
 * en idées de wishlist. 100 % local, sans IA : découpe, nettoyage, prix, marque et catégorie devinés.
 */
export interface ParsedWish {
  title: string;
  description: string;
  category: string;
  priceMin: number | null;
  priceMax: number | null;
}

const CATEGORY_WORDS: Array<[string, RegExp]> = [
  ["TECH", /\b(fpv|drone|casque|écouteur|ecouteur|enceinte|console|manette|jeu vidéo|switch|ps5|xbox|iphone|téléphone|telephone|tablette|ordinateur|pc|clavier|souris|écran|ecran|chargeur|montre connectée|appareil photo|objectif|gopro|kindle|liseuse|lego technic)\b/i],
  ["FOOD", /\b(fromage|tomme|comté|chocolat|vin|champagne|whisky|rhum|gin|bière|biere|café|cafe|thé|the|épice|epice|miel|confiture|foie gras|caviar|huile|truffe|bonbon|macaron|panettone|saucisson)\b/i],
  ["CULTURE", /\b(livre|roman|bd|bande dessinée|manga|vinyle|disque|album|film|dvd|blu-ray|jeu de société|puzzle|place de concert|abonnement)\b/i],
  ["BEAUTY", /\b(parfum|crème|creme|soin|maquillage|rouge à lèvres|sérum|serum|bougie parfumée|savon|shampoing|massage|spa)\b/i],
  ["FASHION", /\b(pull|écharpe|echarpe|gants?|bonnet|chaussettes?|chaussures?|baskets?|sac|montre|bijou|collier|bracelet|bague|boucles? d'oreilles?|veste|manteau|t-shirt|chemise|robe|ceinture|lunettes)\b/i],
  ["HOME", /\b(arbre à chat|plaid|coussin|bougie|vase|plante|lampe|tasse|mug|vaisselle|poêle|poele|casserole|couteau|cafetière|cafetiere|théière|theiere|cadre|tapis|déco|deco|linge)\b/i],
  ["EXPERIENCE", /\b(atelier|cours|stage|séance|seance|week-end|weekend|voyage|restaurant|escape game|saut en parachute|baptême|bapteme|billet|place pour|carte cadeau|bon cadeau)\b/i],
];

const ARTICLE = /^(?:(?:j'aimerais|je voudrais|je veux|peut-être|peut etre|ainsi que|de la|de l'|aussi|enfin|puis|une|des|les|et|ou|un|du|le|la|l'|d')(?:\s+|(?<=')))+/i;

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function splitItems(text: string): string[] {
  return text
    .replace(/[“”«»"]/g, "")
    .split(/\n|;|,|•|·|\s\+\s|\s(?:et|ainsi que|ou bien)\s(?=(?:un|une|des|du|de la|le|la|les|l')\s)/i)
    .map((s) => s.trim().replace(/^[-*\d.)\s]+/, "").replace(/[.…!]+$/, "").trim())
    .filter((s) => s.length > 1);
}

function extractPrice(s: string): { rest: string; min: number | null; max: number | null } {
  // « entre 20 et 30 € », « 20-30€ », « ~50 € », « max 40 euros », « moins de 30€ »
  const range = s.match(/(?:entre\s*)?(\d{1,5})\s*(?:€|euros?)?\s*(?:-|à|a|et)\s*(\d{1,5})\s*(?:€|euros?)/i);
  if (range) return { rest: s.replace(range[0], ""), min: +range[1], max: +range[2] };
  const max = s.match(/(?:max(?:imum)?|moins de|pas plus de|jusqu'à)\s*(\d{1,5})\s*(?:€|euros?)?/i);
  if (max) return { rest: s.replace(max[0], ""), min: null, max: +max[1] };
  const one = s.match(/(?:~|env(?:iron)?\.?|vers|autour de)?\s*(\d{1,5})\s*(?:€|euros?)/i);
  if (one) return { rest: s.replace(one[0], ""), min: null, max: +one[1] };
  return { rest: s, min: null, max: null };
}

export function parseWishes(text: string): ParsedWish[] {
  return splitItems(text)
    .map((raw) => {
      const { rest, min, max } = extractPrice(raw);
      let title = rest.replace(/\(\s*\)/g, "").replace(/\s{2,}/g, " ").trim();
      const details: string[] = [];
      // « de la marque X » / « marque X » → précision
      const brand = title.match(/,?\s*(?:de la |de |chez )?marque\s+([^,()]+)$/i);
      if (brand) {
        details.push(`Marque ${brand[1].trim()}`);
        title = title.replace(brand[0], "").trim();
      }
      // texte entre parenthèses → précision
      const paren = title.match(/\(([^)]+)\)/);
      if (paren) {
        details.push(paren[1].trim());
        title = title.replace(paren[0], "").trim();
      }
      title = title.replace(ARTICLE, "").replace(/[\s,:-]+$/, "").trim();
      const category = CATEGORY_WORDS.find(([, re]) => re.test(raw))?.[0] ?? "OTHER";
      return { title: cap(title).slice(0, 120), description: details.join(". "), category, priceMin: min, priceMax: max };
    })
    .filter((w) => w.title.length > 1)
    .slice(0, 30);
}
