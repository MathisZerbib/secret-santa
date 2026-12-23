import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ExternalLink, Pencil } from "lucide-react";
import { CATEGORIES, formatDate, formatPrice } from "@/lib/secret-santa/format";
import { paperById, PAPERS } from "@/lib/secret-santa/papers";
import { euros, offerRange } from "@/lib/secret-santa/products";
import { applyTweaks, notSaid, type Tweak } from "@/lib/secret-santa/refine";
import { parseWishes, type ParsedWish } from "@/lib/secret-santa/wishes";
import { cn } from "@/lib/utils";
import { Gift3D, Scraps } from "./Gift3D";
import { Ideas } from "./Ideas";
import { TweakBar } from "./TweakBar";
import { PhotoPicker } from "./PhotoPicker";
import { TONE } from "./tones";
import { Btn, Sheet, apiCall } from "./ui";
import type { Hunt, Hunts } from "./useHunts";

/** Le prix du milieu, pour comprendre « moins cher » devant une liste. */
const middle = (prices: Array<number | null>) => {
  const known = prices.filter((p) => p !== null).sort((a, b) => a - b);
  return known.length ? known[Math.floor(known.length / 2)] : null;
};
const paper = paperById("pois") ?? PAPERS[0];
const STEPS = ["On fait un tour en boutique", "On regarde les prix", "On choisit une jolie photo", "C'est presque prêt"];
const MISS = {
  none: ["Pas trouvé", "Aucune boutique sûre pour cette recherche. Écris la marque ou le modèle juste au-dessus."],
  limit: ["Assez cherché pour aujourd'hui", "La recherche revient demain. Tu peux quand même ajouter l'envie telle quelle."],
  error: ["La recherche ne répond pas", "Réessaie dans un instant, ou ajoute l'envie telle quelle."],
};

