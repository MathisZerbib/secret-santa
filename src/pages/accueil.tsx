import AppShell from "@/components/pwa/AppShell";
import EventCard, { EventSummary } from "@/components/pwa/EventCard";
import { Sparkles } from "@/components/pwa/Illustrations";
import { Btn, Card, Display, Empty, Spinner, VelvetHero, apiCall, useApi } from "@/components/pwa/ui";
import { Velvet } from "@/components/pwa/Velvet";
import { WishlistDetailItem, WishlistItemCard, WishlistItemDetails } from "@/components/pwa/WishlistItemDetails";
import { daysUntil, formatDate } from "@/lib/secret-santa/format";
import { motion } from "framer-motion";
import { ChevronRight, Plus } from "lucide-react";
import { useState } from "react";
import Link from "next/link";

interface HomeWishItem extends WishlistDetailItem {
  id: string;
  reservedByMe?: boolean;
  reservedByOther?: boolean;
}
interface DrawDetails {
  assignment?: {
    receiver: { displayName: string };
    wishlist: HomeWishItem[];
  } | null;
}

/** Écran 04 — Tableau de bord. */
function Accueil() {
  const me = useApi<{ displayName: string }>("/api/v2/me");
  const events = useApi<EventSummary[]>("/api/v2/events");
  const ownWishlist = useApi<HomeWishItem[]>("/api/v2/wishlist");
  const active = (events.data ?? []).filter((e) => e.status !== "DONE");
  const next = active.filter((e) => daysUntil(e.exchangeDate) >= 0)[0];
  const toReveal = active.filter((e) => e.status === "DRAWN" && e.myStatus === "JOINED" && !e.hasRevealed);
  const revealedEvent = active.find((e) => e.status === "DRAWN" && e.myStatus === "JOINED" && e.hasRevealed);
  const gift = useApi<DrawDetails>(revealedEvent ? `/api/v2/events/${revealedEvent.id}/me` : null);
  const [selectedWish, setSelectedWish] = useState<HomeWishItem | null>(null);
  const [selectedWishIsGift, setSelectedWishIsGift] = useState(false);
  const days = next ? daysUntil(next.exchangeDate) : null;

  const toggleReservation = async () => {
    if (!selectedWish?.id || !revealedEvent) return;
    const saved = await apiCall(`/api/v2/events/${revealedEvent.id}/me`, {
      method: "POST",
      body: { action: "reserve", itemId: selectedWish.id, reserve: !selectedWish.reservedByMe },
    });
    if (saved) {
      setSelectedWish(null);
      gift.reload();
    }
  };

  const hero = (
    <VelvetHero className="rounded-b-[40px] px-5 pb-8 pt-[calc(1.25rem+env(safe-area-inset-top))]">
      <Sparkles count={7} />
      <div className="relative mx-auto max-w-lg lg:max-w-6xl">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">
          <span>Bonjour {me.data?.displayName ?? ""}</span>
          <span>{formatDate(new Date(), { day: "numeric", month: "short" })}</span>
        </div>
        <div className="relative mt-4 lg:grid lg:grid-cols-[1fr_0.8fr] lg:items-center lg:gap-10">
          <div className="relative z-10">
            {next ? (
              <Link href={`/evenements/${next.id}`} className="block max-w-[74%] lg:max-w-none">
                <p className="text-[13px] text-white/80">( prochain échange · {next.name} )</p>
                <p className="font-display mt-1 text-[clamp(5rem,15vw,7rem)] leading-[0.85] tracking-tight">
                  {days === 0 ? "J" : `J-${days}`}
                </p>
                <p className="mt-2 text-sm text-white/80">{formatDate(next.exchangeDate, { weekday: "long", day: "numeric", month: "long" })}</p>
              </Link>
            ) : (
              <>
                <p className="font-display max-w-[70%] text-[56px] leading-[0.9] lg:max-w-none lg:text-[76px]">Joyeux<br /><span className="italic">Noël</span></p>
                <p className="mt-3 max-w-[70%] text-sm text-white/80 lg:max-w-[22rem]">( Crée ton premier Secret Santa et invite tes proches en un lien. )</p>
              </>
            )}
            <Link href="/evenements/nouveau" className="mt-6 block max-w-lg">
              <Btn block variant="cream"><Plus className="h-5 w-5" /> Créer un Secret Santa</Btn>
            </Link>
          </div>
          <div className="pointer-events-none absolute right-0 top-5 lg:hidden">
            {next ? <Velvet name="cadeau" width={104} priority /> : <Velvet name="sapin" width={90} priority />}
          </div>
          <div className="pointer-events-none relative hidden h-[250px] lg:block lg:h-[280px]">
            {next ? (
              <motion.div className="absolute inset-0 flex items-center justify-center" animate={{ y: [0, -8, 0], rotate: [-2, 3, -2] }} transition={{ repeat: Infinity, duration: 4 }}>
                <Velvet name="cadeau" width={250} priority />
              </motion.div>
            ) : (
              <Velvet name="sapin" className="absolute right-10 top-1/2 w-[210px] -translate-y-1/2" priority animate={{ rotate: [-3, 3, -3] }} transition={{ repeat: Infinity, duration: 4 }} />
            )}
          </div>
        </div>
      </div>
    </VelvetHero>
  );

  return (
    <AppShell top={hero} wide>
      {toReveal.map((e) => (
        <Link key={e.id} href={`/evenements/${e.id}/tirage`}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <Card className="mt-4 flex items-center gap-3 !bg-gradient-to-r from-amber-50/90 to-rose-50/90">
              <Velvet name="enveloppe" width={52} shadow={false} animate={{ rotate: [-8, 8, -8] }} transition={{ repeat: Infinity, duration: 1.6 }} />
              <div className="flex-1">
                <p className="font-display text-xl">Ton tirage est prêt</p>
                <p className="text-sm text-stone-600">{e.name} · découvre à qui tu offres</p>
              </div>
              <ChevronRight className="h-5 w-5 text-santa-red" />
            </Card>
          </motion.div>
        </Link>
      ))}

      <div className="mt-7 space-y-8">
        {revealedEvent && (
          <section>
            <div className="flex items-end justify-between gap-3">
              <Display kicker={`Ton cadeau · ${revealedEvent.name}`} className="text-[32px]">Envies de {gift.data?.assignment?.receiver.displayName ?? "la personne tirée"}</Display>
              <Link href={`/evenements/${revealedEvent.id}/tirage`} className="shrink-0 pb-1 text-sm font-bold text-santa-red">Tout voir</Link>
            </div>
            {gift.loading ? <div className="mt-4"><Spinner /></div> : gift.data?.assignment?.wishlist.length ? (
              <div className="mt-4 grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
                {gift.data.assignment.wishlist.slice(0, 3).map((item) => (
                  <WishlistItemCard key={item.id} item={item} note={item.reservedByOther ? "Déjà réservé" : item.reservedByMe ? "Réservé par toi" : "Voir et réserver →"} onClick={() => { setSelectedWish(item); setSelectedWishIsGift(true); }} />
                ))}
              </div>
            ) : (
              <Empty art="galet-flocon" title="Pas encore d'envies" text="La personne que tu as tirée n'a pas encore ajouté d'idée à sa liste." />
            )}
          </section>
        )}

        <section>
          <div className="flex items-end justify-between">
            <Display kicker="Mes Secret Santa" className="text-[32px]">En cours</Display>
            <Link href="/evenements" className="pb-1 text-sm font-bold text-santa-red">Tout voir</Link>
          </div>
          <div className="mt-4 space-y-3">
            {events.loading ? (
              <Spinner />
            ) : active.length ? (
              active.slice(0, 3).map((e, i) => (
                <motion.div key={e.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                  <EventCard e={e} />
                </motion.div>
              ))
            ) : (
              <Empty art="sapin" title="Aucun Secret Santa" text="Crée le tien ou ouvre le lien d'invitation reçu." />
            )}
          </div>
        </section>

        <section>
          <div className="flex items-end justify-between">
            <Display kicker="Ma wishlist" className="text-[32px]">Mes envies</Display>
            <Link href="/wishlist" className="pb-1 text-sm font-bold text-santa-red">{ownWishlist.data?.length ? "Tout voir" : "Ajouter"}</Link>
          </div>
          {ownWishlist.loading ? <div className="mt-4"><Spinner /></div> : ownWishlist.data?.length ? (
            <div className="mt-4 grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
              {ownWishlist.data.slice(0, 3).map((item) => <WishlistItemCard key={item.id} item={item} onClick={() => { setSelectedWish(item); setSelectedWishIsGift(false); }} />)}
            </div>
          ) : (
            <Card className="mt-4 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-santa-ink/70">Ajoute quelques idées pour aider ton Secret Santa à trouver le bon cadeau.</p>
              <Link href="/wishlist" className="shrink-0"><Btn><Plus className="h-4 w-4" />Ajouter une envie</Btn></Link>
            </Card>
          )}
        </section>
      </div>
      <WishlistItemDetails
        item={selectedWish}
        onClose={() => setSelectedWish(null)}
        reservation={selectedWishIsGift ? selectedWish?.reservedByOther ? "other" : selectedWish?.reservedByMe ? "mine" : "available" : undefined}
        onToggleReservation={selectedWishIsGift ? toggleReservation : undefined}
      />
    </AppShell>
  );
}
export default Accueil;
