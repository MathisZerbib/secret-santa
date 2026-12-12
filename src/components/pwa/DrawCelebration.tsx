import { useReducedMotion } from "framer-motion";
import { motion } from "framer-motion";
import { Check, Gift, Sparkles } from "lucide-react";
import { Btn } from "@/components/pwa/ui";
import { Velvet } from "@/components/pwa/Velvet";

const SNOW = Array.from({ length: 22 }, (_, i) => ({
  left: `${(i * 43) % 100}%`,
  delay: (i * 0.29) % 4,
  duration: 5 + (i % 5),
  size: 2 + (i % 4),
  drift: ((i * 17) % 60) - 30,
}));

export function DrawCelebration({ eventName, participantCount, done, onContinue }: {
  eventName: string;
  participantCount: number;
  done: boolean;
  onContinue: () => void;
}) {
  const reduce = useReducedMotion();
  const animate = !reduce;

  return (
    <motion.div
      className="velvet grain fixed inset-0 z-[70] flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))] text-center text-white"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      role="dialog" aria-modal="true" aria-live="polite" aria-labelledby="draw-celebration-title"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {SNOW.map((flake, i) => (
          <motion.span
            key={i}
            className="absolute top-[-1rem] rounded-full bg-white/80"
            style={{ left: flake.left, width: flake.size, height: flake.size }}
            animate={animate ? { y: ["-5vh", "110vh"], x: [0, flake.drift], opacity: [0, 0.8, 0] } : { opacity: 0.45 }}
            transition={animate ? { duration: flake.duration, delay: flake.delay, repeat: Infinity, ease: "linear" } : undefined}
          />
        ))}
        <div className="absolute -left-24 top-[12%] h-72 w-72 rounded-full bg-santa-pink/20 blur-3xl" />
        <div className="absolute -right-24 bottom-[8%] h-80 w-80 rounded-full bg-santa-green/25 blur-3xl" />
      </div>

      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-white/65">Une nuit de Noël · {eventName}</p>
        <motion.div
          key={done ? "done" : "drawing"}
          initial={animate ? { opacity: 0, y: 18 } : false}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4"
        >
          <h1 id="draw-celebration-title" className="font-display text-[clamp(2.6rem,9vw,5.5rem)] leading-[0.9] tracking-tight">
            {done ? <>Les secrets<br /><span className="italic text-santa-pink">sont scellés.</span></> : <>La magie de Noël<br /><span className="italic text-santa-pink">opère…</span></>}
          </h1>
          <p className="mx-auto mt-4 max-w-[38ch] text-sm leading-relaxed text-white/75 sm:text-base">
            {done
              ? `Le tirage est prêt. ${participantCount} personnes ont reçu leur secret, chacun de leur côté.`
              : "Les noms se mélangent, les cadeaux trouvent leur chemin. Personne ne verra le secret d’un autre."}
          </p>
        </motion.div>

        <div className="relative my-7 flex h-[min(42vh,340px)] w-full max-w-[390px] items-center justify-center sm:my-8">
          <motion.svg aria-hidden viewBox="0 0 360 280" className="absolute inset-0 h-full w-full overflow-visible" animate={animate && !done ? { rotate: 360 } : undefined} transition={{ duration: 28, repeat: Infinity, ease: "linear" }}>
            <ellipse cx="180" cy="145" rx="142" ry="88" fill="none" stroke="rgba(255,227,161,0.42)" strokeWidth="1.5" strokeDasharray="4 9" />
            <ellipse cx="180" cy="145" rx="116" ry="68" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
          </motion.svg>
          {SNOW.slice(0, 6).map((token, i) => (
            <motion.span
              key={`token-${i}`}
              aria-hidden
              className="absolute flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-santa-gold backdrop-blur"
              style={{ left: `${14 + (i % 3) * 32}%`, top: i < 3 ? "12%" : "74%" }}
              animate={animate && !done ? { y: [0, i % 2 ? -14 : 14, 0], rotate: [0, i % 2 ? 18 : -18, 0], scale: [1, 1.12, 1] } : { scale: done ? 0 : 1 }}
              transition={{ duration: 2.2 + i * 0.2, repeat: Infinity, ease: "easeInOut", delay: i * 0.13 }}
            >
              <Gift className="h-4 w-4" />
            </motion.span>
          ))}
          <motion.div
            className="relative z-10 flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52"
            animate={animate && !done ? { y: [0, -10, 0], rotate: [-3, 3, -3], scale: [1, 1.035, 1] } : { y: 0, rotate: 0, scale: done ? 0.9 : 1 }}
            transition={{ duration: 3.2, repeat: animate && !done ? Infinity : 0, ease: "easeInOut" }}
          >
            <Velvet name="cadeau" width={190} shadow={false} className="drop-shadow-[0_26px_35px_rgba(30,0,4,0.5)] sm:w-[220px]" />
            {done && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -right-1 -top-1 flex h-12 w-12 items-center justify-center rounded-full bg-santa-green text-white shadow-xl"><Check className="h-6 w-6" /></motion.span>}
          </motion.div>
          {done && <Velvet name="houx" width={94} shadow={false} className="absolute right-2 top-1 z-20 rotate-12" />}
        </div>

        {!done ? (
          <div className="flex items-center gap-2 text-sm font-semibold text-white/80">
            <motion.span animate={animate ? { rotate: 360 } : undefined} transition={{ duration: 3, repeat: Infinity, ease: "linear" }}><Sparkles className="h-4 w-4 text-santa-gold" /></motion.span>
            Le Père Noël mélange les papiers…
          </div>
        ) : (
          <Btn variant="cream" onClick={onContinue}><Check className="h-4 w-4" />Retour au groupe</Btn>
        )}
      </div>
    </motion.div>
  );
}
