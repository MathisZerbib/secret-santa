import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import AppShell, { BackLink } from "@/components/pwa/AppShell";
import { Ribbon, Thanks } from "@/components/pwa/Souvenirs";
import { Unwrap } from "@/components/pwa/Unwrap";
import { Avatar, Btn, Empty, LoadError, Spinner, apiCall, btnClass, useApi } from "@/components/pwa/ui";
import { formatDate } from "@/lib/secret-santa/format";
import { isLight, paperFor } from "@/lib/secret-santa/papers";
import type { Souvenir } from "@/lib/secret-santa/souvenirs";
import { cn } from "@/lib/utils";
import { moodOf, WORDS, type Occasion } from "@/lib/secret-santa/occasions";

interface Face { id: string; name: string; avatar: string | null }
interface Day {
  event: { id: string; name: string; imageUrl: string | null; occasion: Occasion; exchangeDate: string; organizerName: string };
  isOrganizer: boolean;
  unveiled: boolean;
  mine?: { open: boolean; candidates: Face[] } | null;
  souvenirs?: Souvenir[] | null;
}

/** Le jour J : je parie, j'ouvre, je dis merci, puis on regarde les souvenirs du groupe. */
export default function JourJ() {
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const api = `/api/v2/events/${id}/jour-j`;
  const { data, loading, failed, denied, reload } = useApi<Day>(id ? api : null);
  const [picked, setPicked] = useState<Face | null>(null);
  /** Pari posé (ou passé) : la place au paquet. Reste vrai après l'ouverture, pour garder la scène en place. */
  const [bet, setBet] = useState(false);
  const [santa, setSanta] = useState<{ name: string; avatar: string | null; right: boolean } | null>(null);
  const [shown, setShown] = useState(false);
  const below = useRef<HTMLDivElement>(null);

  const back = `/evenements/${id}`;
  if (loading) return <AppShell back={back}><Spinner /></AppShell>;
  if (failed || !data) return <AppShell back={back}><LoadError onRetry={reload} denied={denied} /></AppShell>;
  const { event } = data;
  if (!data.unveiled) return <AppShell mood={moodOf(event.occasion)} back={back}><Empty art="clochettes" title="Le secret tient encore" text={`${data.isOrganizer ? "Tu pourras le lever" : `${event.organizerName} le lèvera`} le jour de l'échange, une fois tous les cadeaux ouverts.`} /></AppShell>;

  const santaWord = WORDS[moodOf(event.occasion)].santa;
  const paper = paperFor(event);
  const light = isLight(paper);
  const cta = light ? "primary" as const : "cream" as const;
  const mine = data.souvenirs?.find((s) => s.mine);
  const guessing = data.mine && !data.mine.open && !bet;
  const live = bet && !!data.mine;

  let top;
  if (guessing) top = (
    <section className="flex min-h-[calc(100dvh-64px)] flex-col px-5 pb-6 pt-[calc(1rem+env(safe-area-inset-top))] md:min-h-[calc(100dvh-68px)]" style={{ background: paper.ground, color: paper.ink }}>
      <div className="mx-auto w-full max-w-6xl"><BackLink href={back} /></div>
      <div className="settle mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center py-6 text-center">
        <h1 className="font-display text-[clamp(2.9rem,12.5vw,6.5rem)] leading-[0.88]">Qui t&apos;a gâté&nbsp;?</h1>
        <p className="mt-4 max-w-[32ch] text-[18px]">Fais ton pari avant d&apos;ouvrir. Tu n&apos;en as qu&apos;un.</p>
        <div role="group" aria-label="Ton pari" className="mt-8 flex flex-wrap justify-center gap-x-3 gap-y-5">
          {data.mine!.candidates.map((p) => {
            const on = picked?.id === p.id;
            return (
              <button key={p.id} type="button" aria-pressed={on} onClick={() => setPicked(on ? null : p)} className={cn("flex w-[92px] flex-col items-center gap-2 rounded-[22px] outline-none transition duration-200 active:scale-95 focus-visible:ring-4 focus-visible:ring-santa-gold", picked && !on && "opacity-50")}>
                <span className={cn("rounded-full transition duration-300 [transition-timing-function:cubic-bezier(.3,1.9,.5,1)]", on && "-translate-y-1.5 -rotate-6 scale-110")}><Avatar name={p.name} src={p.avatar} size={72} className={cn("ring-[5px]", on ? "ring-santa-gold" : "ring-white")} /></span>
                <span className="line-clamp-2 w-full break-words text-[15px] font-bold leading-tight">{p.name}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] z-10 mx-auto flex w-full max-w-sm flex-col items-center gap-1 md:bottom-6">
        <Btn block variant={cta} onClick={() => { setBet(true); window.scrollTo({ top: 0 }); }}><span className="truncate">{picked ? `Je parie sur ${picked.name}` : "Aucune idée, j'ouvre"}</span></Btn>
      </div>
    </section>
  );
  else if (live) top = (
    <Unwrap
      paper={paper} name={santa?.name ?? "…"} avatar={santa?.avatar ?? null} back={back} again={false}
      note={!picked ? `Ton ${santaWord}, depuis le début.` : santa?.right ? "Bien vu, tu l'avais deviné." : `Tu pensais à ${picked.name}. Bien caché !`}
      words={{ title: "C'était qui ?", text: picked ? `Tu paries sur ${picked.name}. Tire sur le ruban.` : "Tire sur le ruban pour savoir.", lead: "C'était", next: "Dire merci" }}
      story={{ title: ["Qui m'a offert", "mon cadeau ?"], lead: "C'était" }}
      onReveal={async () => {
        const r = await apiCall<{ name: string; avatar: string | null; right: boolean }>(api, { method: "POST", body: { action: "open", guessId: picked?.id } });
        if (r) { setSanta(r); void reload(); }
        return !!r;
      }}
      onOpen={setShown}
      onWishes={() => below.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
    />
  );
  else top = (
    <section className="pb-10 pt-[calc(1rem+env(safe-area-inset-top))] md:pb-14 md:pt-6" style={{ background: paper.ground, color: paper.ink }}>
      <div className="mx-auto max-w-6xl px-5 sm:px-6 md:px-8">
        <div className="flex items-center gap-3"><BackLink href={back} /><p className="min-w-0 flex-1 truncate text-[18px] font-bold">{event.name}</p></div>
        <div className="settle mt-7 flex flex-wrap items-center gap-x-8 gap-y-5">
          {mine && <Avatar name={mine.giver.name} src={mine.giver.avatar} size={112} className="ring-[7px] ring-white" />}
          <div className="min-w-0">
            <p className="text-[19px] font-bold">{mine ? `Ton ${santaWord}, c'était` : formatDate(event.exchangeDate)}</p>
            <h1 className="mt-1 break-words font-display text-[clamp(3.2rem,14vw,7rem)] leading-[0.9]">{mine ? mine.giver.name : "Les souvenirs"}</h1>
          </div>
        </div>
      </div>
    </section>
  );

  const items = data.souvenirs;
  const right = items?.filter((s) => s.guessedRight).length ?? 0;
  return (
    <AppShell mood={moodOf(event.occasion)} title={event.name} top={top}>
      {items && !guessing && (!live || shown) && (
        <div ref={below} className="scroll-mt-4 pt-8 md:scroll-mt-20 md:pt-12">
          <div className={cn("grid items-start gap-10", mine && "lg:grid-cols-[1fr_1.1fr] lg:gap-14")}>
            {mine && <div className="lg:sticky lg:top-24"><Thanks api={api} mine={mine} onSaved={reload} /></div>}
            <section>
              <h2 className="font-display text-[clamp(2rem,7vw,3.25rem)] leading-none">Qui a gâté qui</h2>
              <p className="mb-7 mt-3 text-[17px] text-santa-ink/80">{right ? `${right === 1 ? "Une seule personne avait" : `${right} personnes avaient`} deviné.` : "Les mots et les photos arrivent au fil des merci."}</p>
              <Ribbon items={items} />
              {data.isOrganizer && <Link href={`/evenements/nouveau?from=${event.id}`} className={btnClass({ variant: "secondary" }, "mt-10")}>Refaire un tour avec eux</Link>}
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}
