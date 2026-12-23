import { useEffect, useRef, useState } from "react";
import { giftRenderer, type GiftPose, type GiftSprite } from "@/lib/secret-santa/giftRenderer";
import { hush, openSoundStage, play } from "@/lib/secret-santa/audio";
import { CREAM, festive, isLight, type GiftPaper } from "@/lib/secret-santa/papers";
import { PaperStorm, buzz, clamp, easeOut, fitCanvas, iris, isCalm, mix, smooth } from "@/lib/secret-santa/stage";
import type { RollVoice } from "@/lib/secret-santa/sounds";
import { giftIntro } from "./useGiftMotion";
import { restingPlace } from "./useUnwrap";
import { Rising } from "./motion";
import { SoundToggle } from "./SoundToggle";
import { Btn } from "./ui";

export interface Player { name: string; me: boolean }
interface Props { paper: GiftPaper; people: Player[]; done: boolean; onContinue: () => void; continueLabel: string }

const RAD = Math.PI / 180;
/** Au-delà, les paquets seraient trop petits : le reste est compté. */
const MAX = 12;
/** Déroulé, en secondes : la ronde, puis chacun plonge, puis le couvercle tombe. */
const DIVE = 2.1;
const DIVE_SPAN = 1.5;
const LID = DIVE + DIVE_SPAN + 0.75;
/** Durée minimale avant de pouvoir montrer le résultat. */
export const DRAW_TIME = 6400;

/**
 * Le tirage : les prénoms dansent autour de la boîte et plongent dedans, on ferme, tout tourne dans le noir,
 * puis la boîte éclate en un paquet par personne. Aucune attribution n'est montrée.
 */
