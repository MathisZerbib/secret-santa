/** Idées cadeaux toutes prêtes, pour offrir à quelqu'un dont la liste est vide. Sans IA ni réseau : l'écran est immédiat. */
import { close } from "./ideas";
import { splitNot } from "./refine";

export interface GiftIdea {
  title: string;
  emoji: string;
  /** Rayon, comme pour les envies. */
  category: string;
  /** Ordre de grandeur en euros, écrit à la main : ce n'est le prix d'aucune boutique. */
  min: number;
  max: number;
  /** Ce que la personne aime, sans accent. */
  likes: string;
  /** S'achète ou s'imprime le jour même. */
  fast?: true;
  sport?: true;
}

const g = (emoji: string, title: string, category: string, min: number, max: number, likes: string, more: Pick<GiftIdea, "fast" | "sport"> = {}): GiftIdea => ({ title, emoji, category, min, max, likes, ...more });
const FAST = { fast: true } as const;
const SPORT = { sport: true } as const;

export const GIFT_IDEAS: GiftIdea[] = [
  g("☕", "Coffret dégustation de café", "FOOD", 15, 40, "cafe expresso barista"),
  g("🫖", "Coffret de thés", "FOOD", 12, 35, "the tisane infusion"),
  g("🍫", "Coffret de chocolats", "FOOD", 10, 40, "chocolat gourmand gourmandise sucre dessert", FAST),
  g("🧀", "Planche et couteaux à fromage", "FOOD", 18, 45, "fromage apero raclette"),
  g("🌶️", "Coffret de sauces piquantes", "FOOD", 15, 35, "piment piquant epice cuisine sauce"),
  g("🫒", "Huile d'olive d'exception", "FOOD", 12, 30, "cuisine cuisiner italie apero", FAST),
  g("🍯", "Assortiment de miels", "FOOD", 10, 30, "miel gourmand nature abeille", FAST),
  g("🍺", "Coffret de bières artisanales", "FOOD", 15, 40, "biere apero brasserie"),
  g("🍷", "Coffret de découverte du vin", "FOOD", 25, 70, "vin oenologie apero"),
  g("🧂", "Coffret d'épices du monde", "FOOD", 12, 35, "epice cuisine cuisiner voyage"),

  g("🧊", "Carafe pour café glacé", "HOME", 18, 40, "cafe barista"),
  g("🧣", "Plaid tout doux", "HOME", 15, 45, "cocooning canape serie film lecture hiver froid", FAST),
  g("🕯️", "Bougie parfumée", "HOME", 10, 40, "bougie cocooning parfum deco detente", FAST),
  g("🪴", "Plante d'intérieur et son cache-pot", "HOME", 12, 40, "plante jardin jardinage deco nature", FAST),
  g("🌱", "Kit d'herbes aromatiques à faire pousser", "HOME", 12, 30, "plante jardin jardinage cuisine nature potager"),
  g("🔪", "Couteau de chef", "HOME", 25, 90, "cuisine cuisiner chef patisserie"),
  g("🥘", "Livre de recettes du monde", "CULTURE", 15, 35, "cuisine cuisiner recette voyage livre", FAST),
  g("🧁", "Kit de pâtisserie", "HOME", 15, 40, "patisserie gateau dessert cuisine"),
  g("🍣", "Kit pour faire des sushis", "HOME", 15, 35, "sushi japon cuisine"),
  g("🍸", "Kit à cocktails", "HOME", 18, 45, "cocktail apero bar soiree fete"),
  g("☕", "Mug fait main", "HOME", 12, 30, "cafe the ceramique poterie deco artisanat"),
  g("💡", "Lampe d'ambiance", "HOME", 15, 50, "deco lampe lumiere cocooning"),
  g("🖼️", "Affiche d'art encadrée", "HOME", 15, 50, "art deco musee peinture affiche"),
  g("🐱", "Fontaine à eau pour chat", "HOME", 20, 40, "chat animaux animal"),
  g("🐶", "Jouets pour chien", "HOME", 8, 25, "chien animaux animal", FAST),
  g("🧰", "Outil multifonction", "HOME", 15, 60, "bricolage bricoler outil camping bricoleur"),

  g("🧩", "Puzzle 1000 pièces", "CULTURE", 12, 25, "puzzle jeu calme", FAST),
  g("🎲", "Jeu de société d'ambiance", "CULTURE", 12, 30, "jeu societe soiree amis famille fete", FAST),
  g("♟️", "Jeu de stratégie à deux", "CULTURE", 18, 45, "jeu societe strategie echecs couple"),
  g("🔍", "Jeu d'enquête à jouer chez soi", "CULTURE", 12, 30, "enquete polar escape mystere jeu crime serie", FAST),
  g("📖", "Roman primé de l'année", "CULTURE", 18, 25, "livre lire lecture roman litterature", FAST),
  g("🕵️", "Polar à lire d'une traite", "CULTURE", 8, 23, "polar livre lire lecture roman thriller crime", FAST),
  g("💥", "Coffret manga", "CULTURE", 15, 45, "manga anime japon bd lecture", FAST),
  g("💬", "Bande dessinée grand format", "CULTURE", 15, 35, "bd comics dessin lecture illustration", FAST),
  g("🎧", "Vinyle", "CULTURE", 18, 40, "musique vinyle disque rock jazz concert", FAST),
  g("🎨", "Coffret d'aquarelle", "CULTURE", 12, 40, "dessin peinture peindre aquarelle art creatif dessiner"),
  g("🧶", "Kit de tricot pour débuter", "CULTURE", 18, 45, "tricot crochet laine couture creatif diy"),
  g("📓", "Beau carnet et son stylo", "CULTURE", 12, 35, "ecrire ecriture carnet papeterie journal dessin", FAST),
  g("🧱", "Set LEGO pour adulte", "CULTURE", 20, 90, "lego construction maquette geek", FAST),
  g("🔭", "Carte du ciel lumineuse", "CULTURE", 15, 40, "etoile astronomie espace science ciel"),
  g("🎵", "Kalimba", "CULTURE", 18, 40, "musique instrument guitare piano"),
  g("🌍", "Carte du monde à gratter", "CULTURE", 12, 30, "voyage voyager monde aventure"),

  // Petits budgets.
  g("🍓", "Confiture artisanale", "FOOD", 4, 12, "gourmand gourmandise petit dejeuner sucre cuisine", FAST),
  g("🍬", "Bonbons à l'ancienne", "FOOD", 4, 15, "bonbon gourmand gourmandise sucre enfance", FAST),
  g("🌵", "Petite plante grasse", "HOME", 4, 15, "plante jardin jardinage deco bureau nature", FAST),
  g("🌼", "Graines de fleurs à semer", "HOME", 3, 12, "plante jardin jardinage fleur nature potager", FAST),
  g("🃏", "Jeu de cartes de poche", "CULTURE", 6, 15, "jeu carte societe soiree amis voyage", FAST),
  g("🧠", "Casse-tête en bois", "CULTURE", 6, 20, "casse-tete enigme jeu logique puzzle bureau"),
  g("🔖", "Marque-page original", "CULTURE", 4, 12, "livre lire lecture roman polar", FAST),

  g("🧘", "Tapis de yoga", "CULTURE", 15, 45, "yoga pilates meditation sport detente", { ...SPORT, ...FAST }),
  g("🥤", "Gourde isotherme", "CULTURE", 12, 35, "randonnee sport velo ecologie bureau marche", { ...SPORT, ...FAST }),
  g("🏃", "Ceinture de course à pied", "CULTURE", 10, 30, "course courir running marathon footing sport trail", { ...SPORT, ...FAST }),
  g("🚴", "Éclairage de vélo rechargeable", "CULTURE", 12, 40, "velo cyclisme cycliste", { ...SPORT, ...FAST }),
  g("🥾", "Lampe frontale", "CULTURE", 12, 45, "randonnee camping bivouac montagne trail escalade", { ...SPORT, ...FAST }),
  g("🏕️", "Hamac de voyage", "CULTURE", 15, 40, "camping voyage nature randonnee detente", SPORT),
  g("🏊", "Serviette microfibre", "CULTURE", 8, 25, "natation piscine nager plage voyage sport", { ...SPORT, ...FAST }),
  g("💪", "Kit d'élastiques de musculation", "CULTURE", 10, 30, "musculation fitness sport gym muscu", { ...SPORT, ...FAST }),

  g("🔊", "Petite enceinte Bluetooth", "TECH", 20, 60, "musique enceinte fete techno voyage", FAST),
  g("🔋", "Batterie externe", "TECH", 15, 45, "telephone voyage techno geek festival", FAST),
  g("💡", "Lampe de bureau LED", "TECH", 20, 50, "bureau teletravail lecture etude"),
  g("🎮", "Manette rétro sans fil", "TECH", 20, 50, "jeux video gaming console geek gamer retro"),
  g("📸", "Imprimante photo de poche", "TECH", 40, 100, "photo photographie souvenir voyage"),
  g("📍", "Balise pour retrouver ses clés", "TECH", 15, 35, "tete en l'air cle voyage techno pratique", FAST),
  g("⏰", "Réveil lumineux", "TECH", 20, 60, "sommeil dormir matin reveil"),

  g("🧴", "Coffret de soins pour les mains", "BEAUTY", 10, 30, "soin beaute creme cosmetique jardinage", FAST),
  g("🛁", "Coffret pour le bain", "BEAUTY", 12, 35, "bain detente cocooning beaute spa", FAST),
  g("🧼", "Savons artisanaux", "BEAUTY", 8, 25, "savon naturel ecologie bio beaute soin", FAST),
  g("🌿", "Diffuseur d'huiles essentielles", "BEAUTY", 18, 45, "detente bien-etre parfum yoga meditation huile"),
  g("🧔", "Coffret d'entretien pour la barbe", "BEAUTY", 15, 40, "barbe barbu rasage"),
  g("😴", "Masque de sommeil en soie", "BEAUTY", 10, 30, "sommeil dormir voyage detente"),

  g("🧦", "Chaussettes rigolotes", "FASHION", 6, 20, "humour chaussette drole mode couleur", FAST),
  g("🧤", "Gants pour écran tactile", "FASHION", 10, 30, "hiver froid velo ski", FAST),
  g("⛷️", "Bonnet en laine", "FASHION", 12, 40, "hiver ski montagne froid mode snow", FAST),
  g("🧣", "Écharpe douce", "FASHION", 15, 50, "hiver mode froid elegance", FAST),
  g("👛", "Porte-cartes en cuir", "FASHION", 15, 45, "mode cuir pratique elegance minimaliste"),
  g("👜", "Tote bag illustré", "FASHION", 10, 25, "mode illustration ecologie course marche art"),
  g("🥿", "Chaussons tout chauds", "FASHION", 15, 45, "cocooning froid hiver detente maison", FAST),

  g("🎬", "Carte cadeau cinéma", "EXPERIENCE", 10, 50, "cinema film serie sortie", FAST),
  g("🎟️", "Carte cadeau spectacles", "EXPERIENCE", 20, 100, "theatre concert spectacle humour musique sortie danse", FAST),
  g("💆", "Coffret cadeau massage", "EXPERIENCE", 35, 100, "massage detente spa bien-etre stress", FAST),
  g("🍽️", "Coffret cadeau restaurant", "EXPERIENCE", 30, 100, "restaurant gastronomie gourmand cuisine manger", FAST),
  g("🔐", "Coffret cadeau escape game", "EXPERIENCE", 25, 80, "escape enigme aventure jeu amis enquete", FAST),
  g("🏺", "Atelier de poterie", "EXPERIENCE", 35, 90, "poterie ceramique creatif artisanat art atelier"),
];

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/’/g, "'");
const EMPTY = /^(?:les?|la|des?|du|une?|et|ou|au|aux|il|elle|on|je|aime|adore|fan|pour|avec|sur|en|jeune|tout|tres|son|sa|ses|que|qui|est|fait|faire|beaucoup|bien|rien|mais|moi|toi|lui|plus|idees?|cadeaux?)$/;
/** Les mots utiles, sans accent ni pluriel. */
const said = (s: string) => fold(s).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !EMPTY.test(w)).map((w) => (w.length > 3 ? w.replace(/[sx]$/, "") : w));
/** « rando » suffit pour « randonnée ». Les fautes de frappe passent, sauf sur les mots courts : « mode » n'est pas « monde ». */
const has = (words: string[], w: string) => words.some((x) => x === w || (w.length > 3 && x.startsWith(w)) || (Math.min(x.length, w.length) > 4 && close(x, w)));
/** « n'aime pas le café », « déteste le café », « allergique au chocolat » : tout ce qui suit, jusqu'à la virgule, est à éviter. */
const AVOID = /(?:n['’]aim\w* (?:pas|plus)|aim\w* pas|déteste|evite|évite\w*|allergi\w*|surtout pas|pas trop|pas fan|j['’]ai déjà|a déjà|sans|ni)\s+([^,.;!?\n]+?)(?=\s+mais\s|[,.;!?\n]|$)/giu;

