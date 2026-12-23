import { createHash } from "crypto";
import { formatBudget, formatDate } from "./format";
import type { Occasion } from "./occasions";
import { paperFor } from "./papers";

/** Ce qu'un lien partagé montre d'un groupe à quelqu'un qui n'est pas connecté : rien d'autre ne doit sortir d'ici. */
export const previewSelect = {
  id: true, name: true, imageUrl: true, occasion: true, description: true, exchangeDate: true, budgetMin: true, budgetMax: true, currency: true,
  organizer: { select: { name: true, nickname: true } },
} as const;

interface PreviewEvent {
  id: string; name: string; imageUrl: string | null; occasion: Occasion; exchangeDate: Date;
  budgetMin: number | null; budgetMax: number | null; currency: string;
  organizer: { name: string | null; nickname: string | null };
}

export function previewFacts(event: PreviewEvent) {
  const host = event.organizer.nickname || event.organizer.name || "Un proche";
  const day = formatDate(event.exchangeDate, { weekday: "long", day: "numeric", month: "long" });
  const budget = event.budgetMin != null || event.budgetMax != null ? formatBudget(event.budgetMin, event.budgetMax, event.currency) : "";
  // Les messageries gardent l'image en mémoire : son adresse change avec ce qu'elle montre.
  const version = createHash("sha1").update([event.name, host, day, paperFor(event).id].join("|")).digest("hex").slice(0, 8);
  return { host, exchange: `Échange le ${day}${budget ? `, budget ${budget}` : ""}.`, version };
}
