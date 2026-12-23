import { moodOf, type Mood, type Occasion } from "./occasions";

/** Papiers cadeaux : chaque groupe a le sien (stocké dans Event.imageUrl sous la forme « paper:<id> »). */
export interface GiftPaper {
  id: string;
  label: string;
  /** Aplat utilisé derrière le paquet. */
  ground: string;
  /** Couleur du texte sur cet aplat. */
  ink: string;
  /** Teinte dominante (bords, chutes de papier). */
  base: string;
  accent: string;
  image: string;
  /** Taille du motif, en fraction de la largeur du paquet. */
  scale: number;
  mood: Mood;
  /** Velours du nœud et du ruban ; rouge à défaut. */
  ribbon?: string;
}

/** Encres possibles : la crème va sur les fonds foncés. */
export const CREAM = "#fff7ea";
export const NIGHT = "#171545";
export const isLight = (p: Pick<GiftPaper, "ink">) => p.ink !== CREAM;

const svg = (w: number, h: number, body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' width='${w}' height='${h}'>${body}</svg>`)}")`;

const STAR = (x: number, y: number, r: number, c: string) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const k = i % 2 ? r * 0.45 : r;
    return `${(x + Math.cos(a) * k).toFixed(1)},${(y + Math.sin(a) * k).toFixed(1)}`;
  }).join(" ");
  return `<polygon points='${pts}' fill='${c}'/>`;
};
const TREE = (x: number, y: number, c: string) =>
  `<path d='M${x} ${y - 20} l11 15 h-6 l9 13 h-28 l9 -13 h-6z M${x - 2.5} ${y + 8} h5 v7 h-5z' fill='${c}'/>`;
const FLAKE = (x: number, y: number, r: number, c: string) =>
  `<g stroke='${c}' stroke-width='3' stroke-linecap='round' fill='none'>${[0, 60, 120]
    .map((a) => `<path transform='rotate(${a} ${x} ${y})' d='M${x} ${y - r} V${y + r} M${x - 5} ${y - r + 2} l5 6 l5 -6 M${x - 5} ${y + r - 2} l5 -6 l5 6'/>`)
    .join("")}</g>`;

const BALLOON = (x: number, y: number, c: string) =>
  `<path d='M${x} ${y + 14} q-5 6 0 11 t0 9' fill='none' stroke='#171545' stroke-width='1.6'/><ellipse cx='${x}' cy='${y}' rx='11.5' ry='14' fill='${c}'/><path d='M${x - 4} ${y + 17} L${x} ${y + 12} L${x + 4} ${y + 17}z' fill='${c}'/>`;
const DAISY = (x: number, y: number, k: number) =>
  `<g transform='translate(${x} ${y}) scale(${k})'><g fill='#fffaf0'>${Array.from({ length: 8 }, (_, i) => `<ellipse cy='-11' rx='5' ry='9' transform='rotate(${i * 45})'/>`).join("")}</g><circle r='6' fill='#f2542d'/></g>`;

