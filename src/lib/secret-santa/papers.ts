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
}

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

export const PAPERS: GiftPaper[] = [
  {
    id: "berlingot", label: "Berlingot", ground: "#ffc4cf", ink: "#3d0511", base: "#ff9db0", accent: "#fff7ea", scale: 0.34,
    image: svg(80, 80, "<rect width='80' height='80' fill='#ff9db0'/><path d='M-20 60 L60 -20 L80 -20 L80 0 L0 80 L-20 80z M60 100 L100 60 L100 80 L80 100z M40 80 L80 40 L80 80z' fill='#fff7ea' fill-opacity='0'/><path d='M0 40 L40 0 H80 L0 80z M40 80 L80 40 V80z' fill='#fff7ea'/>"),
  },
  {
    id: "ecossais", label: "Écossais", ground: "#0f5a3c", ink: "#fff7ea", base: "#0f6a45", accent: "#f5b83d", scale: 0.46,
    image: svg(80, 80, "<rect width='80' height='80' fill='#0f6a45'/><g fill='#083a27' fill-opacity='.65'><rect width='28' height='80'/><rect width='80' height='28'/></g><g fill='#ffdf8e'><rect x='53' width='2.5' height='80'/><rect y='53' width='80' height='2.5'/></g><g fill='#e8394e' fill-opacity='.9'><rect x='12' width='4' height='80'/><rect y='12' width='80' height='4'/></g>"),
  },
  {
    id: "pois", label: "Pois", ground: "#ffdf8e", ink: "#3d0511", base: "#fff7ea", accent: "#cf1129", scale: 0.3,
    image: svg(60, 60, "<rect width='60' height='60' fill='#fff7ea'/><g fill='#cf1129'><circle cx='15' cy='15' r='8.5'/><circle cx='45' cy='45' r='8.5'/></g>"),
  },
  {
    id: "etoiles", label: "Étoiles", ground: "#cf1129", ink: "#fff7ea", base: "#ffcf5c", accent: "#cf1129", scale: 0.42,
    image: svg(90, 90, `<rect width='90' height='90' fill='#ffcf5c'/>${STAR(22, 24, 13, "#cf1129")}${STAR(67, 68, 13, "#cf1129")}${STAR(68, 22, 5, "#fff7ea")}${STAR(22, 68, 5, "#fff7ea")}`),
  },
  {
    id: "sapins", label: "Sapins", ground: "#ffc4cf", ink: "#3d0511", base: "#ffd9df", accent: "#0f5a3c", scale: 0.42,
    image: svg(80, 90, `<rect width='80' height='90' fill='#ffd9df'/>${TREE(20, 24, "#0f5a3c")}${TREE(60, 69, "#0f5a3c")}<g fill='#cf1129'><circle cx='60' cy='22' r='3.5'/><circle cx='20' cy='67' r='3.5'/></g>`),
  },
  {
    id: "flocons", label: "Flocons", ground: "#8c0a1b", ink: "#fff7ea", base: "#0a3d2a", accent: "#fff7ea", scale: 0.44,
    image: svg(90, 90, `<rect width='90' height='90' fill='#0d4a33'/>${FLAKE(23, 24, 14, "#fff7ea")}${FLAKE(68, 69, 14, "#ffc4cf")}<g fill='#fff7ea'><circle cx='68' cy='22' r='2.5'/><circle cx='22' cy='68' r='2.5'/></g>`),
  },
];

export function paperById(id: string | null | undefined): GiftPaper | undefined {
  return PAPERS.find((p) => p.id === id);
}

/** Papier choisi, sinon un papier stable déduit de l'identifiant du groupe. */
export function paperFor(event: { id: string; imageUrl?: string | null }): GiftPaper {
  const chosen = event.imageUrl?.startsWith("paper:") ? paperById(event.imageUrl.slice(6)) : undefined;
  if (chosen) return chosen;
  const hash = Array.from(event.id).reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return PAPERS[hash % PAPERS.length];
}
