import { useState } from "react";
import { useRouter } from "next/router";
import { motion, AnimatePresence } from "framer-motion";
import { ExternalLink, BookmarkCheck, Bookmark } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Avatar, Btn, Card, Empty, Spinner, apiCall, useApi } from "@/components/pwa/ui";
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
    <AppShell title="Mon Secret Santa" back={`/evenements/${id}`}>
      <AnimatePresence mode="wait">
        {!revealed ? (
          <motion.div key="box" exit={{ scale: 0.6, opacity: 0 }} className="flex flex-col items-center pt-10 text-center">
            <motion.button
              onClick={reveal}
              disabled={opening}
              animate={opening ? { rotate: [0, -12, 12, -12, 12, 0], scale: [1, 1.1, 1.1, 1.15, 1.2, 1.3] } : { y: [0, -8, 0] }}
              transition={opening ? { duration: 1.6 } : { repeat: Infinity, duration: 2 }}
              className="text-[120px] leading-none"
              aria-label="Ouvrir le cadeau"
            >
              🎁
            </motion.button>
            <p className="mt-6 text-xl font-bold">{opening ? "Tirage en cours…" : "Ton Secret Santa t'attend"}</p>
            <p className="mt-1 text-sm text-stone-500">Assure-toi que personne ne regarde ton écran 👀</p>
            {!opening && <Btn className="mt-6" onClick={reveal}>Découvrir qui j'ai pioché</Btn>}
          </motion.div>
        ) : (
          <motion.div key="reveal" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", damping: 14 }}>
            <Card className="relative overflow-hidden bg-gradient-to-br from-santa-red to-santa-dark text-center text-white ring-0">
              <div aria-hidden className="absolute inset-0 select-none text-2xl opacity-20">❄️ ✨ ❄️ ✨ ❄️ ✨ ❄️</div>
              <p className="relative text-sm opacity-90">Tu as pioché…</p>
              <div className="relative mt-3 flex justify-center"><Avatar name={a.receiver.displayName} src={a.receiver.avatar} size={72} /></div>
              <p className="relative mt-2 text-3xl font-extrabold">{a.receiver.displayName} !</p>
              <p className="relative mt-2 text-sm opacity-90">À toi de lui préparer une belle surprise.</p>
              {data.budget && <p className="relative mt-3 inline-block rounded-full bg-white/20 px-3 py-1 text-sm font-semibold">💶 {formatBudget(data.budget.min, data.budget.max, data.budget.currency)}</p>}
            </Card>

            {a.receiver.giftPreferences && (
              <Card className="mt-4">
                <p className="text-sm font-bold text-stone-500">Ses envies</p>
                <p className="mt-1">{a.receiver.giftPreferences}</p>
              </Card>
            )}

            <h2 className="mt-6 text-lg font-bold">Sa liste de souhaits</h2>
            <p className="text-xs text-stone-500">Réserve une idée pour éviter les doublons. {a.receiver.displayName} ne le saura jamais.</p>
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
                        <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-rose-50 text-3xl">{CATEGORIES[w.category]?.emoji}</div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">{w.title}</p>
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