export const PAPERS: GiftPaper[] = [
  {
    id: "berlingot", label: "Berlingot", ground: "#ffc4cf", ink: "#3d0511", base: "#ff9db0", accent: "#fff7ea", mood: "noel", scale: 0.34,
    image: svg(80, 80, "<rect width='80' height='80' fill='#ff9db0'/><path d='M-20 60 L60 -20 L80 -20 L80 0 L0 80 L-20 80z M60 100 L100 60 L100 80 L80 100z M40 80 L80 40 L80 80z' fill='#fff7ea' fill-opacity='0'/><path d='M0 40 L40 0 H80 L0 80z M40 80 L80 40 V80z' fill='#fff7ea'/>"),
  },
  {
    id: "ecossais", label: "Écossais", ground: "#0f5a3c", ink: "#fff7ea", base: "#0f6a45", accent: "#f5b83d", mood: "noel", scale: 0.46,
    image: svg(80, 80, "<rect width='80' height='80' fill='#0f6a45'/><g fill='#083a27' fill-opacity='.65'><rect width='28' height='80'/><rect width='80' height='28'/></g><g fill='#ffdf8e'><rect x='53' width='2.5' height='80'/><rect y='53' width='80' height='2.5'/></g><g fill='#e8394e' fill-opacity='.9'><rect x='12' width='4' height='80'/><rect y='12' width='80' height='4'/></g>"),
  },
  {
    id: "pois", label: "Pois", ground: "#ffdf8e", ink: "#3d0511", base: "#fff7ea", accent: "#cf1129", mood: "noel", scale: 0.3,
    image: svg(60, 60, "<rect width='60' height='60' fill='#fff7ea'/><g fill='#cf1129'><circle cx='15' cy='15' r='8.5'/><circle cx='45' cy='45' r='8.5'/></g>"),
  },
  {
    id: "etoiles", label: "Étoiles", ground: "#cf1129", ink: "#fff7ea", base: "#ffcf5c", accent: "#cf1129", mood: "noel", scale: 0.42,
    image: svg(90, 90, `<rect width='90' height='90' fill='#ffcf5c'/>${STAR(22, 24, 13, "#cf1129")}${STAR(67, 68, 13, "#cf1129")}${STAR(68, 22, 5, "#fff7ea")}${STAR(22, 68, 5, "#fff7ea")}`),
  },
  {
    id: "sapins", label: "Sapins", ground: "#ffc4cf", ink: "#3d0511", base: "#ffd9df", accent: "#0f5a3c", mood: "noel", scale: 0.42,
    image: svg(80, 90, `<rect width='80' height='90' fill='#ffd9df'/>${TREE(20, 24, "#0f5a3c")}${TREE(60, 69, "#0f5a3c")}<g fill='#cf1129'><circle cx='60' cy='22' r='3.5'/><circle cx='20' cy='67' r='3.5'/></g>`),
  },
  {
    id: "flocons", label: "Flocons", ground: "#8c0a1b", ink: "#fff7ea", base: "#0a3d2a", accent: "#fff7ea", mood: "noel", scale: 0.44,
    image: svg(90, 90, `<rect width='90' height='90' fill='#0d4a33'/>${FLAKE(23, 24, 14, "#fff7ea")}${FLAKE(68, 69, 14, "#ffc4cf")}<g fill='#fff7ea'><circle cx='68' cy='22' r='2.5'/><circle cx='22' cy='68' r='2.5'/></g>`),
  },
  // Hors Noël : cobalt, abricot, canard et soleil, chacun avec son ruban.
  {
    id: "confettis", label: "Confettis", ground: "#ffc58f", ink: NIGHT, base: "#fffaf0", accent: "#2a3bd0", mood: "fete", ribbon: "#2a3bd0", scale: 0.46,
    image: svg(90, 90, `<rect width='90' height='90' fill='#fffaf0'/>${([[14, 16, 25, "#2a3bd0"], [47, 11, -35, "#ff6b3d"], [76, 24, 60, "#0c7a78"], [30, 42, -60, "#ffb703"], [62, 46, 15, "#ff8fa3"], [12, 68, 70, "#ff6b3d"], [42, 74, 30, "#0c7a78"], [74, 74, -25, "#2a3bd0"]] as const).map(([x, y, a, c]) => `<rect x='${x - 7}' y='${y - 3.5}' width='14' height='7' rx='2' fill='${c}' transform='rotate(${a} ${x} ${y})'/>`).join("")}<g fill='#ffb703'><circle cx='30' cy='22' r='3'/><circle cx='84' cy='50' r='3'/></g><g fill='#2a3bd0'><circle cx='46' cy='56' r='3'/><circle cx='58' cy='84' r='3'/></g>`),
  },
  {
    id: "ballons", label: "Ballons", ground: "#2a3bd0", ink: CREAM, base: "#ff7a4a", accent: "#ffd54a", mood: "fete", ribbon: "#ffbe1a", scale: 0.44,
    image: svg(80, 90, `<rect width='80' height='90' fill='#ff7a4a'/>${BALLOON(21, 22, "#fffaf0")}${BALLOON(61, 67, "#ffd54a")}<g fill='#2a3bd0'><circle cx='61' cy='20' r='3.5'/><circle cx='21' cy='66' r='3.5'/></g>`),
  },
  {
    id: "vagues", label: "Vagues", ground: "#8fd8cd", ink: NIGHT, base: "#0c7a78", accent: "#fffaf0", mood: "fete", ribbon: "#f2542d", scale: 0.36,
    image: svg(80, 80, "<rect width='80' height='80' fill='#0c7a78'/><g fill='none' stroke-width='9'><path d='M-20 20 Q0 0 20 20 T60 20 T100 20' stroke='#fffaf0'/><path d='M-20 60 Q0 40 20 60 T60 60 T100 60' stroke='#ffd54a'/></g>"),
  },
  {
    id: "damier", label: "Damier", ground: "#ffd54a", ink: NIGHT, base: "#5d6cf0", accent: "#2a3bd0", mood: "fete", ribbon: "#f2542d", scale: 0.36,
    image: svg(80, 80, "<rect width='80' height='80' fill='#fffaf0'/><g fill='#3f50e0'><rect width='40' height='40'/><rect x='40' y='40' width='40' height='40'/></g>"),
  },
  {
    id: "marguerites", label: "Marguerites", ground: "#0c6a6d", ink: CREAM, base: "#ffc58f", accent: "#ffd54a", mood: "fete", ribbon: "#f2542d", scale: 0.44,
    image: svg(90, 90, `<rect width='90' height='90' fill='#ffb877'/>${DAISY(23, 24, 1)}${DAISY(68, 69, 1)}${DAISY(69, 20, 0.5)}${DAISY(22, 70, 0.5)}`),
  },
  {
    id: "zigzag", label: "Zigzag", ground: "#ff8f6b", ink: NIGHT, base: "#ffd54a", accent: "#2a3bd0", mood: "fete", ribbon: "#2a3bd0", scale: 0.34,
    image: svg(60, 60, "<rect width='60' height='60' fill='#ffd54a'/><g fill='none' stroke-width='9' stroke-linejoin='miter'><path d='M-15 22 L0 7 L15 22 L30 7 L45 22 L60 7 L75 22' stroke='#fffaf0'/><path d='M-15 52 L0 37 L15 52 L30 37 L45 52 L60 37 L75 52' stroke='#f2542d'/></g>"),
  },
];

