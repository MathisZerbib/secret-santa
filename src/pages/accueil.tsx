import Link from "next/link";
import { Plus, ChevronRight, Heart } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Btn, Card, Empty, Spinner, useApi } from "@/components/pwa/ui";
import EventCard, { EventSummary } from "@/components/pwa/EventCard";
import { countdownLabel, daysUntil } from "@/lib/secret-santa/format";

/** Écran 04 — Tableau de bord. */
function Accueil() {
  const me = useApi<{ displayName: string }>("/api/v2/me");
  const events = useApi<EventSummary[]>("/api/v2/events");
  const active = (events.data ?? []).filter((e) => e.status !== "DONE");
  const next = active.filter((e) => daysUntil(e.exchangeDate) >= 0)[0];
  const toReveal = active.filter((e) => e.status === "DRAWN" && e.myStatus === "JOINED" && !e.hasRevealed);

  return (
    <AppShell>
      <div className="pt-[env(safe-area-inset-top)]">
        <p className="text-sm font-medium text-stone-500">Bonjour 👋</p>
        <h1 className="text-2xl font-extrabold">{me.data?.displayName ?? "…"}</h1>
      </div>

      {next && (
        <Link href={`/evenements/${next.id}`}>
          <Card className="mt-5 bg-gradient-to-br from-santa-red to-santa-dark text-white ring-0">
            <p className="text-sm opacity-80">Prochain échange</p>
            <p className="mt-1 text-xl font-bold">{next.name}</p>
            <p className="mt-3 text-4xl font-extrabold">{countdownLabel(next.exchangeDate)}</p>
          </Card>
        </Link>
      )}

      {toReveal.map((e) => (
        <Link key={e.id} href={`/evenements/${e.id}/tirage`}>
          <Card className="mt-4 flex items-center gap-3 bg-amber-50 ring-amber-200">
            <span className="text-3xl">🎅</span>
            <div className="flex-1">
              <p className="font-bold">Ton tirage est prêt !</p>
              <p className="text-sm text-stone-600">{e.name} : découvre à qui tu offres</p>
            </div>
            <ChevronRight className="h-5 w-5 text-stone-400" />
          </Card>
        </Link>
      ))}

      <Link href="/evenements/nouveau" className="mt-5 block">
        <Btn block>
          <Plus className="h-5 w-5" /> Créer un Secret Santa
        </Btn>
      </Link>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-lg font-bold">Mes événements</h2>
        <Link href="/evenements" className="text-sm font-semibold text-santa-red">Tout voir</Link>
      </div>
      <div className="mt-3 space-y-3">
        {events.loading ? (
          <Spinner />
        ) : active.length ? (
          active.slice(0, 3).map((e) => <EventCard key={e.id} e={e} />)
        ) : (
          <Empty emoji="🎄" title="Aucun Secret Santa en cours" text="Crée le tien ou ouvre le lien d'invitation reçu." />
        )}
      </div>

      <Link href="/wishlist">
        <Card className="mt-6 flex items-center gap-3">
          <Heart className="h-6 w-6 text-santa-red" />
          <div className="flex-1">
            <p className="font-bold">Ma liste de souhaits</p>
            <p className="text-sm text-stone-500">Aide ton Secret Santa à viser juste</p>
          </div>
          <ChevronRight className="h-5 w-5 text-stone-400" />
        </Card>
      </Link>
    </AppShell>
  );
}
Accueil.pwa = true;
export default Accueil;
