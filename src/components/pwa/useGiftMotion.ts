import { useEffect, useRef, type PointerEvent } from "react";
import { giftRenderer, type GiftPose, type GiftView } from "@/lib/secret-santa/giftRenderer";
import type { GiftPaper } from "@/lib/secret-santa/papers";

export type GiftMove = "spin" | "sway";
const RAD = Math.PI / 180;
const TILT = 20;
const CLOSED: GiftView = { x: 0.98, top: 1.2, bottom: 0.78 };
const OPENED: GiftView = { x: 1.3, top: 2.35, bottom: 0.78 };
const INTRO = 2.2;

interface Options { paper: GiftPaper; size: number; angle: number; move: GiftMove; open?: boolean; shake?: boolean; turnable?: boolean; landed?: boolean }

/** Arrivée : la boîte tombe et s'écrase un peu, le couvercle se pose, le nœud se gonfle. */
export function giftIntro(t: number) {
  const fall = Math.min(1, t / 0.4);
  const hit = Math.max(0, t - 0.4);
  const cap = Math.min(1, Math.max(0, (t - 0.42) / 0.42));
  const capHit = Math.max(0, t - 0.84);
  const pop = Math.max(0, t - 0.86);
  return {
    y: 0.75 * (1 - fall * fall),
    squash: hit ? 0.15 * Math.exp(-7 * hit) * Math.cos(19 * hit) + (capHit ? 0.07 * Math.exp(-8 * capHit) * Math.cos(20 * capHit) : 0) : 0,
    lidY: 0.62 * (1 - cap * cap) + (capHit ? 0.09 * Math.exp(-7 * capHit) * Math.abs(Math.sin(15 * capHit)) : 0),
    lidTilt: 0.3 * (1 - cap) + (capHit ? 0.06 * Math.exp(-6 * capHit) * Math.sin(17 * capHit) : 0),
    bow: pop ? 1 - Math.exp(-6 * pop) * Math.cos(14 * pop) : 0.001,
    twist: pop ? -2.4 * Math.exp(-5 * pop) : -2.4,
  };
}

/**
 * Mouvement du paquet : rotation avec inertie, balancement, ouverture, nœud souple.
 * Une boucle par paquet, arrêtée dès qu'il sort de l'écran.
 */
