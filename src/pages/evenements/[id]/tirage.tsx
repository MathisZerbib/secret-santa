import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/router";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { Bookmark, BookmarkCheck, ChevronLeft, Gift } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import TearTicket from "@/components/bits/TearTicket";
import FlipCard from "@/components/bits/FlipCard";
import ClickSpark, { type ClickSparkHandle } from "@/components/bits/ClickSpark";
import { TagPaper } from "@/components/pwa/GiftTag";
import { Velvet } from "@/components/pwa/Velvet";
import { WishlistItemCard, WishlistItemDetails } from "@/components/pwa/WishlistItemDetails";

const Aurora = dynamic(() => import("@/components/bits/Aurora"), { ssr: false });
const Folder = dynamic(() => import("@/components/bits/Folder"), { ssr: false });
import { Avatar, Btn, Display, Empty, Spinner, apiCall, useApi } from "@/components/pwa/ui";
import { CATEGORIES, formatBudget } from "@/lib/secret-santa/format";

interface WishlistItem {
  id: string; title: string; description: string | null; url: string | null; imageUrl: string | null;
  category: string; priceMin: number | null; priceMax: number | null; reservedByMe: boolean; reservedByOther: boolean;
}
interface Me {
  drawn: boolean;
  assignment?: {
    revealedAt: string | null;
    receiver: { displayName: string; avatar: string | null; giftPreferences: string | null; hasAccount: boolean };
    wishlist: WishlistItem[];
  } | null;
  budget?: { min: number | null; max: number | null; currency: string };
}

