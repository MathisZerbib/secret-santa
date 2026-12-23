import { useRef, useState } from "react";
import { useRouter } from "next/router";
import { Check, MessageCircleQuestion } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { GiftIdeas } from "@/components/pwa/GiftIdeas";
import { MyGiftReady } from "@/components/pwa/GiftReady";
import { Answers, AskQuestion, questionsUrl, type Questions } from "@/components/pwa/Questions";
import { MyAddress, ShippingLabel } from "@/components/pwa/PostalAddress";
import { Unwrap } from "@/components/pwa/Unwrap";
import { Btn, Empty, LoadError, Spinner, apiCall, useApi } from "@/components/pwa/ui";
import { WishItem, WishTag } from "@/components/pwa/Wishes";
import { formatBudget, formatDate } from "@/lib/secret-santa/format";
import { paperFor } from "@/lib/secret-santa/papers";
import { moodOf, type Occasion } from "@/lib/secret-santa/occasions";

interface Mine {
  drawn: boolean;
  event: { id: string; name: string; imageUrl: string | null; occasion: Occasion; exchangeDate: string; isRemote: boolean };
  myAddress?: string | null;
  assignment?: {
    revealedAt: string | null; ready: boolean; canSetReady: boolean; remade?: boolean;
    receiver: { displayName: string; avatar: string | null; giftPreferences: string | null; hasAccount: boolean; postalAddress: string | null };
    wishlist: WishItem[];
  } | null;
  budget?: { min: number | null; max: number | null; currency: string };
}

/** Le paquet reste fermé à chaque visite : personne ne lit le prénom par-dessus ton épaule. */
export default function Tirage() {
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const { data, loading, failed, denied, reload } = useApi<Mine>(id ? `/api/v2/events/${id}/me` : null);
  const [open, setOpen] = useState(false);
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const wishes = useRef<HTMLElement>(null);
  const ask = useRef<HTMLElement>(null);
  const questions = useApi<Questions>(id ? questionsUrl(id) : null);

  const back = `/evenements/${id}`;
  if (loading) return <AppShell back={back}><Spinner /></AppShell>;
  if (failed || !data) return <AppShell back={back}><LoadError onRetry={reload} denied={denied} /></AppShell>;
  if (!data.drawn) return <AppShell mood={moodOf(data.event.occasion)} back={back}><Empty art="clochettes" title="Pas encore tiré" text="Dès que le tirage est lancé, ton paquet apparaît ici." /></AppShell>;
  const a = data.assignment;
  if (!a) return <AppShell mood={moodOf(data.event.occasion)} back={back}><Empty art="galet-flocon" title="Tu ne fais pas partie de ce tirage" /></AppShell>;

  const name = a.receiver.displayName;
  const { budget } = data;
  const reserve = async (w: WishItem) => {
    setBusyItem(w.id);
    if (await apiCall(`/api/v2/events/${id}/me`, { method: "POST", body: { action: "reserve", itemId: w.id, reserve: !w.reservedByMe } })) await reload();
    setBusyItem(null);
  };

  const scene = (
    <Unwrap
      paper={paperFor(data.event)} name={name} avatar={a.receiver.avatar} back={back} again={!!a.revealedAt}
      note={`${budget && (budget.min || budget.max) ? `Budget : ${formatBudget(budget.min, budget.max, budget.currency)}, pour` : "Pour"} le ${formatDate(data.event.exchangeDate, { weekday: "long", day: "numeric", month: "long" })}`}
      words={a.remade ? { title: "Du nouveau.", text: "Quelqu'un s'est désisté. Oublie le prénom d'avant et rouvre." } : undefined}
      onReveal={async () => !!a.revealedAt || (await apiCall(`/api/v2/events/${id}/me`, { method: "POST", body: { action: "reveal" } })) !== null}
      onOpen={setOpen}
      onWishes={() => wishes.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
    />
  );

  return (
    <AppShell mood={moodOf(data.event.occasion)} title={data.event.name} top={scene}>
      {open && (
        <section ref={wishes} className="scroll-mt-6 pt-10 md:scroll-mt-20">
          {data.event.isRemote && <div className="mb-10"><ShippingLabel name={name} address={a.receiver.postalAddress} onAsk={questions.data?.open ? () => ask.current?.scrollIntoView({ behavior: "smooth", block: "start" }) : undefined} /></div>}
          <h2 className="font-display text-[clamp(2rem,6vw,3.25rem)] leading-none">De quoi {name} a envie</h2>
          {a.receiver.giftPreferences && <blockquote className="mt-5 max-w-[60ch] whitespace-pre-wrap rounded-[28px] bg-santa-pink p-5 text-[18px] leading-relaxed">{a.receiver.giftPreferences}</blockquote>}
          {questions.data && <Answers eventId={data.event.id} name={name} data={questions.data} reload={questions.reload} />}
          {questions.data?.open && (a.wishlist.length === 0 || a.wishlist.length > 2) && <Btn variant="secondary" size="sm" className="mt-5" onClick={() => ask.current?.scrollIntoView({ behavior: "smooth", block: "start" })}><MessageCircleQuestion className="h-4 w-4" />Lui poser une question</Btn>}
          {a.wishlist.length === 0 ? (
            <GiftIdeas name={name} hasAccount={a.receiver.hasAccount} about={a.receiver.giftPreferences} budget={budget} exchangeDate={data.event.exchangeDate} />
          ) : (
            <>
              <p className="mt-4 max-w-[56ch] text-[17px] text-santa-ink/80">Réserve ce que tu prends, pour éviter les doublons. {name} n&apos;en saura rien.</p>
              <div className="settle mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {a.wishlist.map((w) => (
                  <WishTag key={w.id} item={w} extra={w.alsoTaken && <p className="mx-4 mb-4 rounded-[18px] bg-santa-butter px-4 py-3 text-[15px] font-bold">Un proche l&apos;offre aussi. Choisis plutôt une autre envie.</p>} footer={w.reservedByOther
                    ? <span className="ml-auto flex min-h-11 items-center font-bold text-santa-ink/65">Déjà réservé</span>
                    : <Btn size="sm" className="ml-auto" loading={busyItem === w.id} variant={w.reservedByMe ? "green" : "secondary"} aria-pressed={!!w.reservedByMe} onClick={() => reserve(w)}>{w.reservedByMe ? <><Check className="h-4 w-4" />Je l&apos;offre</> : "Je m'en occupe"}</Btn>} />
                ))}
              </div>
            </>
          )}
          {a.canSetReady && <div className="mt-10 max-w-2xl"><MyGiftReady eventId={data.event.id} ready={a.ready} reload={reload} /></div>}
          {questions.data?.open && <AskQuestion ref={ask} eventId={data.event.id} name={name} hasAccount={a.receiver.hasAccount} data={questions.data} reload={questions.reload} />}
          {data.event.isRemote && !data.myAddress && <div className="mt-14 max-w-xl"><MyAddress eventId={data.event.id} address={null} reload={reload} /></div>}
        </section>
      )}
    </AppShell>
  );
}
