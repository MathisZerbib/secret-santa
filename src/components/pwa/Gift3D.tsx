import type { CSSProperties, ReactNode } from "react";
import type { GiftPaper } from "@/lib/secret-santa/papers";
import { cn } from "@/lib/utils";
import { useGiftMotion, type GiftMove } from "./useGiftMotion";

interface Props {
  paper: GiftPaper;
  /** Largeur du paquet en pixels. */
  size: number;
  open?: boolean;
  shake?: boolean;
  /** Fait tourner le paquet au glissement du doigt ou de la souris. */
  turnable?: boolean;
  /** « spin » tourne sur lui-même, « sway » se balance autour de son angle. */
  move?: GiftMove;
  angle?: number;
  /** Déjà posé et fermé : pas d'arrivée animée (chargement). */
  landed?: boolean;
  /** Paquet principal de la page : il glisse vers sa place sur la page suivante. */
  hero?: boolean;
  /** Ce qui sort du paquet une fois ouvert. */
  children?: ReactNode;
  className?: string;
}

/** Paquet cadeau en volume, avec son nœud : papier au choix, mouvement dans useGiftMotion. */
export function Gift3D({ paper, size: W, open, shake, turnable, move = "sway", angle = -34, hero, landed, children, className }: Props) {
  const { root, canvas, shadow, handlers } = useGiftMotion({ paper, size: W, angle, move, open, shake, turnable, landed });
  return (
    <div ref={root} {...handlers}
      className={cn("gift", shake && "gift--shake", turnable && "cursor-grab touch-pan-y active:cursor-grabbing", className)}
      style={{ width: W * 1.56, height: W * 1.74, viewTransitionName: hero ? "paquet" : undefined }}
    >
      <div ref={shadow} aria-hidden className="gift__shadow" style={{ position: "absolute", left: "8%", right: "8%", bottom: "4%", height: "20%", borderRadius: "50%", background: "radial-gradient(closest-side,rgba(61,5,17,.42),rgba(61,5,17,0))" }} />
      <canvas ref={canvas} aria-hidden width={1} height={1} className="gift__canvas" />
      {/* Appareil sans WebGL : l'image du paquet, sans mouvement. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/noel/cadeau.webp" alt="" loading="lazy" className="gift__flat" />
      {children && (
        <div className="gift__out" aria-hidden={!open} style={{ width: W * 1.02, transform: open ? `translate(-50%,-50%) translateY(${-W * 0.68}px)` : `translate(-50%,-50%) translateY(${-W * 0.1}px) scale(.2)`, opacity: open ? 1 : 0, visibility: open ? "visible" : "hidden" }}>{children}</div>
      )}
    </div>
  );
}

/** Pluie de chutes de papier aux couleurs du groupe. */
export function Scraps({ paper, count = 46 }: { paper: GiftPaper; count?: number }) {
  const colors = [paper.accent, "#cf1129", "#fff7ea", "#f5b83d", "#ffc4cf", "#0f5a3c"];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + (i % 3);
        const d = 18 + ((i * 29) % 34);
        return (
          <span
            key={i}
            className="scrap"
            style={{
              width: 8 + ((i * 7) % 12), height: 12 + ((i * 11) % 16), backgroundColor: colors[i % colors.length],
              ...(i % 4 === 0 ? { backgroundImage: paper.image, backgroundSize: "26px auto", width: 26, height: 20 } : {}),
              "--x": `${(Math.cos(a) * d).toFixed(1)}vmax`, "--y": `${(Math.sin(a) * d * 0.6 - 16).toFixed(1)}vmax`,
              "--r": `${((i * 137) % 900) - 450}deg`, "--t": `${2.2 + (i % 5) * 0.35}s`, "--w": `${(i % 6) * 0.03}s`,
            } as CSSProperties}
          />
        );
      })}
    </div>
  );
}

/** Pastille montrant un papier (choix du papier, bandeaux). */
export function paperStyle(paper: GiftPaper, px = 34): CSSProperties {
  return { backgroundColor: paper.base, backgroundImage: paper.image, backgroundSize: `${px}px auto` };
}
