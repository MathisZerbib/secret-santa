import { forwardRef, type ReactNode } from "react";
import { MessageCircleQuestion } from "lucide-react";
import { GiftIdeas } from "./GiftIdeas";
import { ShippingLabel } from "./PostalAddress";
import { Btn } from "./ui";
import { WishItem, WishTag } from "./Wishes";

interface Props {
  name: string;
  hasAccount: boolean;
  /** Le mot laissé dans le groupe. */
  about: string | null;
  wishlist: WishItem[];
  budget?: { min: number | null; max: number | null; currency: string };
  exchangeDate: string;
  isRemote: boolean;
  address: string | null;
  /** Aller à la question anonyme. Absent quand on ne peut plus en poser. */
  onAsk?: () => void;
  answers?: ReactNode;
  wishFooter: (w: WishItem) => ReactNode;
  wishExtra?: (w: WishItem) => ReactNode;
  /** Sous les envies : les actions de la personne qui offre. */
  children?: ReactNode;
}

/** Ce que voit la personne qui offre. Partagé par le tirage et par l'aperçu, pour que l'aperçu ne mente jamais. */
export const ReceiverPage = forwardRef<HTMLElement, Props>(function ReceiverPage({ name, hasAccount, about, wishlist, budget, exchangeDate, isRemote, address, onAsk, answers, wishFooter, wishExtra, children }, ref) {
  return (
    <section ref={ref} className="scroll-mt-6 pt-10 md:scroll-mt-20">
      {isRemote && <div className="mb-10"><ShippingLabel name={name} address={address} onAsk={onAsk} /></div>}
      <h2 className="font-display text-[clamp(2rem,6vw,3.25rem)] leading-none">De quoi {name} a envie</h2>
      {about && <blockquote className="mt-5 max-w-[60ch] whitespace-pre-wrap rounded-[28px] bg-santa-pink p-5 text-[18px] leading-relaxed">{about}</blockquote>}
      {answers}
      {onAsk && (wishlist.length === 0 || wishlist.length > 2) && <Btn variant="secondary" size="sm" className="mt-5" onClick={onAsk}><MessageCircleQuestion className="h-4 w-4" />Lui poser une question</Btn>}
      {wishlist.length === 0 ? (
        <GiftIdeas name={name} hasAccount={hasAccount} about={about} budget={budget} exchangeDate={exchangeDate} />
      ) : (
        <>
          <p className="mt-4 max-w-[56ch] text-[17px] text-santa-ink/80">Réserve ce que tu prends, pour éviter les doublons. {name} n&apos;en saura rien.</p>
          <div className="settle mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {wishlist.map((w) => <WishTag key={w.id} item={w} extra={wishExtra?.(w)} footer={wishFooter(w)} />)}
          </div>
        </>
      )}
      {children}
    </section>
  );
});
