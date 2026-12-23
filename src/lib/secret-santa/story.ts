import { giftIntro } from "@/components/pwa/useGiftMotion";
import { GiftRenderer, giftRenderer, type GiftPose } from "./giftRenderer";
import { CREAM, festive, NIGHT, type GiftPaper } from "./papers";
import { soundKit } from "./sounds";
import { clamp, easeOut, graphemes, mix, PaperStorm, smooth } from "./stage";

/**
 * Le déballage en vidéo verticale (story), dessiné image par image sur l'appareil.
 * Le prénom tiré n'arrive jamais jusqu'ici : la vidéo ne peut donc pas le montrer.
 */
export interface StoryWords {
  /** Avant l'ouverture, une ligne par entrée. */
  title: string[];
  /** Dans le noir, juste avant l'explosion. */
  lead: string;
  /** L'invitation de la fin, au-dessus du lien. */
  invite: string;
  /** Adresse affichée, sans https://. */
  link: string;
}

export const STORY = { width: 1080, height: 1920, fps: 30, seconds: 8.4 };
/** Repère du dessin : un téléphone de 360 × 640. Les applis de story couvrent le haut (90) et le bas (110). */
const W = 360;
const H = 640;
const K = STORY.width / W;
const FAR = Math.hypot(W, H);
const RAD = Math.PI / 180;

/** Le minutage, en secondes : on tire, le nœud lâche, silence, explosion. */
const PULL = 1.05;
const SNAP = 2.35;
const BOOM = 3.4;
const LEAP = BOOM + 0.2;
const DONE = LEAP + 1.55;

const CLOSED = { x: W / 2, y: 346, size: 172 };
const OPENED = { x: W / 2, y: 362, size: 128 };
const LINKS = 15;
const SHOUT = "Chut !";
/** Écart entre deux lettres, et durée du saut de chacune. */
const LETTER = 0.1;
const FLIGHT = 0.78;

/** Rebond amorti qui part de 0 et se pose sur 1. */
const spring = (t: number, speed = 11, damp = 6) => (t <= 0 ? 0 : 1 - Math.exp(-damp * t) * Math.cos(speed * t));
const BEATS = [0.24, 0.62];
const beat = (t: number) => BEATS.reduce((s, at) => s + (t > at ? Math.exp(-11 * (t - at)) : 0), 0);

/** Part du ruban déjà tirée. */
const pulled = (t: number) => smooth((t - PULL) / (SNAP - PULL));

/** Position du paquet à l'instant t. */
function poseAt(t: number): GiftPose {
  const u = pulled(t);
  const hush = t - SNAP;
  const since = t - BOOM;
  const calm = giftIntro(3);
  const pose: GiftPose = {
    ...calm, lid: 0, flex: 0.03 * Math.sin(t * 2.1),
    ry: (-34 + 13 * (1 - u) * Math.sin(t * 1.5)) * RAD, rx: (20 + 5 * u) * RAD,
    y: 0.02 * (1 - u) * (1 + Math.sin(t * 2)), squash: 0.06 * u, untie: u ** 1.15, twist: u * 0.5,
    glow: smooth((u - 0.2) / 0.8) * 0.75, lidY: 0.05 * smooth((u - 0.25) / 0.75),
  };
  if (since >= 0) return {
    ...pose, ry: (-34 + 26 * Math.exp(-3 * since) * Math.sin(6 * since) + 7 * Math.sin(since * 0.9)) * RAD, rx: (25 + 4 * easeOut(since)) * RAD,
    squash: -0.3 * Math.exp(-5.5 * since) * Math.sin(17 * since) + 0.2 * Math.exp(-14 * since), bow: 0.001, untie: 1, glow: mix(1, 0.62, smooth(since / 2)),
    lidY: 0.1 + 7 * since, lidX: 0.75 * since, lidTilt: -3.4 * since, lidTurn: -5.5 * since, lidOff: since > 0.75,
  };
  const shake = hush >= 0 ? 0.35 + beat(hush) : u * u * 0.4;
  pose.lidY += shake * 0.06 * Math.abs(Math.sin(t * 34));
  pose.lidTilt = shake * 0.06 * Math.sin(t * 41);
  if (hush >= 0) Object.assign(pose, { bow: Math.max(0.001, 1 - hush / 0.13), squash: 0.05 + 0.15 * smooth(hush / (BOOM - SNAP)), glow: clamp(0.7 + 0.2 * smooth(hush) + 0.3 * beat(hush)) });
  return pose;
}

function canvasOf(w: number, h: number) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  return cv;
}

