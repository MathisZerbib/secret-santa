import { useEffect, useMemo, useState } from "react";
import { Check, ExternalLink, Search, Undo2 } from "lucide-react";
import { CATEGORIES, formatPrice } from "@/lib/secret-santa/format";
import { canUseOnDeviceAI, refineWithAI } from "@/lib/secret-santa/wishAI";
import type { Idea } from "@/lib/secret-santa/ideas";
import { euros, offerRange, type Offer } from "@/lib/secret-santa/products";
import { closedWishes, parseWishes, searchKey, wishText, type ParsedWish } from "@/lib/secret-santa/wishes";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Ideas } from "./Ideas";
import { PhotoButton } from "./PhotoPicker";
import { ProductSheet } from "./ProductSheet";
import { TONE } from "./tones";
import { Btn, TextArea, apiCall } from "./ui";
import { useHunts, type Hunt } from "./useHunts";

export interface WishItem {
  id: string;
  title: string;
  description: string | null;
  url: string | null;
  imageUrl: string | null;
  category: string;
  priceMin: number | null;
  priceMax: number | null;
  offers?: Offer[] | null;
  /** Photos trouvées par la recherche, pour en changer. */
  photos?: string[] | null;
  reservedByMe?: boolean;
  reservedByOther?: boolean;
  /** Réservée par moi, et prise aussi par un proche depuis la liste partagée. */
  alsoTaken?: boolean;
}

/** La photo d'une envie, ou l'emoji de son rayon s'il n'y en a pas ou si elle ne charge plus. */
export function WishPhoto({ item }: { item: Pick<WishItem, "imageUrl" | "category" | "offers"> }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (item.imageUrl && item.imageUrl !== broken)
    // eslint-disable-next-line @next/next/no-img-element
    return <img key={item.imageUrl} src={item.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(item.imageUrl)} className={cn("pop h-20 w-20 shrink-0 rounded-[18px]", item.offers?.length && !item.imageUrl.startsWith("/") ? "bg-white object-contain" : "bg-santa-blush object-cover")} />;
  return <span aria-hidden className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[18px] text-[36px]" style={{ background: TONE[item.category] ?? TONE.OTHER }}>{(CATEGORIES[item.category] ?? CATEGORIES.OTHER).emoji}</span>;
}

/** Une envie, présentée comme une étiquette cadeau. `footer` accueille les actions propres à l'écran, `onPhoto` rend la photo modifiable, `extra` s'ajoute sous les boutiques. */
export function WishTag({ item, footer, extra, onPhoto }: { item: WishItem; footer?: React.ReactNode; extra?: React.ReactNode; onPhoto?: () => void }) {
  const cat = CATEGORIES[item.category] ?? CATEGORIES.OTHER;
  const price = formatPrice(item.priceMin, item.priceMax);
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[28px] bg-white">
      <div className="flex gap-4 p-4">
        {onPhoto ? <PhotoButton label={`Changer la photo de ${item.title}`} onClick={onPhoto} className="h-20 w-20 shrink-0 rounded-[18px]"><WishPhoto item={item} /></PhotoButton> : <WishPhoto item={item} />}
        <div className="min-w-0 flex-1 self-center">
          <h3 className="break-words text-[18px] font-bold leading-tight">{item.title}</h3>
          <p className="mt-1 text-[14px] text-santa-ink/70">{[price, cat.label].filter(Boolean).join(", ")}</p>
        </div>
      </div>
      {item.description && <p className="-mt-1 whitespace-pre-wrap break-words px-4 pb-4 text-[15px] leading-relaxed text-santa-ink/80">{item.description}</p>}
      {!!item.offers?.length && (
        <ul aria-label="Où l'acheter" className="flex flex-wrap gap-2 px-4 pb-4">
          {item.offers.map((o) => (
            <li key={o.url} className="min-w-0 max-w-full">
              <a href={o.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full bg-santa-blush px-4 text-[14px] font-bold hover:bg-santa-pink">
                <span className="truncate">{o.shop}</span>
                {o.price !== null && <span className="shrink-0 font-normal">{euros(o.price)}</span>}
                <ExternalLink aria-hidden className="h-3.5 w-3.5 shrink-0" />
              </a>
            </li>
          ))}
        </ul>
      )}
      {extra}
      {((item.url && !item.offers?.length) || footer) && (
        <div className="mt-auto flex flex-wrap items-center gap-2 border-t-2 border-dashed border-santa-ink/12 px-4 py-3">
          {item.url && !item.offers?.length && <a href={item.url} target="_blank" rel="noopener noreferrer nofollow" className="mr-auto inline-flex min-h-11 items-center gap-2 font-bold text-santa-red underline-offset-4 hover:underline"><ExternalLink className="h-4 w-4" />Voir l&apos;objet</a>}
          {footer}
        </div>
      )}
    </article>
  );
}

