import type { CSSProperties } from "react";
import { motion, type MotionProps } from "framer-motion";
import { papersOf } from "@/lib/secret-santa/papers";
import { Gift3D } from "./Gift3D";
import { useMood } from "./mood";
import { useSeen } from "./motion";

/**
 * Objets de Noël en velours (rendus 3D fournis par Mathis, public/noel/*.webp).
 * Les fichiers sont gardés à leur résolution native : pour rester nets sur écran
 * Retina, ne pas les afficher plus larges que la moitié de leur largeur source.
 */
export const VELVET = {
  boule: [337, 417],
  "pain-epices": [372, 464],
  sapin: [308, 481],
  cadeau: [405, 419],
  tasse: [423, 398],
  botte: [319, 552],
  "galet-flocon": [287, 306],
  moufle: [336, 432],
  noeud: [366, 365],
  "bonhomme-neige": [363, 497],
  clochettes: [344, 297],
  houx: [370, 277],
  poinsettia: [435, 392],
  "sucre-orge": [267, 529],
  couronne: [454, 462],
  enveloppe: [441, 515],
} as const;

export type VelvetName = keyof typeof VELVET;

export function Velvet({
  name,
  width,
  className = "",
  priority,
  alt = "",
  shadow = true,
  ...motionProps
}: { name: VelvetName; width?: number; className?: string; priority?: boolean; alt?: string; shadow?: boolean } & MotionProps) {
  const [w, h] = VELVET[name];
  return (
    <motion.img
      src={`/noel/${name}.webp`}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      width={w}
      height={h}
      draggable={false}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      {...({ fetchpriority: priority ? "high" : "auto" } as any)}
      className={`pointer-events-none select-none ${className}`}
      style={{
        ...(width ? { width } : {}),
        height: "auto",
        filter: shadow ? "drop-shadow(0 18px 22px rgba(40,0,6,0.28)) drop-shadow(0 4px 6px rgba(40,0,6,0.18))" : undefined,
      }}
      {...motionProps}
    />
  );
}

/** Hors Noël, les objets de Noël laissent la place à un paquet, toujours le même pour un objet donné. */
function usePartyPaper(name: VelvetName) {
  const papers = papersOf("fete");
  return useMood() === "fete" ? papers[Object.keys(VELVET).indexOf(name) % papers.length] : null;
}

/** Objet en velours vivant : il saute en place à son arrivée, puis pivote. `hang` le suspend. */
export function Toy({ name, width, delay = 0, hang, className = "" }: { name: VelvetName; width: number; delay?: number; hang?: boolean; className?: string }) {
  const [ref, seen] = useSeen<HTMLSpanElement>(0.3);
  const paper = usePartyPaper(name);
  return (
    <span ref={ref} data-seen={seen || undefined} className={`toy ${hang ? "toy--hang" : ""} ${className}`} style={{ "--i": delay } as CSSProperties}>
      {paper ? <Gift3D landed paper={paper} size={width * 0.72} /> : <Velvet name={name} width={width} />}
    </span>
  );
}
