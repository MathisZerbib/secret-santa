import { festive, type GiftPaper } from "./papers";

/** Outils de mise en scène du tirage : chutes de papier, rideau rond, lettres qui sautent, vibrations. */

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;
export const smooth = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
export const isCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Android seulement ; sans effet ailleurs. */
export const buzz = (pattern: number | number[]) => { try { navigator.vibrate?.(pattern); } catch { /* refusé par l'appareil */ } };

/** Ajuste un canvas à sa zone ; vrai s'il a été effacé par le changement de taille. */
export function fitCanvas(cv: HTMLCanvasElement, x: number, y: number, w: number, h: number, maxPixels = 3.2e6) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(maxPixels / Math.max(1, w * h)));
  const [pw, ph] = [Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(h * dpr))];
  if (cv.width !== pw) cv.width = pw;
  if (cv.height !== ph) cv.height = ph;
  Object.assign(cv.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
}

interface Scrap { x: number; y: number; vx: number; vy: number; a: number; va: number; f: number; vf: number; size: number; kind: number; sway: number; float: boolean; life: number }
export interface Burst { count: number; speed: number; /** Direction en radians, -π/2 vers le haut. */ angle?: number; spread?: number; size?: number }

/** Chutes de papier avec poids, frottement de l'air et vrille. Le dessin s'arrête quand tout est retombé. */
export class PaperStorm {
  private bits: Scrap[] = [];
  private kinds: HTMLCanvasElement[] = [];
  /** Versos, dans l'ombre. */
  private backs: HTMLCanvasElement[] = [];
  private dirty = false;
  constructor(private cv: HTMLCanvasElement, private paper: GiftPaper) {
    const cut = (w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) => {
      const k = document.createElement("canvas");
      k.width = w; k.height = h;
      const c = k.getContext("2d");
      if (c) paint(c);
      this.kinds.push(k);
      return k;
    };
    for (const color of [paper.accent, ...festive(paper).scraps]) cut(28, 44, (c) => { c.fillStyle = color; c.fillRect(0, 0, 28, 44); });
    // Un vrai morceau du papier du groupe, bord cranté.
    const img = new Image();
    const patterned = [0, 1].map(() => cut(72, 60, (c) => { c.fillStyle = paper.base; c.fillRect(0, 0, 72, 60); }));
    img.onload = () => patterned.forEach((k, i) => {
      const c = k.getContext("2d")!;
      c.drawImage(img, -i * 30, -i * 22, 120, (120 * img.naturalHeight) / (img.naturalWidth || 1));
      c.globalCompositeOperation = "destination-out";
      c.beginPath();
      for (let x = 0; x < 72; x += 12) { c.moveTo(x, 0); c.lineTo(x + 6, 7); c.lineTo(x + 12, 0); c.moveTo(x, 60); c.lineTo(x + 6, 53); c.lineTo(x + 12, 60); }
      c.fill();
      this.backs = [];
    });
    img.src = paper.image.slice(5, -2);
    // Étoile dorée découpée.
    cut(56, 56, (c) => {
      c.fillStyle = festive(paper).star;
      c.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 12 : 27; const a = (i * Math.PI) / 5 - Math.PI / 2; c.lineTo(28 + Math.cos(a) * r, 28 + Math.sin(a) * r); }
      c.fill();
    });
  }

  private back(kind: number) {
    const known = this.backs[kind];
    if (known) return known;
    const face = this.kinds[kind];
    const k = document.createElement("canvas");
    k.width = face.width; k.height = face.height;
    const c = k.getContext("2d")!;
    c.drawImage(face, 0, 0);
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = festive(this.paper).back;
    c.fillRect(0, 0, k.width, k.height);
    return (this.backs[kind] = k);
  }

  burst(x: number, y: number, { count, speed, angle = -Math.PI / 2, spread = 1, size = 1 }: Burst) {
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * 2 * spread;
      const v = speed * (0.35 + 0.65 * Math.random());
      const near = Math.random() < 0.12 ? 1.9 : 1;
      this.bits.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: Math.random() * 6, va: (Math.random() - 0.5) * 14, f: Math.random() * 6, vf: 5 + Math.random() * 11,
        size: size * near * (0.3 + Math.random() * 0.26), kind: Math.random() < 0.3 ? 6 + Math.floor(Math.random() * 3) : Math.floor(Math.random() * 6), sway: Math.random() * 6, float: false, life: 9,
      });
    }
  }

  /** Éclat doré qui monte de la boîte ouverte. */
  ember(x: number, y: number) {
    this.bits.push({ x, y, vx: (Math.random() - 0.5) * 40, vy: -70 - Math.random() * 70, a: Math.random() * 6, va: 2, f: Math.random() * 6, vf: 4, size: 0.13 + Math.random() * 0.16, kind: 8, sway: Math.random() * 6, float: true, life: 2.6 });
  }

  clear() { this.bits = []; }
  get busy() { return this.bits.length > 0 || this.dirty; }

  frame(dt: number, w: number, h: number) {
    if (!this.busy) return;
    const c = this.cv.getContext("2d");
    if (!c) return;
    const k = this.cv.width / w;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    this.dirty = this.bits.length > 0;
    this.bits = this.bits.filter((b) => b.y < h + 60 && b.life > 0);
    for (const b of this.bits) {
      b.life -= dt;
      b.sway += dt * 3;
      if (!b.float) {
        const drag = Math.exp(-dt * (b.vy > 0 ? 2.8 : 1.7));
        b.vx = b.vx * drag + Math.sin(b.sway) * 70 * dt;
        b.vy = b.vy * drag + 1150 * dt;
      } else b.vx += Math.sin(b.sway) * 90 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt * 0.5; b.f += b.vf * dt;
      const flip = Math.cos(b.f);
      const s = b.size * k * (b.float ? Math.min(1, b.life * 1.4) : 1);
      const [cos, sin] = [Math.cos(b.a), Math.sin(b.a)];
      const img = flip < 0 && b.kind !== 8 ? this.back(b.kind) : this.kinds[b.kind];
      c.setTransform(cos * s, sin * s, -sin * s * flip, cos * s * flip, b.x * k, b.y * k);
      c.drawImage(img, -img.width / 2, -img.height / 2);
    }
  }
}

