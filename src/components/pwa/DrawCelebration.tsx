import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Gift, Sparkles } from "lucide-react";
import { Btn } from "@/components/pwa/ui";
import { Velvet } from "@/components/pwa/Velvet";

const SNOW = Array.from({ length: 28 }, (_, i) => ({
  left: `${(i * 43) % 100}%`,
  top: `${(i * 31) % 92}%`,
  delay: `${-((i * 0.41) % 6)}s`,
  duration: `${5 + (i % 5)}s`,
  size: `${2 + (i % 4)}px`,
  drift: `${((i * 17) % 60) - 30}px`,
}));

const PAPER_TOKENS = [
  { x: -145, y: -102, rotate: -18, floatX: -10, floatY: -12 },
  { x: -54, y: -132, rotate: 12, floatX: 9, floatY: -8 },
  { x: 74, y: -119, rotate: 20, floatX: 12, floatY: 9 },
  { x: 145, y: -70, rotate: -10, floatX: 8, floatY: 12 },
  { x: 142, y: 62, rotate: 16, floatX: -9, floatY: 10 },
  { x: 48, y: 126, rotate: -14, floatX: -12, floatY: 6 },
  { x: -82, y: 112, rotate: 10, floatX: -8, floatY: -10 },
  { x: -147, y: 48, rotate: -20, floatX: 9, floatY: -8 },
];

const DRAWING_LINES = [
  "Les petits papiers s’envolent…",
  "Chacun trouve sa place…",
  "Les secrets sont presque scellés…",
];