export class StoryScene {
  private gift = canvasOf(STORY.width, STORY.height);
  private bits = canvasOf(STORY.width, STORY.height);
  private storm: PaperStorm;
  private c: CanvasRenderingContext2D;
  private last = 0;
  private fonts: { display: string; sans: string };
  private red: string;

  private constructor(private canvas: HTMLCanvasElement, private paper: GiftPaper, private words: StoryWords, private engine: GiftRenderer) {
    canvas.width = STORY.width; canvas.height = STORY.height;
    this.c = canvas.getContext("2d")!;
    this.storm = new PaperStorm(this.bits, paper);
    const css = getComputedStyle(document.documentElement);
    this.fonts = { display: css.getPropertyValue("--font-display") || "Georgia", sans: css.getPropertyValue("--font-sans") || "sans-serif" };
    this.red = paper.mood === "fete" ? "#2a3bd0" : "#cf1129";
  }

  /** Attend le papier et les polices : la première image doit déjà être la bonne. */
  static async create(canvas: HTMLCanvasElement, paper: GiftPaper, words: StoryWords) {
    const engine = giftRenderer();
    if (!engine) throw new Error("WebGL indisponible");
    const scene = new StoryScene(canvas, paper, words, engine);
    // Seulement la vraie police : celle de secours (Arial) manque sur Android, et son échec arrêterait tout.
    const first = (family: string) => family.split(",")[0];
    await Promise.all([document.fonts.load(`40px ${first(scene.fonts.display)}`, SHOUT), document.fonts.load(`700 20px ${first(scene.fonts.sans)}`)]).catch(() => {});
    if (!engine.ready(paper)) await new Promise<void>((done) => {
      const check = () => { if (engine.ready(paper)) { engine.onPaper.delete(check); done(); } };
      engine.onPaper.add(check);
    });
    return scene;
  }

  /** Dessine l'instant t. Les images se demandent dans l'ordre : les papiers ont un élan. */
  frame(t: number) {
    const { c, paper } = this;
    const dt = Math.max(0, t - this.last);
    const boom = this.last < BOOM && t >= BOOM;
    this.last = t;
    const pose = poseAt(t);
    const u = pulled(t);
    const [hush, since] = [t - SNAP, t - BOOM];
    const go = spring(since, 6, 5);
    const at = since > 0 ? { x: W / 2, y: mix(CLOSED.y, OPENED.y, go), size: mix(CLOSED.size, OPENED.size, go) } : CLOSED;
    const S = at.size;
    const tremor = since > 0 ? 0 : hush > 0 ? 2 + 4 * smooth(hush) : u * u * 2.4;
    const [x, y] = [at.x + Math.sin(t * 71) * tremor, at.y + Math.cos(t * 83) * tremor * 0.6];
    const m = GiftRenderer.project(pose, [0, 0.34, 0]);
    const mouth = { x: at.x + m.x * S, y: at.y + m.y * S };

    c.setTransform(K, 0, 0, K, 0, 0);
    c.fillStyle = paper.ground;
    c.fillRect(0, 0, W, H);
    // Secousse de l'explosion, un peu agrandie pour ne jamais découvrir les bords.
    const jolt = since > 0 ? 11 * Math.exp(-5.5 * since) : 0;
    c.translate(W / 2 + Math.sin(t * 58) * jolt, H / 2 + Math.cos(t * 47) * jolt);
    c.scale(1 + jolt / 150, 1 + jolt / 150);
    c.translate(-W / 2, -H / 2);

    if (since > 0) this.rays(mouth, since);
    this.veil(at.x, at.y, S, u, hush, since);
    this.shadow(at.x, at.y, S);
    this.drawGift(t, pose, x, y, S, u, hush);

    const ink = paper.ink;
    if (u < 0.4) this.lines(this.words.title, 128, 50, ink, 1 - u * 2.6);
    if (hush > 0.15) {
      const seen = smooth((hush - 0.15) / 0.3);
      this.text(`${this.words.lead}…`, W / 2, 118 + (1 - seen) * 12, `700 25px ${this.fonts.sans}`, since > 0.12 ? ink : CREAM, seen);
    }
    if (t > LEAP) this.shout(t - LEAP, mouth);

    if (boom) {
      this.storm.burst(mouth.x, mouth.y, { count: 100, speed: 1280, spread: 0.75 });
      this.storm.burst(mouth.x, mouth.y, { count: 36, speed: 900, spread: 1.7 });
    }
    if (since > 0 && Math.random() < dt * 7) this.storm.ember(mouth.x + (Math.random() - 0.5) * S * 0.6, mouth.y);
    this.storm.frame(dt, W, H);
    c.drawImage(this.bits, 0, 0, W, H);
    // Par-dessus les papiers : l'adresse doit rester lisible.
    if (t > DONE) this.ending(t - DONE);
  }

