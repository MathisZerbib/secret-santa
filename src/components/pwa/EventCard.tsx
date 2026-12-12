import Link from "next/link";
import { Users, Calendar, Wallet } from "lucide-react";
import { Badge, Card } from "./ui";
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

const TYPE_EMOJI: Record<string, string> = { FRIENDS: "🥂", FAMILY: "🏠", COMPANY: "💼", OTHER: "🎄" };

export default function EventCard({ e }: { e: EventSummary }) {
  const st = EVENT_STATUS[e.status];
  return (
    <Link href={`/evenements/${e.id}`} className="block">
      <Card className="flex gap-4 p-4 active:scale-[0.99] transition">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-3xl">
          {TYPE_EMOJI[e.type] ?? "🎁"}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate font-bold">{e.name}</p>
            <span className="shrink-0 text-xs font-bold text-santa-red">{e.status !== "DONE" ? countdownLabel(e.exchangeDate) : ""}</span>
          </div>
          <p className="text-xs text-stone-500">{e.isOrganizer ? "Tu organises" : `Par ${e.organizerName}`}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
            <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{e.participantCount}</span>
            <span className="inline-flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{formatDate(e.exchangeDate, { day: "numeric", month: "short" })}</span>
            <span className="inline-flex items-center gap-1"><Wallet className="h-3.5 w-3.5" />{formatBudget(e.budgetMin, e.budgetMax, e.currency)}</span>
          </div>
          <Badge className={`mt-2 ${st.cls}`}>{st.label}</Badge>
        </div>
      </Card>
    </Link>
  );
}
