import { useId, useRef, useState, type KeyboardEvent } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, addMonths, dayOf, isoDay, monthGrid } from "@/lib/secret-santa/days";
import { cn } from "@/lib/utils";

const WEEK = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const say = (iso: string, opts: Intl.DateTimeFormatOptions) => dayOf(iso).toLocaleDateString("fr-FR", opts);
const STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/**
 * Choix d'un jour. Remplace le champ date du navigateur : passer de décembre à janvier y gardait l'année en cours,
 * donc une date passée, refusée. Ici on avance de mois en mois et l'année suit.
 */
export function DayField({ label, value, onChange, min, max, empty = "Choisir un jour", clear }: {
  label: string; value: string; onChange: (iso: string) => void; min?: string; max?: string;
  /** Texte affiché sans date. */
  empty?: string;
  /** Rend la date facultative : libellé du bouton qui l'enlève. */
  clear?: string;
}) {
  const id = useId();
  const today = isoDay(new Date());
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState("");
  const grid = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const allowed = (d: string) => (!min || d >= min) && (!max || d <= max);
  const days = month ? monthGrid(month) : [];
  // Un seul jour dans l'ordre de tabulation ; les flèches font le reste.
  const entry = days.find((d) => d === value) ?? days.find((d) => d && allowed(d));

  const toggle = () => { setMonth((value || min || today).slice(0, 7)); setOpen(!open); };
  const close = () => { setOpen(false); button.current?.focus(); };
  const pick = (d: string) => { onChange(d); close(); };
  const keys = (e: KeyboardEvent, d: string) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return close(); }
    const next = STEP[e.key] && addDays(d, STEP[e.key]);
    if (!next) return;
    e.preventDefault();
    if (!allowed(next)) return;
    setMonth(next.slice(0, 7));
    requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus());
  };
  const nav = "flex h-11 w-11 items-center justify-center rounded-full outline-none hover:bg-santa-blush focus-visible:ring-[3px] focus-visible:ring-santa-gold disabled:opacity-25";

  return (
    <div>
      <span id={`${id}-l`} className="mb-1.5 block text-[15px] font-bold text-santa-ink">{label}</span>
      <button ref={button} id={`${id}-b`} type="button" aria-labelledby={`${id}-l ${id}-b`} aria-expanded={open} onClick={toggle}
        className={cn("flex min-h-[54px] w-full items-center justify-between gap-3 rounded-[18px] border-2 bg-white px-4 text-left text-[16px] transition focus:outline-none focus-visible:border-santa-red", open ? "border-santa-red" : "border-santa-ink/12", !value && "text-santa-ink/60")}>
        <span className="first-letter:uppercase">{value ? say(value, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : empty}</span>
        <CalendarDays aria-hidden className="h-5 w-5 shrink-0 text-santa-red" />
      </button>
      {open && (
        <div role="group" aria-label={label} className="pop mt-2 rounded-[24px] bg-white p-3 sm:p-4">
          <div className="flex items-center justify-between">
            <button type="button" className={nav} aria-label="Mois précédent" disabled={!!min && month <= min.slice(0, 7)} onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft className="h-5 w-5" /></button>
            <p aria-live="polite" className="font-display text-[22px] leading-none first-letter:uppercase">{say(`${month}-01`, { month: "long", year: "numeric" })}</p>
            <button type="button" className={nav} aria-label="Mois suivant" disabled={!!max && month >= max.slice(0, 7)} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight className="h-5 w-5" /></button>
          </div>
          <div aria-hidden className="mt-2 grid grid-cols-7 text-center text-[13px] font-bold text-santa-ink/60">{WEEK.map((d) => <span key={d}>{d.slice(0, 3)}</span>)}</div>
          <div ref={grid} className="mt-1 grid grid-cols-7 justify-items-center">
            {days.map((d, i) => d ? (
              <button key={d} type="button" data-day={d} disabled={!allowed(d)} tabIndex={d === entry ? 0 : -1} aria-pressed={d === value} aria-current={d === today ? "date" : undefined}
                aria-label={say(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} onClick={() => pick(d)} onKeyDown={(e) => keys(e, d)}
                className={cn("h-11 w-full max-w-11 rounded-full text-[16px] font-bold tabular-nums outline-none transition focus-visible:ring-[3px] focus-visible:ring-santa-gold disabled:font-normal disabled:opacity-30", d === value ? "bg-santa-red text-white" : "enabled:hover:bg-santa-pink", d === today && d !== value && "ring-2 ring-inset ring-santa-ink/20")}>
                {Number(d.slice(8))}
              </button>
            ) : <span key={i} />)}
          </div>
          {clear && value && <button type="button" onClick={() => pick("")} className="mt-2 min-h-11 px-3 font-bold text-santa-red">{clear}</button>}
        </div>
      )}
    </div>
  );
}
