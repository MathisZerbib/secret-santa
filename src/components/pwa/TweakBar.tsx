import { useState } from "react";
import { ArrowUp, Search, SlidersHorizontal, X } from "lucide-react";
import { addTweaks, isNewSearch, parseTweaks, type Tweak } from "@/lib/secret-santa/refine";

/** Champ libre : « elrs, dji o4 pro, moins de 600 € » affine la recherche en cours, ou en lance une autre. */
export function TweakBar({ base, tweaks, price, disabled, onChange, onReplace }: { base: string; tweaks: Tweak[]; price: number | null; disabled?: boolean; onChange: (t: Tweak[]) => void; onReplace: (text: string) => void }) {
  const [text, setText] = useState("");
  const typed = text.trim();
  const refine = () => {
    const more = parseTweaks(typed, price);
    if (!more.length) return;
    setText("");
    onChange(addTweaks(tweaks, more));
  };
  const replace = () => { setText(""); onReplace(typed); };
  const fresh = isNewSearch(typed);
  const actions = [
    { key: "affiner", icon: SlidersHorizontal, label: <>Affiner « {base} »</>, run: refine },
    { key: "autre", icon: Search, label: <>Chercher « {typed} » à la place</>, run: replace },
  ];
  if (fresh) actions.reverse(); // le premier est celui de la touche Entrée
  return (
    <div className="mb-4">
      <form onSubmit={(e) => { e.preventDefault(); if (typed.length > 1) actions[0].run(); }}
        className="flex items-center gap-2 rounded-full border-2 border-santa-ink/15 bg-white p-1 pl-5 transition-colors focus-within:border-santa-red">
        <input aria-label="Affiner ou chercher autre chose" value={text} maxLength={120} disabled={disabled} enterKeyHint="search" autoComplete="off" onChange={(e) => setText(e.target.value)}
          placeholder="Précise, ou cherche autre chose" className="h-11 min-w-0 flex-1 bg-transparent text-[16px] text-santa-ink outline-none placeholder:text-santa-ink/60" />
        <button type="submit" disabled={disabled || typed.length < 2} aria-label="Lancer" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-santa-red text-white outline-none transition enabled:active:scale-95 focus-visible:ring-4 focus-visible:ring-santa-gold disabled:bg-santa-blush disabled:text-santa-ink/50">
          <ArrowUp aria-hidden className="h-5 w-5" />
        </button>
      </form>
      {typed.length > 1 && (
        <ul className="rise mt-2 overflow-hidden rounded-[22px] bg-white p-1" aria-label="Que faire de ces mots">
          {actions.map(({ key, icon: Icon, label, run }, n) => (
            <li key={key}>
              <button type="button" disabled={disabled} onClick={run} className={`flex min-h-12 w-full items-center gap-3 rounded-[18px] px-4 text-left text-[15px] outline-none hover:bg-santa-blush focus-visible:ring-4 focus-visible:ring-santa-gold ${n ? "" : "font-bold"}`}>
                <Icon aria-hidden className="h-4 w-4 shrink-0 text-santa-red" /><span className="truncate">{label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {tweaks.length > 0 && (
        <ul aria-label="Tes précisions" className="mt-2 flex flex-wrap gap-2">
          {tweaks.map((t, n) => (
            <li key={t.label} className="pop max-w-full">
              <button type="button" disabled={disabled} aria-label={`Enlever « ${t.label} »`} onClick={() => onChange(tweaks.filter((_, k) => k !== n))}
                className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full bg-santa-ink px-4 text-[14px] font-bold text-white outline-none transition enabled:active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-santa-gold disabled:opacity-60">
                <span className="truncate">{t.label}</span><X aria-hidden className="h-4 w-4 shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
