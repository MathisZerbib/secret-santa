import { useEffect, useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import type { GiftPaper } from "@/lib/secret-santa/papers";
import { cn } from "@/lib/utils";

interface Props {
  paper: GiftPaper;
  /** Largeur du paquet en pixels. */
  size: number;
  open?: boolean;
  shake?: boolean;
  /** Fait tourner le paquet au glissement du doigt ou de la souris. */
  turnable?: boolean;
  angle?: number;
  /** Ce qui sort du paquet une fois ouvert. */
  children?: ReactNode;
  className?: string;
}

/** Paquet cadeau en volume, dessiné en CSS : net à toutes les tailles, papier au choix. */
export function Gift3D({ paper, size: W, open, shake, turnable, angle = -34, children, className }: Props) {
  const scene = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; from: number } | null>(null);
  const ry = useRef(angle);

  useEffect(() => {
    ry.current = angle;
    scene.current?.style.setProperty("--ry", `${angle}deg`);
  }, [angle]);

  const down = (e: PointerEvent) => { if (turnable) drag.current = { x: e.clientX, from: ry.current }; };
  const move = (e: PointerEvent) => {
    if (!drag.current) return;
    ry.current = drag.current.from + (e.clientX - drag.current.x) * 0.5;
    scene.current?.style.setProperty("--ry", `${ry.current}deg`);
  };
  const up = () => { drag.current = null; };

  const H = W * 0.74;
  const L = W * 1.07;
  const LH = W * 0.2;
  const R = W * 0.17;
  const wrap: CSSProperties = { backgroundColor: paper.base, backgroundImage: paper.image, backgroundSize: `${W * paper.scale}px auto`, backgroundPosition: "center" };
  const ribbon = "linear-gradient(90deg,#7d0917,#b81529 30%,#c91b30 50%,#a81124 75%,#74081a)";

  const face = (w: number, h: number, transform: string, shade: number, bands: "v" | "x", key: string) => (
    <div key={key} className="gift__face" style={{ ...wrap, width: w, height: h, margin: `${-h / 2}px 0 0 ${-w / 2}px`, transform }}>
      <span className="gift__shade" style={{ left: "50%", right: "auto", width: R, marginLeft: -R / 2, background: ribbon }} />
      {bands === "x" && <span className="gift__shade" style={{ top: "50%", bottom: "auto", height: R, marginTop: -R / 2, background: ribbon.replace("90deg", "180deg") }} />}
      <span className="gift__shade" style={{ background: shade < 0 ? `linear-gradient(150deg,rgba(255,255,255,${-shade}),rgba(255,255,255,0) 70%)` : `linear-gradient(180deg,rgba(61,5,17,${shade * 0.6}),rgba(61,5,17,${shade}))` }} />
    </div>
  );
  const inner = (w: number, h: number, transform: string, bg: string, key: string) => (
    <div key={key} className="gift__face" style={{ width: w, height: h, margin: `${-h / 2}px 0 0 ${-w / 2}px`, transform, background: bg, backfaceVisibility: "hidden" }} />
  );
  const sides = (w: number, h: number) => [
    face(w, h, `translateZ(${w / 2}px)`, 0.05, "v", "f"),
    face(w, h, `rotateY(90deg) translateZ(${w / 2}px)`, 0.36, "v", "r"),
    face(w, h, `rotateY(180deg) translateZ(${w / 2}px)`, 0.25, "v", "b"),
    face(w, h, `rotateY(-90deg) translateZ(${w / 2}px)`, 0.2, "v", "l"),
  ];
  // Le nœud et la surprise restent toujours face à nous.
  const billboard = "rotateY(calc(var(--ry) * -1)) rotateX(calc(var(--rx) * -1))";
  const bow = W * 0.78;

  return (
    <div
      className={cn("gift", shake && "gift--shake", turnable && "cursor-grab touch-pan-y active:cursor-grabbing", className)}
      style={{ width: W * 1.56, height: W * 1.74 }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} onPointerCancel={up}
    >
      <div aria-hidden style={{ position: "absolute", left: "8%", right: "8%", bottom: "4%", height: "20%", borderRadius: "50%", background: "radial-gradient(closest-side,rgba(61,5,17,.42),rgba(61,5,17,0))" }} />
      <div style={{ position: "absolute", inset: 0, perspective: W * 5.5 }}>
        <div ref={scene} className="gift__scene" style={{ "--rx": "-20deg", "--ry": `${angle}deg`, marginTop: W * 0.15 } as CSSProperties}>
          <div className="gift__box">
            {sides(W, H)}
            {["", "rotateY(90deg) ", "rotateY(180deg) ", "rotateY(-90deg) "].map((r) => inner(W, H, `${r}translateZ(${W / 2 - 1}px) rotateY(180deg)`, "linear-gradient(180deg,#8c0a1b,#3d0511)", `i${r}`))}
            {inner(W, W, `translateY(${H / 2 - 1}px) rotateX(90deg)`, "#2b030b", "floor")}
            {children && (
              <div className="gift__out" style={{ position: "absolute", transform: open ? `translateY(${-W * 0.72}px)` : `translateY(${W * 0.05}px) scale(.5)` }}>
                <div className="gift__bill" style={{ transform: billboard }}>
                  <div style={{ position: "absolute", width: W * 1.02, transform: "translate(-50%,-50%)", visibility: open ? "visible" : "hidden" }}>{children}</div>
                </div>
              </div>
            )}
          </div>
          <div
            className="gift__lid"
            style={{ transform: open ? `translate3d(${W * 0.34}px,${-H / 2 - W * 1.02}px,${-W * 0.55}px) rotateZ(24deg) rotateX(-18deg)` : `translate3d(0,${-H / 2 + LH * 0.28}px,0)` }}
          >
            {sides(L, LH)}
            {face(L, L, `rotateX(90deg) translateZ(${LH / 2}px)`, -0.22, "x", "t")}
            {inner(L, L, `rotateX(-90deg) translateZ(${LH / 2 - 1}px)`, "#6d0716", "u")}
            <div className="gift__bill" style={{ transform: `translateY(${-LH / 2}px) ${billboard}` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/noel/noeud.webp" alt="" draggable={false} style={{ position: "absolute", width: bow, maxWidth: "none", left: -bow / 2, top: -bow * 0.62 }} />
            </div>
          </div>
        </div>
      </div>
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
