import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { GiftPaper } from "@/lib/secret-santa/papers";
import { Gift3D, Scraps } from "./Gift3D";
import { Btn } from "./ui";

/** Le tirage : les prénoms tombent dans la boîte, on ferme, on secoue. Aucune attribution n'est montrée. */
export function DrawCelebration({ paper, names, done, onContinue, continueLabel }: { paper: GiftPaper; names: string[]; done: boolean; onContinue: () => void; continueLabel: string }) {
  const reduce = useReducedMotion();
  const [closed, setClosed] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const shown = names.slice(0, 14);
  const step = Math.min(0.22, 1.9 / shown.length);
  const small = typeof window !== "undefined" && window.innerWidth < 640;

  useEffect(() => {
    ref.current?.showModal();
    const t = window.setTimeout(() => setClosed(true), 700 + shown.length * step * 1000 + 500);
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.clearTimeout(t); document.body.style.overflow = before; };
  }, [shown.length, step]);

  return (
    <dialog ref={ref} aria-label="Tirage au sort" onCancel={(e) => { e.preventDefault(); if (done) onContinue(); }}
      className="fixed inset-0 m-0 h-[100dvh] max-h-none w-screen max-w-none overflow-hidden border-0 p-0" style={{ background: paper.ground, color: paper.ink }}>
      {done && <Scraps paper={paper} />}
      <div className="flex h-full flex-col items-center justify-center px-5 text-center">
        <div className="relative mt-16">
          <Gift3D paper={paper} size={small ? 170 : 220} open={!closed && !reduce} shake={closed && !done} />
          {!reduce && !closed && shown.map((n, i) => (
            <motion.span key={`${n}${i}`} className="absolute left-1/2 top-[38%] whitespace-nowrap rounded-full bg-white px-4 py-2 font-bold text-santa-ink shadow-[0_6px_16px_-6px_rgba(61,5,17,.5)]"
              initial={{ x: `calc(-50% + ${(i % 2 ? 1 : -1) * (60 + ((i * 47) % 90))}px)`, y: -420, rotate: (i % 2 ? 1 : -1) * 20, opacity: 0 }}
              animate={{ x: "-50%", y: [-420, -170, 40], rotate: 0, opacity: [0, 1, 1, 0], scale: [1, 1, 0.35] }}
              transition={{ duration: 0.95, delay: 0.5 + i * step, ease: "easeIn" }}>{n}</motion.span>
          ))}
        </div>
        <h1 aria-live="polite" className="font-display text-[clamp(2.9rem,12vw,6.5rem)] leading-[0.9] flex min-h-[1.8em] items-center">{done ? "C'est tiré." : closed ? "On secoue…" : <span>Tout le monde<br />dans la boîte</span>}</h1>
        <p className="mt-2 min-h-[3.2em] max-w-[34ch] text-[17px]">{done ? `${names.length} paquets sont prêts. Chacun ouvre le sien, personne ne voit celui des autres.` : ""}</p>
        <div className="min-h-[54px]">{done && <Btn autoFocus variant={paper.ink === "#3d0511" ? "primary" : "cream"} onClick={onContinue}>{continueLabel}</Btn>}</div>
      </div>
    </dialog>
  );
}