/** Une fiche par envie, à valider avant l'ajout. `onClose` rend les envies qui n'ont pas été ajoutées. */
export function ProductSheet({ wishes, hunts, originOf, onAdded, onClose }: { wishes: ParsedWish[]; hunts: Hunts; originOf?: (w: ParsedWish) => ParsedWish | undefined; onAdded: () => void; onClose: (left: ParsedWish[]) => void }) {
  const [queue, setQueue] = useState(wishes);
  const [i, setI] = useState(0);
  const [option, setOption] = useState(0);
  const [photo, setPhoto] = useState(0);
  const [broken, setBroken] = useState<string[]>([]);
  // Photo choisie par la personne : undefined tant qu'elle n'a rien changé, null si elle n'en veut pas.
  const [own, setOwn] = useState<string | null | undefined>();
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  // La recherche de départ et ses critères : choisir un modèle ne les fait pas oublier.
  const [trail, setTrail] = useState<{ from: ParsedWish; tweaks: Tweak[] }>({ from: originOf?.(wishes[0]) ?? wishes[0], tweaks: [] });
  const skipped = useRef<ParsedWish[]>([]);
  const top = useRef<HTMLDivElement>(null);
  const wish = queue[i];
  const hunt: Hunt = hunts.of(wish) ?? { state: "searching" };
  const result = hunt.state === "found" ? hunt.result : null;
  const options = result?.options ?? [];
  const sheet = options[option] ?? null;

  const { search, choose } = hunts;

  // La fiche affichée et la suivante : on n'attend qu'une fois.
  useEffect(() => {
    for (const n of [i, i + 1]) if (queue[n]) search(queue[n]);
  }, [i, queue, search]);

  const leave = () => onClose([...skipped.current, ...queue.slice(i)]);
  const next = (keep: boolean) => {
    if (keep) skipped.current.push(wish);
    if (i + 1 >= queue.length) return onClose(skipped.current);
    setTrail({ from: originOf?.(queue[i + 1]) ?? queue[i + 1], tweaks: [] });
    setOwn(undefined); setI(i + 1); setOption(0); setPhoto(0); setBroken([]);
    top.current?.closest("[data-scroll]")?.scrollTo({ top: 0 });
  };
  const add = async () => {
    setSaving(true);
    const range = offerRange(sheet?.offers ?? []);
    const body = sheet ? {
      title: sheet.name, description: [sheet.summary, details.length && `À prendre avec : ${details.join(", ")}`].filter(Boolean).join("\n"), category: sheet.category, offers: sheet.offers,
      url: wish.url ?? sheet.offers[0]?.url ?? null, imageUrl: images[shown] ?? null, photos: sheet.images,
      priceMin: range.min ?? wish.priceMin, priceMax: range.max ?? wish.priceMax,
    } : { ...wish, title: [wish.title, wish.wants].filter(Boolean).join(" ") };
    const ok = await apiCall("/api/v2/wishlist", { method: "POST", body });
    setSaving(false);
    if (ok) { onAdded(); next(false); }
  };
  const show = (better: ParsedWish) => {
    setQueue((q) => q.map((w, n) => (n === i ? better : w)));
    setOwn(undefined); setOption(0); setPhoto(0); setBroken([]);
    top.current?.closest("[data-scroll]")?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const pick = (w: ParsedWish) => { choose(w); show(w); };
  // Un autre produit : on repart des suggestions, sans l'ancien budget ni les anciennes précisions.
  const replace = (typed: string) => {
    const w = parseWishes(typed)[0] ?? { ...wish, title: typed, wants: undefined, url: null };
    setTrail({ from: w, tweaks: [] });
    show(w);
  };
  const tweak = (tweaks: Tweak[]) => {
    setTrail((t) => ({ ...t, tweaks }));
    show(applyTweaks(trail.from, tweaks));
  };

  const images = own === null ? [] : [...new Set([...(own ? [own] : []), ...(sheet?.images ?? [])])].filter((u) => !broken.includes(u));
  const shown = Math.min(photo, Math.max(0, images.length - 1));
  const range = offerRange(sheet?.offers ?? []);
  const details = sheet ? notSaid(trail.tweaks, sheet.name) : [];
  const [first, second] = sheet?.offers ?? [];
  const cheapest = first?.price != null && second?.price != null && first.price < second.price ? first.url : null;
  const category = sheet?.category ?? wish.category;
  const cat = CATEGORIES[category] ?? CATEGORIES.OTHER;
  const miss = hunt.state === "none" || hunt.state === "limit" || hunt.state === "error" ? MISS[hunt.state] : null;

  return (
    <Sheet open onClose={leave} title={sheet ? (options.length > 1 ? "Lequel te plaît ?" : "C'est bien ça ?") : miss ? miss[0] : hunt.state === "ideas" ? "Tu penses à quoi ?" : "On te cherche ça"}>
      <div ref={top}>
        {queue.length > 1 && <p className="-mt-3 mb-4 text-[15px] font-bold text-santa-ink/70">Cadeau {i + 1} sur {queue.length}</p>}

        <TweakBar key={`t${i}`} base={trail.from.title} tweaks={trail.tweaks} price={hunt.state === "ideas" ? middle(hunt.ideas.map((x) => x.price)) : range.min} disabled={saving} onChange={tweak} onReplace={replace} />

        {options.length > 1 && (
          <div role="radiogroup" aria-label="Choisir le modèle" className="-mx-5 mb-4 flex snap-x gap-2 overflow-x-auto px-5 pb-1 sm:-mx-8 sm:px-8">
            {options.map((o, n) => {
              const from = offerRange(o.offers).min;
              return (
                <button key={o.name} type="button" role="radio" aria-checked={n === option} onClick={() => { setOption(n); setPhoto(0); setOwn(undefined); }}
                  className={cn("w-[150px] shrink-0 snap-start rounded-[20px] border-[3px] bg-white px-3 py-2.5 text-left outline-none transition focus-visible:ring-4 focus-visible:ring-santa-gold", n === option ? "border-santa-red" : "border-transparent")}>
                  <span className="line-clamp-2 text-[14px] font-bold leading-tight">{o.name}</span>
                  <span className="mt-1 block text-[14px] text-santa-ink/70">{from !== null ? formatPrice(from, from) : "Prix sur le site"}</span>
                </button>
              );
            })}
          </div>
        )}

        {hunt.state === "ideas" && <Ideas narrow key={wish.title} wish={wish} ideas={hunt.ideas} onPick={pick} />}

        {!miss && hunt.state !== "ideas" && (
          <div className="relative overflow-hidden rounded-[28px] transition-colors duration-500" style={{ background: !sheet ? "#ffe9ec" : images.length ? "#fff" : TONE[category] ?? TONE.OTHER }}>
            <div className="flex h-[min(300px,38dvh)] items-center justify-center">
              {!sheet ? <Snowfall /> : images.length ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={images[shown]} src={images[shown]} alt={sheet.name} referrerPolicy="no-referrer" onError={() => setBroken((b) => [...b, images[shown]])} className="pop h-full w-full object-contain p-5" />
              ) : <span aria-hidden className="pop text-[110px] leading-none">{cat.emoji}</span>}
            </div>
            {sheet && <Scraps key={sheet.name} paper={paper} count={26} />}
            {sheet && (
              <button type="button" onClick={() => setPicking(true)} className="absolute left-4 top-4 z-40 inline-flex min-h-11 items-center gap-2 rounded-full bg-santa-ink px-4 text-[14px] font-bold text-white outline-none active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-santa-gold">
                <Pencil className="h-4 w-4" aria-hidden />{images.length ? "Changer la photo" : "Ajouter une photo"}
              </button>
            )}
            {sheet && range.min !== null && (
              <div className="absolute bottom-4 right-4 z-40 -rotate-3">
                <p key={option} className="pop stitch rounded-[20px] bg-santa-red px-5 py-3 font-display text-[26px] leading-none text-white">{formatPrice(range.min, range.max)}</p>
              </div>
            )}
          </div>
        )}

        {images.length > 1 && (
          <div role="radiogroup" aria-label="Choisir la photo" className="mt-3 flex gap-2">
            {images.map((u, n) => (
              <button key={u} type="button" role="radio" aria-checked={n === shown} aria-label={`Photo ${n + 1}`} onClick={() => setPhoto(n)}
                className={cn("h-14 w-14 shrink-0 overflow-hidden rounded-[16px] border-[3px] bg-white outline-none focus-visible:ring-4 focus-visible:ring-santa-gold", n === shown ? "border-santa-red" : "border-transparent")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" referrerPolicy="no-referrer" onError={() => setBroken((b) => [...b, u])} className="h-full w-full object-contain" />
              </button>
            ))}
          </div>
        )}

        <div aria-live="polite">
          {hunt.state === "searching" && <Searching title={wish.title} />}
          {miss && <p className="text-[17px] text-santa-ink/80"><strong className="break-words">« {[wish.title, wish.wants].filter(Boolean).join(" ")} »</strong><br />{hunt.state === "none" && trail.tweaks.length ? "Rien avec tous ces critères. Enlèves-en un, ou change les mots." : miss[1]}</p>}
          {sheet && (
            <div className="rise mt-5">
              <h3 className="break-words font-display text-[30px] leading-[1.02]">{sheet.name}</h3>
              <p className="mt-2 max-w-[56ch] text-[17px] leading-relaxed text-santa-ink/85">{sheet.summary}</p>
              {details.length > 0 && <p className="mt-2 text-[16px] font-bold">À prendre avec : {details.join(", ")}</p>}
              <p className="mt-2 text-[15px] text-santa-ink/70"><span aria-hidden>{cat.emoji} </span>{cat.label}</p>
              <h4 className="mt-6 text-[17px] font-bold">Où l&apos;acheter</h4>
              {sheet.offers.length ? (
                <>
                  <ul className="mt-2 divide-y-2 divide-dashed divide-santa-ink/12 rounded-[24px] bg-white px-4">
                    {sheet.offers.map((o) => (
                      <li key={o.url}>
                        <a href={o.url} target="_blank" rel="noopener noreferrer nofollow" className="flex min-h-[60px] items-center gap-3 py-2 hover:text-santa-red">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-bold">{o.shop}</span>
                            {o.url === cheapest && <span className="block text-[14px] font-bold text-santa-green">Le moins cher</span>}
                          </span>
                          <span className={cn("shrink-0", o.price !== null ? "text-[18px] font-bold" : "text-[14px] text-santa-ink/70")}>{o.price !== null ? euros(o.price) : "Prix sur le site"}</span>
                          <ExternalLink aria-label="Ouvrir la boutique" className="h-4 w-4 shrink-0" />
                        </a>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[14px] text-santa-ink/70">Prix relevés le {formatDate(result?.checkedAt, { day: "numeric", month: "long" })}. Ils peuvent changer.</p>
                </>
              ) : <p className="mt-1 text-santa-ink/75">Pas de boutique sûre trouvée. Tu pourras ajouter un lien toi-même.</p>}
            </div>
          )}
        </div>

        {picking && sheet && (
          <PhotoPicker value={images[shown] ?? null} photos={sheet.images} onClose={() => setPicking(false)}
            onPick={(u) => { setOwn(u && sheet.images.includes(u) ? undefined : u); setPhoto(u ? Math.max(0, sheet.images.filter((x) => !broken.includes(x)).indexOf(u)) : 0); }} />
        )}

        {hunt.state !== "searching" && hunt.state !== "ideas" && (
          <div className="mt-6 flex flex-col gap-2">
            {hunt.state === "error" && <Btn block onClick={() => search(wish, true)}>Réessayer</Btn>}
            <Btn block variant={miss ? "secondary" : "primary"} loading={saving} onClick={add}>{sheet ? "Oui, je l'ajoute" : "Ajouter telle quelle"}</Btn>
            <div className="flex flex-wrap justify-center gap-x-2">
              {i + 1 < queue.length && <Btn size="sm" variant="ghost" disabled={saving} onClick={() => next(true)}>Passer au suivant</Btn>}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}

/** L'attente dure une quinzaine de secondes : tout y respire lentement, rien ne presse. */
function Searching({ title }: { title: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 4600);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div className="mt-6 text-center">
      <p className="break-words text-balance font-display text-[24px] leading-[1.15]">{title}</p>
      <p className="sr-only">Recherche en cours, une quinzaine de secondes.</p>
      <p aria-hidden className="mt-2 grid text-[17px] text-santa-ink/75">
        {STEPS.map((s, n) => <span key={s} className="hush" data-on={n === step || undefined}>{s}</span>)}
      </p>
    </div>
  );
}

/** Le paquet flotte dans une neige de papier, devant un halo qui respire. */
function Snowfall() {
  return (
    <div className="calm h-full w-full">
      <span aria-hidden className="calm__halo" />
      {Array.from({ length: 14 }, (_, n) => (
        <i key={n} aria-hidden className="calm__flake" style={{ left: `${(n * 37 + 6) % 97}%`, width: 5 + ((n * 5) % 8), "--t": `${12 + ((n * 7) % 8)}s`, "--w": `${-((n * 5.3) % 18)}s`, "--x": `${((n * 13) % 44) - 22}px` } as CSSProperties} />
      ))}
      <div className="calm__gift"><Gift3D landed paper={paper} size={112} /></div>
    </div>
  );
}
