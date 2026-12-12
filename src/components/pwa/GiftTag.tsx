import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * Étiquette cadeau en papier (coins supérieurs coupés + œillet), utilisée comme
 * motif signature : landing, révélation du tirage, étapes.
 */
const TAG_CLIP = "polygon(22% 0, 78% 0, 100% 16%, 100% 100%, 0 100%, 0 16%)";
const TAG_TONES = {
  pink: { paper: "bg-gradient-to-br from-[#fff1f2] via-[#f7d8dc] to-[#e9b7c1]", ink: "text-santa-dark" },
  cream: { paper: "bg-gradient-to-br from-[#fffaf3] via-[#f8eee3] to-[#ead9c8]", ink: "text-santa-dark" },
  red: { paper: "bg-gradient-to-br from-[#d42c3e] via-[#b3121f] to-[#7a0a14]", ink: "text-white" },
  green: { paper: "bg-gradient-to-br from-[#2f8751] via-[#1d6b3c] to-[#0b3a1f]", ink: "text-white" },
};

export function TagPaper({
  className,
  children,
  tone = "pink",
}: {
  className?: string;
  children?: React.ReactNode;
  tone?: "pink" | "cream" | "red" | "green";
}) {
  return (
    <div className={cn("relative h-full w-full [filter:drop-shadow(0_24px_30px_rgba(40,0,6,0.4))]", className)}>
      <div className="absolute inset-0 bg-[#d9a441]" style={{ clipPath: TAG_CLIP }} />
      <div className={cn("absolute inset-[2px]", TAG_TONES[tone].paper)} style={{ clipPath: TAG_CLIP }}>
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.15] mix-blend-multiply"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='p'><feTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='3'/><feColorMatrix values='0 0 0 0 0.45 0 0 0 0 0.1 0 0 0 0 0.12 0 0 0 0.5 0'/></filter><rect width='100%' height='100%' filter='url(%23p)'/></svg>\")",
          }}
        />
      </div>
      <span aria-hidden className="absolute left-1/2 top-[5.5%] z-10 h-9 w-9 -translate-x-1/2 rounded-full border-[5px] border-[#d9a441] bg-[#7a0a14] shadow-[inset_0_2px_4px_rgba(0,0,0,0.5),0_2px_4px_rgba(80,30,10,0.2)]" />
      <span aria-hidden className="absolute left-1/2 top-[calc(5.5%+14px)] z-10 h-5 w-5 -translate-x-1/2 rounded-full bg-[#240609] shadow-[inset_0_2px_3px_rgba(0,0,0,0.8)]" />
      <div className={cn("relative flex h-full w-full flex-col items-center px-5 pb-7 pt-[23%] text-center", TAG_TONES[tone].ink)}>{children}</div>
    </div>
  );
}

/** Ficelle dorée qui descend jusqu'à l'œillet (hors de l'élément qui se retourne). */
export function TagString({ height = 120, className }: { height?: number; className?: string }) {
  return (
    <svg aria-hidden width="24" height={height} viewBox={`0 0 24 ${height}`} className={className}>
      <motion.path
        d={`M12 0 C 6 ${height * 0.35}, 18 ${height * 0.65}, 12 ${height}`}
        stroke="#d9a441"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      />
    </svg>
  );
}

/** Sceau de cire (dessin SVG). */
export function WaxSeal({ size = 64, label = "25" }: { size?: number; label?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <radialGradient id="wax" cx="38%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#e0384a" />
          <stop offset="55%" stopColor="#a30f1c" />
          <stop offset="100%" stopColor="#5c0610" />
        </radialGradient>
      </defs>
      <path
        d="M32 3c5 0 7 4 11 5s9-1 11 3 0 8 2 11 5 6 4 10-5 6-6 10 1 9-3 11-8 0-11 2-6 6-10 6-7-4-11-5-9 1-11-3 0-8-2-11-5-6-4-10 5-6 6-10-1-9 3-11 8 0 11-2 6-6 9-6z"
        fill="url(#wax)"
      />
      <circle cx="32" cy="32" r="17" fill="none" stroke="#ff8a95" strokeOpacity="0.45" strokeWidth="1.5" />
      <text x="32" y="38.5" textAnchor="middle" fontFamily="var(--font-display), serif" fontSize="18" fill="#ffd0d5" fillOpacity="0.9">
        {label}
      </text>
    </svg>
  );
}
