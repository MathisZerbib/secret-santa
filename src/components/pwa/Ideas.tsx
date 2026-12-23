import { ArrowRight, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { euros } from "@/lib/secret-santa/products";
import type { Idea } from "@/lib/secret-santa/ideas";
import type { ParsedWish } from "@/lib/secret-santa/wishes";

const ROW = "flex min-h-[52px] w-full items-center gap-3 rounded-[18px] px-4 py-2 text-left text-santa-ink outline-none transition enabled:active:scale-[0.98] focus-visible:ring-4 focus-visible:ring-santa-gold disabled:opacity-60";

/** Des produits précis à toucher. La recherche des prix, boutiques et photos ne part qu'ensuite. */
export function Ideas({ wish, ideas, disabled, narrow, onPick }: { wish: ParsedWish; ideas: Idea[]; disabled?: boolean; narrow?: boolean; onPick: (w: ParsedWish, from?: { wish: ParsedWish; idea: Idea }) => void }) {
  return (
    <ul aria-label={`Idées pour ${wish.title}`} className={cn("grid gap-2", !narrow && "sm:grid-cols-2")}>
      {ideas.map((idea, n) => (
        <li key={idea.name} className="rise min-w-0" style={{ animationDelay: `${n * 45}ms` }}>
          <button type="button" disabled={disabled} onClick={() => onPick({ ...wish, title: idea.name, wants: idea.spec }, { wish, idea })} className={`${ROW} h-full bg-santa-blush enabled:hover:bg-santa-pink`}>
            <span className="line-clamp-2 min-w-0 flex-1 break-words text-[15px] font-bold leading-tight">{idea.name}</span>
            {idea.price !== null && <span className="shrink-0 text-[14px] text-santa-ink/75"><span className="sr-only">environ </span><span aria-hidden>≈ </span>{euros(idea.price)}</span>}
            <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-santa-red" />
          </button>
        </li>
      ))}
      <li className="rise col-span-full min-w-0" style={{ animationDelay: `${ideas.length * 45}ms` }}>
        <button type="button" disabled={disabled} onClick={() => onPick(wish)} className={`${ROW} h-full border-2 border-dashed border-santa-ink/20 enabled:hover:border-santa-ink/40`}>
          <Search aria-hidden className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-[15px]">Chercher « {[wish.title, wish.wants].filter(Boolean).join(" ")} » tel quel</span>
        </button>
      </li>
    </ul>
  );
}
