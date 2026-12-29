import { useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import Link from "next/link";
import AppShell from "@/components/pwa/AppShell";
import { MyGiftReady } from "@/components/pwa/GiftReady";
import { useMood } from "@/components/pwa/mood";
import { AskQuestion } from "@/components/pwa/Questions";
import { ReceiverPage } from "@/components/pwa/ReceiverPage";
import { Avatar, Btn, Field, LoadError, Select, Spinner, btnClass, useApi } from "@/components/pwa/ui";
import type { WishItem } from "@/components/pwa/Wishes";
import { toast } from "@/hooks/use-toast";
import { moodOf, WORDS, type Occasion } from "@/lib/secret-santa/occasions";

interface Group { id: string; name: string; myStatus: string | null; unveiled: boolean }
interface Detail {
  event: { occasion: Occasion; status: string; exchangeDate: string; budgetMin: number | null; budgetMax: number | null; currency: string; isRemote: boolean };
  me: { giftPreferences: string | null; postalAddress: string | null } | null;
  participants: Array<{ displayName: string; avatar: string | null; isMe: boolean }>;
}

const BACK = "/wishlist";
/** État neutre, écrit en dur : l'aperçu ne doit rien dire de ce que la vraie personne a fait. */
const NO_QUESTIONS = { open: true, myName: "", received: [], asked: [] };
const nothing = async () => {};
/** Sans groupe, il n'y a pas de date : assez loin pour ne pas parler d'urgence. */
const LATER = new Date(Date.now() + 60 * 86_400_000).toISOString();

/** Ma page, telle que la voit la personne qui me tire. Uniquement avec mes propres données : aucun appel ne touche au tirage. */
export default function Apercu() {
  const groups = useApi<Group[]>("/api/v2/events");
  const wishes = useApi<WishItem[]>("/api/v2/wishlist");
  const account = useApi<{ displayName: string; avatar: string | null }>("/api/v2/me");
  const [chosen, setChosen] = useState<string | null>(null);
  const mine = (groups.data ?? []).filter((g) => g.myStatus && g.myStatus !== "DECLINED" && !g.unveiled);
  const group = mine.find((g) => g.id === chosen) ?? mine[0];
  const detail = useApi<Detail>(group ? `/api/v2/events/${group.id}` : null);
  const ask = useRef<HTMLElement>(null);
  const all = [groups, wishes, account, detail];

  if (all.some((r) => r.loading)) return <AppShell back={BACK}><Spinner /></AppShell>;
  if (all.some((r) => r.failed) || !wishes.data || !account.data) return <AppShell back={BACK}><LoadError onRetry={() => all.forEach((r) => void r.reload())} /></AppShell>;

  const event = detail.data?.event;
  const place = detail.data?.participants.find((p) => p.isMe);
  const { displayName: name, avatar } = place ?? account.data;
  const about = detail.data?.me?.giftPreferences ?? null;

  return (
    <AppShell mood={event && moodOf(event.occasion)} title="Aperçu de ta page" back={BACK}>
      <Intro avatar={<Avatar name={name} src={avatar} size={64} />} group={group}>
        {mine.length > 1 && <div className="mt-4 max-w-sm"><Field label="Dans quel groupe ?"><Select value={group.id} onChange={(e) => setChosen(e.target.value)}>{mine.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field></div>}
        {event?.status === "OPEN" && <Link href={`/evenements/${group.id}`} className={btnClass({ variant: "secondary", size: "sm" }, "mt-4")}>{about ? "Modifier mon mot dans le groupe" : "Laisser un mot dans le groupe"}</Link>}
      </Intro>

      <ReceiverPage
        name={name} hasAccount about={about} wishlist={wishes.data} exchangeDate={event?.exchangeDate ?? LATER}
        budget={event && { min: event.budgetMin, max: event.budgetMax, currency: event.currency }}
        isRemote={!!event?.isRemote} address={detail.data?.me?.postalAddress ?? null}
        onAsk={() => ask.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
        wishFooter={() => <JustShown className="ml-auto"><Btn size="sm" variant="secondary">Je m&apos;en occupe</Btn></JustShown>}
      >
        <JustShown>
          <div className="mt-10 max-w-2xl"><MyGiftReady eventId="" ready={false} reload={nothing} /></div>
          <AskQuestion ref={ask} eventId="" name={name} hasAccount data={NO_QUESTIONS} reload={nothing} />
        </JustShown>
      </ReceiverPage>
    </AppShell>
  );
}

function Intro({ avatar, group, children }: { avatar: ReactNode; group?: Group; children: ReactNode }) {
  const { santa } = WORDS[useMood()];
  return (
    <section className="flex flex-col gap-4 rounded-[28px] bg-santa-butter p-5 sm:flex-row sm:p-6">
      {avatar}
      <div className="min-w-0 flex-1">
        <p className="max-w-[60ch] text-[19px] font-bold">{group ? `Voici ce que ton ${santa} voit après avoir découvert ton prénom.` : `Tu n'as pas de groupe en cours. Voici ce que verra ton prochain ${santa}.`}</p>
        <p className="mt-1 max-w-[60ch]">Pour garder la surprise, l&apos;aperçu ne te dit pas si un cadeau est déjà réservé ou prêt. Les questions qu&apos;on t&apos;a posées n&apos;y sont pas non plus.</p>
        {children}
      </div>
    </section>
  );
}

/** Les boutons de la personne qui offre : visibles, mais sans effet ici. */
function JustShown({ className, children }: { className?: string; children: ReactNode }) {
  const { santa } = WORDS[useMood()];
  const stop = (e: SyntheticEvent) => {
    if (e.type === "click" && !(e.target as Element).closest("button")) return;
    e.preventDefault();
    e.stopPropagation();
    toast({ title: "C'est un aperçu", description: `Ce bouton ne marche que pour ton ${santa}.` });
  };
  return <div className={className} onClickCapture={stop} onSubmitCapture={stop}>{children}</div>;
}