export function DrawCelebration({ eventName, participantCount, done, onContinue }: {
  eventName: string;
  participantCount: number;
  done: boolean;
  onContinue: () => void;
}) {
  const reduce = useReducedMotion();
  const [line, setLine] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (done || reduce) return;
    const first = window.setTimeout(() => setLine(1), 1150);
    const second = window.setTimeout(() => setLine(2), 2550);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
    };
  }, [done, reduce]);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const reducedClass = reduce ? "draw-celebration--reduced" : "";

  return (
    <motion.div
      className={`draw-celebration velvet grain fixed inset-0 z-[70] flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))] text-center text-white ${done ? "draw-celebration--done" : ""} ${reducedClass}`}
      initial={reduce ? false : { opacity: 0, transform: "scale(1.025)" }}
      animate={{ opacity: 1, transform: "scale(1)" }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, transform: "scale(0.985)" }}
      transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="draw-celebration-title"
      aria-describedby="draw-celebration-description"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          return;
        }
        if (event.key === "Tab") {
          const continueButton = event.currentTarget.querySelector<HTMLButtonElement>("[data-draw-continue]");
          event.preventDefault();
          if (continueButton) continueButton.focus();
          else headingRef.current?.focus();
        }
      }}
    >
      <div aria-hidden className="draw-celebration__scene pointer-events-none absolute inset-0 overflow-hidden">
        <div className="draw-celebration__spotlight" />
        {SNOW.map((flake, i) => (
          <span
            key={i}
            className="draw-celebration__flake absolute rounded-full bg-white"
            style={{
              left: flake.left,
              top: flake.top,
              width: flake.size,
              height: flake.size,
              "--snow-delay": flake.delay,
              "--snow-duration": flake.duration,
              "--snow-drift": flake.drift,
            } as React.CSSProperties}
          />
        ))}
      </div>

      <main className="relative z-10 flex w-full max-w-3xl flex-col items-center">
        <p className="max-w-[min(80vw,38rem)] truncate text-[12px] font-semibold tracking-[0.08em] text-[#ffe3a1]/80">
          {eventName}
        </p>

        <motion.h1
          ref={headingRef}
          tabIndex={-1}
          id="draw-celebration-title"
          className="draw-celebration__title mt-3 font-display text-[clamp(2.8rem,10vw,6.6rem)] leading-[0.86] tracking-[-0.025em] text-white outline-none"
          initial={reduce ? false : { opacity: 0, transform: "translate3d(0, 18px, 0)" }}
          animate={{ opacity: 1, transform: "translate3d(0, 0, 0)" }}
          transition={{ duration: 0.65, ease: [0.23, 1, 0.32, 1], delay: reduce ? 0 : 0.12 }}
        >
          {done ? (
            <>C’est tiré.<br /><span className="italic text-[#ffe3a1]">C’est secret.</span></>
          ) : (
            <>Le grand<br /><span className="italic text-[#ffe3a1]">tirage de Noël.</span></>
          )}
        </motion.h1>

        <p id="draw-celebration-description" className="draw-celebration__description mx-auto mt-5 max-w-[39ch] text-[15px] leading-relaxed text-white/80 sm:text-[17px]">
          {done
            ? `${participantCount} petits secrets sont prêts. Chacun découvrira son nom de son côté.`
            : "Les papiers se mélangent. Les cadeaux trouvent leur chemin."}
        </p>

        <div className="draw-celebration__stage relative my-5 flex w-full max-w-[420px] items-center justify-center sm:my-7" aria-hidden="true">
          <div className="draw-celebration__burst" />
          <svg className="draw-celebration__orbit absolute inset-0 h-full w-full" viewBox="0 0 420 340" fill="none">
            <ellipse cx="210" cy="170" rx="172" ry="116" stroke="rgba(255,227,161,0.42)" strokeWidth="1.5" strokeDasharray="3 10" />
            <ellipse cx="210" cy="170" rx="136" ry="90" stroke="rgba(255,255,255,0.17)" strokeWidth="1" />
          </svg>

          <div className="draw-celebration__tokens absolute inset-0">
            {PAPER_TOKENS.map((token, i) => (
              <span
                key={i}
                className="draw-celebration__token absolute left-1/2 top-1/2 flex h-10 w-8 -ml-4 -mt-5 items-center justify-center border border-[#d9a441]/55 bg-[#f7eadb] text-[#b3121f] shadow-[0_8px_18px_rgba(20,0,4,0.25)]"
                style={{
                  "--token-x": `${token.x}px`,
                  "--token-y": `${token.y}px`,
                  "--token-rotate": `${token.rotate}deg`,
                  "--token-float-x": `${token.floatX}px`,
                  "--token-float-y": `${token.floatY}px`,
                  "--token-delay": `${i * 70}ms`,
                } as React.CSSProperties}
              >
                <Gift className="h-4 w-4" strokeWidth={1.7} />
              </span>
            ))}
          </div>

          <motion.div
            className="draw-celebration__present relative z-10 flex h-52 w-52 items-center justify-center sm:h-60 sm:w-60"
            animate={reduce
              ? { transform: "translate3d(0, 0, 0)" }
              : done
                ? { transform: ["translate3d(0, 0, 0) scale(1)", "translate3d(0, -16px, 0) scale(1.12)", "translate3d(0, 0, 0) scale(1.04)"] }
                : { transform: ["translate3d(0, 0, 0) rotate(-2deg)", "translate3d(0, -9px, 0) rotate(2deg)", "translate3d(0, 0, 0) rotate(-2deg)"] }}
            transition={done
              ? { duration: 0.8, ease: [0.23, 1, 0.32, 1] }
              : { duration: 3.2, repeat: Infinity, ease: [0.77, 0, 0.175, 1] }}
          >
            <Velvet name="cadeau" priority shadow={false} className="draw-celebration__gift-image relative z-10 drop-shadow-[0_32px_32px_rgba(20,0,4,0.48)]" />
          </motion.div>

          {done && (
            <div className="draw-celebration__seal absolute z-20 flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-[#ffe3a1] bg-[#a30f1c] text-[#ffe3a1] shadow-[0_10px_35px_rgba(0,0,0,0.4)]">
              <Check className="h-8 w-8" strokeWidth={2.2} />
            </div>
          )}
        </div>

        {!done ? (
          <div className="flex min-h-8 items-center gap-2 text-sm font-semibold text-white/85" role="status" aria-live="polite">
            <motion.span
              animate={reduce ? undefined : { transform: ["rotate(0deg)", "rotate(180deg)", "rotate(360deg)"] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "linear" }}
            >
              <Sparkles className="h-4 w-4 text-[#ffe3a1]" />
            </motion.span>
            <span>{reduce ? "Le tirage est en cours…" : DRAWING_LINES[line]}</span>
          </div>
        ) : (
          <div className="mt-1 flex flex-col items-center gap-3">
            <p className="text-[13px] font-semibold text-white/75">Personne ne voit le tirage des autres, pas même toi.</p>
            <Btn data-draw-continue autoFocus variant="cream" onClick={onContinue} className="min-w-52 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffe3a1]">
              <Check className="h-4 w-4" />Retour au groupe
            </Btn>
          </div>
        )}
      </main>
    </motion.div>
  );
}