  private drawGift(t: number, pose: GiftPose, x: number, y: number, S: number, u: number, hush: number) {
    // Le ruban pend du nœud, puis tombe quand il lâche.
    const a = GiftRenderer.project(pose, [0, 0.53 + pose.lidY, 0]);
    const fall = Math.max(0, hush);
    const long = (1.22 + 0.92 * u) * S;
    const points = fall > 0.75 ? null : Array.from({ length: LINKS + 1 }, (_, i) => {
      const k = i / LINKS;
      return {
        x: x + a.x * S * (1 - k) + Math.sin(t * 2.2 + k * 2.4) * 7 * k * (1 - u) + Math.sin(t * 9) * 4 * u * k + (fall ? Math.sin(fall * 13 - i * 0.6) * 60 * fall : 0),
        y: y + a.y * S + k * long * (1 - fall * 0.35) + 1250 * fall * fall - 150 * fall * (1 - k),
        z: hush < 0 ? mix(a.z + 0.13, 0.98, smooth(i / 4)) : 0.98,
        roll: hush < 0 ? 0.5 * Math.sin(t * 1.7 - i * 0.5) * Math.min(1, i / 4) * (1 - u) : 1.1 * Math.sin(t * 7 - i * 0.55) * Math.min(1, hush * 4),
      };
    });
    this.engine.paint(this.gift, W, H, [{ paper: this.paper, pose, x, y, size: S }], points && { points, width: 0.15, x, y, size: S });
    this.c.drawImage(this.gift, 0, 0, W, H);
    if (points) this.tag(points[LINKS], Math.atan2(points[LINKS].y - points[LINKS - 4].y, points[LINKS].x - points[LINKS - 4].x) - Math.PI / 2);
  }

  /** L'étiquette au bout du ruban. Pas « Tire » comme dans l'app : on ne peut pas toucher une vidéo. */
  private tag(at: { x: number; y: number }, turn: number) {
    const { c } = this;
    const [w, h] = [66, 50];
    c.save();
    c.translate(at.x, at.y - 12);
    c.rotate(turn);
    c.beginPath();
    for (const [px, py] of [[0.24, 0], [0.76, 0], [1, 0.26], [1, 1], [0, 1], [0, 0.26]]) c.lineTo((px - 0.5) * w, py * h);
    c.closePath();
    c.arc(0, 12, 4, 0, Math.PI * 2, true);
    c.fillStyle = CREAM;
    c.fill("evenodd");
    this.text("?", 0, 42, `26px ${this.fonts.display}`, this.red);
    c.restore();
  }

  private rays(at: { x: number; y: number }, since: number) {
    const { c } = this;
    const r = FAR * easeOut(since / 0.7);
    const from = since * 0.09 - 0.9 * (1 - easeOut(since / 0.7));
    const fade = c.createRadialGradient(at.x, at.y, r * 0.15, at.x, at.y, Math.max(1, r));
    fade.addColorStop(0, "rgba(255,247,234,.42)");
    fade.addColorStop(1, "rgba(255,247,234,0)");
    c.fillStyle = fade;
    c.beginPath();
    for (let i = 0; i < 16; i++) { const a = from + (i * Math.PI) / 8; c.moveTo(at.x, at.y); c.arc(at.x, at.y, r, a, a + Math.PI / 16); }
    c.fill();
  }

  /** Le rideau rond de la vraie scène : se referme, palpite, puis s'ouvre avec ses anneaux de couleur. */
  private veil(x: number, y: number, S: number, u: number, hush: number, since: number) {
    const far = Math.hypot(W / 2, Math.max(y, H - y)) + 20;
    const { c, paper } = this;
    let r: number;
    if (since > 0) r = S * 0.86 + far * 1.05 * easeOut(since / 0.62) ** 1.15;
    else if (hush > 0) r = S * (mix(1.15, 0.86, easeOut(hush)) + 0.07 * beat(hush));
    else if (u > 0.01) r = mix(S * 1.15, far, (1 - smooth(u)) ** 1.6);
    else return;
    const ring = (from: number, to: number, color: string) => {
      if (from > far * 1.2) return;
      c.beginPath();
      c.arc(x, y, from, 0, Math.PI * 2);
      c.arc(x, y, to, 0, Math.PI * 2, true);
      c.fillStyle = color;
      c.fill("evenodd");
    };
    if (since > 0) [paper.accent, ...festive(paper).veil].forEach((color, i) => { const to = r * (1.13 + i * 0.05); ring(r, to, color); r = to; });
    ring(r, FAR * 2, "#24020a");
  }

