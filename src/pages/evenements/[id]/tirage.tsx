import { useState } from "react";
import { useRouter } from "next/router";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { ExternalLink, BookmarkCheck, Bookmark, ChevronLeft } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { GiftBox, Bauble, Sparkles, Ribbon } from "@/components/pwa/Illustrations";
import { Avatar, Btn, Card, Display, Empty, Spinner, VelvetHero, apiCall, useApi } from "@/components/pwa/ui";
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

  if (loading || !data) return <AppShell title="Mon tirage" back={`/evenements/${id}`}><Spinner /></AppShell>;
  if (!data.drawn)
    return (
      <AppShell title="Mon tirage" back={`/evenements/${id}`}>
        <Empty emoji="⏳" title="Le tirage n'a pas encore eu lieu" text="Tu recevras une notification dès qu'il sera disponible." />
      </AppShell>
    );
  const a = data.assignment;
  if (!a) return <AppShell title="Mon tirage" back={`/evenements/${id}`}><Empty emoji="🤷" title="Tu ne fais pas partie de ce tirage" /></AppShell>;

  const revealed = !!a.revealedAt || justRevealed;
  const reveal = async () => {
    setOpening(true);
    await new Promise((r) => setTimeout(r, 1600));
    await apiCall(`/api/v2/events/${id}/me`, { method: "POST", body: { action: "reveal" } });
    setJustRevealed(true);
    setOpening(false);
  };
  const reserve = async (itemId: string, value: boolean) => {
    if (await apiCall(`/api/v2/events/${id}/me`, { method: "POST", body: { action: "reserve", itemId, reserve: value } })) reload();
  };

  return (
    <AppShell>
      <Link href={`/evenements/${id}`} aria-label="Retour" className="glass fixed left-4 top-[calc(0.75rem+env(safe-area-inset-top))] z-40 rounded-full p-2 text-white"><ChevronLeft className="h-5 w-5" /></Link>
      <AnimatePresence mode="wait">
        {!revealed ? (
          <motion.div key="box" exit={{ opacity: 0 }}>
            <VelvetHero className="-mx-4 -mt-2 flex min-h-[86dvh] flex-col items-center justify-center rounded-b-[40px] px-6 text-center">
              <Sparkles count={10} />
              <p className="relative text-[11px] font-bold uppercase tracking-[0.25em] text-white/70">Le tirage est prêt</p>
              <h2 className="font-display relative mt-2 text-[52px] leading-[0.9]">
                {opening ? <>Ouverture<br /><span className="italic">en cours…</span></> : <>Ton Secret<br /><span className="italic">Santa</span></>}
              </h2>
              <motion.button
                onClick={reveal}
                disabled={opening}
                aria-label="Ouvrir le cadeau"
                className="relative mt-8"
                animate={opening ? { rotate: [0, -8, 8, -8, 8, 0], scale: [1, 1.06, 1.06, 1.1, 1.12, 1.15] } : { y: [0, -10, 0] }}
                transition={opening ? { duration: 1.4 } : { repeat: Infinity, duration: 2.4 }}
              >
                <GiftBox size={210} tone="red" ribbon="#f6efe7" open={opening} />
              </motion.button>
              <p className="relative mt-6 text-sm text-white/80">( Assure-toi que personne ne regarde ton écran )</p>
              {!opening && <Btn variant="cream" className="relative mt-6" onClick={reveal}>Ouvrir mon cadeau</Btn>}
            </VelvetHero>
          </motion.div>
        ) : (
          <motion.div key="reveal" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <VelvetHero className="-mx-4 -mt-2 rounded-b-[40px] px-6 pb-10 pt-6 text-center">
              <Sparkles count={10} />
              {/* boules qui tombent */}
              {[{ x: "24%", t: "pink", d: 0.1, s: 54 }, { x: "78%", t: "green", d: 0.25, s: 64 }, { x: "62%", t: "gold", d: 0.4, s: 40 }].map((b, i) => (
                <motion.div key={i} className="absolute top-0" style={{ left: b.x }} initial={{ y: -120 }} animate={{ y: 0 }} transition={{ type: "spring", damping: 9, delay: b.d }}>
                  <div className="mx-auto h-8 w-px bg-white/50" />
                  <Bauble tone={b.t as "pink" | "green" | "gold"} size={b.s} />
                </motion.div>
              ))}
              <p className="relative pt-16 text-[13px] text-white/80">( tu as pioché… )</p>
              <motion.div className="relative mt-4 flex justify-center" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", damping: 10, delay: 0.2 }}>
                <div className="rounded-full p-1.5 ring-2 ring-white/40"><Avatar name={a.receiver.displayName} src={a.receiver.avatar} size={84} /></div>
              </motion.div>
              <motion.p className="font-display relative mt-3 text-[56px] leading-none" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.35 }}>
                {a.receiver.displayName}
              </motion.p>
              <div className="relative mt-2 flex justify-center"><Ribbon /></div>
              <p className="relative mt-1 text-sm text-white/85">À toi de lui préparer une belle surprise.</p>
              {data.budget && <p className="glass relative mt-4 inline-block rounded-full px-4 py-1.5 text-sm font-bold">{formatBudget(data.budget.min, data.budget.max, data.budget.currency)}</p>}
            </VelvetHero>

            {a.receiver.giftPreferences && (
              <Card className="mt-4">
                <p className="text-sm font-bold text-stone-500">Ses envies</p>
                <p className="mt-1">{a.receiver.giftPreferences}</p>
              </Card>
            )}

            <Display kicker="Sa wishlist" className="mt-8 text-[32px]">Ses envies</Display>
            <p className="mt-1 text-xs text-stone-500">Réserve une idée pour éviter les doublons. {a.receiver.displayName} ne le saura jamais.</p>
            <div className="mt-3 space-y-3">
              {a.wishlist.length === 0 ? (
                <Empty emoji="📝" title="Pas encore d'idées" text={a.receiver.hasAccount ? "Sa liste est vide pour l'instant." : "Cette personne n'a pas encore de compte."} />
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
      </AnimatePresence>
    </AppShell>
  );
}
Tirage.pwa = true;
export default Tirage;
