import { useEffect, useRef, type PointerEvent } from "react";
import { GiftRenderer, giftRenderer, type GiftPose } from "@/lib/secret-santa/giftRenderer";
import { hush as silence, openSoundStage, play } from "@/lib/secret-santa/audio";
import { festive, type GiftPaper } from "@/lib/secret-santa/papers";
import type { RibbonVoice, RollVoice } from "@/lib/secret-santa/sounds";
import { PaperStorm, buzz, clamp, easeOut, fitCanvas, iris, isCalm, mix, smooth } from "@/lib/secret-santa/stage";
import { giftIntro } from "./useGiftMotion";

const RAD = Math.PI / 180;
const ANGLE = -34;
const LINKS = 15;
/** Longueur du ruban au repos et une fois le nœud défait, en largeurs de boîte. */
const SLACK = 1.22;
const PULL = 0.92;
/** Attente entre le nœud qui lâche et l'explosion, en secondes. */
const HUSH = 0.95;

interface Place { x: number; y: number; size: number }
/** Hauteur du texte sous le paquet fermé (voir Unwrap.tsx). */
const COPY = { small: 212, large: 258 };
export const copyHeight = () => (window.innerWidth < 768 ? COPY.small : COPY.large);
/** Où le paquet fermé attend dans un écran de W × H. Le tirage y amène le sien, pour changer de page sans saut. */
export function restingPlace(W: number, H: number): Place {
  const floor = H - copyHeight();
  const size = Math.max(90, Math.min(W * 0.52, 300, (floor - 134) / 1.57));
  // Au-dessus : le nœud. En dessous : le ruban et son étiquette.
  return { x: W / 2, y: 64 + size * 0.95 + Math.max(0, floor - 134 - size * 1.57) / 2, size };
}
interface Options {
  paper: GiftPaper;
  /** Le nœud vient de lâcher : enregistrer la révélation. Faux : on referme. */
  onSnap: () => Promise<boolean>;
  onBoom: () => void;
}
type Act = "closed" | "hush" | "open";

interface Scene { auto(): void; reset(): void; /** Les clochettes du prénom, qui se pose dans `ms`. */ sing(ms: number): void; settle(place: Place): void; mouth(): { x: number; y: number }; cheer(x: number, y: number, width: number): void; down(e: PointerEvent): void; move(e: PointerEvent): void; up(e: PointerEvent): void }

/**
 * Ouverture du paquet : on tire sur le ruban, le nœud se défait, la lumière se referme sur la boîte,
 * un roulement, puis le couvercle s'envole. Une seule boucle anime paquet, ruban, rideau et papiers.
 */