/** Ce que dit un petit texte sur une personne : ses goûts, et ce qu'il faut éviter. */
export function tastes(text: string): { likes: string[]; avoid: string[] } {
  const avoid: string[] = [];
  const rest = text.replace(AVOID, (_, w: string) => { avoid.push(w); return " , "; });
  const { text: likes, not } = splitNot(rest);
  return { likes: said(likes), avoid: said([...avoid, ...not].join(" ")) };
}

/** Hasard répétable : le même prénom donne la même liste, qui ne bouge pas à chaque visite. */
function order(seed: string, title: string): number {
  let h = 2166136261;
  for (const c of `${seed}|${title}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  return Math.imul(h, 2246822519) >>> 0;
}

export interface Wanted {
  budget?: { min: number | null; max: number | null };
  /** Ce que la personne a écrit pour son Secret Santa. */
  about?: string | null;
  /** Ce que tape le Secret Santa. */
  hint?: string;
  /** L'échange est tout proche : d'abord ce qui se trouve le jour même. */
  soon?: boolean;
  seed: string;
}

/** Toutes les idées qui conviennent, les meilleures d'abord. Avec un indice, seulement celles qui y répondent. */
export function pickGiftIdeas({ budget, about, hint = "", soon, seed }: Wanted): GiftIdea[] {
  const [told, typed] = [tastes(about ?? ""), tastes(hint)];
  const avoid = [...told.avoid, ...typed.avoid];
  const list = GIFT_IDEAS.flatMap((idea) => {
    // Avec un peu de marge : à 30 €, une idée qui commence à 30 € n'offre aucun choix.
    if (budget?.max != null && idea.min > budget.max * 0.85) return [];
    if (budget?.min != null && idea.max < budget.min) return [];
    const words = said(`${idea.title} ${idea.likes}`);
    if (avoid.some((w) => has(words, w))) return [];
    const hits = typed.likes.filter((w) => has(words, w)).length;
    if (typed.likes.length && !hits) return [];
    return [{ idea, score: hits * 10 + told.likes.filter((w) => has(words, w)).length * 3 + (soon && idea.fast ? 5 : 0), rank: order(seed, idea.title) }];
  }).sort((a, b) => b.score - a.score || a.rank - b.rank);
  // À égalité, on alterne les rayons : six bougies ne font pas six idées.
  const out: GiftIdea[] = [];
  while (list.length) {
    const recent = out.slice(-3).map((i) => i.category);
    const best = list[0].score;
    const next = Math.max(0, list.findIndex((x) => x.score === best && !recent.includes(x.idea.category)));
    out.push(list.splice(next, 1)[0].idea);
  }
  return out;
}

/** Ce qu'on peut chercher tel quel en boutique : « le café, la rando » donne deux recherches. */
export function hintSearches(hint: string): string[] {
  const parts = hint.replace(AVOID, ",").split(/[,;.!?\n]+|\s+(?:et|ou|mais)\s+/i).map((p) => p.trim()
    .replace(/^(?:(?:il|elle|on|je|j['’])\s*(?:aime|adore)\s+|fan (?:de |d['’]))(?:bien |beaucoup )?/i, "").replace(/^(?:(?:les?|la|des?|du|une?)\s+|[ld]['’]\s*)+/i, "").trim());
  return [...new Set(parts.filter((p) => p.length > 2).map((p) => p.charAt(0).toUpperCase() + p.slice(1)))].slice(0, 3);
}