export function useGiftMotion(options: Options) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const opts = useRef(options);
  const wake = useRef<() => void>(() => {});
  const s = useRef({ ry: options.angle, v: 0, y: 0, vy: 0, lid: options.open ? 1 : 0, vlid: 0, twist: 0, vtwist: 0, flex: 0, vflex: 0, drag: null as null | { id: number; x: number; at: number } });
  const { paper, size, angle, move, open, shake, turnable, landed } = options;

  useEffect(() => {
    // Changer de papier fait sauter et tournoyer le paquet.
    if (opts.current.paper.id !== paper.id) { s.current.v += 640; s.current.vy = 2.3; }
    opts.current = { paper, size, angle, move, open, shake };
    wake.current();
  }, [paper, size, angle, move, open, shake]);

  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const phase = Math.random() * 6;
    let raf = 0;
    let last = 0;
    let born = 0;
    let visible = false;
    let view: GiftView | null = null;
    let drawnSize = 0;
    const placed = () => landed || "moved" in document.documentElement.dataset;
    // L'angle suit l'horloge : si l'écran de chargement est remonté, le paquet continue de tourner sans saut.
    if (landed && opts.current.move === "spin") { s.current.ry = (performance.now() / 1000 * 30) % 360; s.current.v = 30; }

    const render = (pose: GiftPose) => {
      const gift = giftRenderer();
      if (!gift) { el.dataset.flat = ""; return; }
      el.dataset.in = "";
      const W = opts.current.size;
      const next = opts.current.open || s.current.lid > 0.01 ? OPENED : CLOSED;
      if (next !== view || W !== drawnSize) {
        view = next;
        drawnSize = W;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const [w, h] = [view.x * 2 * W, (view.top + view.bottom) * W];
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
        // Le centre du paquet est un peu sous le milieu de son cadre.
        Object.assign(cv.style, { width: `${w}px`, height: `${h}px`, left: `${W * 0.78 - w / 2}px`, top: `${W * (0.87 + 0.15 - view.top)}px` });
      }
      gift.draw(cv, opts.current.paper, pose, view);
      if (shadow.current) {
        const up = Math.max(0, pose.y);
        shadow.current.style.transform = `scale(${(1 - Math.min(0.5, up * 0.8) + pose.squash * 0.5).toFixed(3)})`;
        shadow.current.style.opacity = Math.max(0.12, 1 - up * 2).toFixed(3);
      }
    };

    const tick = (now: number) => {
      raf = 0;
      const st = s.current;
      const p = opts.current;
      if (giftRenderer()?.ready(p.paper) === false) return; // onPaper relancera
      if (still.matches) {
        if (!st.drag) st.ry = p.angle;
        st.lid = p.open ? 1 : 0;
        render({ ry: st.ry * RAD, rx: TILT * RAD, y: 0, squash: 0, lid: st.lid, lidY: 0, lidTilt: 0, bow: 1, twist: 0, flex: 0 });
        return;
      }
      // L'arrivée animée ne se joue que sur la première page ; ensuite le paquet est déjà posé.
      if (!born) born = placed() ? now - INTRO * 1000 : now;
      // Deux petits pas par image : les ressorts restent stables si le téléphone rame.
      const dt = Math.min(0.04, (now - (last || now)) / 1000) / 2;
      last = now;
      const t = now / 1000 + phase;
      const v0 = st.v;
      for (let step = 0; step < 2; step++) {
        if (!st.drag) {
          if (p.move === "spin" && !p.open) st.v += (30 - st.v) * (1 - Math.exp(-dt * 1.5));
          else {
            const goal = p.angle + (p.open ? 0 : 15 * Math.sin(t * 0.9));
            const home = goal + 360 * Math.round((st.ry - goal) / 360);
            // Tant qu'il tournoie vite, on le laisse filer avant de le ramener.
            const free = Math.abs(st.v) > 220;
            st.v += (free ? -st.v * 1.6 : (home - st.ry) * 26 - st.v * 6.5) * dt;
          }
          st.ry += st.v * dt;
        }
        const rest = p.open ? 0 : 0.02 * (1 + Math.sin(t * 1.5));
        st.vy += ((rest - st.y) * 90 - st.vy * 9) * dt;
        st.y = Math.max(-0.03, st.y + st.vy * dt);
        st.vlid += (((p.open ? 1 : 0) - st.lid) * (p.open ? 70 : 110) - st.vlid * (p.open ? 10 : 17)) * dt;
        st.lid = Math.max(0, st.lid + st.vlid * dt);
        // Le nœud suit avec un temps de retard, comme du tissu.
        const pull = Math.max(-1, Math.min(1, ((st.v - v0) / Math.max(dt * 2, 0.004)) * RAD * 0.02));
        st.vtwist += ((-st.v * RAD * 0.05 - pull - st.twist) * 160 - st.vtwist * 7) * dt;
        st.twist += st.vtwist * dt;
        st.vflex += ((-st.vy * 0.35 - st.vlid * 0.09 - Math.min(0.12, Math.abs(st.v) * 0.00018) - st.flex) * 220 - st.vflex * 7) * dt;
        st.flex += st.vflex * dt;
      }
      const age = (now - born) / 1000;
      const a = age < INTRO && !p.open ? giftIntro(age) : { y: 0, squash: 0, lidY: 0, lidTilt: 0, bow: 1, twist: 0 };
      const rattle = p.shake ? Math.abs(Math.sin(now / 45)) : 0;
      render({
        ry: st.ry * RAD, rx: (TILT + (p.open ? 0 : 3 * Math.sin(t * 0.7))) * RAD,
        y: st.y + a.y, squash: a.squash, lid: st.lid, lidY: a.lidY + rattle * 0.07, lidTilt: a.lidTilt + (p.shake ? 0.07 * Math.sin(now / 38) : 0),
        bow: a.bow, twist: Math.max(-0.7, Math.min(0.7, st.twist)) + a.twist,
        flex: Math.max(-0.45, Math.min(0.45, st.flex)) + 0.035 * Math.sin(t * 2.1) + (p.shake ? 0.2 * Math.sin(now / 33) : 0),
      });
      if (visible) raf = requestAnimationFrame(tick);
    };
    const start = () => { if (visible && !raf) { last = 0; raf = requestAnimationFrame(tick); } };
    wake.current = start;
    giftRenderer()?.onPaper.add(start);
    // Première image tout de suite, avant même que la page soit montrée.
    if (placed() && el.getClientRects().length) tick(performance.now());
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }, { threshold: 0.2 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); giftRenderer()?.onPaper.delete(start); wake.current = () => {}; };
  }, [landed]);

  const handlers = turnable ? {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      s.current.drag = { id: e.pointerId, x: e.clientX, at: e.timeStamp };
      s.current.v = 0;
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const st = s.current;
      if (!st.drag || st.drag.id !== e.pointerId) return;
      const turn = (e.clientX - st.drag.x) * 0.55;
      const dt = Math.max(0.008, (e.timeStamp - st.drag.at) / 1000);
      st.ry += turn;
      st.v = st.v * 0.6 + Math.max(-900, Math.min(900, turn / dt)) * 0.4;
      st.drag = { id: e.pointerId, x: e.clientX, at: e.timeStamp };
      wake.current();
    },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      const st = s.current;
      if (st.drag && e.timeStamp - st.drag.at > 90) st.v = 0;
      st.drag = null;
    },
    onPointerCancel: () => { s.current.drag = null; },
  } : {};

  return { root, canvas, shadow, handlers };
}
