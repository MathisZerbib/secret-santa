import Link from "next/link";
import { Plus } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { BirthdayPrompt, BirthdayTag, sortBirthdays, type BirthdayItem } from "@/components/pwa/Birthdays";
import EventGift, { EventSummary, isPast } from "@/components/pwa/EventGift";
import { Gift3D } from "@/components/pwa/Gift3D";
import { LoadError, Spinner, btnClass, useApi } from "@/components/pwa/ui";
import { ReminderCard } from "@/components/pwa/Reminders";
import { QuickWishes, WishItem, WishTag } from "@/components/pwa/Wishes";
import { dodos, daysUntil, formatDate } from "@/lib/secret-santa/format";
import { isLight, paperFor, papersOf } from "@/lib/secret-santa/papers";
import { moodOf, seasonMood, WORDS } from "@/lib/secret-santa/occasions";

/** La seule chose à faire maintenant pour ce groupe. */
function nextAction(e: EventSummary): { label: string; href: string } {
  const { santa } = WORDS[moodOf(e.occasion)];
  if (e.santaWaiting) return { label: `Découvrir mon ${santa}`, href: `/evenements/${e.id}/jour-j` };
  if (e.status === "DRAWN" && e.myStatus === "JOINED" && e.hasRevealed) {
    if (e.questionCount) return { label: `Répondre à mon ${santa}`, href: `/evenements/${e.id}#question` };
    if (e.answerCount) return { label: "Lire sa réponse", href: `/evenements/${e.id}/tirage` };
  }
  if (e.status === "DRAWN" && e.myStatus === "JOINED") return { label: e.hasRevealed ? "Revoir à qui j'offre" : "Ouvrir mon paquet", href: `/evenements/${e.id}/tirage` };
  if (e.isOrganizer && e.status === "OPEN") return { label: e.participantCount < 3 ? "Inviter du monde" : "Préparer le tirage", href: `/evenements/${e.id}` };
  return { label: "Voir le groupe", href: `/evenements/${e.id}` };
}