  private shadow(x: number, y: number, S: number) {
    const { c } = this;
    const dark = this.paper.mood === "fete" ? NIGHT : "#3d0511";
    c.save();
    c.translate(x, y + S * 0.6);
    c.scale(1, 0.24);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, S * 0.75);
    g.addColorStop(0, `${dark}6b`);
    g.addColorStop(1, `${dark}00`);
    c.fillStyle = g;
    c.fillRect(-S, -S, S * 2, S * 2);
    c.restore();
  }

  private text(text: string, x: number, y: number, font: string, color: string, alpha = 1) {
    const { c } = this;
    c.font = font;
    c.textAlign = "center";
    c.fillStyle = color;
    c.globalAlpha = clamp(alpha);
    c.fillText(text, x, y);
    c.globalAlpha = 1;
  }

  /** Plus grande taille qui tient dans la largeur donnée. */
  private fit(text: string, font: (px: number) => string, px: number, width: number) {
    this.c.font = font(px);
    return Math.min(px, (px * width) / this.c.measureText(text).width);
  }

  private lines(lines: string[], y: number, max: number, color: string, alpha: number) {
    const font = (px: number) => `${px}px ${this.fonts.display}`;
    const px = Math.min(...lines.map((l) => this.fit(l, font, max, 312)));
    lines.forEach((l, i) => this.text(l, W / 2, y + i * px * 0.96, font(px), color, alpha));
  }

  /** « Chut ! » jaillit de la boîte lettre par lettre, là où l'app écrit le prénom. */
  private shout(t: number, from: { x: number; y: number }) {
    const { c } = this;
    const font = (px: number) => `${px}px ${this.fonts.display}`;
    const px = this.fit(SHOUT, font, 112, 300);
    c.font = font(px);
    const left = W / 2 - c.measureText(SHOUT).width / 2;
    let before = "";
    graphemes(SHOUT).forEach((letter, i) => {
      c.font = font(px);
      const wide = c.measureText(letter).width;
      const x = left + c.measureText(before + letter).width - wide / 2;
      before += letter;
      const own = t - i * LETTER;
      if (own <= 0) return;
      const y = 214;
      const k = clamp(own / FLIGHT);
      const [dx, dy] = [from.x - x, from.y - (y - px * 0.35)];
      const over = 24 + px * 0.3;
      const up = Math.sqrt(dy + over);
      const land = up / (up + Math.sqrt(over));
      const rise = k < land ? -over + (dy + over) * (1 - k / land) ** 2 : -over + over * ((k - land) / (1 - land)) ** 2;
      const squash = own > FLIGHT ? 0.2 * Math.exp(-8 * (own - FLIGHT)) * Math.cos(16 * (own - FLIGHT)) : 0;
      c.save();
      c.translate(x + dx * (1 - k), y + rise - px * 0.35);
      c.rotate((i % 2 ? 1 : -1) * (150 + ((i * 67) % 120)) * RAD * (1 - k) ** 1.4);
      const s = 0.12 + 0.88 * Math.min(1, k * 1.7);
      c.scale(s * (1 + squash * 0.8), s * (1 - squash));
      this.text(letter, 0, px * 0.35, font(px), this.paper.ink);
      c.restore();
    });
  }

  /** La fin : le secret est gardé, et l'adresse pour organiser le sien. */
  private ending(t: number) {
    const { c, paper } = this;
    const sans = (px: number) => `700 ${px}px ${this.fonts.sans}`;
    this.text("C'est un secret.", W / 2, 246 + 10 * (1 - easeOut(t / 0.4)), sans(18), paper.ink, t / 0.3);
    const late = t - 0.35;
    if (late <= 0) return;
    this.text(this.words.invite, W / 2, 474 + 12 * (1 - easeOut(late / 0.4)), sans(this.fit(this.words.invite, sans, 19, 316)), paper.ink, late / 0.3);
    const pop = spring(late - 0.12, 11, 9);
    if (pop <= 0) return;
    const px = this.fit(this.words.link, sans, 18, 272);
    c.font = sans(px);
    const [w, h] = [c.measureText(this.words.link).width + 44, 46];
    c.save();
    c.translate(W / 2, 511);
    c.scale(pop, pop);
    const pill = (inset: number) => { c.beginPath(); c.roundRect(-w / 2 + inset, -h / 2 + inset, w - inset * 2, h - inset * 2, h); };
    const [back, front] = paper.ink === CREAM ? [CREAM, this.red] : [this.red, "#fff"];
    pill(0);
    c.fillStyle = back;
    c.fill();
    // Bouton « cousu », comme dans l'app.
    pill(4.5);
    Object.assign(c, { strokeStyle: front, lineWidth: 1.4, globalAlpha: 0.4 });
    c.setLineDash([4.5, 4]);
    c.stroke();
    this.text(this.words.link, 0, px * 0.34, sans(px), front);
    c.restore();
  }
}

