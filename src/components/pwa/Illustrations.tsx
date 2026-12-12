import { motion, type MotionProps } from "framer-motion";
import { useId } from "react";

/**
 * Illustrations « soft 3D velours » en SVG (aucune image externe) :
 * dégradés radiaux pour le volume + filtre de bruit pour la texture tissu.
 * Pour remplacer par des rendus 3D, garder les mêmes noms de composants.
 */

function Defs({ id, base, light, dark }: { id: string; base: string; light: string; dark: string }) {
  return (
    <defs>
      <radialGradient id={`${id}-v`} cx="35%" cy="30%" r="75%">
        <stop offset="0%" stopColor={light} />
        <stop offset="45%" stopColor={base} />
        <stop offset="100%" stopColor={dark} />
      </radialGradient>
      <filter id={`${id}-fuzz`} x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="3" result="n" />
        <feColorMatrix in="n" type="saturate" values="0" result="g" />
        <feComponentTransfer in="g" result="g2"><feFuncA type="linear" slope="0.35" /></feComponentTransfer>
        <feComposite in="g2" in2="SourceGraphic" operator="in" result="tex" />
        <feBlend in="SourceGraphic" in2="tex" mode="soft-light" />
      </filter>
      <radialGradient id={`${id}-shadow`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#3a0007" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#3a0007" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

const PALETTES = {
  red: { base: "#b3121f", light: "#ff6b6b", dark: "#5c0610" },
  green: { base: "#1d6b3c", light: "#6fcf8f", dark: "#0b3a1f" },
  pink: { base: "#f08fa4", light: "#ffd6de", dark: "#b64d66" },
  silver: { base: "#c9c9cf", light: "#ffffff", dark: "#77777f" },
  gold: { base: "#d9a441", light: "#ffe3a1", dark: "#8a5a12" },
};
type Tone = keyof typeof PALETTES;

/** Boule de Noël en velours avec attache dorée. */
export function Bauble({ tone = "red", size = 120, className, ...motionProps }: { tone?: Tone; size?: number; className?: string } & MotionProps) {
  const id = useId().replace(/:/g, "");
  const p = PALETTES[tone];
  return (
    <motion.svg width={size} height={size * 1.15} viewBox="0 0 100 115" aria-hidden className={className} {...motionProps}>
      <Defs id={id} {...p} />
      <ellipse cx="50" cy="110" rx="30" ry="4" fill={`url(#${id}-shadow)`} />
      <rect x="40" y="6" width="20" height="14" rx="4" fill="#d9a441" />
      <rect x="40" y="6" width="20" height="5" rx="2.5" fill="#ffe3a1" opacity="0.8" />
      <path d="M44 6 Q50 -4 56 6" stroke="#b8862f" strokeWidth="3" fill="none" />
      <circle cx="50" cy="62" r="44" fill={`url(#${id}-v)`} filter={`url(#${id}-fuzz)`} />
      <ellipse cx="34" cy="42" rx="12" ry="7" fill="#fff" opacity="0.22" transform="rotate(-30 34 42)" />
    </motion.svg>
  );
}

/** Cadeau velours avec ruban ; `open` soulève le couvercle. */
export function GiftBox({
  tone = "red",
  ribbon = "#f6efe7",
  size = 160,
  open = false,
}: { tone?: Tone; ribbon?: string; size?: number; open?: boolean }) {
  const id = useId().replace(/:/g, "");
  const p = PALETTES[tone];
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden style={{ overflow: "visible" }}>
      <Defs id={id} {...p} />
      <ellipse cx="60" cy="114" rx="44" ry="5" fill={`url(#${id}-shadow)`} />
      {/* boîte */}
      <rect x="18" y="52" width="84" height="60" rx="12" fill={`url(#${id}-v)`} filter={`url(#${id}-fuzz)`} />
      <rect x="53" y="52" width="14" height="60" fill={ribbon} opacity="0.95" />
      {/* couvercle + nœud */}
      <motion.g
        animate={open ? { y: -46, rotate: -14, opacity: 0 } : { y: 0, rotate: 0, opacity: 1 }}
        transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
        style={{ originX: "60px", originY: "50px" }}
      >
        <rect x="12" y="38" width="96" height="20" rx="9" fill={`url(#${id}-v)`} filter={`url(#${id}-fuzz)`} />
        <rect x="53" y="38" width="14" height="20" fill={ribbon} />
        <path d="M60 38 C40 14 24 26 34 36 C40 42 52 40 60 38 Z" fill={ribbon} />
        <path d="M60 38 C80 14 96 26 86 36 C80 42 68 40 60 38 Z" fill={ribbon} />
        <circle cx="60" cy="37" r="6" fill={ribbon} />
        <path d="M40 30 C44 33 50 36 56 37" stroke="#00000014" strokeWidth="2" fill="none" />
      </motion.g>
    </svg>
  );
}

/** Ruban qui se dessine (pour les transitions et titres). */
export function Ribbon({ color = "#f4b6c2", width = 220 }: { color?: string; width?: number }) {
  return (
    <svg width={width} height={width * 0.18} viewBox="0 0 220 40" aria-hidden>
      <motion.path
        d="M4 30 C 40 2, 70 38, 110 20 S 180 4, 216 24"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.2, ease: "easeInOut" }}
      />
    </svg>
  );
}

/** Flocons / étoiles scintillantes en fond. */
export function Sparkles({ count = 6 }: { count?: number }) {
  const spots = Array.from({ length: count }, (_, i) => ({
    left: `${(i * 37) % 95}%`,
    top: `${(i * 53) % 85}%`,
    d: 2 + (i % 3),
    s: 8 + ((i * 7) % 10),
  }));
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {spots.map((p, i) => (
        <motion.span
          key={i}
          className="absolute text-white"
          style={{ left: p.left, top: p.top, fontSize: p.s }}
          animate={{ opacity: [0.2, 0.9, 0.2], scale: [0.8, 1.1, 0.8] }}
          transition={{ repeat: Infinity, duration: p.d, delay: i * 0.3 }}
        >
          ✦
        </motion.span>
      ))}
    </div>
  );
}

/** Illustration par catégorie de cadeau (tuiles de la grille). */
export const CATEGORY_ART: Record<string, { emoji: string; tone: string }> = {
  FASHION: { emoji: "🧤", tone: "from-rose-100 to-rose-200" },
  BEAUTY: { emoji: "🎀", tone: "from-pink-100 to-pink-200" },
  HOME: { emoji: "🕯️", tone: "from-amber-50 to-amber-100" },
  CULTURE: { emoji: "📚", tone: "from-emerald-50 to-emerald-100" },
  FOOD: { emoji: "🍪", tone: "from-orange-50 to-orange-100" },
  TECH: { emoji: "🎧", tone: "from-stone-100 to-stone-200" },
  EXPERIENCE: { emoji: "🎟️", tone: "from-red-50 to-red-100" },
  OTHER: { emoji: "🎁", tone: "from-rose-50 to-rose-100" },
};
