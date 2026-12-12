import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/router";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { ExternalLink, BookmarkCheck, Bookmark, ChevronLeft } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import TearTicket from "@/components/bits/TearTicket";
import FlipCard from "@/components/bits/FlipCard";
import ClickSpark, { type ClickSparkHandle } from "@/components/bits/ClickSpark";
import { TagPaper } from "@/components/pwa/GiftTag";
import { Velvet } from "@/components/pwa/Velvet";

const Aurora = dynamic(() => import("@/components/bits/Aurora"), { ssr: false });
const Folder = dynamic(() => import("@/components/bits/Folder"), { ssr: false });
const Shuffle = dynamic(() => import("@/components/bits/Shuffle"), { ssr: false });
import { Avatar, Btn, Card, Display, Empty, Spinner, apiCall, useApi } from "@/components/pwa/ui";
import { CATEGORIES, formatBudget } from "@/lib/secret-santa/format";

interface Me {
  drawn: boolean;
  assignment?: {
    revealedAt: string | null;
    receiver: { displayName: string; avatar: string | null; giftPreferences: string | null; hasAccount: boolean };
    wishlist: Array<{
      id: string; title: string; description: string | null; url: string | null; imageUrl: string | null;
      category: string; priceMin: number | null; priceMax: number | null; reservedByMe: boolean; reservedByOther: boolean;
    }>;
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
    if (await apiCall(`/api/v2/events/${id}/me`, { method: "POST", body: { action: "reserve", itemId, reserve: value } })) reload();
  };
  const budget = data.budget ? formatBudget(data.budget.min, data.budget.max, data.budget.currency) : null;

