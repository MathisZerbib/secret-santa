import { useEffect, useMemo, useState } from "react";
import { ExternalLink, RefreshCw, Search } from "lucide-react";
import { daysUntil, formatBudget } from "@/lib/secret-santa/format";
import { hintSearches, pickGiftIdeas, type GiftIdea } from "@/lib/secret-santa/giftIdeas";
import type { Idea } from "@/lib/secret-santa/ideas";
import { euros, offerRange, webUrl } from "@/lib/secret-santa/products";
import { shopLinks } from "@/lib/secret-santa/shops";
import { guessCategory, type ParsedWish } from "@/lib/secret-santa/wishes";
import { IdeaPhoto } from "./Ideas";
import { TONE } from "./tones";
import { Btn, Input, Sheet } from "./ui";
import { useHunts, type Hunt } from "./useHunts";

const PAGE = 6;
const FOCUS = "outline-none focus-visible:ring-4 focus-visible:ring-santa-gold";

type Budget = { min: number | null; max: number | null; currency: string };
/** Ce qu'on ouvre : une idée de la liste, ou les mots tapés. */
type Subject = Pick<GiftIdea, "title" | "category" | "sport"> & { max: number | null };

/** La liste de la personne tirée est vide : des idées dans le budget, tout de suite, puis de vrais produits en touchant une idée. */
export function GiftIdeas({ name, hasAccount, about, budget, exchangeDate }: { name: string; hasAccount: boolean; about: string | null; budget?: Budget; exchangeDate: string }) {
  const [hint, setHint] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<Subject | null>(null);
  const days = daysUntil(exchangeDate);
  const soon = days >= 0 && days <= 3;
  const ideas = useMemo(() => pickGiftIdeas({ budget, about, hint, soon, seed: name }), [budget, about, hint, soon, name]);
  const typed = hint.trim();
  const pages = Math.ceil(ideas.length / PAGE);
  const shown = ideas.slice((page % Math.max(1, pages)) * PAGE).slice(0, PAGE);
  const priced = budget && (budget.min !== null || budget.max !== null);

  return (
    <div className="mt-5">
      <p className="max-w-[56ch] text-[17px] text-santa-ink/80">
        {hasAccount ? "Sa liste est vide pour l'instant." : `${name} n'a pas encore rejoint le groupe avec son compte.`} Voici des idées{priced && <> dans le budget du groupe ({formatBudget(budget.min, budget.max, budget.currency)})</>}{soon && ", d'abord celles qui se trouvent sans attendre une livraison"}.
      </p>
      <label className="mt-6 block max-w-xl">
        <span className="mb-1.5 block text-[15px] font-bold">{name} aime quoi ?</span>
        <Input value={hint} maxLength={80} autoComplete="off" enterKeyHint="done" onChange={(e) => { setHint(e.target.value); setPage(0); }} placeholder="Le café, la rando, les polars…" />
      </label>

      {shown.length > 0 && (
        <ul key={`${page} ${shown[0].title}`} aria-label={`Idées pour ${name}`} className="settle mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {shown.map((idea) => (
            <li key={idea.title} className="min-w-0">
              <button type="button" onClick={() => setOpen({ ...idea, max: budget?.max ?? null })} className={`${FOCUS} group flex h-full w-full flex-col rounded-[28px] bg-white p-2 text-left transition active:scale-[0.98]`}>
                <span aria-hidden className="flex h-28 w-full items-center justify-center rounded-[22px] text-[52px] sm:h-36 sm:text-[64px]" style={{ background: TONE[idea.category] ?? TONE.OTHER }}>
                  <span className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">{idea.emoji}</span>
                </span>
                <span className="flex w-full flex-1 flex-col justify-between gap-1 px-2 pb-2 pt-3">
                  <span className="break-words text-[16px] font-bold leading-tight sm:text-[18px]">{idea.title}</span>
                  <span className="text-[14px] text-santa-ink/70">environ {idea.min} à {idea.max} €</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!shown.length && <p role="status" className="mt-5 text-[17px]">{typed ? `Pas d'idée toute prête pour « ${typed} ». Cherche directement en boutique.` : "Aucune idée toute prête ne colle à ce budget. Écris ce qui lui plaît pour chercher en boutique."}</p>}

      <div className="mt-5 flex flex-wrap gap-2">
        {hintSearches(hint).map((q) => (
          <Btn key={q} variant={shown.length ? "secondary" : "primary"} className="min-w-0 max-w-full" onClick={() => setOpen({ title: q, category: guessCategory(q), max: budget?.max ?? null })}><Search aria-hidden className="h-5 w-5 shrink-0" /><span className="truncate">Chercher « {q} »</span></Btn>
        ))}
        {pages > 1 && <Btn variant="secondary" onClick={() => setPage((p) => (p + 1) % pages)}><RefreshCw aria-hidden className="h-5 w-5" />D&apos;autres idées</Btn>}
      </div>
      {open && <IdeaSheet key={open.title} subject={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

const NONE: ParsedWish[] = [];

/** Les produits trouvés, qu'ils viennent des pistes ou, à défaut, de la recherche complète. */
function productsOf(hunt: Hunt): { list: Idea[]; more: boolean } {
  if (hunt.state === "ideas") return { list: hunt.ideas, more: hunt.more };
  if (hunt.state === "found") return { list: hunt.result.options.map((o) => ({ name: o.name, price: offerRange(o.offers).min, url: o.offers[0]?.url, image: o.images[0] ?? null })), more: hunt.more };
  return { list: [], more: hunt.state === "searching" };
}

function IdeaSheet({ subject, onClose }: { subject: Subject; onClose: () => void }) {
  const { title, category, max } = subject;
  const wish = useMemo<ParsedWish>(() => ({ title, category, priceMin: null, priceMax: max, url: null }), [title, category, max]);
  const hunts = useHunts(NONE);
  const { search } = hunts;
  useEffect(() => search(wish), [search, wish]);
  const { list, more } = productsOf(hunts.of(wish) ?? { state: "searching" });
  const shops = shopLinks(subject.title, subject.sport ? "SPORT" : subject.category);
  const paid = shops.filter((s) => s.paid);

  return (
    <Sheet open onClose={onClose} title={subject.title}>
      <section aria-label="Chercher en boutique">
        <ul className="flex flex-wrap gap-2">
          {shops.map((s) => (
            <li key={s.shop} className="min-w-0 max-w-full">
              <a href={s.url} target="_blank" rel={`noopener nofollow${s.paid ? " sponsored" : ""}`} className={`${FOCUS} inline-flex min-h-12 max-w-full items-center gap-2 rounded-full bg-santa-ink px-5 text-[15px] font-bold text-white transition active:scale-[0.97]`}>
                <span className="truncate">Voir sur {s.shop}</span><ExternalLink aria-hidden className="h-4 w-4 shrink-0" />
              </a>
            </li>
          ))}
        </ul>
        {paid.length > 0 && (
          <p className="mt-3 text-[14px] leading-snug text-santa-ink/75">
            Liens rémunérés ({paid.map((s) => s.shop).join(", ")}) : si tu achètes, l&apos;app touche une commission et le prix ne change pas.
            {paid.some((s) => s.shop === "Amazon") && " En tant que Partenaire Amazon, je réalise un bénéfice sur les achats remplissant les conditions requises."}
          </p>
        )}
      </section>

      {(list.length > 0 || more) && (
        <section className="mt-6" aria-busy={more}>
          <h3 className="mb-2 text-[17px] font-bold">Repérés sur le web</h3>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {list.map((p, n) => (
              <li key={p.name} className="rise min-w-0" style={{ animationDelay: `${n * 70}ms` }}>
                {/* Sans page connue, une recherche d'achat mène au produit. Ces liens ne sont jamais rémunérés. */}
                <a href={p.url ?? `https://www.google.com/search?udm=28&q=${encodeURIComponent([p.name, p.shop].filter(Boolean).join(" "))}`} target="_blank" rel="noopener noreferrer nofollow" className={`${FOCUS} flex h-full flex-col rounded-[22px] bg-santa-blush p-1.5 transition hover:bg-santa-pink active:scale-[0.98]`}>
                  <IdeaPhoto image={p.image} more={more && n < 3} category={subject.category} className="aspect-square" />
                  <span className="flex flex-1 flex-col justify-between gap-1 px-1.5 pb-1.5 pt-2">
                    <span className="line-clamp-3 break-words text-[14px] font-bold leading-tight">{p.name}</span>
                    <span className="truncate text-[14px] text-santa-ink/75">{[p.price !== null && `≈ ${euros(p.price)}`, p.shop ?? webUrl(p.url)?.hostname.replace(/^www\./, "")].filter(Boolean).join(", ")}</span>
                  </span>
                </a>
              </li>
            ))}
            {!list.length && [0, 1, 2].map((n) => (
              <li key={n} aria-hidden className={n === 2 ? "hidden sm:block" : undefined}>
                <span className="block rounded-[22px] bg-santa-blush p-1.5"><span className="skeleton block aspect-square rounded-[17px] bg-santa-pink" /><span className="skeleton mx-1.5 my-3 block h-4 rounded-full bg-santa-pink" /></span>
              </li>
            ))}
          </ul>
          {!list.length && <p role="status" className="sr-only">Recherche en cours</p>}
        </section>
      )}
    </Sheet>
  );
}
