import { useEffect, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { CATEGORIES, formatPrice } from "@/lib/secret-santa/format";
import { canUseOnDeviceAI, refineWithAI } from "@/lib/secret-santa/wishAI";
import { euros, type Offer } from "@/lib/secret-santa/products";
import { closedWishes, parseWishes, type ParsedWish } from "@/lib/secret-santa/wishes";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { ProductSheet } from "./ProductSheet";
import { TONE } from "./tones";
import { Btn, TextArea, apiCall } from "./ui";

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
  reservedByMe?: boolean;
  reservedByOther?: boolean;
}

/** Une envie, présentée comme une étiquette cadeau. `footer` accueille les actions propres à l'écran. */
export function WishTag({ item, footer }: { item: WishItem; footer?: React.ReactNode }) {
  const cat = CATEGORIES[item.category] ?? CATEGORIES.OTHER;
  const price = formatPrice(item.priceMin, item.priceMax);
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[28px] bg-white">
      <div className="flex gap-4 p-4">
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className={cn("h-20 w-20 shrink-0 rounded-[18px]", item.offers?.length ? "bg-white object-contain" : "bg-santa-blush object-cover")} />
        ) : (
          <span aria-hidden className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[18px] text-[36px]" style={{ background: TONE[item.category] ?? TONE.OTHER }}>{cat.emoji}</span>
        )}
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
  const [hunt, setHunt] = useState<ParsedWish[] | null>(null);
  const [refined, setRefined] = useState<ParsedWish[] | null>(null);
  const [aiStep, setAiStep] = useState<string | null>(null);
  const wishes = refined ?? parseWishes(text);
  const settled = useSettledWishes(text);
  const write = (v: string) => { setText(v); setRefined(null); };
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
    write(failedFrom < 0 ? "" : wishes.slice(failedFrom).map((w) => w.title).join(", "));
    setBusy(false);
    if (failedFrom !== 0) onSaved();
  };
  return (
    <div>
      <TextArea autoFocus={autoFocus} aria-label="Tes envies, en vrac" value={text} disabled={!!aiStep} onChange={(e) => write(e.target.value)} placeholder="Un arbre à chat, une tomme de fromage, un polar à 10 €…" />
      <ParsedWishes wishes={refined ?? settled} className="mt-3" />
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <Btn disabled={!wishes.length || busy || !!aiStep} onClick={() => setHunt(wishes)}>
          <Search className="h-5 w-5" aria-hidden />{wishes.length > 1 ? `Trouver ces ${wishes.length} cadeaux` : "Trouver ce cadeau"}
        </Btn>
        <Btn variant="ghost" loading={busy} disabled={!wishes.length || !!aiStep} onClick={save}>Ajouter sans chercher</Btn>
      </div>
      {hunt && <ProductSheet wishes={hunt} onAdded={onSaved} onClose={(left) => { setHunt(null); write(left.map((w) => w.title).join(", ")); }} />}
      {wishes.length > 0 && !refined && canUseOnDeviceAI() && (
        <div className="mt-3">
          <Btn size="sm" variant="ghost" loading={!!aiStep} onClick={refine}>{aiStep ?? "Trier avec l'IA de mon appareil"}</Btn>
          <p className="px-4 text-[14px] text-santa-ink/75">Gratuit et privé. La première fois, plusieurs centaines de Mo à télécharger.</p>
        </div>
      )}
    </div>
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
