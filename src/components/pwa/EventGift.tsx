import Link from "next/link";
import { countdownLabel, daysUntil, formatDate } from "@/lib/secret-santa/format";
import type { Occasion } from "@/lib/secret-santa/occasions";
import { paperFor } from "@/lib/secret-santa/papers";
import { Gift3D } from "./Gift3D";
import { prefetchApi } from "./ui";

export interface EventSummary {
  id: string;
  name: string;
  imageUrl: string | null;
  type: string;
  status: "OPEN" | "DRAWN" | "DONE";
  occasion: Occasion;
  exchangeDate: string;
  budgetMin: number | null;
  budgetMax: number | null;
  currency: string;
  organizerName: string;
  isOrganizer: boolean;
  participantCount: number;
  myStatus: string | null;
  hasRevealed: boolean;
  /** J'ai dit que mon cadeau est prêt. */
  giftReady: boolean;
  /** Le secret est levé. */
  unveiled: boolean;
  /** Il me reste à découvrir qui m'a gâté. */
  santaWaiting: boolean;
  /** Questions de mon Secret Santa sans réponse, et réponses que je n'ai pas encore lues. */
  questionCount: number;
  answerCount: number;
}

export function isPast(e: Pick<EventSummary, "status" | "exchangeDate" | "santaWaiting">) {
  // Tant que je n'ai pas découvert mon Secret Santa, l'échange n'est pas fini pour moi.
  if (e.santaWaiting) return false;
  return e.status === "DONE" || daysUntil(e.exchangeDate) < 0;
}
export function statusLine(e: EventSummary) {
  if (e.santaWaiting) return "Qui t'a gâté ?";
  if (isPast(e)) return "Échange terminé";
  if (e.status === "OPEN") return e.participantCount < 3 ? "Il manque du monde" : "Tirage à lancer";
  if (e.myStatus !== "JOINED") return "Tirage fait";
  if (e.questionCount) return "On te pose une question";
  if (e.answerCount) return "Tu as une réponse";
  if (e.giftReady) return "Ton cadeau est prêt";
  return e.hasRevealed ? "Cadeau à préparer" : "Ton paquet t'attend";
}

/** Un groupe, sous forme de paquet posé devant toi. */
export default function EventGift({ e }: { e: EventSummary }) {
  const paper = paperFor(e);
  return (
    <Link href={`/evenements/${e.id}`} onPointerEnter={() => prefetchApi(`/api/v2/events/${e.id}`)} className="group flex min-w-0 items-center gap-3 overflow-hidden rounded-[28px] pr-5 outline-none transition focus-visible:ring-4 focus-visible:ring-santa-gold sm:gap-5" style={{ background: paper.ground, color: paper.ink }}>
      <div className="shrink-0 pb-2 transition-transform duration-300 group-hover:-translate-y-1 group-hover:-rotate-3">
        <Gift3D paper={paper} size={82} />
      </div>
      <div className="min-w-0 flex-1 py-5">
        <p className="line-clamp-2 break-words font-display text-[24px] leading-[1.05]">{e.name}</p>
        <p className="mt-2 font-bold">{statusLine(e)}</p>
        <p className="mt-0.5 text-[14px] opacity-85">
          {isPast(e) || e.santaWaiting ? formatDate(e.exchangeDate) : `${countdownLabel(e.exchangeDate)}, ${e.participantCount} participant${e.participantCount > 1 ? "s" : ""}`}
        </p>
      </div>
    </Link>
  );
}