export default function Accueil() {
  const me = useApi<{ displayName: string }>("/api/v2/me");
  const events = useApi<EventSummary[]>("/api/v2/events");
  const wishes = useApi<WishItem[]>("/api/v2/wishlist");

  const birthdays = useApi<BirthdayItem[]>("/api/v2/anniversaires");

  // Tout arrive ensemble : pas de bloc qui surgit après coup.
  if (events.loading || me.loading || wishes.loading || birthdays.loading) return <AppShell><Spinner /></AppShell>;
  if (events.failed) return <AppShell><LoadError onRetry={events.reload} /></AppShell>;

  const active = (events.data ?? []).filter((e) => !isPast(e));
  // Un secret levé passe avant tout, puis un paquet jamais ouvert, puis une question en attente, puis l'échange le plus proche.
  const main = active.find((e) => e.santaWaiting) ?? active.find((e) => e.status === "DRAWN" && e.myStatus === "JOINED" && !e.hasRevealed) ?? active.find((e) => e.questionCount || e.answerCount) ?? active[0];
  const others = active.filter((e) => e !== main);
  const first = me.data?.displayName.split(" ")[0];
  const mood = main ? moodOf(main.occasion) : seasonMood();
  const paper = main ? paperFor(main) : papersOf(mood)[0];
  const action = main ? nextAction(main) : { label: mood === "noel" ? "Créer mon Secret Santa" : "Créer mon groupe", href: "/evenements/nouveau" };
  const days = main ? daysUntil(main.exchangeDate) : 0;

  // Sans compte, pas de carnet : la réponse est refusée et le bloc n'apparaît pas.
  const upcoming = sortBirthdays(birthdays.data ?? []);
  const birthdaySection = birthdays.failed ? null : !upcoming.length ? <BirthdayPrompt /> : (
    <section className="mt-12">
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 className="font-display text-[32px] leading-none">Anniversaires</h2>
        <Link href="/anniversaires" className="inline-flex min-h-11 items-center font-bold text-santa-red underline-offset-4 hover:underline">Tout voir</Link>
      </div>
      <div className="settle grid gap-4 md:grid-cols-2 lg:grid-cols-3">{upcoming.slice(0, 3).map((b) => <BirthdayTag key={b.id} b={b} />)}</div>
    </section>
  );
  // Proche, il passe devant mes propres envies.
  const birthdaySoon = upcoming[0]?.left <= 30;

  const hero = (
    <section className="overflow-hidden" style={{ background: paper.ground, color: paper.ink }}>
      <div className="mx-auto grid max-w-6xl items-center px-5 pb-8 pt-[calc(1.5rem+env(safe-area-inset-top))] sm:px-6 md:grid-cols-[1.2fr_1fr] md:px-8 md:py-10">
        <div className="settle relative z-10 order-2 md:order-1">
          <p className="text-[17px] font-bold">{main ? main.name : `Bonjour${first ? ` ${first}` : ""}`}</p>
          <h1 className="mt-1 font-display text-[clamp(3.6rem,15vw,7.5rem)] leading-[0.88]">
            {!main ? "Qui offre à qui ?" : main.santaWaiting ? <>Qui t&apos;a<br />gâté ?</> : days > 0 ? <>Plus que<br />{dodos(main.exchangeDate)}</> : dodos(main.exchangeDate)}
          </h1>
          <p className="mt-4 text-[17px]">
            {main?.santaWaiting ? "Le secret est levé. Fais ton pari, puis ouvre." : main ? <>Échange le {formatDate(main.exchangeDate, { weekday: "long", day: "numeric", month: "long" })}</> : "Réunis au moins trois personnes, l'app s'occupe du reste."}
          </p>
          <Link href={action.href} className={btnClass({ variant: isLight(paper) ? "primary" : "cream" }, "mt-6 w-full sm:w-auto")}>{action.label}</Link>
        </div>
        <Link href={action.href} aria-hidden tabIndex={-1} className="order-1 -mb-4 -mt-6 flex justify-center md:order-2 md:mb-0 md:mt-0">
          <Gift3D hero paper={paper} size={176} className="md:hidden" />
          <Gift3D hero paper={paper} size={250} className="hidden md:block" />
        </Link>
      </div>
    </section>
  );

  return (
    <AppShell mood={mood} top={hero}>
      {(main || others.length > 0) && (
        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="font-display text-[32px] leading-none">Tes groupes</h2>
            <Link href="/evenements/nouveau" className={btnClass({ variant: "secondary", size: "sm" })}><Plus className="h-4 w-4" />Nouveau</Link>
          </div>
          <div className="settle grid gap-4 md:grid-cols-2">{[main, ...others].filter(Boolean).slice(0, 4).map((e) => <EventGift key={e!.id} e={e!} />)}</div>
        </section>
      )}
      {main && <div className="mt-10 empty:hidden"><ReminderCard /></div>}
      {birthdaySoon && birthdaySection}
      {!wishes.loading && !wishes.failed && (
        <section className="mt-12">
          <div className="mb-4 flex items-end justify-between gap-4">
            <h2 className="font-display text-[32px] leading-none">Tes envies</h2>
            {!!wishes.data?.length && <Link href="/wishlist" className="inline-flex min-h-11 items-center font-bold text-santa-red underline-offset-4 hover:underline">Tout voir</Link>}
          </div>
          {wishes.data?.length ? (
            <div className="settle grid gap-4 md:grid-cols-3">{wishes.data.slice(0, 3).map((w) => <WishTag key={w.id} item={w} />)}</div>
          ) : (
            <div className="rounded-[28px] bg-white p-5 sm:p-7">
              <p className="mb-4 max-w-[52ch] text-[17px]">Écris tout en vrac, séparé par des virgules. Ton {WORDS[mood].santa} verra une liste bien rangée.</p>
              <QuickWishes onSaved={wishes.reload} />
            </div>
          )}
        </section>
      )}
      {!birthdaySoon && birthdaySection}
    </AppShell>
  );
}