/** Réglage H.264 demandé à l'appareil : le seul format que toutes les applis de story acceptent. */
const PROBE = { codec: "avc1.640028", width: STORY.width, height: STORY.height, bitrate: 8e6, framerate: STORY.fps };

/** Vrai si cet appareil sait fabriquer la vidéo. */
export async function canMakeStory() {
  if (typeof VideoEncoder === "undefined" || !giftRenderer()) return false;
  return VideoEncoder.isConfigSupported(PROBE).then((r) => !!r.supported, () => false);
}

/** Les bruitages du déballage, calculés d'avance sur le même minutage que l'image. */
export function storySound(): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.round(STORY.seconds * 48000), 48000);
  const kit = soundKit(ctx, ctx.destination);
  const ribbon = kit.ribbon(PULL);
  const roll = kit.roll(SNAP);
  const step = 1 / STORY.fps;
  for (let t = PULL; t < SNAP; t += step) {
    const [u, before] = [pulled(t), pulled(t - step)];
    ribbon.move(t, (u - before) / step, u);
    if (Math.floor(u * 9) > Math.floor(before * 9)) kit.notch(t, u);
  }
  ribbon.stop(SNAP);
  kit.snap(SNAP);
  for (let t = SNAP; t < BOOM; t += step) roll.swell(t, (t - SNAP) / (BOOM - SNAP));
  roll.stop(BOOM);
  BEATS.forEach((at) => kit.heart(SNAP + at));
  kit.boom(BOOM);
  // L'accord tombe quand la dernière lettre de « Chut ! » se pose.
  kit.reveal(BOOM, LEAP + (graphemes(SHOUT).length - 1) * LETTER + FLIGHT);
  return ctx.startRendering();
}

/** Fabrique le fichier MP4 en dessinant dans `canvas`, qui sert aussi d'aperçu pendant ce temps. */
export async function makeStory(canvas: HTMLCanvasElement, paper: GiftPaper, words: StoryWords, signal: AbortSignal): Promise<{ file: File; sound: boolean }> {
  const { AudioBufferSource, BufferTarget, canEncodeAudio, CanvasSource, Mp4OutputFormat, Output } = await import("mediabunny");
  const scene = await StoryScene.create(canvas, paper, words);
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: "avc", bitrate: PROBE.bitrate, fullCodecString: PROBE.codec });
  output.addVideoTrack(source, { frameRate: STORY.fps });
  const aac = { numberOfChannels: 2, sampleRate: 48000, bitrate: 128000 };
  const track = await (async () => {
    // Certains téléphones n'encodent pas l'AAC eux-mêmes : on charge alors un encodeur, et eux seuls.
    if (!(await canEncodeAudio("aac", aac))) (await import("@mediabunny/aac-encoder")).registerAacEncoder();
    return storySound();
  })().catch(() => null); // sans son plutôt que sans vidéo
  const voice = track ? new AudioBufferSource({ codec: "aac", bitrate: aac.bitrate }) : null;
  if (voice) output.addAudioTrack(voice);
  await output.start();
  try {
    if (voice && track) { await voice.add(track); voice.close(); }
    const total = Math.round(STORY.seconds * STORY.fps);
    for (let i = 0; i < total; i++) {
      signal.throwIfAborted();
      scene.frame(i / STORY.fps);
      await source.add(i / STORY.fps, 1 / STORY.fps);
      // Rend la main : l'aperçu s'affiche et la page reste vivante.
      await new Promise((next) => setTimeout(next));
    }
    signal.throwIfAborted();
    await output.finalize();
  } catch (e) {
    if (output.state !== "finalized") await output.cancel().catch(() => {});
    throw e;
  }
  return { file: new File([output.target.buffer!], "mon-paquet-secret.mp4", { type: "video/mp4" }), sound: !!voice };
}