export function DrawCelebration({ paper, people, done, onContinue, continueLabel }: Props) {
  const [act, setAct] = useState<"in" | "mix" | "out">("in");
  const [leaving, setLeaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const shaker = useRef<HTMLDivElement>(null);
  const gifts = useRef<HTMLCanvasElement>(null);
  const storm = useRef<HTMLCanvasElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const dark = useRef<HTMLDivElement>(null);
  const rays = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const finished = useRef(done);
  const leave = useRef<() => void>(() => {});
  const next = useRef(onContinue);
  useEffect(() => { finished.current = done; next.current = onContinue; });

  // Mon paquet en premier ; la scène garde la liste du départ.
  const [cast] = useState(() => [...people].sort((a, b) => Number(b.me) - Number(a.me)));
  const shown = cast.length > MAX ? cast.slice(0, MAX - 1) : cast;
  const rest = cast.length - shown.length;
  const light = isLight(paper);

  useEffect(() => {
    dialog.current?.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // La page dessous est remontée : on y revient en haut, et la suivante arrive sans décalage.
    window.scrollTo({ top: 0 });
    return () => { document.body.style.overflow = before; };
  }, []);

  useEffect(() => {
    const [root, cv, fx, veil, sun, ring, names, floorShade] = [shaker.current, gifts.current, storm.current, dark.current, rays.current, tags.current, labels.current, shadow.current];
    if (!root || !cv || !fx || !veil || !sun || !ring || !names || !floorShade) return;
    const calm = isCalm();
    const leaveStage = openSoundStage();
    let drum: RollVoice | null = null;
    let dropped = calm;
    const papers = new PaperStorm(fx, paper);
    const chips = Array.from(ring.children) as HTMLElement[];
    const signs = Array.from(names.children) as HTMLElement[];
    const n = chips.length;
    let [raf, last, born, boomAt, leftAt, angle, eaten, landed] = [0, 0, 0, 0, 0, 0, 0, 0];
    let shut = false;
    let [W, H, S, cx, cy] = [1, 1, 100, 0, 0];
    let spots: Array<{ x: number; y: number }> = [];
    let small = 40;
    const st = { sq: 0, vsq: 0, ry: -34, vry: 0, y: 0, vy: 0 };

    const measure = () => {
      W = root.clientWidth; H = root.clientHeight;
      const floor = copy.current?.offsetTop ?? H * 0.65;
      S = Math.min(W * 0.54, 330, floor * 0.5);
      cx = W / 2; cy = floor * 0.6;
      fitCanvas(cv, 0, 0, W, H);
      fitCanvas(fx, 0, 0, W, H, 1.6e6);
      // La grille qui donne les plus grands paquets.
      const wide = Math.min(W - 24, 1060);
      const tall = floor - 28;
      let best = { cell: 0, cols: 1 };
      for (let cols = 1; cols <= signs.length; cols++) { const cell = Math.min(wide / cols, tall / Math.ceil(signs.length / cols) / 1.12, 230); if (cell > best.cell) best = { cell, cols }; }
      const { cell, cols } = best;
      const rows = Math.ceil(signs.length / cols);
      const top = 20 + (tall - rows * cell * 1.12) / 2;
      small = cell * 0.5;
      spots = signs.map((_, i) => {
        const row = Math.floor(i / cols);
        const inRow = Math.min(cols, signs.length - row * cols);
        return { x: W / 2 + ((i % cols) - (inRow - 1) / 2) * cell, y: top + (row + 0.5) * cell * 1.12 };
      });
      signs.forEach((el, i) => { el.style.left = `${spots[i].x}px`; el.style.top = `${spots[i].y + small * 0.72}px`; el.style.width = `${cell - 6}px`; });
    };

    const boom = (now: number) => {
      boomAt = now;
      sun.dataset.on = "";
      if (!calm) {
        papers.burst(cx, cy, { count: 90, speed: Math.max(800, H * 1.4), spread: 1 });
        papers.burst(cx, cy, { count: 40, speed: Math.max(600, H * 0.8), spread: 3 });
      }
      buzz([30, 40, 110]);
      drum = hush(drum);
      play((k, at) => k.boom(at));
      setAct("out");
    };

    const tick = (ms: number) => {
      raf = 0;
      if (giftRenderer()?.ready(paper) === false) return;
      const now = ms / 1000;
      if (!born) born = calm ? now - 60 : now;
      const dt = clamp((ms - (last || ms)) / 1000, 0, 0.05);
      last = ms;
      const t = now - born;
      const since = boomAt ? now - boomAt : 0;
      const sealed = t - LID;
      const mixing = clamp((sealed - 0.55) / 0.9);
      if (!shut && sealed > 0) {
        shut = true;
        setAct("mix");
        if (!calm) play((k, at) => k.thud(at));
        if (!calm) { st.vsq = 3.4; for (const side of [-1, 1]) papers.burst(cx + side * S * 0.5, cy + S * 0.1, { count: 9, speed: 420, angle: -Math.PI / 2 + side * 1.1, spread: 0.5, size: 0.7 }); buzz(40); }
      }
      if (!dropped && t > 0.45) { dropped = true; play((k, at) => k.thud(at, 0.7)); }
      if (mixing > 0 && !boomAt && !calm) {
        drum ??= play((k, at) => k.roll(at));
        if (drum) play((_, at) => drum?.swell(at, mixing));
      }
      if (!boomAt && finished.current && (calm || sealed > 1.6)) boom(now);

      // La boîte : souple quand elle avale, puis de plus en plus folle.
      for (let k = 0; k < 2; k++) {
        const h = dt / 2;
        st.vsq += (-st.sq * 300 - st.vsq * 13) * h; st.sq = clamp(st.sq + st.vsq * h, -0.25, 0.28);
        const hop = mixing > 0 && !boomAt ? mixing * (0.16 + 0.12 * Math.abs(Math.sin(now * 6.2))) : 0;
        st.vy += ((hop - st.y) * 120 - st.vy * 12) * h; st.y += st.vy * h;
        const speed = mixing > 0 ? 40 + 780 * mixing ** 2 : 0;
        st.vry += (mixing > 0 ? (speed - st.vry) * 3 : (-34 + 12 * Math.sin(now * 0.9) - st.ry) * 26 - st.vry * 6) * h;
        st.ry += st.vry * h;
      }

      // Les prénoms : ils arrivent, tournent de plus en plus vite, plongent un par un.
      const whirl = 0.75 + 4.2 * smooth((t - 0.8) / 2.6);
      angle += whirl * dt;
      const [rx, ry] = [Math.min(W * 0.37, S * 1.25), S * 0.38];
      let gulped = 0;
      chips.forEach((el, i) => {
        const show = clamp((t - 0.15 - i * 0.07) / 0.5);
        const d = clamp((t - DIVE - (i / Math.max(1, n)) * DIVE_SPAN) / 0.62);
        if (d >= 1) gulped++;
        if (calm || d >= 1 || show <= 0) { el.style.visibility = "hidden"; return; }
        const a = angle + (i / n) * Math.PI * 2 + d * 2.2;
        const r = (1 - smooth(d)) * (1.7 - 0.7 * easeOut(show));
        const depth = Math.sin(a);
        const bob = Math.sin(now * 2.6 + i * 1.7) * 7;
        const x = cx + Math.cos(a) * rx * r;
        const y = mix(cy - S * 0.5 + depth * ry * r + bob, cy - S * 0.36, smooth(d)) - Math.sin(Math.PI * d) * S * 0.55 + (i % 3 - 1) * S * 0.16 * (1 - d);
        const s = (0.84 + 0.2 * depth * (1 - d)) * easeOut(show) * mix(1, 0.16, d ** 1.6);
        el.style.visibility = "visible";
        el.style.zIndex = depth > 0 || d > 0.35 ? "30" : "10";
        el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) rotate(${(Math.cos(a) * 9 + d * 200).toFixed(1)}deg) scale(${s.toFixed(3)})`;
      });
      if (gulped > eaten) { if (!calm) play((k, at) => k.plop(at, eaten)); eaten = gulped; if (!calm) { st.vsq = -2.4; buzz(8); papers.burst(cx, cy - S * 0.4, { count: 2, speed: 420, spread: 0.6, size: 0.6 }); } }

      const scene: GiftSprite[] = [];
      const base: GiftPose = { ry: st.ry * RAD, rx: 22 * RAD, y: st.y, squash: st.sq, lid: 0, lidY: 0, lidTilt: 0, bow: 1, twist: 0, flex: 0 };
      if (!boomAt) {
        const drop = clamp(t / 0.45);
        const wild = mixing * mixing;
        // Le couvercle attend hors cadre, tombe, puis le nœud se gonfle.
        const lid = sealed > -0.3 ? giftIntro(0.42 + Math.max(0, sealed + 0.42)) : null;
        const jitter = calm ? 0 : wild * 5;
        scene.push({
          paper, x: cx + Math.sin(now * 67) * jitter, y: cy + Math.cos(now * 79) * jitter * 0.5 - (calm ? 0 : (1 - drop * drop) * H * 0.7), size: S * (1 + 0.06 * wild),
          pose: { ...base, glow: lid ? wild * 0.9 : 0.25 + 0.2 * smooth((t - DIVE) / DIVE_SPAN),
            ...(lid ? { lidY: (sealed < 0 ? (sealed / 0.3) ** 2 * 3.4 : lid.lidY) + wild * 0.07 * Math.abs(Math.sin(now * 34)), lidTilt: lid.lidTilt + wild * 0.07 * Math.sin(now * 41), bow: sealed > 0 ? lid.bow : 0.001, twist: lid.twist - 0.4 * wild, flex: -0.12 * wild } : { lidOff: true, lidY: 1 }) },
        });
      } else {
        // La grosse boîte disparaît dans l'éclat, un petit paquet jaillit pour chacun.
        const gone = leftAt ? now - leftAt : 0;
        const home = target();
        let down = 0;
        spots.forEach((p, i) => {
          const go = calm ? 9 : since - 0.04 - i * 0.055;
          const k = clamp(go / 0.72);
          const after = Math.max(0, go - 0.72);
          if (go > 0.72) down++;
          const arc = Math.sin(Math.PI * k) * (H * 0.16 + (i % 3) * 22);
          let [x, y, size] = [mix(cx, p.x, k), mix(cy, p.y, k * k * (1.6 - 0.6 * k)) - arc, small * mix(0.75, 1, easeOut(k))];
          if (gone) {
            const g = smooth(gone / 0.6);
            if (cast[i]?.me && i === 0) { x = mix(x, home.x, g); y = mix(y, home.y, g) - Math.sin(Math.PI * g) * 40; size = mix(size, home.size, g); }
            else { const out = Math.max(0, gone - i * 0.02); y += out * out * H * 3.2 - out * 260; x += (p.x - cx) * out * 0.8; }
          }
          scene.push({ paper, x, y, size, pose: { ...base, ry: (-34 + (gone && !i ? 0 : ((i * 37) % 30) - 15) + (1 - k) * 420 + (calm ? 0 : 11 * Math.sin(now * 0.9 + i))) * RAD, rx: 20 * RAD, y: 0.02, squash: after && !calm ? 0.2 * Math.exp(-7 * after) * Math.cos(18 * after) : 0, flex: after && !calm ? -0.3 * Math.exp(-5 * after) * Math.cos(15 * after) : 0 } });
          signs[i].dataset.in = go > 0.72 && !gone ? "1" : "";
        });
        if (down > landed) { landed = down; buzz(9); if (!calm) play((k, at) => k.bell(at, (down - 1) % 9, 0.7)); }
        // Mon paquet passe devant les autres.
        if (gone) scene.push(...scene.splice(0, 1));
        if (gone > 0.66) { leftAt = Infinity; next.current(); }
      }
      giftRenderer()?.paint(cv, W, H, scene);
      const air = boomAt ? 1 : clamp((cy - scene[0].y) / S + st.y * 1.6);
      Object.assign(floorShade.style, { left: `${cx - S * 0.8}px`, top: `${cy + S * 0.42}px`, width: `${S * 1.6}px`, height: `${S * 0.38}px`, opacity: (1 - air).toFixed(2), transform: `scale(${(1 - air * 0.4).toFixed(2)})` });

      const far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 20;
      if (calm) veil.style.visibility = "hidden";
      else if (boomAt) iris(veil, cx, cy, S * 0.8 + far * 1.05 * easeOut(since / 0.62) ** 1.15, far, [paper.accent, ...festive(paper).veil]);
      else iris(veil, cx, cy, mixing > 0 ? mix(S * (1 + 0.04 * Math.sin(now * 9)), far, (1 - smooth(mixing)) ** 1.6) : far + 1, far);
      const quake = calm ? 0 : boomAt ? 15 * Math.exp(-5.5 * since) : sealed > 0 ? 7 * Math.exp(-9 * sealed) : 0;
      root.style.transform = quake > 0.2 ? `translate(${(Math.sin(now * 58) * quake).toFixed(1)}px,${(Math.cos(now * 47) * quake).toFixed(1)}px)` : "";
      Object.assign(sun.style, { left: `${cx}px`, top: `${cy}px` });
      papers.frame(dt, W, H);
      if (leftAt !== Infinity) raf = requestAnimationFrame(tick);
    };
    /** Là où le paquet attend sur l'écran suivant : la page change sans qu'il bouge. */
    const target = () => {
      const bar = window.innerWidth < 768 ? 0 : 68;
      const place = restingPlace(W, Math.max(520, H - (bar || 64)));
      return { ...place, y: place.y + bar };
    };
    leave.current = () => {
      if (calm || !cast[0]?.me) { next.current(); return; }
      if (!leftAt) { leftAt = performance.now() / 1000; setLeaving(true); delete sun.dataset.on; }
    };
    const wake = () => { if (!raf && leftAt !== Infinity) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    measure();
    giftRenderer()?.onPaper.add(wake);
    raf = requestAnimationFrame(tick);
    window.addEventListener("resize", measure);
    return () => { hush(drum); leaveStage(); cancelAnimationFrame(raf); window.removeEventListener("resize", measure); giftRenderer()?.onPaper.delete(wake); };
  }, [paper, cast]);

  const out = act === "out";
  return (
    <dialog ref={dialog} aria-label="Tirage au sort" onCancel={(e) => { e.preventDefault(); if (out) leave.current(); }}
      className="fixed inset-0 m-0 h-[100dvh] max-h-none w-screen max-w-none select-none overflow-hidden border-0 p-0 text-center" style={{ background: paper.ground, color: paper.ink }}>
      <div ref={shaker} className="absolute inset-0">
        <div ref={rays} aria-hidden className="rays rays--burst" />
        <div ref={dark} aria-hidden className="invisible absolute -inset-5 z-[5]" />
        <div ref={shadow} aria-hidden className="absolute left-0 top-0 z-[6] rounded-[50%]" style={{ background: "radial-gradient(closest-side,rgb(var(--s-ink)/.42),rgb(var(--s-ink)/0))" }} />
        <canvas ref={gifts} aria-hidden width={1} height={1} className="pointer-events-none absolute z-20 max-w-none" />
        <div ref={tags} aria-hidden>
          {cast.slice(0, 18).map((p, i) => <span key={i} className="invisible absolute left-0 top-0 max-w-[45vw] truncate whitespace-nowrap rounded-full bg-white px-4 py-2 text-[18px] font-bold text-santa-ink will-change-transform md:px-6 md:py-3 md:text-[24px]">{p.name}</span>)}
        </div>
        <div ref={labels} aria-hidden>
          {[...shown.map((p) => (p.me ? "Toi" : p.name)), ...(rest ? [`+ ${rest} autres`] : [])].map((l, i) => (
            <span key={i} className="gift-sign absolute z-30"><span className="inline-block max-w-full truncate rounded-full bg-white px-3 py-1 align-top text-[13px] font-bold leading-tight text-santa-ink md:text-[15px]">{l}</span></span>
          ))}
        </div>
        <canvas ref={storm} aria-hidden width={1} height={1} className="pointer-events-none absolute z-40 max-w-none" />
        <div ref={copy} className="absolute inset-x-0 bottom-0 z-30 flex h-[272px] flex-col items-center px-5 pb-[env(safe-area-inset-bottom)] transition-opacity duration-300 md:h-[300px]" style={{ opacity: leaving ? 0 : 1 }}>
          <div aria-live="polite" className="flex min-h-[112px] items-center md:min-h-[140px]" style={{ color: act === "mix" ? CREAM : undefined, transition: act === "mix" ? "color .3s .7s" : "none" }}>
            <Rising key={act} as="h1" className="font-display text-[clamp(2.9rem,12vw,5.6rem)] leading-[0.9]" lines={act === "in" ? ["Tout le monde", "dans la boîte"] : act === "mix" ? ["On mélange…"] : ["C'est tiré."]} />
          </div>
          {out && <p className="rise mt-2 max-w-[34ch] text-[17px]" style={{ animationDelay: ".9s" }}>{`${cast.length} paquets sont prêts. Chacun ouvre le sien, personne ne voit celui des autres.`}</p>}
          {out && <div className="rise mt-5" style={{ animationDelay: "1.1s" }}><Btn autoFocus disabled={leaving} variant={light ? "primary" : "cream"} onClick={() => leave.current()}>{continueLabel}</Btn></div>}
        </div>
      </div>
      <SoundToggle className="absolute right-5 top-[calc(1rem+env(safe-area-inset-top))] z-50" />
    </dialog>
  );
}