export const papersOf = (mood: Mood) => PAPERS.filter((p) => p.mood === mood);

/** Couleurs des chutes de papier et des rideaux du tirage. */
const FESTIVE: Record<Mood, { scraps: string[]; veil: [string, string]; star: string; back: string }> = {
  noel: { scraps: ["#cf1129", "#fff7ea", "#f5b83d", "#ffc4cf", "#0f5a3c"], veil: ["#f5b83d", "#cf1129"], star: "#f5b83d", back: "rgba(140,10,27,.24)" },
  fete: { scraps: ["#2a3bd0", "#fffaf0", "#ffb703", "#ff6b3d", "#0c7a78"], veil: ["#ffb703", "#2a3bd0"], star: "#ffb703", back: "rgba(23,21,69,.22)" },
};
export const festive = (p: GiftPaper) => FESTIVE[p.mood];

export function paperById(id: string | null | undefined): GiftPaper | undefined {
  return PAPERS.find((p) => p.id === id);
}

/** Papier choisi, sinon un papier de l'ambiance, stable, déduit de l'identifiant. */
export function paperFor(event: { id: string; imageUrl?: string | null; occasion: Occasion }): GiftPaper {
  const chosen = event.imageUrl?.startsWith("paper:") ? paperById(event.imageUrl.slice(6)) : undefined;
  if (chosen) return chosen;
  const hash = Array.from(event.id).reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const papers = papersOf(moodOf(event.occasion));
  return papers[hash % papers.length];
}