/** « Un arbre à chat, une tomme, un roman à 10 € » : on écrit en vrac, l'app range. */
export function QuickWishes({ onSaved, autoFocus }: { onSaved: () => void; autoFocus?: boolean }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  // Les envies ouvertes dans la fiche, et celles qui restent dans le texte pendant ce temps.
  const [open, setOpen] = useState<{ list: ParsedWish[]; rest: ParsedWish[] } | null>(null);
  const [refined, setRefined] = useState<ParsedWish[] | null>(null);
  const [aiStep, setAiStep] = useState<string | null>(null);
  const wishes = useMemo(() => refined ?? parseWishes(text), [refined, text]);
  const hunts = useHunts(wishes);
  // Ce qui était écrit avant de choisir une piste, pour y revenir.
  const [before, setBefore] = useState<Record<string, ParsedWish>>({});
  const ready = wishes.length > 0 && wishes.every((w) => hunts.of(w)?.state === "found");
  const settled = useSettledWishes(text);
  const write = (v: string) => { setText(v); setRefined(null); };
  const rewrite = (list: ParsedWish[]) => write(list.map(wishText).join(", "));
  const swap = (i: number, w: ParsedWish) => rewrite(wishes.map((x, n) => (n === i ? w : x)));
  const pick = (i: number, choice: ParsedWish, from?: { wish: ParsedWish; idea: Idea }) => {
    // Relu comme il le sera dans la phrase, pour garder la même clé.
    const w = parseWishes(wishText(choice))[0] ?? choice;
    if (choice.title !== wishes[i].title) setBefore((b) => ({ ...b, [searchKey(w)]: wishes[i] }));
    hunts.choose(w, from);
    swap(i, w);
  };
  // Option : un petit modèle tourne sur l'appareil. En cas d'échec, on garde le tri simple.
  const refine = async () => {
    setAiStep("Préparation…");
    try {
      const better = await refineWithAI(text, (ratio) => setAiStep(ratio < 1 ? `Téléchargement, ${Math.round(ratio * 100)} %` : "Tri en cours…"));
      if (better.length) setRefined(better); else toast({ title: "L'IA n'a rien trouvé de mieux" });
    } catch {
      toast({ title: "L'IA ne tourne pas sur cet appareil", description: "Le tri simple fonctionne toujours." });
    }
    setAiStep(null);
  };
  const save = async () => {
    setBusy(true);
    let failedFrom = -1;
    for (let i = 0; i < wishes.length; i++) {
      if (!(await apiCall("/api/v2/wishlist", { method: "POST", body: wishes[i] }))) { failedFrom = i; break; }
    }
    // En cas d'échec, on ne garde que ce qui n'a pas été enregistré.
    rewrite(failedFrom < 0 ? [] : wishes.slice(failedFrom));
    setBusy(false);
    if (failedFrom !== 0) onSaved();
  };
  return (
    <div>
      <TextArea autoFocus={autoFocus} aria-label="Tes envies, en vrac" value={text} disabled={!!aiStep} onChange={(e) => write(e.target.value)} placeholder="Un arbre à chat, une tomme de fromage, un polar à 10 €…" />
      {settled.length > 0 && (
        <ul className="mt-3 grid gap-2 sm:grid-cols-[repeat(auto-fill,minmax(270px,1fr))]" aria-label="Tes cadeaux trouvés">
          {(refined ?? settled).map((w, i) => {
            const hunt = hunts.of(w);
            const origin = before[searchKey(w)];
            const locked = busy || !!aiStep;
            return hunt?.state === "ideas" ? (
              <li key={i} className="col-span-full min-w-0"><IdeasCard wish={w} ideas={hunt.ideas} more={hunt.more} disabled={locked} onPick={(c, from) => pick(i, c, from)} /></li>
            ) : (
              <li key={i} className="relative min-w-0">
                <HuntChip wish={w} hunt={hunt} disabled={locked} inset={!!origin} onOpen={() => setOpen({ list: [w], rest: wishes.filter((_, n) => n !== i) })} />
                {origin && (
                  <button type="button" disabled={locked} aria-label={`Revoir les idées pour ${origin.title}`} title="Revoir les idées" onClick={() => swap(i, origin)}
                    className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-santa-blush text-santa-ink outline-none hover:bg-santa-pink focus-visible:ring-4 focus-visible:ring-santa-gold">
                    <Undo2 aria-hidden className="h-5 w-5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <Btn disabled={!wishes.length || busy || !!aiStep} onClick={() => setOpen({ list: wishes, rest: [] })}>
          {ready ? <Check className="h-5 w-5" aria-hidden /> : <Search className="h-5 w-5" aria-hidden />}{ready ? "Valider" : "Trouver"} {wishes.length > 1 ? `ces ${wishes.length} cadeaux` : "ce cadeau"}
        </Btn>
        <Btn variant="ghost" loading={busy} disabled={!wishes.length || !!aiStep} onClick={save}>Ajouter sans chercher</Btn>
      </div>
      {open && <ProductSheet wishes={open.list} hunts={hunts} originOf={(w) => before[searchKey(w)]} onAdded={onSaved} onClose={(left) => {
        setOpen(null);
        const same = left.length === open.list.length && left.every((w, i) => w === open.list[i]);
        if (!same) rewrite([...open.rest, ...left]);
      }} />}
      {wishes.length > 0 && !refined && canUseOnDeviceAI() && (
        <div className="mt-3">
          <Btn size="sm" variant="ghost" loading={!!aiStep} onClick={refine}>{aiStep ?? "Trier avec l'IA de mon appareil"}</Btn>
          <p className="px-4 text-[14px] text-santa-ink/75">Gratuit et privé. La première fois, plusieurs centaines de Mo à télécharger.</p>
        </div>
      )}
    </div>
  );
}

/** Trop vague pour chercher un prix : l'app propose d'abord des produits précis. */
function IdeasCard({ wish, ideas, more, disabled, onPick }: { wish: ParsedWish; ideas: Idea[]; more: boolean; disabled?: boolean; onPick: (w: ParsedWish, from?: { wish: ParsedWish; idea: Idea }) => void }) {
  return (
    <div className="unfold rounded-[24px] bg-white">
      <div className="min-h-0 overflow-hidden p-2">
        <div className="flex h-[60px] items-center gap-3">
          <span aria-hidden className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-[18px] text-[28px]" style={{ background: TONE[wish.category] ?? TONE.OTHER }}>{(CATEGORIES[wish.category] ?? CATEGORIES.OTHER).emoji}</span>
          <p className="min-w-0 flex-1 text-santa-ink">
            <span className="block truncate text-[16px] font-bold leading-tight">{wish.title}</span>
            <span className="mt-1 block text-[14px] text-santa-ink/70">Tu penses à quoi ?</span>
          </p>
        </div>
        <div className="mt-2"><Ideas wish={wish} ideas={ideas} more={more} disabled={disabled} onPick={onPick} /></div>
      </div>
    </div>
  );
}

/** Une envie pendant la frappe : reconnue, cherchée, puis trouvée. Même taille à chaque étape, rien ne saute. */
function HuntChip({ wish, hunt, disabled, inset, onOpen }: { wish: ParsedWish; hunt?: Hunt; disabled?: boolean; inset?: boolean; onOpen: () => void }) {
  const [broken, setBroken] = useState<string[]>([]);
  const [loaded, setLoaded] = useState<string | null>(null);
  const options = hunt?.state === "found" ? hunt.result.options : [];
  const searching = hunt?.state === "searching";
  const category = options[0]?.category ?? wish.category;
  const idea = hunt?.state === "searching" ? hunt.idea : undefined;
  const image = (options[0]?.images ?? (idea?.image ? [idea.image] : [])).find((u) => !broken.includes(u));
  const asked = formatPrice(wish.priceMin, wish.priceMax);
  const range = offerRange(options.flatMap((o) => o.offers));
  const price = range.min === null ? "Prix sur le site" : options.length > 1 ? `dès ${euros(range.min)}` : formatPrice(range.min, range.max);
  const shops = options[0]?.offers ?? [];
  const more = options.length > 1 ? `${options.length} modèles` : shops.length > 1 ? `${shops.length} boutiques` : shops[0]?.shop;
  const note = !hunt ? asked || (CATEGORIES[category] ?? CATEGORIES.OTHER).label
    : hunt.state === "none" ? "Pas trouvé. Précise la marque ?"
    : hunt.state === "limit" ? "Recherche de retour demain"
    : hunt.state === "error" ? "Touche pour réessayer" : null;
  return (
    <button type="button" disabled={disabled || !hunt} aria-busy={searching} onClick={onOpen}
      className={cn("pop flex h-[76px] w-full items-center gap-3 rounded-[24px] bg-white p-2 text-left text-santa-ink outline-none transition-transform enabled:active:scale-[0.98] focus-visible:ring-4 focus-visible:ring-santa-gold", inset ? "pr-16" : "pr-4")}>
      <span aria-hidden className={cn("relative flex h-[60px] w-[60px] shrink-0 items-center justify-center overflow-hidden rounded-[18px] text-[28px] transition-colors duration-300", searching && "skeleton")} style={{ background: image && loaded === image ? "#fff" : TONE[category] ?? TONE.OTHER }}>
        {/* L'emoji reste tant que la photo n'est pas affichée : une boutique lente ne laisse pas un carré vide. */}
        {(!image || loaded !== image) && (CATEGORIES[category] ?? CATEGORIES.OTHER).emoji}
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={image} src={image} alt="" referrerPolicy="no-referrer" onLoad={(e) => (e.currentTarget.naturalWidth > 1 ? setLoaded(image) : setBroken((b) => [...b, image]))} onError={() => setBroken((b) => [...b, image])}
            className={cn("absolute inset-0 h-full w-full object-contain", loaded === image ? "pop" : "opacity-0")} />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16px] font-bold leading-tight">{options.length === 1 ? options[0].name : wish.title}</span>
        {searching ? (
          <span className="mt-2 flex gap-2"><span className="sr-only">Recherche en cours</span>{idea?.price != null ? <span className="text-[14px] leading-none text-santa-ink/75">≈ {euros(idea.price)}</span> : <span aria-hidden className="skeleton h-3.5 w-14 rounded-full bg-santa-pink" />}<span aria-hidden className="skeleton h-3.5 w-24 rounded-full bg-santa-blush" /></span>
        ) : options.length ? (
          <span className="rise mt-1 flex items-baseline gap-2 text-[14px]"><strong className="shrink-0 text-santa-red">{price}</strong>{more && <span className="truncate text-santa-ink/70">{more}</span>}</span>
        ) : <span className="mt-1 block truncate text-[14px] text-santa-ink/70">{note}</span>}
      </span>
    </button>
  );
}

/** Les envies à montrer : une envie apparaît une fois finie (virgule, « et », ou petite pause), jamais au milieu d'un mot. */
export function useSettledWishes(text: string): ParsedWish[] {
  const wishes = parseWishes(text);
  const total = wishes.length;
  const [paused, setPaused] = useState(0);
  useEffect(() => {
    const t = window.setTimeout(() => setPaused(total), 450);
    return () => window.clearTimeout(t);
  }, [text, total]);
  return wishes.slice(0, Math.max(paused, closedWishes(text, total)));
}

export function ParsedWishes({ wishes, className }: { wishes: ParsedWish[]; className?: string }) {
  if (!wishes.length) return null;
  return (
    <ul className={cn("flex flex-wrap gap-2", className)} aria-label="Ce que l'app a compris">
      {wishes.map((w, i) => {
        const price = formatPrice(w.priceMin, w.priceMax);
        return (
          <li key={i} className="pop transition-colors duration-300 inline-flex max-w-full items-center gap-2 rounded-full py-2 pl-3 pr-4 text-[15px] font-bold text-santa-ink" style={{ background: TONE[w.category] }}>
            <span aria-hidden>{CATEGORIES[w.category].emoji}</span>
            <span className="truncate">{w.title}</span>
            {price && <span className="shrink-0 font-normal">{price}</span>}
          </li>
        );
      })}
    </ul>
  );
}