/** Débord du rideau autour de la scène, pour que la secousse ne découvre pas les bords. */
const BLEED = 20;

/** Rideau rond, en aplats : tout s'éteint sauf un cercle ; `rings` ajoute les anneaux de couleur de l'explosion. */
export function iris(el: HTMLElement, x: number, y: number, r: number, far: number, rings?: string[]) {
  if (r > far) { if (el.style.visibility !== "hidden") el.style.visibility = "hidden"; return; }
  el.style.visibility = "visible";
  const stops = [`transparent ${r.toFixed(1)}px`];
  let from = r;
  rings?.forEach((c, i) => { const to = from + r * (0.13 + i * 0.05); stops.push(`${c} ${(from + 1).toFixed(1)}px ${to.toFixed(1)}px`); from = to; });
  stops.push(`#24020a ${(from + 1).toFixed(1)}px`);
  el.style.background = `radial-gradient(circle at ${(x + BLEED).toFixed(1)}px ${(y + BLEED).toFixed(1)}px, ${stops.join(",")})`;
}

/**
 * Les lettres sautent du point `from` (coordonnées écran) jusqu'à leur place, une par une.
 * Renvoie le temps, en ms, où la dernière se pose.
 */
export function leapLetters(letters: HTMLElement[], from: { x: number; y: number }, delay: number) {
  const step = Math.min(110, 900 / Math.max(1, letters.length));
  const time = 780;
  letters.forEach((el, i) => {
    const box = el.getBoundingClientRect();
    const [dx, dy] = [from.x - (box.left + box.width / 2), from.y - (box.top + box.height / 2)];
    // Assez d'élan pour passer au-dessus de sa place, puis retomber dessus.
    const over = 24 + box.height * 0.3;
    const spin = (i % 2 ? 1 : -1) * (150 + ((i * 67) % 120));
    const up = Math.sqrt(Math.max(0, dy) + over);
    const land = up / (up + Math.sqrt(over));
    const frames: Keyframe[] = [];
    for (let k = 0; k <= 14; k++) {
      const t = k / 14;
      const rise = t < land ? -over + (dy + over) * (1 - t / land) ** 2 : -over + over * ((t - land) / (1 - land)) ** 2;
      frames.push({ offset: t * 0.62, opacity: k ? 1 : 0, transform: `translate(${(dx * (1 - t)).toFixed(1)}px,${rise.toFixed(1)}px) rotate(${(spin * (1 - t) ** 1.4).toFixed(1)}deg) scale(${(0.12 + 0.93 * Math.min(1, t * 1.7)).toFixed(3)})` });
    }
    frames.push(
      { offset: 0.72, opacity: 1, transform: "translate(0,7%) scale(1.16,.8)" },
      { offset: 0.84, opacity: 1, transform: "translate(0,-7%) scale(.95,1.07)" },
      { offset: 0.93, opacity: 1, transform: "translate(0,1%) scale(1.03,.98)" },
      { offset: 1, opacity: 1, transform: "none" });
    el.animate(frames, { duration: time / 0.62, delay: delay + i * step, fill: "backwards", easing: "linear" });
  });
  return delay + (letters.length - 1) * step + time;
}

/** Découpe un prénom en lettres telles qu'on les voit (accents et emojis entiers). */
export function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) return Array.from(new Intl.Segmenter("fr", { granularity: "grapheme" }).segment(text), (s) => s.segment);
  return Array.from(text);
}
