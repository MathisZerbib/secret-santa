import { motion } from "framer-motion";

/** Petites lumières animées pour les scènes de fête. */
export function Sparkles({ count = 6 }: { count?: number }) {
  const spots = Array.from({ length: count }, (_, i) => ({
    left: `${(i * 37) % 95}%`,
    top: `${(i * 53) % 85}%`,
    duration: 2 + (i % 3),
    size: 8 + ((i * 7) % 10),
  }));

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {spots.map((spot, i) => (
        <motion.span
          key={i}
          className="absolute text-white"
          style={{ left: spot.left, top: spot.top, fontSize: spot.size }}
          animate={{ opacity: [0.2, 0.9, 0.2], scale: [0.8, 1.1, 0.8] }}
          transition={{ repeat: Infinity, duration: spot.duration, delay: i * 0.3 }}
        >
          ✦
        </motion.span>
      ))}
    </div>
  );
}

/** Illustrations utilisées dans les catégories de cadeau. */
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
