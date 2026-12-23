import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { Check, MessageCircle, Pencil } from "lucide-react";
import AppShell, { BackLink } from "@/components/pwa/AppShell";
import { BirthdaySheet, birthdayPaper, sortBirthdays, type BirthdayItem } from "@/components/pwa/Birthdays";
import { Gift3D } from "@/components/pwa/Gift3D";
import { GiftIdeas } from "@/components/pwa/GiftIdeas";
import { ShareLink } from "@/components/pwa/ShareLink";
import { Btn, Empty, LoadError, Sheet, Spinner, apiCall, btnClass, useApi } from "@/components/pwa/ui";
import { celebrates, inDays } from "@/lib/secret-santa/birthdays";
import { dayOf } from "@/lib/secret-santa/days";
import { formatDate } from "@/lib/secret-santa/format";
import { ofName } from "@/lib/secret-santa/listTitle";
import { isLight } from "@/lib/secret-santa/papers";

const BOOK = "/anniversaires";
const ASK = "Je cherche une idée de cadeau pour toi. Écris tes envies dans cette app, puis touche « Partager ma liste » pour m'envoyer le lien";

/** L'anniversaire d'un proche : sa liste si elle est partagée, sinon des idées et de quoi la lui demander. */
export default function Anniversaire() {
  const router = useRouter();
  const { data, loading, failed, reload } = useApi<BirthdayItem[]>("/api/v2/anniversaires");
  const [sheet, setSheet] = useState<"edit" | "ask" | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading || !router.isReady) return <AppShell mood="fete" back={BOOK}><Spinner /></AppShell>;
  if (failed || !data) return <AppShell mood="fete" back={BOOK}><LoadError onRetry={reload} /></AppShell>;
  const b = sortBirthdays(data).find((x) => x.id === router.query.id);
  if (!b) return <AppShell mood="fete" back={BOOK}><Empty art="cadeau" title="Cet anniversaire n'existe plus" text="Il a été supprimé." action={<Link href={BOOK} className={btnClass({ variant: "secondary" })}>Voir les anniversaires</Link>} /></AppShell>;

  const paper = birthdayPaper(b.id);
  const main = isLight(paper) ? "primary" as const : "cream" as const;
  const hasWishes = !!b.list?.count;
  const today = b.left === 0;
  const setReady = async () => {
    setBusy(true);
    if (await apiCall(`/api/v2/anniversaires/${b.id}`, { method: "PATCH", body: { ready: !b.ready } })) await reload();
    setBusy(false);
  };

  const hero = (
    <section className="overflow-hidden" style={{ background: paper.ground, color: paper.ink }}>
      <div className="mx-auto max-w-6xl px-5 pb-8 pt-[calc(1rem+env(safe-area-inset-top))] sm:px-6 md:px-8 md:pb-12">
        <div className="flex items-center justify-between">
          <BackLink href={BOOK} />
          <Btn size="sm" variant="secondary" onClick={() => setSheet("edit")}><Pencil aria-hidden className="h-4 w-4" />Modifier</Btn>
        </div>
        <div className="grid items-center md:grid-cols-[1.25fr_1fr]">
          <div className="settle order-2 md:order-1">
            <h1 className="break-words font-display text-[clamp(2.9rem,12vw,6rem)] leading-[0.9] [text-wrap:balance]">{b.name} {celebrates(b.year, b.next)}</h1>
            <p className="mt-4 text-[18px]"><b>{inDays(b.left).replace(/^./, (c) => c.toUpperCase())}</b>, {formatDate(dayOf(b.next), { weekday: "long", day: "numeric", month: "long" })}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {today && <a href={`https://wa.me/?text=${encodeURIComponent(`Joyeux anniversaire ${b.name} ! 🎂`)}`} target="_blank" rel="noopener noreferrer" className={btnClass({ variant: main })}><MessageCircle aria-hidden className="h-5 w-5" />Lui écrire sur WhatsApp</a>}
              {hasWishes && <Link href={`/liste/${b.list!.code}`} className={btnClass({ variant: today ? "secondary" : main })}>Voir ses envies</Link>}
              <Btn variant={b.ready ? "green" : "secondary"} aria-pressed={b.ready} loading={busy} onClick={setReady}>{b.ready && !busy && <Check aria-hidden className="h-5 w-5" />}{b.ready ? "Cadeau prêt" : "J'ai déjà son cadeau"}</Btn>
            </div>
            {b.ready && !today && <p className="mt-3">Tu recevras seulement un rappel le jour de l&apos;anniversaire.</p>}
          </div>
          <div className="order-1 -mt-4 flex justify-center md:order-2 md:mt-0">
            <Gift3D hero paper={paper} size={130} className="md:hidden" />
            <Gift3D hero paper={paper} size={230} turnable className="hidden md:block" />
          </div>
        </div>
      </div>
    </section>
  );

  return (
    <AppShell mood="fete" title={`Anniversaire ${ofName(b.name)}`} top={hero}>
      {!hasWishes && (
        <>
          <section className="mt-8 flex flex-col items-start gap-4 rounded-[28px] bg-santa-butter p-5 sm:flex-row sm:items-center sm:p-7">
            <div className="flex-1">
              <h2 className="text-[19px] font-bold">{b.list ? "Sa liste est encore vide" : b.listStopped ? "Sa liste n'est plus partagée" : "Tu ne sais pas quoi lui offrir ?"}</h2>
              <p className="mt-1 max-w-[56ch]">{b.list ? "Demande-lui d'y écrire quelques idées." : b.listStopped ? "Demande-lui un nouveau lien pour revoir ses envies." : "Demande-lui d'écrire sa liste d'envies dans l'app et de t'envoyer le lien."}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Btn size="sm" variant="ink" onClick={() => setSheet("ask")}>Lui envoyer un message</Btn>
              {!b.list && <Btn size="sm" variant="secondary" onClick={() => setSheet("edit")}>J&apos;ai déjà le lien</Btn>}
            </div>
          </section>
          {!b.ready && (
            <section className="mt-10">
              <h2 className="font-display text-[clamp(2rem,6vw,3.25rem)] leading-none">Quoi offrir à {b.name} ?</h2>
              <GiftIdeas name={b.name} hasAccount about={null} exchangeDate={`${b.next}T12:00:00`} intro={b.list ? "Sa liste est vide pour l'instant." : "Tu n'as pas sa liste d'envies."} />
            </section>
          )}
        </>
      )}
      <Sheet open={sheet === "ask"} onClose={() => setSheet(null)} title="Demande-lui sa liste">
        <p className="mb-5 text-[17px]">Envoie ce message à {b.name}, avec le lien vers l&apos;app : « {ASK} »</p>
        <ShareLink url={`${window.location.origin}/wishlist`} title="Ta liste d'envies" text={ASK} />
      </Sheet>
      {sheet === "edit" && <BirthdaySheet draft={{ ...b, code: b.list?.code ?? null, stopped: b.listStopped }} onClose={() => setSheet(null)} onSaved={reload} onRemoved={() => router.replace(BOOK)} />}
    </AppShell>
  );
}
