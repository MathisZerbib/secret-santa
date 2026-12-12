import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Empty, Spinner, useApi, Btn } from "@/components/pwa/ui";
import EventCard, { EventSummary } from "@/components/pwa/EventCard";
import { daysUntil } from "@/lib/secret-santa/format";
import { cn } from "@/lib/utils";

const FILTERS = [
  { key: "upcoming", label: "À venir", test: (e: EventSummary) => e.status === "OPEN" },
  { key: "ongoing", label: "En cours", test: (e: EventSummary) => e.status === "DRAWN" && daysUntil(e.exchangeDate) >= -1 },
  { key: "done", label: "Terminés", test: (e: EventSummary) => e.status === "DONE" || (e.status === "DRAWN" && daysUntil(e.exchangeDate) < -1) },
];

/** Écran 05 — Mes événements. */
function Evenements() {
  const { data, loading } = useApi<EventSummary[]>("/api/v2/events");
  const [filter, setFilter] = useState("upcoming");
  const f = FILTERS.find((x) => x.key === filter)!;
  const list = (data ?? []).filter(f.test);

  return (
    <AppShell
      wide
      title="Mes Secret Santa"
      action={
        <Link href="/evenements/nouveau" aria-label="Créer" className="rounded-full bg-santa-red p-2 text-white">
          <Plus className="h-5 w-5" />
        </Link>
      }
    >
      <div className="flex max-w-lg gap-2 rounded-full bg-white/70 p-1 ring-1 ring-stone-100 backdrop-blur">
        {FILTERS.map((x) => (
          <button
            key={x.key}
            onClick={() => setFilter(x.key)}
            className={cn("flex-1 rounded-full py-2 text-sm font-semibold", filter === x.key ? "bg-santa-red text-white" : "text-stone-500")}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {loading ? (
          <Spinner />
        ) : list.length ? (
          list.map((e) => <EventCard key={e.id} e={e} />)
        ) : (
          <div className="md:col-span-2">
            <Empty
              art="bonhomme-neige"
              title="Rien par ici"
              text={filter === "upcoming" ? "Lance ton premier Secret Santa !" : undefined}
              action={filter === "upcoming" ? <Link href="/evenements/nouveau"><Btn>Créer un Secret Santa</Btn></Link> : undefined}
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
export default Evenements;