export function useUnwrap(options: Options) {
  const stage = useRef<HTMLDivElement>(null);
  const shaker = useRef<HTMLDivElement>(null);
  const gift = useRef<HTMLCanvasElement>(null);
  const storm = useRef<HTMLCanvasElement>(null);
  const dark = useRef<HTMLDivElement>(null);
  const rays = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const flat = useRef<HTMLImageElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  /** Texte de l'écran fermé : il s'efface quand on tire. */
  const copy = useRef<HTMLDivElement>(null);
  const opts = useRef(options);
  const scene = useRef<Scene | null>(null);
  useEffect(() => { opts.current = options; });

  useEffect(() => {
    const [root, cv, fx, veil, sun, ground, label] = [stage.current, gift.current, storm.current, dark.current, rays.current, shadow.current, tag.current];
    if (!root || !cv || !fx || !veil || !sun || !ground || !label) return;
    const { paper } = opts.current;
    const papers = new PaperStorm(fx, paper);
    const calm = isCalm();
    const leaveStage = openSoundStage();
    let satin: RibbonVoice | null = null;
    let drum: RollVoice | null = null;
    let heardU = 0;
    let [raf, last, W, H] = [0, 0, 1, 1];
    let visible = true;
    let act: Act = "closed";
    let born = -1;
    let closedAt: Place = { x: 0, y: 0, size: 100 };
    let openAt: Place | null = null;
    let [snapAt, boomAt, allowed, thumps, notch] = [0, 0, false, 0, 0];
    let u = 0;
    let autoFrom = 0;
    let drag: null | { id: number; x: number; y: number; dx: number; dy: number; at: number; tipX: number; tipY: number } = null;
    const st = { y: 0, vy: 0, sq: 0, vsq: 0, ry: ANGLE, vry: 0, twist: 0, flex: 0, vflex: 0, px: 0, py: 0, vpx: 0, vpy: 0, size: 100, vs: 0 };
    let rope: Array<{ x: number; y: number; ox: number; oy: number }> = [];
    let pose: GiftPose = { ry: 0, rx: 0, y: 0, squash: 0, lid: 0, lidY: 0, lidTilt: 0, bow: 1, twist: 0, flex: 0 };

    const measure = () => {
      W = root.clientWidth; H = root.clientHeight;
      closedAt = restingPlace(W, H);
      if (act !== "open") { st.px = closedAt.x; st.py = closedAt.y; st.size = closedAt.size; rope = []; }
      fitCanvas(fx, 0, 0, W, H, 1.6e6);
      Object.assign(sun.style, { left: `${closedAt.x}px`, top: `${closedAt.y}px` });
    };
    const anchor = () => {
      const p = GiftRenderer.project(pose, [0, 0.53 + pose.lidY, 0]);
      return { x: st.px + p.x * st.size, y: st.py + p.y * st.size, z: p.z + 0.13 };
    };
    const hang = (a: { x: number; y: number }) => { rope = Array.from({ length: LINKS + 1 }, (_, i) => { const y = a.y + (i / LINKS) * SLACK * st.size; return { x: a.x, y, ox: a.x, oy: y }; }); };

    const snap = () => {
      act = "hush";
      snapAt = last / 1000;
      boomAt = 0; allowed = false; thumps = 0;
      st.vy = 1.7; st.vsq = -2.2;
      // Le ruban libéré claque vers le doigt.
      rope.forEach((p, i) => { const k = 1 - i / LINKS; p.ox = p.x - (Math.sin(i) * 5 + 6 * k); p.oy = p.y - 9 * k; });
      buzz(45);
      satin = silence(satin);
      play((k, at) => k.snap(at));
      void opts.current.onSnap().then((ok) => { if (ok) allowed = true; else reset(); wake(); });
    };
    const boom = (now: number) => {
      act = "open";
      boomAt = now;
      drag = null;
      st.vsq = -7.5; st.vry = 260;
      const m = mouth();
      const force = calm ? 0 : Math.max(900, H * 2);
      if (!calm) {
        papers.burst(m.x, m.y, { count: 100, speed: force, spread: 0.75 });
        papers.burst(m.x, m.y, { count: 36, speed: force * 0.7, spread: 1.7 });
      }
      buzz([30, 40, 110]);
      drum = silence(drum);
      play((k, at) => k.boom(at));
      sun.dataset.on = "";
      opts.current.onBoom();
    };
    const reset = () => {
      drum = silence(drum);
      play((k, at) => k.thud(at + 0.42, 0.7));
      act = "closed";
      u = 0; autoFrom = 0; drag = null; openAt = null; boomAt = 0;
      Object.assign(st, { y: 0, vy: 0, sq: 0, vsq: 0, ry: ANGLE, vry: 0, flex: 0, vflex: 0, vpx: 0, vpy: 0, vs: 0 });
      papers.clear();
      delete sun.dataset.on;
      // Le couvercle retombe et le nœud se regonfle.
      born = last / 1000 - 0.42;
      measure();
      wake();
    };
    const mouth = () => { const p = GiftRenderer.project(pose, [0, 0.34, 0]); return { x: st.px + p.x * st.size, y: st.py + p.y * st.size }; };

    const step = (dt: number, now: number) => {
      const S = st.size;
      // Le tirage du ruban, au doigt ou tout seul.
      if (act === "closed") {
        let goal = 0;
        if (drag) goal = clamp(Math.hypot(drag.dx, drag.dy) / (S * PULL));
        else if (autoFrom) goal = calm ? 1 : smooth((now - autoFrom) / 1.25) * 1.02;
        u = clamp(calm && goal ? 1 : u + (goal - u) * (1 - Math.exp(-dt * (goal > u ? 20 : 9))));
        if (Math.floor(u * 9) > notch) { buzz(7); play((k, at) => k.notch(at, u)); }
        notch = Math.floor(u * 9);
        if (u > 0.97) snap();
      }
      const hush = act === "hush" ? now - snapAt : 0;
      const calmly = calm ? 0 : 1;
      st.vy += ((0.02 * calmly * (1 - u) * (1 + Math.sin(now * 1.5)) - st.y) * 110 - st.vy * 11) * dt;
      st.y = Math.max(-0.03, st.y + st.vy * dt);
      const squeeze = act === "closed" ? 0.06 * u : act === "hush" ? 0.05 + 0.15 * smooth(hush / HUSH) : 0;
      st.vsq += ((squeeze - st.sq) * 300 - st.vsq * (act === "open" ? 11 : 20)) * dt;
      st.sq = clamp(st.sq + st.vsq * dt, -0.3, 0.32);
      const lean = drag && act === "closed" ? clamp(drag.dx / S, -1, 1) * 24 * u : 0;
      const turn = ANGLE + calmly * (act === "open" ? 9 : 13 * (1 - u)) * Math.sin(now * 0.9) + lean;
      st.vry += ((turn - st.ry) * 34 - st.vry * 7) * dt;
      st.ry += st.vry * dt;
      st.vflex += ((-st.vy * 0.35 - st.flex) * 220 - st.vflex * 7) * dt;
      st.flex = clamp(st.flex + st.vflex * dt, -0.4, 0.4);
      // Pendant le silence, la boîte descend un peu pour laisser « Tu offres à… » dans le noir.
      const to = act === "open" && openAt ? openAt : act === "hush" ? { ...closedAt, y: Math.max(closedAt.y, 124 + closedAt.size * 0.96) } : closedAt;
      if (calm) { st.px = to.x; st.py = to.y; st.size = to.size; }
      st.vpx += ((to.x - st.px) * 46 - st.vpx * 10) * dt; st.px += st.vpx * dt;
      st.vpy += ((to.y - st.py) * 46 - st.vpy * 10) * dt; st.py += st.vpy * dt;
      st.vs += ((to.size - st.size) * 46 - st.vs * 12) * dt; st.size += st.vs * dt;
    };

    const swing = (dt: number, now: number) => {
      const a = anchor();
      const S = st.size;
      if (!rope.length) hang(a);
      const free = act !== "closed";
      const held = drag ? { x: drag.tipX + drag.dx, y: drag.tipY + drag.dy } : autoFrom && !free ? { x: a.x + Math.sin(now * 9) * 5 * u, y: a.y + (SLACK + PULL * u) * S } : null;
      // Tenu, le ruban reste tendu jusqu'au bout.
      const link = ((SLACK + PULL * u) * S * (held ? 0.95 : 1)) / LINKS;
      const f = Math.exp(-dt * (free ? 0.6 : 2.4));
      rope.forEach((p, i) => {
        const [vx, vy] = [(p.x - p.ox) * f, (p.y - p.oy) * f];
        p.ox = p.x; p.oy = p.y;
        p.x += vx + Math.sin(now * 1.3 + i * 0.2) * 26 * dt * dt * (free ? 0 : i);
        p.y += vy + 2300 * dt * dt;
      });
      for (let n = 0; n < 14; n++) {
        if (!free) { rope[0].x = a.x; rope[0].y = a.y; }
        if (held) { const tip = rope[LINKS]; tip.x += (held.x - tip.x) * 0.5; tip.y += (held.y - tip.y) * 0.5; }
        for (let i = 0; i < LINKS; i++) {
          const [p, q] = [rope[i], rope[i + 1]];
          const [dx, dy] = [q.x - p.x, q.y - p.y];
          const d = Math.hypot(dx, dy) || 1;
          const k = (d - link) / d / 2;
          p.x += dx * k; p.y += dy * k; q.x -= dx * k; q.y -= dy * k;
        }
      }
      if (!free) { rope[0].x = a.x; rope[0].y = a.y; }
      return a;
    };

    const render = (now: number, knot: { z: number }) => {
      const S = st.size;
      const since = act === "open" ? now - boomAt : 0;
      const hush = act === "hush" ? now - snapAt : 0;
      // Zone réduite autour du paquet au repos ; plein cadre pendant l'action.
      const loose = act !== "closed" && rope.length > 0 && rope.some((p) => p.y < H + 40);
      const action = u > 0.002 || autoFrom > 0 || !!drag;
      const wide = act === "hush" || (act === "open" ? since < 1.2 || loose : action);
      const [x0, y0, w, h] = wide ? [0, 0, W, H] : [Math.max(0, st.px - S * 1.15), Math.max(0, st.py - S * 1.3), Math.min(W, S * 2.3), S * 2.25];
      const name = act === "closed" && !action ? "paquet" : "";
      if (cv.style.viewTransitionName !== name) cv.style.viewTransitionName = name;
      fitCanvas(cv, x0, y0, w, h);
      const tremor = calm ? 0 : act === "closed" ? u * u * 2.6 : act === "hush" ? 2 + 4.5 * smooth(hush / HUSH) : 0;
      const [jx, jy] = [Math.sin(now * 71) * tremor, Math.cos(now * 83) * tremor * 0.6];
      const engine = giftRenderer();
      if (engine) {
        const ribbon = act === "closed" || loose ? {
          points: rope.map((p, i) => ({
            x: p.x - x0, y: p.y - y0, z: act === "closed" ? mix(knot.z, 0.98, smooth(i / 4)) : 0.98,
            roll: calm ? 0 : act === "closed" ? 0.5 * Math.sin(now * 1.7 - i * 0.5) * Math.min(1, i / 4) * (1 - u) : 1.1 * Math.sin(now * 7 - i * 0.55) * Math.min(1, (now - snapAt) * 4),
          })), width: 0.15, x: st.px - x0, y: st.py - y0, size: S,
        } : null;
        engine.paint(cv, w, h, [{ paper, pose, x: st.px - x0 + jx, y: st.py - y0 + jy + (act === "closed" ? u * S * 0.05 : 0), size: S * (1 + (act === "closed" ? 0.05 * u : 0)) }], ribbon);
        cv.dataset.in = "";
      } else if (flat.current) {
        Object.assign(flat.current.style, { display: "block", width: `${S * 1.1}px`, left: `${st.px - S * 0.55 + jx}px`, top: `${st.py - S * 0.75}px` });
      }
      Object.assign(ground.style, { left: `${st.px - S * 0.75}px`, top: `${st.py + S * 0.42}px`, width: `${S * 1.5}px`, height: `${S * 0.36}px`, opacity: clamp(1 - st.y * 2, 0.1).toFixed(2) });
      // L'étiquette pend au bout du ruban.
      if (rope.length) {
        const [p, q] = [rope[LINKS - 4], rope[LINKS]];
        const a = Math.atan2(q.y - p.y, q.x - p.x) - Math.PI / 2;
        label.style.transform = `translate(${q.x.toFixed(1)}px,${(q.y - 15).toFixed(1)}px) translateX(-50%) rotate(${a.toFixed(3)}rad)`;
        label.style.visibility = act === "closed" || loose ? "visible" : "hidden";
      }
      if (copy.current) copy.current.style.opacity = act === "closed" ? clamp(1 - u * 2.6).toFixed(2) : "0";
      // Rideau : se referme avec la tension, palpite, puis s'ouvre d'un coup.
      const far = Math.hypot(Math.max(st.px, W - st.px), Math.max(st.py, H - st.py)) + 20;
      if (calm) veil.style.visibility = "hidden";
      else if (act === "closed") iris(veil, st.px, st.py, u < 0.01 ? far + 1 : mix(S * 1.15, far, (1 - smooth(u)) ** 1.6), far);
      else if (act === "hush") iris(veil, st.px, st.py, S * (mix(1.15, 0.86, easeOut(hush / HUSH)) + 0.07 * beat(hush)), far);
      else iris(veil, st.px, st.py, S * 0.86 + (far * 1.05) * easeOut(since / 0.62) ** 1.15, far, [paper.accent, ...festive(paper).veil]);
      if (shaker.current) {
        const k = act === "open" && !calm ? 15 * Math.exp(-5.5 * since) : 0;
        shaker.current.style.transform = k > 0.2 ? `translate(${(Math.sin(now * 58) * k).toFixed(1)}px,${(Math.cos(now * 47) * k).toFixed(1)}px) rotate(${(Math.sin(now * 39) * k * 0.05).toFixed(3)}deg)` : "";
      }
      if (act === "open") Object.assign(sun.style, { left: `${mouth().x}px`, top: `${mouth().y}px` });
    };
    /** Deux battements de cœur pendant le silence. */
    const beat = (t: number) => [0.22, 0.58].reduce((s, at) => s + (t > at ? Math.exp(-11 * (t - at)) : 0), 0);

    const compose = (now: number) => {
      const age = now - born;
      const a = act === "closed" && age < 2.2 && !calm ? giftIntro(age) : { y: 0, squash: 0, lidY: 0, lidTilt: 0, bow: 1, twist: 0 };
      const since = act === "open" ? now - boomAt : 0;
      const hush = act === "hush" ? now - snapAt : 0;
      const rattle = calm ? 0 : act === "hush" ? 0.35 + beat(hush) : act === "closed" ? u * u * 0.4 : 0;
      pose = {
        ry: st.ry * RAD, rx: (20 + 5 * u + (act === "open" ? 4 * easeOut(since) : 0) + (calm ? 0 : 2 * (1 - u) * Math.sin(now * 0.7))) * RAD,
        y: st.y + a.y, squash: st.sq + a.squash,
        lid: 0, lidY: a.lidY + 0.05 * smooth((u - 0.25) / 0.75) + rattle * 0.06 * Math.abs(Math.sin(now * 34)), lidTilt: a.lidTilt + rattle * 0.06 * Math.sin(now * 41),
        bow: act === "closed" ? a.bow : Math.max(0.001, 1 - hush / 0.13), untie: u ** 1.15, twist: a.twist + u * 0.5, flex: st.flex + (calm ? 0 : 0.03 * Math.sin(now * 2.1)),
        glow: act === "closed" ? smooth((u - 0.2) / 0.8) * 0.75 : act === "hush" ? clamp(0.7 + 0.2 * smooth(hush / HUSH) + 0.3 * beat(hush)) : mix(1, 0.62, smooth(since / 2)),
      };
      if (act === "open") Object.assign(pose, { bow: 0.001, lidY: 0.1 + 7 * since, lidX: 0.75 * since, lidTilt: -3.4 * since, lidTurn: -5.5 * since, lidOff: calm || since > 0.75 });
    };

    /** Le satin suit le doigt, le tambour suit l'attente. */
    const listen = (dt: number, now: number) => {
      if (act === "closed") {
        const speed = (u - heardU) / Math.max(dt, 0.008);
        if (!satin && u > 0.002) satin = play((k, at) => k.ribbon(at));
        if (satin) play((_, at) => satin?.move(at, speed, u));
      } else if (act === "hush") {
        drum ??= play((k, at) => k.roll(at));
        if (drum) play((_, at) => drum?.swell(at, clamp((now - snapAt) / HUSH)));
      }
      heardU = u;
    };

    const tick = (ms: number) => {
      raf = 0;
      const now = ms / 1000;
      if (giftRenderer()?.ready(paper) === false) return; // onPaper relancera
      if (born < 0) born = "moved" in document.documentElement.dataset ? now - 3 : now;
      const full = clamp((ms - (last || ms)) / 1000, 0, 0.05);
      last = ms;
      const n = full > 0.02 ? 3 : 2;
      for (let i = 0; i < n; i++) step(full / n, now);
      compose(now);
      listen(full, now);
      const knot = swing(Math.max(full, 0.001), now);
      if (act === "hush") {
        const h = now - snapAt;
        if (thumps < 2 && h > [0.22, 0.58][thumps]) { thumps++; buzz(35); play((k, at) => k.heart(at)); }
        if (allowed && h > (calm ? 0 : HUSH)) { boom(now); compose(now); }
      }
      if (act === "open" && !calm && now - boomAt < 14 && Math.random() < full * 7) { const m = mouth(); papers.ember(m.x + (Math.random() - 0.5) * st.size * 0.6, m.y); }
      render(now, knot);
      papers.frame(full, W, H);
      if (visible && (!calm || act !== "open" || now - boomAt < 0.5)) raf = requestAnimationFrame(tick);
    };
    const wake = () => { if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

    scene.current = {
      auto: () => { if (act === "closed" && !autoFrom) { drag = null; autoFrom = performance.now() / 1000; wake(); } },
      reset, mouth: () => { const [m, r] = [mouth(), root.getBoundingClientRect()]; return { x: m.x + r.left, y: m.y + r.top }; },
      sing: (ms) => { if (act === "open") play((k, at) => k.reveal(at, at + ms / 1000)); },
      settle: (place) => { openAt = place; wake(); },
      cheer: (x, y, width) => {
        if (calm || act !== "open") return;
        for (const side of [-1, 1]) papers.burst(x + side * width * 0.5, y, { count: 16, speed: 620, angle: -Math.PI / 2 + side * 0.5, spread: 0.5, size: 0.8 });
        buzz([18, 30, 18]);
      },
      down: (e) => {
        if (act !== "closed" || autoFrom || drag || last / 1000 - born < 1) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const tip = rope[LINKS] ?? { x: closedAt.x, y: closedAt.y };
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, at: e.timeStamp, tipX: tip.x, tipY: tip.y };
        wake();
      },
      move: (e) => { if (drag?.id === e.pointerId) { drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y; } },
      up: (e) => {
        if (drag?.id !== e.pointerId) return;
        const tap = Math.hypot(drag.dx, drag.dy) < 8;
        drag = null;
        if (act !== "closed") return;
        // Un simple toucher, ou un ruban presque défait : le reste vient tout seul.
        if (tap) autoFrom = performance.now() / 1000;
        else if (u > 0.6) autoFrom = performance.now() / 1000 - 1.25 * 0.75;
      },
    };
    measure();
    giftRenderer()?.onPaper.add(wake);
    if (giftRenderer()?.ready(paper) !== false) tick(performance.now());
    const ro = new ResizeObserver(() => { measure(); wake(); });
    ro.observe(root);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); else { satin = silence(satin); drum = silence(drum); } });
    io.observe(root);
    return () => { silence(satin); silence(drum); leaveStage(); ro.disconnect(); io.disconnect(); cancelAnimationFrame(raf); giftRenderer()?.onPaper.delete(wake); scene.current = null; };
  }, []);

  const pull = {
    onPointerDown: (e: PointerEvent) => scene.current?.down(e),
    onPointerMove: (e: PointerEvent) => scene.current?.move(e),
    onPointerUp: (e: PointerEvent) => scene.current?.up(e),
    onPointerCancel: (e: PointerEvent) => scene.current?.up(e),
  };
  return { stage, shaker, gift, storm, dark, rays, shadow, flat, tag, copy, scene, pull };
}
