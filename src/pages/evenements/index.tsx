import Link from "next/link";
import { Plus } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import EventGift, { EventSummary, isPast } from "@/components/pwa/EventGift";
import { Empty, LoadError, Spinner, btnClass, useApi } from "@/components/pwa/ui";
import { useMood } from "@/components/pwa/mood";

export default function Evenements() {
  const { data, loading, failed, reload } = useApi<EventSummary[]>("/api/v2/events");
  const noel = useMood() === "noel";
  const active = (data ?? []).filter((e) => !isPast(e));
  const past = (data ?? []).filter(isPast);
  return (
    <AppShell title="Tes groupes" action={<Link href="/evenements/nouveau" className={btnClass({ size: "sm" })}><Plus className="h-4 w-4" />Nouveau</Link>}>
      {loading ? <Spinner /> : failed ? <LoadError onRetry={reload} /> : !data?.length ? (
        <Empty art="sapin" title={noel ? "Rien sous le sapin" : "Pas encore de paquet"} text="Crée ton premier groupe, ou ouvre le lien d'invitation qu'on t'a envoyé." action={<Link href="/evenements/nouveau" className={btnClass()}>{noel ? "Créer un Secret Santa" : "Créer un groupe"}</Link>} />
      ) : (
        <>
          {active.length > 0 && <div className="settle grid gap-4 md:grid-cols-2">{active.map((e) => <EventGift key={e.id} e={e} />)}</div>}
          {past.length > 0 && (
            <section className="mt-12">
              <h2 className="mb-4 font-display text-[28px]">{noel ? "Les années passées" : "Déjà fêtés"}</h2>
              <div className="settle grid gap-4 md:grid-cols-2">{past.map((e) => <EventGift key={e.id} e={e} />)}</div>
            </section>
          )}
        </>
      )}
    </AppShell>
  );
}
