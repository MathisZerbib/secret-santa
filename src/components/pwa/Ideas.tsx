import { useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { CATEGORIES } from "@/lib/secret-santa/format";
import { euros } from "@/lib/secret-santa/products";
import { TOP, type Idea } from "@/lib/secret-santa/ideas";
import type { ParsedWish } from "@/lib/secret-santa/wishes";
import { TONE } from "./tones";

const TOUCH = "text-left text-santa-ink outline-none transition enabled:active:scale-[0.98] focus-visible:ring-4 focus-visible:ring-santa-gold disabled:opacity-60";
const ROW = `${TOUCH} flex min-h-[52px] w-full items-center gap-3 rounded-[18px] px-4 py-2`;
const COLS = ["", "grid-cols-2", "grid-cols-2", "grid-cols-3"];

const About = ({ price }: { price: number }) => <><span className="sr-only">environ </span><span aria-hidden>≈ </span>{euros(price)}</>;

/**
 * Des produits précis à toucher, les plus probables en photo. Les noms se touchent tout de suite, les photos les rejoignent.
 * La recherche des prix et des boutiques ne part qu'une fois le produit choisi.
 */
export function Ideas({ wish, ideas, more, disabled, narrow, onPick }: { wish: ParsedWish; ideas: Idea[]; /** Des photos arrivent encore. */ more: boolean; disabled?: boolean; narrow?: boolean; onPick: (w: ParsedWish, from?: { wish: ParsedWish; idea: Idea }) => void }) {
  const [top, others] = [ideas.slice(0, TOP), ideas.slice(TOP)];
  const pick = (idea: Idea) => onPick({ ...wish, title: idea.name, wants: idea.spec }, { wish, idea });
  return (
    <div role="group" aria-label={`Idées pour ${wish.title}`} className="grid gap-2">
      <ul aria-label="Les plus probables" className={cn("grid gap-2", COLS[top.length])}>
        {top.map((idea, n) => (
          <li key={idea.name} className="rise min-w-0" style={{ animationDelay: `${n * 70}ms` }}>
            <button type="button" disabled={disabled} onClick={() => pick(idea)} className={`${TOUCH} flex h-full w-full flex-col rounded-[22px] bg-santa-blush p-1.5 enabled:hover:bg-santa-pink`}>
              <IdeaPhoto image={idea.image} more={more} category={wish.category} className={narrow ? "aspect-square" : "aspect-square sm:aspect-auto sm:h-44"} />
              <span className="flex w-full flex-1 flex-col justify-between gap-1 px-1.5 pb-1.5 pt-2">
                <span className="line-clamp-3 break-words text-[14px] font-bold leading-tight sm:text-[15px]">{idea.name}</span>
                {idea.price !== null && <span className="text-[14px] font-bold text-santa-red"><About price={idea.price} /></span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <ul aria-label="Autres idées" className={cn("grid gap-2", !narrow && "sm:grid-cols-2")}>
        {others.map((idea, n) => (
          <li key={idea.name} className="rise min-w-0" style={{ animationDelay: `${(n + top.length) * 70}ms` }}>
            <button type="button" disabled={disabled} onClick={() => pick(idea)} className={`${ROW} h-full bg-santa-blush enabled:hover:bg-santa-pink`}>
              <span className="line-clamp-2 min-w-0 flex-1 break-words text-[15px] font-bold leading-tight">{idea.name}</span>
              {idea.price !== null && <span className="shrink-0 text-[14px] text-santa-ink/75"><About price={idea.price} /></span>}
              <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-santa-red" />
            </button>
          </li>
        ))}
        <li className="rise col-span-full min-w-0" style={{ animationDelay: `${ideas.length * 70}ms` }}>
          <button type="button" disabled={disabled} onClick={() => onPick(wish)} className={`${ROW} h-full border-2 border-dashed border-santa-ink/20 enabled:hover:border-santa-ink/40`}>
            <Search aria-hidden className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-[15px]">Chercher « {[wish.title, wish.wants].filter(Boolean).join(" ")} » tel quel</span>
          </button>
        </li>
      </ul>
    </div>
  );
}

/** La place de la photo ne bouge pas : un reflet doux en attendant, l'emoji du rayon s'il n'y en a pas. */
export function IdeaPhoto({ image, more, category, className }: { image?: string | null; more: boolean; category: string; className: string }) {
  const [state, setState] = useState<{ image: string; ok: boolean } | null>(null);
  const known = state?.image === image ? state : null;
  const waiting = known ? false : image ? true : image === undefined && more;
  return (
    <span aria-hidden className={cn("relative flex w-full items-center justify-center overflow-hidden rounded-[17px] text-[34px] transition-colors duration-500", waiting && "skeleton", className)} style={{ background: known?.ok ? "#fff" : waiting ? "#ffdbe1" : TONE[category] ?? TONE.OTHER }}>
      {!waiting && !known?.ok && <span className="bloom">{(CATEGORIES[category] ?? CATEGORIES.OTHER).emoji}</span>}
      {image && known?.ok !== false && (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={image} src={image} alt="" referrerPolicy="no-referrer" onLoad={(e) => setState({ image, ok: e.currentTarget.naturalWidth > 1 })} onError={() => setState({ image, ok: false })}
          className={cn("bloom absolute inset-0 h-full w-full object-contain p-1.5", !known && "bloom--wait")} />
      )}
    </span>
  );
}