/** Écrans 09/10 (tirage et révélation) + 12 (envies du destinataire). */
function Tirage() {
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const { data, loading, reload } = useApi<Me>(id ? `/api/v2/events/${id}/me` : null);
  const [opening, setOpening] = useState(false);
  const [justRevealed, setJustRevealed] = useState(false);
  const [selectedWish, setSelectedWish] = useState<WishlistItem | null>(null);
  const sparkRef = useRef<ClickSparkHandle>(null);

  if (loading || !data) return <AppShell title="Mon tirage" back={`/evenements/${id}`}><Spinner /></AppShell>;
  if (!data.drawn)
    return (
      <AppShell title="Mon tirage" back={`/evenements/${id}`}>
        <Empty art="clochettes" title="Le tirage n'a pas encore eu lieu" text="Tu recevras une notification dès qu'il sera disponible." />
      </AppShell>
    );
  const a = data.assignment;
  if (!a) return <AppShell title="Mon tirage" back={`/evenements/${id}`}><Empty art="galet-flocon" title="Tu ne fais pas partie de ce tirage" /></AppShell>;

  const revealed = !!a.revealedAt || justRevealed;
  const reveal = async () => {
    setOpening(true);
    const ok = await apiCall(`/api/v2/events/${id}/me`, { method: "POST", body: { action: "reveal" } });
    setOpening(false);
    if (ok === null) return;
    setJustRevealed(true);
    setTimeout(() => sparkRef.current?.spark(), 350);
    setTimeout(() => sparkRef.current?.spark(), 900);
  };
  const reserve = async (itemId: string, value: boolean) => {
    const saved = await apiCall(`/api/v2/events/${id}/me`, { method: "POST", body: { action: "reserve", itemId, reserve: value } });
    if (saved) await reload();
    return !!saved;
  };
  const budget = data.budget ? formatBudget(data.budget.min, data.budget.max, data.budget.currency) : null;

  return (
    <AppShell>
      <Link href={`/evenements/${id}`} aria-label="Retour" className="glass fixed left-4 top-[calc(0.75rem+env(safe-area-inset-top))] z-40 rounded-full p-2 text-white"><ChevronLeft className="h-5 w-5" /></Link>
      <section className="relative -mx-4 -mt-2 velvet grain flex min-h-[calc(100dvh-3.5rem)] items-center justify-center overflow-hidden rounded-b-[40px] px-5 pb-10 pt-20 text-center text-white sm:px-8">
        <div className="pointer-events-none absolute inset-0 opacity-50 mix-blend-screen" aria-hidden>
          <Aurora colorStops={["#f7c5cf", "#d9a441", "#1d6b3c"]} amplitude={0.9} blend={0.6} speed={0.6} />
        </div>
        <AnimatePresence mode="wait">
          {!revealed ? (
            <motion.div key="ticket" className="relative flex w-full max-w-xl flex-col items-center justify-center" exit={{ opacity: 0, y: -24, scale: 0.96 }}>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/65">Le secret est prêt</p>
              <h2 className="font-display mt-3 text-[clamp(2.8rem,10vw,4.4rem)] leading-[0.9]">Un cadeau<br /><span className="italic text-santa-pink">t&apos;attend.</span></h2>
              <p className="mt-4 max-w-[34ch] text-sm leading-relaxed text-white/80">Mets-toi à l&apos;abri des regards, puis ouvre ton paquet pour découvrir à qui tu offres.</p>
              <div className="relative mt-10 w-full max-w-[340px]">
                <Velvet name="houx" width={86} shadow={false} priority className="pointer-events-none absolute -right-5 -top-10 z-20 rotate-12" />
                <TearTicket
                  width={340}
                  height={180}
                  stubSize={104}
                  radius={22}
                  background="#fffaf3"
                  stubBackground="#d9a441"
                  color="#3b0509"
                  rotate={-2}
                  disabled={opening}
                  onTear={reveal}
                  ariaLabel="Ouvrir le paquet pour découvrir ton Secret Santa"
                  stub={
                    <div className="flex h-full flex-col items-center justify-center text-santa-dark">
                      <Gift className="h-7 w-7" />
                      <span className="mt-1 text-[10px] font-bold uppercase tracking-wider">Ouvrir</span>
                    </div>
                  }
                >
                  <div className="flex h-full flex-col justify-center px-6 text-left text-santa-dark">
                    <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-santa-red">Une surprise rien qu&apos;à toi</p>
                    <p className="font-display mt-1 text-[30px] leading-none">Ton Secret Santa</p>
                    <p className="mt-3 text-[12px] text-santa-dark/70">{opening ? "Ouverture…" : "Fais glisser le ruban"}</p>
                  </div>
                </TearTicket>
              </div>
              <button onClick={reveal} disabled={opening} className="mt-7 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white/90 backdrop-blur transition hover:bg-white/15">
                {opening ? "On ouvre…" : "Ouvrir tout de suite"}
              </button>
            </motion.div>
          ) : (
            <motion.div key="reveal" className="relative flex w-full max-w-2xl flex-col items-center" initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: "spring", damping: 17, stiffness: 150 }}>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/65">Ton secret est scellé</p>
              <h2 className="font-display mt-2 text-[clamp(2.6rem,9vw,4.5rem)] leading-[0.9]">Cette année,<br /><span className="italic text-santa-pink">tu gâtes…</span></h2>
              <div className="relative mt-8">
              <ClickSpark ref={sparkRef} sparkColor={["#d9a441", "#ffe3a1", "#f7c5cf", "#ffffff"]} sparkCount={18} sparkRadius={110} sparkSize={15} shape="star" duration={900} className="!h-auto !w-auto">
                <FlipCard
                  width={300}
                  height={440}
                  fluid
                  radius={0}
                  background="transparent"
                  shadow={false}
                  glareOpacity={0.12}
                  ariaLabel="Retourner l'étiquette pour voir le budget et ses envies"
                  front={
                    <TagPaper tone="cream">
                      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-santa-dark/55">À offrir cette année</p>
                      <div className="mt-5 rounded-full border-4 border-white/80 shadow-[0_8px_24px_rgba(80,0,10,0.2)]"><Avatar name={a.receiver.displayName} src={a.receiver.avatar} size={76} /></div>
                      <div className="font-display mt-5 flex min-h-[70px] items-center justify-center break-words text-[clamp(2.1rem,9vw,3rem)] leading-[0.95] text-santa-red">
                        {a.receiver.displayName}
                      </div>
                      <p className="mt-4 rounded-full bg-white/55 px-3 py-1.5 text-[11px] font-semibold text-santa-dark/65">Touche pour voir le budget et ses envies</p>
                    </TagPaper>
                  }
                  back={
                    <TagPaper tone="green">
                      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/65">Le petit mémo</p>
                      <p className="mt-5 text-[12px] font-semibold text-white/75">Budget du groupe</p>
                      <p className="font-display mt-1 text-[34px] leading-none text-white">{budget ?? "Libre"}</p>
                      <div className="my-5 h-px w-16 bg-santa-gold/70" />
                      <p className="text-[12px] font-semibold text-white/75">Son petit mot</p>
                      <p className="mt-2 max-w-[22ch] text-[14px] leading-relaxed text-white">{a.receiver.giftPreferences || "Pas de précision. Ses idées sont juste en dessous."}</p>
                      <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.14em] text-white/60">Retourne l&apos;étiquette pour revoir son nom</p>
                    </TagPaper>
                  }
                />
              </ClickSpark>
              <Velvet name="houx" width={104} shadow={false} className="pointer-events-none absolute -right-9 -top-5 z-20 rotate-12" />
              </div>
              <p className="relative mt-6 max-w-[38ch] text-sm leading-relaxed text-white/85">À toi de préparer une belle surprise. Garde son nom pour toi 🤫</p>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {revealed && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}>
            {a.wishlist.length > 0 && (
              <div className="mt-8 flex h-[210px] items-center justify-center rounded-[28px] bg-white/30">
                <Folder
                  items={a.wishlist.slice(0, 5).map((w) => ({ title: w.title, description: `${CATEGORIES[w.category]?.label ?? "Autre"} · ${w.priceMin !== null || w.priceMax !== null ? formatBudget(w.priceMin, w.priceMax) : "prix à préciser"}` }))}
                  label={`Envies de ${a.receiver.displayName}`}
                  color="#0f5b3a"
                  paperColor="#fffaf3"
                  size={0.9}
                  layout="spread"
                  theme="light"
                  variant="solid"
                  frost={0}
                  onItemClick={(_, index) => { if (a.wishlist[index]) setSelectedWish(a.wishlist[index]); }}
                />
              </div>
            )}
            <Display kicker="Sa wishlist" className="mt-6 text-[32px]">Ses envies</Display>
            <p className="mt-1 text-xs text-stone-500">Touche un objet pour ouvrir sa fiche. Réserve une idée pour éviter les doublons ; {a.receiver.displayName} ne le saura jamais.</p>
            <div className="mt-3 space-y-3">
              {a.wishlist.length === 0 ? (
                <Empty art="moufle" title="Pas encore d'idées" text={a.receiver.hasAccount ? "Sa liste est vide pour l'instant." : "Cette personne n'a pas encore de compte."} />
              ) : (
                a.wishlist.map((w) => (
                  <div key={w.id} className="space-y-2">
                    <WishlistItemCard item={w} note={w.reservedByOther ? "Déjà réservé" : w.reservedByMe ? "Réservé par toi" : "Voir les détails →"} onClick={() => setSelectedWish(w)} />
                    <div className="flex justify-end px-3">
                      {w.reservedByOther ? (
                        <p className="text-xs font-medium text-stone-500">Déjà réservé</p>
                      ) : (
                        <Btn variant={w.reservedByMe ? "green" : "ghost"} className="h-9 text-xs" onClick={() => reserve(w.id, !w.reservedByMe)}>
                          {w.reservedByMe ? <><BookmarkCheck className="h-4 w-4" />Réservé par moi</> : <><Bookmark className="h-4 w-4" />Je m&apos;en occupe</>}
                        </Btn>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
            <p className="mt-8 text-center text-sm font-semibold text-santa-red">🤫 Secret bien gardé !</p>
          </motion.div>
      )}
      <WishlistItemDetails
        item={selectedWish}
        onClose={() => setSelectedWish(null)}
        reservation={selectedWish ? selectedWish.reservedByOther ? "other" : selectedWish.reservedByMe ? "mine" : "available" : undefined}
        onToggleReservation={selectedWish && !selectedWish.reservedByOther ? async () => { if (await reserve(selectedWish.id, !selectedWish.reservedByMe)) setSelectedWish(null); } : undefined}
      />
    </AppShell>
  );
}
export default Tirage;
