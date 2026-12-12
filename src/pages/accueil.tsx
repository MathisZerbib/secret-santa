import Link from "next/link";
import { motion } from "framer-motion";
import { Plus, ChevronRight } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Btn, Card, Display, Empty, Spinner, VelvetHero, useApi } from "@/components/pwa/ui";
import EventCard, { EventSummary } from "@/components/pwa/EventCard";
import { Sparkles, CATEGORY_ART } from "@/components/pwa/Illustrations";
import { Velvet } from "@/components/pwa/Velvet";
import { CATEGORIES, daysUntil, formatDate } from "@/lib/secret-santa/format";

/** Écran 04 — Tableau de bord. */
function Accueil() {
  const me = useApi<{ displayName: string }>("/api/v2/me");
  const events = useApi<EventSummary[]>("/api/v2/events");
  const active = (events.data ?? []).filter((e) => e.status !== "DONE");
  const next = active.filter((e) => daysUntil(e.exchangeDate) >= 0)[0];
  const toReveal = active.filter((e) => e.status === "DRAWN" && e.myStatus === "JOINED" && !e.hasRevealed);
  const days = next ? daysUntil(next.exchangeDate) : null;

  const hero = (
    <VelvetHero className="rounded-b-[40px] px-5 pb-8 pt-[calc(1.25rem+env(safe-area-inset-top))]">
      <Sparkles count={7} />
      <div className="relative mx-auto max-w-lg">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">
          <span>Bonjour {me.data?.displayName ?? ""}</span>
          <span>{formatDate(new Date(), { day: "numeric", month: "short" })}</span>
        </div>
        {next ? (
          <Link href={`/evenements/${next.id}`} className="block">
            <div className="relative mt-4 min-h-[190px]">
              <p className="text-[13px] text-white/80">( prochain échange · {next.name} )</p>
              <p className="font-display mt-1 text-[110px] leading-[0.85] tracking-tight">
                {days === 0 ? "J" : `J-${days}`}
              </p>
              <p className="mt-2 text-sm text-white/80">{formatDate(next.exchangeDate, { weekday: "long", day: "numeric", month: "long" })}</p>
              <motion.div className="absolute -right-1 bottom-0" animate={{ y: [0, -8, 0], rotate: [-2, 3, -2] }} transition={{ repeat: Infinity, duration: 4 }}>
                <Velvet name="cadeau" width={140} priority />
              </motion.div>
            </div>
          </Link>
        ) : (
          <div className="relative mt-4 min-h-[170px]">
            <p className="font-display text-[56px] leading-[0.9]">Joyeux<br /><span className="italic">Noël</span></p>
            <p className="mt-3 max-w-[14rem] text-sm text-white/80">( Crée ton premier Secret Santa et invite tes proches en un lien. )</p>
            <Velvet name="sapin" width={110} priority className="absolute -right-1 -top-2" animate={{ rotate: [-3, 3, -3] }} transition={{ repeat: Infinity, duration: 4 }} />
          </div>
        )}
        <Link href="/evenements/nouveau" className="mt-6 block">
          <Btn block variant="cream"><Plus className="h-5 w-5" /> Créer un Secret Santa</Btn>
        </Link>
      </div>
    </VelvetHero>
  );

  return (
    <AppShell top={hero}>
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

      <div className="mt-6 flex items-end justify-between">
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

      <div className="mt-8 flex items-end justify-between">
        <Display kicker="Ma wishlist" className="text-[32px]">Mes envies</Display>
        <Link href="/wishlist" className="pb-1 text-sm font-bold text-santa-red">Remplir</Link>
      </div>
      <Link href="/wishlist" className="mt-4 grid grid-cols-4 gap-2">
        {Object.entries(CATEGORY_ART).slice(0, 8).map(([k, a]) => (
          <div key={k} className={`flex aspect-square flex-col items-center justify-center rounded-2xl bg-gradient-to-br ${a.tone} shadow-[inset_0_1px_0_#fff]`}>
            <span className="text-3xl drop-shadow-[0_6px_8px_rgba(122,10,20,0.25)]">{a.emoji}</span>
            <span className="mt-1 px-1 text-center text-[9px] font-bold uppercase leading-tight tracking-wide text-santa-ink/60">{CATEGORIES[k].label.split(" ")[0]}</span>
          </div>
        ))}
      </Link>
    </AppShell>
  );
}
export default Accueil;
