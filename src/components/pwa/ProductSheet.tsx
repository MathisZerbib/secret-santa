import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ExternalLink, Pencil } from "lucide-react";
import { CATEGORIES, formatDate, formatPrice } from "@/lib/secret-santa/format";
import { papersOf } from "@/lib/secret-santa/papers";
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
import { useMood } from "./mood";

/** Le prix du milieu, pour comprendre « moins cher » devant une liste. */
const middle = (prices: Array<number | null>) => {
  const known = prices.filter((p) => p !== null).sort((a, b) => a - b);
  return known.length ? known[Math.floor(known.length / 2)] : null;
};
const STEPS = ["On fait un tour en boutique", "On regarde les prix", "On choisit une jolie photo", "C'est presque prêt"];
const MISS = {
  none: ["Pas trouvé", "Aucune boutique sûre pour cette recherche. Écris la marque ou le modèle juste au-dessus."],
  limit: ["Assez cherché pour aujourd'hui", "La recherche revient demain. Tu peux quand même ajouter l'envie telle quelle."],
  error: ["La recherche ne répond pas", "Réessaie dans un instant, ou ajoute l'envie telle quelle."],
};

/** Une fiche par envie, à valider avant l'ajout. `onClose` rend les envies qui n'ont pas été ajoutées. */
export function ProductSheet({ wishes, hunts, originOf, onAdded, onClose }: { wishes: ParsedWish[]; hunts: Hunts; originOf?: (w: ParsedWish) => ParsedWish | undefined; onAdded: () => void; onClose: (left: ParsedWish[]) => void }) {
  const mood = useMood();
  const [queue, setQueue] = useState(wishes);
  const [i, setI] = useState(0);
  // Repérés par leur adresse : de nouvelles boutiques arrivent sans déplacer ce que la personne regarde.
  const [anchor, setAnchor] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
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
  const option = Math.max(0, options.findIndex((o) => o.offers.some((x) => x.url === anchor)));
  const sheet = options[option] ?? null;
  const more = hunt.state === "found" && hunt.more;
  const idea = hunt.state === "searching" ? hunt.idea : undefined;

  const { search, choose, complete } = hunts;
  const seen = sheet?.offers[0]?.url;
  if (seen && !options.some((o) => o.offers.some((x) => x.url === anchor))) setAnchor(seen);

  // La fiche affichée et la suivante : on n'attend qu'une fois.
  useEffect(() => {
    for (const n of [i, i + 1]) if (queue[n]) search(queue[n]);
  }, [i, queue, search]);

  const leave = () => onClose([...skipped.current, ...queue.slice(i)]);
  const next = (keep: boolean) => {
    if (keep) skipped.current.push(wish);
    if (i + 1 >= queue.length) return onClose(skipped.current);
    setTrail({ from: originOf?.(queue[i + 1]) ?? queue[i + 1], tweaks: [] });
    setOwn(undefined); setI(i + 1); setAnchor(null); setPhoto(null); setBroken([]);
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
    const ok = await apiCall<{ id: string }>("/api/v2/wishlist", { method: "POST", body });
    setSaving(false);
    if (!ok) return;
    onAdded();
    next(false);
    if (!sheet || !more) return;
    // Ajoutée sans attendre : les dernières boutiques la rejoignent dès qu'elles sont lues.
    const mine = sheet.offers.map((o) => o.url);
    const full = (await complete(wish))?.options.find((o) => o.offers.some((x) => mine.includes(x.url)));
    if (!full || full.offers.length <= mine.length) return;
    const all = offerRange(full.offers);
    if (await apiCall(`/api/v2/wishlist/${ok.id}`, { method: "PATCH", quiet: true, body: { offers: full.offers, photos: full.images, priceMin: all.min ?? body.priceMin, priceMax: all.max ?? body.priceMax } })) onAdded();
  };
  const show = (better: ParsedWish) => {
    setQueue((q) => q.map((w, n) => (n === i ? better : w)));
    setOwn(undefined); setAnchor(null); setPhoto(null); setBroken([]);
    top.current?.closest("[data-scroll]")?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const pick: Hunts["choose"] = (w, from) => { choose(w, from); show(w); };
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

  const images = own === null ? [] : [...new Set([...(own ? [own] : []), ...(sheet?.images ?? (idea?.image ? [idea.image] : []))])].filter((u) => !broken.includes(u));
  const shown = Math.max(0, images.indexOf(photo ?? ""));
  const ready = !!images.length && loaded === images[shown];
  const settled = ready || (!!sheet && !images.length && !more);
  const range = offerRange(sheet?.offers ?? []);
  const details = sheet ? notSaid(trail.tweaks, sheet.name) : [];
  const [first, second] = sheet?.offers ?? [];
  const cheapest = first?.price != null && second?.price != null && first.price < second.price ? first.url : null;
  const category = sheet?.category ?? wish.category;
  const cat = CATEGORIES[category] ?? CATEGORIES.OTHER;
  const miss = hunt.state === "none" || hunt.state === "limit" || hunt.state === "error" ? MISS[hunt.state] : null;

  // Un modèle déjà choisi : les voisins vont en bas, pour ne pas pousser la fiche pendant qu'on la lit.
  const precise = hunt.state === "found" && !!hunt.idea;
  const models = options.length > 1 && (
    <div role="radiogroup" aria-label="Choisir le modèle" className="-mx-5 mb-4 flex snap-x gap-2 overflow-x-auto px-5 pb-1 sm:-mx-8 sm:px-8">
      {options.map((o, n) => {
        const from = offerRange(o.offers).min;
        return (
          <button key={o.name} type="button" role="radio" aria-checked={n === option} onClick={() => { setAnchor(o.offers[0]?.url ?? null); setPhoto(null); setOwn(undefined); if (precise) top.current?.closest("[data-scroll]")?.scrollTo({ top: 0, behavior: "smooth" }); }}
            className={cn("w-[150px] shrink-0 snap-start rounded-[20px] border-[3px] bg-white px-3 py-2.5 text-left outline-none transition focus-visible:ring-4 focus-visible:ring-santa-gold", n === option ? "border-santa-red" : "border-transparent")}>
            <span className="line-clamp-2 text-[14px] font-bold leading-tight">{o.name}</span>
            <span className="mt-1 block text-[14px] text-santa-ink/70">{from !== null ? formatPrice(from, from) : "Prix sur le site"}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <Sheet open onClose={leave} title={sheet ? (options.length > 1 && !precise ? "Lequel te plaît ?" : "C'est bien ça ?") : miss ? miss[0] : hunt.state === "ideas" ? "Tu penses à quoi ?" : idea ? "Bon choix !" : "On te cherche ça"}>
      <div ref={top}>
        {queue.length > 1 && <p className="-mt-3 mb-4 text-[15px] font-bold text-santa-ink/70">Cadeau {i + 1} sur {queue.length}</p>}

        <TweakBar key={`t${i}`} base={trail.from.title} tweaks={trail.tweaks} price={hunt.state === "ideas" ? middle(hunt.ideas.map((x) => x.price)) : range.min} disabled={saving} onChange={tweak} onReplace={replace} />

        {!precise && models}

        {hunt.state === "ideas" && <Ideas narrow key={wish.title} wish={wish} ideas={hunt.ideas} more={hunt.more} onPick={pick} />}

        {!miss && hunt.state !== "ideas" && (
          <div className="relative overflow-hidden rounded-[28px] transition-colors duration-500" style={{ background: !settled ? "rgb(var(--s-blush))" : images.length ? "#fff" : TONE[category] ?? TONE.OTHER }}>
            <div className="relative flex h-[min(300px,38dvh)] items-center justify-center">
              {/* Le paquet reste jusqu'à ce que la photo soit vraiment affichée. */}
              <div className="absolute inset-0 transition-[opacity,visibility] duration-700" style={settled ? { opacity: 0, visibility: "hidden" } : undefined}><Snowfall /></div>
              {images.length ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={images[shown]} src={images[shown]} alt={sheet?.name ?? idea?.name ?? ""} referrerPolicy="no-referrer" onError={() => setBroken((b) => [...b, images[shown]])} onLoad={(e) => (e.currentTarget.naturalWidth > 1 ? setLoaded(images[shown]) : setBroken((b) => [...b, images[shown]]))} className={cn("bloom relative h-full w-full object-contain p-5", !ready && "bloom--wait")} />
              ) : settled && <span aria-hidden className="pop text-[110px] leading-none">{cat.emoji}</span>}
            </div>
            {sheet && settled && <Scraps key={wish.title} paper={papersOf(mood)[2]} count={26} />}
            {sheet && settled && (
              <button type="button" onClick={() => setPicking(true)} className="absolute left-4 top-4 z-40 inline-flex min-h-11 items-center gap-2 rounded-full bg-santa-ink px-4 text-[14px] font-bold text-white outline-none active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-santa-gold">
                <Pencil className="h-4 w-4" aria-hidden />{images.length ? "Changer la photo" : "Ajouter une photo"}
              </button>
            )}
            {(range.min !== null || idea?.price != null) && (
              <div className="absolute bottom-4 right-4 z-40 -rotate-3">
                <p className="pop stitch rounded-[20px] bg-santa-red px-5 py-3 font-display text-[26px] leading-none text-white">{range.min !== null ? formatPrice(range.min, range.max) : `≈ ${euros(idea?.price ?? 0)}`}</p>
              </div>
            )}
          </div>
        )}

        {images.length > 1 && (
          <div role="radiogroup" aria-label="Choisir la photo" className="mt-3 flex gap-2">
            {images.map((u, n) => (
              <button key={u} type="button" role="radio" aria-checked={n === shown} aria-label={`Photo ${n + 1}`} onClick={() => setPhoto(u)}
                className={cn("h-14 w-14 shrink-0 overflow-hidden rounded-[16px] border-[3px] bg-white outline-none focus-visible:ring-4 focus-visible:ring-santa-gold", n === shown ? "border-santa-red" : "border-transparent")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" referrerPolicy="no-referrer" onError={() => setBroken((b) => [...b, u])} className="h-full w-full object-contain" />
              </button>
            ))}
          </div>
        )}

        <div aria-live="polite">
          {hunt.state === "searching" && <Searching title={idea?.name ?? wish.title} />}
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
                      <li key={o.url} className="rise">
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
                    {more && <ShopRow label="On regarde ailleurs" />}
                  </ul>
                  <p className="mt-2 text-[14px] text-santa-ink/70">Prix relevés le {formatDate(result?.checkedAt, { day: "numeric", month: "long" })}. Ils peuvent changer.</p>
                </>
              ) : <p className="mt-1 text-santa-ink/75">Pas de boutique sûre trouvée. Tu pourras ajouter un lien toi-même.</p>}
            </div>
          )}
        </div>

        {precise && models && !more && <div className="rise mt-6"><h4 className="mb-2 text-[17px] font-bold">Tu hésites ? Modèles proches</h4>{models}</div>}

        {picking && sheet && (
          <PhotoPicker value={images[shown] ?? null} photos={sheet.images} onClose={() => setPicking(false)}
            onPick={(u) => { setOwn(u && sheet.images.includes(u) ? undefined : u); setPhoto(u); }} />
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

/** La fiche est déjà là, à sa place : le nom d'abord, puis la photo et les boutiques quand elles arrivent. */
function Searching({ title }: { title: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 3600);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div className="rise mt-5">
      <h3 className="break-words font-display text-[30px] leading-[1.02]">{title}</h3>
      <p className="sr-only">On cherche les boutiques.</p>
      <p aria-hidden className="mt-2 grid text-[17px] text-santa-ink/75">
        {STEPS.map((s, n) => <span key={s} className="hush" data-on={n === step || undefined}>{s}</span>)}
      </p>
      <ul aria-hidden className="mt-6 divide-y-2 divide-dashed divide-santa-ink/12 rounded-[24px] bg-white px-4"><ShopRow /><ShopRow /></ul>
    </div>
  );
}

/** La place d'une boutique qui arrive. */
function ShopRow({ label }: { label?: string }) {
  return (
    <li className="flex min-h-[60px] items-center gap-3 py-2 text-[15px] text-santa-ink/70">
      <span className="min-w-0 flex-1">{label ?? <span className="skeleton block h-4 w-32 rounded-full bg-santa-blush" />}</span>
      <span aria-hidden className="skeleton h-4 w-16 rounded-full bg-santa-pink" />
    </li>
  );
}

/** Le paquet flotte dans une neige de papier (des confettis hors Noël), devant un halo qui respire. */
function Snowfall() {
  const mood = useMood();
  return (
    <div className="calm h-full w-full">
      <span aria-hidden className="calm__halo" />
      {Array.from({ length: 14 }, (_, n) => (
        <i key={n} aria-hidden className="calm__flake" style={{ left: `${(n * 37 + 6) % 97}%`, width: 5 + ((n * 5) % 8), "--t": `${12 + ((n * 7) % 8)}s`, "--w": `${-((n * 5.3) % 18)}s`, "--x": `${((n * 13) % 44) - 22}px` } as CSSProperties} />
      ))}
      <div className="calm__gift"><Gift3D landed paper={papersOf(mood)[2]} size={112} /></div>
    </div>
  );
}
