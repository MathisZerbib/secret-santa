import Link from "next/link";
import { Users, Wallet } from "lucide-react";
import { Badge } from "./ui";
import { Velvet, type VelvetName } from "./Velvet";
import { EVENT_STATUS, formatBudget, formatDate, countdownLabel } from "@/lib/secret-santa/format";

export interface EventSummary {
  id: string;
  name: string;
  imageUrl: string | null;
  type: string;
  status: "OPEN" | "DRAWN" | "DONE";
  exchangeDate: string;
  budgetMin: number | null;
  budgetMax: number | null;
  currency: string;
  organizerName: string;
  isOrganizer: boolean;
  participantCount: number;
  myStatus: string | null;
  hasRevealed: boolean;
}

const TYPE_ART: Record<string, VelvetName> = { FRIENDS: "pain-epices", FAMILY: "boule", COMPANY: "sapin", OTHER: "noeud" };
const TYPE_BG: Record<string, string> = { FRIENDS: "from-rose-100 to-pink-200", FAMILY: "from-rose-200 to-red-300", COMPANY: "from-emerald-100 to-emerald-300", OTHER: "from-amber-100 to-amber-200" };

/** Carte flottante d'un événement. */
export default function EventCard({ e }: { e: EventSummary }) {
  const st = EVENT_STATUS[e.status];
  const d = new Date(e.exchangeDate);
  return (
    <Link href={`/evenements/${e.id}`} className="group block rounded-[24px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-santa-red">
      <div className="glass-light grid min-h-[124px] grid-cols-[68px_minmax(0,1fr)] gap-3 rounded-[22px] p-2.5 transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-[0_16px_34px_-18px_rgba(120,20,30,0.4)] group-active:scale-[0.99] sm:grid-cols-[88px_minmax(0,1fr)] sm:gap-4 sm:rounded-[24px] sm:p-3">
        <div className={`relative flex min-h-[104px] flex-col items-center justify-center overflow-hidden rounded-[17px] bg-gradient-to-br sm:rounded-[19px] ${TYPE_BG[e.type] ?? TYPE_BG.OTHER}`}>
          <Velvet name={TYPE_ART[e.type] ?? "boule"} width={56} shadow={false} className="sm:!w-16" />
          <span className="absolute bottom-1.5 rounded-full bg-white/70 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-santa-ink/70">{e.type === "FAMILY" ? "Famille" : e.type === "FRIENDS" ? "Amis" : e.type === "COMPANY" ? "Équipe" : "Groupe"}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center py-0.5">
          <div className="flex min-w-0 items-start justify-between gap-1.5">
            <p className="font-display line-clamp-2 min-w-0 flex-1 break-words text-[clamp(1.05rem,3.8vw,1.375rem)] leading-[1.05] text-santa-ink">{e.name}</p>
            {e.status !== "DONE" && <span className="shrink-0 rounded-full bg-santa-red/10 px-2 py-1 text-[10px] font-bold tabular-nums text-santa-red sm:text-xs">{countdownLabel(e.exchangeDate)}</span>}
          </div>
          <p className="mt-1 text-xs text-stone-500">
            {e.isOrganizer ? "Tu organises" : `Par ${e.organizerName}`} · {formatDate(d, { day: "numeric", month: "short" })}
          </p>
          <div className="mt-2 flex min-w-0 flex-wrap items-center gap-1.5 text-[10px] font-semibold text-stone-600 sm:text-[11px]">
            <Badge className={`max-w-full whitespace-normal px-2 py-1 text-[10px] leading-tight sm:text-xs ${st.cls}`}>{st.label}</Badge>
            <span className="inline-flex min-h-7 items-center gap-1 rounded-full bg-white/70 px-2 py-1"><Users className="h-3 w-3 shrink-0" />{e.participantCount}</span>
            <span className="inline-flex min-h-7 items-center gap-1 rounded-full bg-white/70 px-2 py-1"><Wallet className="h-3 w-3 shrink-0" />{formatBudget(e.budgetMin, e.budgetMax, e.currency)}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
