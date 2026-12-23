import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { Check, EyeOff } from "lucide-react";
import AppShell, { BackLink } from "@/components/pwa/AppShell";
import ClickSpark, { type ClickSparkHandle } from "@/components/bits/ClickSpark";
import { Gift3D, Scraps } from "@/components/pwa/Gift3D";
import { Avatar, Btn, Empty, LoadError, Spinner, apiCall, useApi } from "@/components/pwa/ui";
import { WishItem, WishTag } from "@/components/pwa/Wishes";
import { formatBudget, formatDate } from "@/lib/secret-santa/format";
import { paperFor } from "@/lib/secret-santa/papers";

interface Mine {
  drawn: boolean;
  event: { id: string; name: string; imageUrl: string | null; exchangeDate: string };
  assignment?: {
    revealedAt: string | null;
    receiver: { displayName: string; avatar: string | null; giftPreferences: string | null; hasAccount: boolean };
    wishlist: WishItem[];
  } | null;
  budget?: { min: number | null; max: number | null; currency: string };
}

/** Le paquet reste fermé à chaque visite : personne ne lit le prénom par-dessus ton épaule. */
export default function Tirage() {
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const { data, loading, failed, denied, reload } = useApi<Mine>(id ? `/api/v2/events/${id}/me` : null);
  const [phase, setPhase] = useState<"closed" | "shaking" | "open">("closed");
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [size, setSize] = useState(200);
  const spark = useRef<ClickSparkHandle>(null);
  const opened = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fit = () => setSize(Math.round(Math.min(window.innerWidth * 0.56, window.innerHeight * 0.3, 280)));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const back = `/evenements/${id}`;
  if (loading) return <AppShell back={back}><Spinner /></AppShell>;
  if (failed || !data) return <AppShell back={back}><LoadError onRetry={reload} denied={denied} /></AppShell>;
  if (!data.drawn) return <AppShell back={back}><Empty art="clochettes" title="Pas encore tiré" text="Dès que le tirage est lancé, ton paquet apparaît ici." /></AppShell>;
  const a = data.assignment;
  if (!a) return <AppShell back={back}><Empty art="galet-flocon" title="Tu ne fais pas partie de ce tirage" /></AppShell>;

  const paper = paperFor(data.event);
  const light = paper.ink === "#3d0511";
  const name = a.receiver.displayName;
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length), 4);

  const open = async () => {
    if (phase !== "closed") return;
    setPhase("shaking");
    const [ok] = await Promise.all([
      a.revealedAt ? true : apiCall(`/api/v2/events/${id}/me`, { method: "POST", body: { action: "reveal" } }),
      new Promise((r) => setTimeout(r, a.revealedAt ? 450 : 1300)),
    ]);
    if (ok === null) return setPhase("closed");
    setPhase("open");
    window.setTimeout(() => { spark.current?.spark(); opened.current?.focus({ preventScroll: true }); }, 250);
  };
  const reserve = async (w: WishItem) => {
    setBusyItem(w.id);
    if (await apiCall(`/api/v2/events/${id}/me`, { method: "POST", body: { action: "reserve", itemId: w.id, reserve: !w.reservedByMe } })) await reload();
    setBusyItem(null);
  };

  const scene = (
    <section className="relative flex min-h-[calc(100dvh-64px)] flex-col overflow-hidden px-5 pb-8 pt-[calc(1rem+env(safe-area-inset-top))] text-center md:min-h-[calc(100dvh-68px)]" style={{ background: paper.ground, color: paper.ink }}>
      {phase === "open" && <Scraps paper={paper} />}
      <div className="relative z-40 mx-auto flex w-full max-w-6xl items-center justify-between">
        <BackLink href={back} />
        {phase === "open" && <Btn size="sm" variant="ink" className={light ? "" : "!bg-santa-cream !text-santa-ink"} onClick={() => setPhase("closed")}><EyeOff className="h-4 w-4" />Refermer</Btn>}
      </div>
      <div className="flex flex-1 flex-col items-center justify-center">
        <ClickSpark ref={spark} sparkColor={[paper.accent, "#f5b83d", "#fff7ea"]} sparkCount={18} sparkRadius={120} sparkSize={16} shape="star" duration={900} className="!h-auto !w-auto">
          <button type="button" onClick={open} disabled={phase !== "closed"} aria-label="Ouvrir mon paquet" className="block rounded-[40px] outline-none focus-visible:ring-4 focus-visible:ring-santa-gold">
            <Gift3D hero paper={paper} size={size} shake={phase === "shaking"} open={phase === "open"}>
              <span className="flex justify-center"><Avatar name={name} src={a.receiver.avatar} size={size * 0.52} className="ring-[6px] ring-white" /></span>
            </Gift3D>
          </button>
        </ClickSpark>
        <div ref={opened} tabIndex={-1} aria-live="polite" className="w-full outline-none">
          {phase === "open" ? (
            <div className="rise">
              <p className="text-[20px] font-bold">Tu offres à</p>
              <h1 className="mt-1 break-words font-display leading-[0.88]" style={{ fontSize: `min(${(86 / (longest * 0.76)).toFixed(1)}vw, 21vh, 12rem)` }}>{name}</h1>
              <p className="mt-5 text-[17px]">
                {data.budget && (data.budget.min || data.budget.max) ? `Budget : ${formatBudget(data.budget.min, data.budget.max, data.budget.currency)}, pour` : "Pour"} le {formatDate(data.event.exchangeDate, { weekday: "long", day: "numeric", month: "long" })}
              </p>
            </div>
          ) : (
            <>
              <h1 className="font-display text-[clamp(2.6rem,11vw,5.5rem)] leading-[0.92]">{phase === "shaking" ? "Ça bouge…" : "C'est pour toi."}</h1>
              <p className="mx-auto mt-4 max-w-[32ch] text-[17px]">Vérifie que personne ne regarde ton écran, puis ouvre.</p>
              <Btn className="mt-6" variant={light ? "primary" : "cream"} disabled={phase !== "closed"} onClick={open}>{a.revealedAt ? "Rouvrir mon paquet" : "Ouvrir mon paquet"}</Btn>
            </>
          )}
        </div>
      </div>
    </section>
  );

  return (
    <AppShell title={data.event.name} top={scene}>
      {phase === "open" && (
        <section className="rise mt-10">
          <h2 className="font-display text-[clamp(2rem,6vw,3.25rem)] leading-none">De quoi {name} a envie</h2>
          {a.receiver.giftPreferences && <blockquote className="mt-5 max-w-[60ch] whitespace-pre-wrap rounded-[28px] bg-santa-pink p-5 text-[18px] leading-relaxed">{a.receiver.giftPreferences}</blockquote>}
          {a.wishlist.length === 0 ? (
            !a.receiver.giftPreferences && <Empty art="moufle" title="Pas encore d'idées" text={a.receiver.hasAccount ? "Sa liste est vide pour l'instant. Repasse plus tard, ou improvise." : "Cette personne n'a pas encore rejoint le groupe avec son compte."} />
          ) : (
            <>
              <p className="mt-4 max-w-[56ch] text-[17px] text-santa-ink/80">Réserve ce que tu prends, pour éviter les doublons. {name} n&apos;en saura rien.</p>
              <div className="settle mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {a.wishlist.map((w) => (
                  <WishTag key={w.id} item={w} footer={w.reservedByOther
                    ? <span className="ml-auto flex min-h-11 items-center font-bold text-santa-ink/65">Déjà réservé</span>
                    : <Btn size="sm" className="ml-auto" loading={busyItem === w.id} variant={w.reservedByMe ? "green" : "secondary"} aria-pressed={!!w.reservedByMe} onClick={() => reserve(w)}>{w.reservedByMe ? <><Check className="h-4 w-4" />Je l&apos;offre</> : "Je m'en occupe"}</Btn>} />
                ))}
              </div>
            </>
          )}
        </section>
      )}
    </AppShell>
  );
}
