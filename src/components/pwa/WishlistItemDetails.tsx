import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bookmark, BookmarkCheck, ExternalLink, Pencil, X } from "lucide-react";
import { Btn } from "@/components/pwa/ui";
import { CATEGORY_ART } from "@/components/pwa/Illustrations";
import { CATEGORIES, formatBudget } from "@/lib/secret-santa/format";

export interface WishlistDetailItem {
  id?: string;
  title: string;
  description: string | null;
  url: string | null;
  imageUrl: string | null;
  category: string;
  priceMin: number | null;
  priceMax: number | null;
}

interface Props {
  item: WishlistDetailItem | null;
  onClose: () => void;
  onEdit?: () => void;
  reservation?: "available" | "mine" | "other";
  onToggleReservation?: () => void;
}

export function WishlistItemCard({ item, onClick, note }: { item: WishlistDetailItem; onClick: () => void; note?: string }) {
  const art = CATEGORY_ART[item.category] ?? CATEGORY_ART.OTHER;
  const category = CATEGORIES[item.category]?.label ?? "Autre";
  const price = item.priceMin !== null || item.priceMax !== null ? formatBudget(item.priceMin, item.priceMax) : "Prix à préciser";

  return (
    <button type="button" onClick={onClick} className="glass-light flex min-h-[126px] w-full items-center gap-4 rounded-[24px] p-3.5 text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-18px_rgba(120,20,30,0.4)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-santa-red active:scale-[0.99]">
      {item.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.imageUrl} alt="" className="h-[88px] w-[88px] shrink-0 rounded-[18px] bg-white object-cover" loading="lazy" />
      ) : (
        <span className={`flex h-[88px] w-[88px] shrink-0 items-center justify-center rounded-[18px] bg-gradient-to-br ${art.tone} text-4xl`}>{art.emoji}</span>
      )}
      <span className="min-w-0 flex-1">
        <span className="font-display block truncate text-xl leading-tight text-santa-ink">{item.title}</span>
        <span className="mt-1 block text-xs text-stone-500">{category}</span>
        <span className="mt-1 block text-sm font-semibold text-santa-dark">{price}</span>
        {item.description && <span className="mt-1 block line-clamp-2 text-xs text-santa-ink/60">{item.description}</span>}
        <span className="mt-2 block text-xs font-bold text-santa-red">{note ?? "Voir tous les détails →"}</span>
      </span>
    </button>
  );
}

export function WishlistItemDetails({ item, onClose, onEdit, reservation, onToggleReservation }: Props) {
  const onCloseRef = useRef(onClose);
  const isOpen = item !== null;

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  const art = item ? CATEGORY_ART[item.category] ?? CATEGORY_ART.OTHER : CATEGORY_ART.OTHER;
  const category = item ? CATEGORIES[item.category]?.label ?? "Autre" : "";
  const price = item ? formatBudget(item.priceMin, item.priceMax) : "";

  return (
    <AnimatePresence>
      {item && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-[#220509]/70 p-0 backdrop-blur-sm sm:items-center sm:p-5"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
        >
          <motion.section
            role="dialog" aria-modal="true" aria-labelledby="wishlist-item-title"
            className="relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[30px] bg-santa-cream shadow-2xl sm:rounded-[30px]"
            initial={{ y: 32, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 24, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            <div className="relative flex min-h-56 items-center justify-center overflow-hidden bg-white/70">
              {item.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.imageUrl} alt={item.title} className="max-h-[42dvh] w-full object-contain" />
              ) : (
                <div className={`flex h-56 w-full items-center justify-center bg-gradient-to-br ${art.tone} text-7xl`}>{art.emoji}</div>
              )}
              <button type="button" onClick={onClose} aria-label="Fermer le détail" className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-santa-ink shadow-lg">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5 sm:p-7">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-santa-red">{category}</p>
                <h2 id="wishlist-item-title" className="font-display mt-1 text-3xl leading-tight text-santa-ink">{item.title}</h2>
                <p className="mt-2 text-lg font-semibold text-santa-dark">{price || "Prix à préciser"}</p>
              </div>

              <div className="rounded-2xl bg-white/65 p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-santa-ink/50">Détails</p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-santa-ink/80">{item.description || "Aucune précision ajoutée pour cet objet."}</p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                {item.url && (
                  <a href={item.url} target="_blank" rel="noopener noreferrer nofollow" className="flex-1">
                    <Btn block><ExternalLink className="h-4 w-4" />Voir l&apos;objet</Btn>
                  </a>
                )}
                {onEdit && <Btn variant="secondary" onClick={onEdit}><Pencil className="h-4 w-4" />Modifier</Btn>}
                {onToggleReservation && reservation !== "other" && (
                  <Btn variant={reservation === "mine" ? "secondary" : "green"} onClick={onToggleReservation}>
                    {reservation === "mine" ? <><BookmarkCheck className="h-4 w-4" />Annuler ma réservation</> : <><Bookmark className="h-4 w-4" />Je m&apos;en occupe</>}
                  </Btn>
                )}
              </div>
              {reservation === "other" && <p className="text-center text-sm font-medium text-stone-500">Cette idée est déjà réservée par quelqu&apos;un.</p>}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
