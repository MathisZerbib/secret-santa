import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * Étiquette cadeau en papier (coins supérieurs coupés + œillet), utilisée comme
 * motif signature : landing, révélation du tirage, étapes.
 */
const TAG_CLIP = "polygon(22% 0, 78% 0, 100% 16%, 100% 100%, 0 100%, 0 16%)";

export function TagPaper({
  className,
  children,
  tone = "pink",
}: {
  className?: string;
  children?: React.ReactNode;
  tone?: "pink" | "cream" | "red" | "green";
}) {
  const bg = {
    pink: "bg-[#f7c5cf] text-santa-dark",
    cream: "bg-[#fbeee6] text-santa-dark",
    red: "bg-[#c4162a] text-[#fde3e8]",
    green: "bg-[#1d6b3c] text-[#e4f5e9]",
  }[tone];
  return (
    <div className={cn("h-full w-full [filter:drop-shadow(0_18px_22px_rgba(60,0,8,0.35))]", className)}>
      <div className={cn("relative flex h-full w-full flex-col items-center", bg)} style={{ clipPath: TAG_CLIP }}>
        {/* grain papier */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.22] mix-blend-multiply"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='p'><feTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='3'/><feColorMatrix values='0 0 0 0 0.45 0 0 0 0 0.1 0 0 0 0 0.12 0 0 0 0.5 0'/></filter><rect width='100%' height='100%' filter='url(%23p)'/></svg>\")",
          }}
        />
        {/* œillet */}
        <span aria-hidden className="relative mt-[7%] h-4 w-4 rounded-full bg-[#7a0a14]/80 ring-[3px] ring-[#d9a441] shadow-[inset_0_2px_3px_rgba(0,0,0,0.5)]" />
        <div className="relative flex w-full flex-1 flex-col items-center justify-center px-5 text-center">{children}</div>
      </div>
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
