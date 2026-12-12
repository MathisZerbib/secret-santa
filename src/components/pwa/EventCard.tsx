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
    <Link href={`/evenements/${e.id}`} className="block">
      <div className="glass-light flex gap-4 rounded-[28px] p-3 pr-4 transition active:scale-[0.98]">
        <div className={`relative flex h-[84px] w-[76px] shrink-0 flex-col items-center justify-center overflow-hidden rounded-[22px] bg-gradient-to-br ${TYPE_BG[e.type] ?? TYPE_BG.OTHER}`}>
          <Velvet name={TYPE_ART[e.type] ?? "boule"} width={50} shadow={false} />
        </div>
        <div className="min-w-0 flex-1 py-0.5">
          <div className="flex items-start justify-between gap-2">
            <p className="font-display truncate text-[21px] leading-tight">{e.name}</p>
            {e.status !== "DONE" && <span className="font-display shrink-0 text-lg text-santa-red">{countdownLabel(e.exchangeDate)}</span>}
          </div>
          <p className="text-xs text-stone-500">
            {e.isOrganizer ? "Tu organises" : `Par ${e.organizerName}`} · {formatDate(d, { day: "numeric", month: "short" })}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-stone-600">
            <Badge className={st.cls}>{st.label}</Badge>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2 py-1"><Users className="h-3 w-3" />{e.participantCount}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2 py-1"><Wallet className="h-3 w-3" />{formatBudget(e.budgetMin, e.budgetMax, e.currency)}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