  return (
    <AppShell>
      <Link href={`/evenements/${id}`} aria-label="Retour" className="glass fixed left-4 top-[calc(0.75rem+env(safe-area-inset-top))] z-40 rounded-full p-2 text-white"><ChevronLeft className="h-5 w-5" /></Link>
      <section className="relative -mx-4 -mt-2 velvet overflow-hidden rounded-b-[40px] px-6 pb-10 pt-20 text-center text-white">
        <div className="pointer-events-none absolute inset-0 opacity-50 mix-blend-screen" aria-hidden>
          <Aurora colorStops={["#f7c5cf", "#d9a441", "#1d6b3c"]} amplitude={0.9} blend={0.6} speed={0.6} />
        </div>
        <AnimatePresence mode="wait">
          {!revealed ? (
            <motion.div key="ticket" className="relative flex min-h-[70dvh] flex-col items-center justify-center" exit={{ opacity: 0, y: -20 }}>
              <h2 className="font-display text-[48px] leading-[0.95]">Ton ticket<br />est arrivé.</h2>
              <p className="mt-3 max-w-[30ch] text-sm text-white/80">Vérifie que personne ne regarde ton écran, puis détache le talon.</p>
              <div className="relative mt-10 w-full max-w-[340px]">
                <Velvet name="noeud" width={92} priority className="pointer-events-none absolute -left-4 -top-12 z-20 -rotate-12" />
                <TearTicket
                  width={340}
                  height={170}
                  stubSize={92}
                  radius={18}
                  background="#fbeee6"
                  stubBackground="#f7c5cf"
                  color="#3b0509"
                  rotate={-3}
                  disabled={opening}
                  onTear={reveal}
                  ariaLabel="Détacher le talon pour découvrir ton Secret Santa"
                  stub={
                    <div className="flex h-full flex-col items-center justify-center text-santa-dark">
                      <span className="font-display text-[30px] leading-none">25</span>
                      <span className="text-[11px] font-semibold">déc.</span>
                    </div>
                  }
                >
                  <div className="flex h-full flex-col justify-center px-6 text-left text-santa-dark">
                    <p className="text-[12px] font-semibold text-santa-dark/60">Admission pour une personne</p>
                    <p className="font-display mt-1 text-[30px] leading-none">Secret Santa</p>
                    <p className="mt-3 text-[12px] text-santa-dark/70">{opening ? "Ouverture…" : "Tire le talon vers la droite"}</p>
                  </div>
                </TearTicket>
              </div>
              <button onClick={reveal} disabled={opening} className="mt-8 text-sm font-semibold text-white/80 underline underline-offset-4">
                Révéler sans déchirer
              </button>
            </motion.div>
          ) : (
            <motion.div key="reveal" className="relative flex flex-col items-center" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", damping: 14 }}>
              <ClickSpark ref={sparkRef} sparkColor={["#d9a441", "#ffe3a1", "#f7c5cf", "#ffffff"]} sparkCount={16} sparkRadius={90} sparkSize={14} shape="star" duration={800} className="!h-auto !w-auto">
                <FlipCard
                  width={270}
                  height={360}
                  radius={0}
                  background="transparent"
                  shadow={false}
                  glareOpacity={0.12}
                  ariaLabel="Retourner l'étiquette pour voir le budget et ses envies"
                  front={
                    <TagPaper tone="cream">
                      <p className="text-[14px] font-semibold text-santa-dark/70">Cette année, tu offres à</p>
                      <div className="mt-4"><Avatar name={a.receiver.displayName} src={a.receiver.avatar} size={64} /></div>
                      <div className="font-display mt-3 min-h-[52px] text-[40px] leading-none text-santa-red">
                        <Shuffle text={a.receiver.displayName} tag="span" shuffleTimes={4} duration={0.5} stagger={0.05} animationMode="evenodd" triggerOnHover={false} triggerOnce threshold={0} rootMargin="0px" scrambleCharset="abcdefghijklmnopqrstuvwxyzéè" />
                      </div>
                      <p className="mt-4 text-[12px] font-semibold text-santa-dark/60">Retourne l&apos;étiquette</p>
                    </TagPaper>
                  }
                  back={
                    <TagPaper tone="pink">
                      <p className="text-[13px] font-semibold text-santa-dark/70">Budget</p>
                      <p className="font-display mt-1 text-[30px] leading-none text-santa-dark">{budget ?? "Libre"}</p>
                      <p className="mt-5 text-[13px] font-semibold text-santa-dark/70">Ses envies en un mot</p>
                      <p className="mt-1 max-w-[18ch] text-[14px] leading-snug text-santa-dark">{a.receiver.giftPreferences || "Rien de précisé. Regarde sa liste plus bas."}</p>
                    </TagPaper>
                  }
                />
              </ClickSpark>
              <Velvet name="houx" width={96} className="absolute -right-2 top-0 z-20 rotate-12" />
              <p className="relative mt-4 text-sm text-white/85">À toi de lui préparer une belle surprise. Personne d&apos;autre ne le sait.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {revealed && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}>
            {a.wishlist.length > 0 && (
              <div className="mt-10 flex h-[180px] items-center justify-center">
                <Folder
                  items={a.wishlist.slice(0, 5).map((w) => ({ title: w.title, description: w.description ?? CATEGORIES[w.category]?.label }))}
                  label={`Envies de ${a.receiver.displayName}`}
                  color="#0f5b3a"
                  paperColor="#fbeee6"
                  size={0.9}
                  layout="spread"
                  theme="light"
                  variant="solid"
                />
              </div>
            )}
            <Display kicker="Sa wishlist" className="mt-6 text-[32px]">Ses envies</Display>
            <p className="mt-1 text-xs text-stone-500">Réserve une idée pour éviter les doublons. {a.receiver.displayName} ne le saura jamais.</p>
            <div className="mt-3 space-y-3">
              {a.wishlist.length === 0 ? (
                <Empty art="moufle" title="Pas encore d'idées" text={a.receiver.hasAccount ? "Sa liste est vide pour l'instant." : "Cette personne n'a pas encore de compte."} />
              ) : (
                a.wishlist.map((w) => (
                  <Card key={w.id} className={w.reservedByOther ? "opacity-50" : ""}>
                    <div className="flex gap-3">
                      {w.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={w.imageUrl} alt="" className="h-16 w-16 rounded-xl object-cover" />
                      ) : (
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-100 to-rose-200 text-3xl">{CATEGORIES[w.category]?.emoji}</div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-lg leading-tight">{w.title}</p>
                        <p className="text-xs text-stone-500">{CATEGORIES[w.category]?.label}{w.priceMin || w.priceMax ? ` · ${formatBudget(w.priceMin, w.priceMax)}` : ""}</p>
                        {w.description && <p className="mt-1 text-sm">{w.description}</p>}
                      </div>
                    </div>
                    <div className="mt-3 flex gap-2">
                      {w.url && (
                        <a href={w.url} target="_blank" rel="noopener noreferrer nofollow" className="flex-1">
                          <Btn block variant="secondary" className="h-10 text-sm"><ExternalLink className="h-4 w-4" />Voir</Btn>
                        </a>
                      )}
                      {w.reservedByOther ? (
                        <p className="flex-1 self-center text-center text-sm text-stone-500">Déjà réservé</p>
                      ) : (
                        <Btn block variant={w.reservedByMe ? "green" : "ghost"} className="h-10 flex-1 text-sm" onClick={() => reserve(w.id, !w.reservedByMe)}>
                          {w.reservedByMe ? <><BookmarkCheck className="h-4 w-4" />Réservé par moi</> : <><Bookmark className="h-4 w-4" />Je m'en occupe</>}
                        </Btn>
                      )}
                    </div>
                  </Card>
                ))
              )}
            </div>
            <p className="mt-8 text-center text-sm font-semibold text-santa-red">🤫 Secret bien gardé !</p>
          </motion.div>
      )}
    </AppShell>
  );
}
export default Tirage;
