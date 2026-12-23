import { moodOf, OCCASION, WORDS, type Occasion } from "./occasions";

/** Quels rappels envoyer, et avec quels mots. Aucun accès à la base ici : voir sendReminders.ts. */

const TIME_ZONE = "Europe/Paris";
const DAY_MS = 86_400_000;
/** Une liste vide ne presse pas tant que l'échange est loin. */
const WISHES_WINDOW = 14;
const EXCHANGE_NOTICE = 2;
/** Une adresse sert avant de poster : on la demande plus tôt que le reste. */
const ADDRESS_WINDOW = 21;

export const parisDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TIME_ZONE });

/** Jours de calendrier entre deux dates, à l'heure de Paris. */
export function daysBetween(from: Date, to: Date) {
  return Math.round((Date.parse(parisDay(to)) - Date.parse(parisDay(from))) / DAY_MS);
}

export type ReminderKind = "paquet" | "echange" | "adresse" | "envies";
export interface Due { kind: ReminderKind; key: string }

export interface ReminderState {
  drawn: boolean;
  exchangeDate: Date;
  /** Le tirage de cette personne, s'il existe. */
  assignment: { id: string; createdAt: Date; revealedAt: Date | null } | null;
  /** Date d'arrivée dans le groupe d'une personne qui a un compte et n'a rien écrit ; sinon null. */
  emptyWishesSince: Date | null;
  /** Pareil pour l'adresse postale, dans un échange à distance. */
  noAddressSince: Date | null;
}

/** Rappels dus aujourd'hui. La clé change si le tirage ou la date changent : le rappel redevient alors possible. */
export function dueReminders(s: ReminderState, now: Date): Due[] {
  const left = daysBetween(now, s.exchangeDate);
  const due: Due[] = [];
  if (left < 0) return due;
  const a = s.drawn ? s.assignment : null;
  if (a && !a.revealedAt && daysBetween(a.createdAt, now) >= 1) due.push({ kind: "paquet", key: `paquet:${a.id}` });
  if (left >= 1) {
    // « 2 jours ou moins » : un passage manqué se rattrape le lendemain.
    if (a && left <= EXCHANGE_NOTICE) due.push({ kind: "echange", key: `echange:${parisDay(s.exchangeDate)}` });
    if (s.noAddressSince && left <= ADDRESS_WINDOW && daysBetween(s.noAddressSince, now) >= 1) due.push({ kind: "adresse", key: "adresse" });
    if (s.emptyWishesSince && left <= WISHES_WINDOW && daysBetween(s.emptyWishesSince, now) >= 1) due.push({ kind: "envies", key: "envies" });
  }
  return due;
}

export interface ReminderMessage { subject: string; title: string; lines: string[]; cta: string; target: "tirage" | "groupe" | "adresse" | "envies" }

/** Un seul message par personne et par groupe, même avec plusieurs rappels. Ne contient JAMAIS le nom tiré. */
export function reminderMessage(kinds: ReminderKind[], event: { name: string; occasion: Occasion; exchangeDate: Date; location: string | null }, opened: boolean, now: Date, ready = false): ReminderMessage {
  const { santa } = WORDS[moodOf(event.occasion)];
  const left = daysBetween(now, event.exchangeDate);
  const when = left === 0 ? "aujourd'hui" : left === 1 ? "demain" : `dans ${left} jours`;
  const day = event.exchangeDate.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE });
  const soon = kinds.includes("echange");
  const closed = kinds.includes("paquet") || (soon && !opened);
  const lines: string[] = [];
  if (soon) lines.push(`L'échange de « ${event.name} » a lieu ${when}, ${day}${event.location ? ` (${event.location})` : ""}.${closed || ready ? "" : " Ton cadeau est prêt ?"}`);
  if (closed) lines.push(`Ton paquet${soon ? "" : ` de « ${event.name} »`} n'est pas encore ouvert. Ouvre-le pour savoir à qui tu offres un cadeau.`);
  if (kinds.includes("adresse")) lines.push(`Ton ${santa} a besoin de ton adresse pour t'envoyer ton cadeau${soon || closed ? "" : ` de « ${event.name} »`}. Personne d'autre ne la verra.`);
  if (kinds.includes("envies")) lines.push(`Ta liste d'envies est vide. Deux ou trois idées suffisent à aider ton ${santa}${soon || closed || kinds.includes("adresse") ? "" : ` de « ${event.name} »`}.`);

  if (closed) return { subject: `🎁 « ${event.name} » : ton paquet n'est pas ouvert`, title: "Ton paquet t'attend toujours", lines, cta: "Ouvrir mon paquet", target: "tirage" };
  if (soon) return { subject: `${event.occasion === "NOEL" ? "🎄" : OCCASION[event.occasion].emoji} « ${event.name} » : l'échange, c'est ${when}`, title: `L'échange, c'est ${when}`, lines, cta: "Voir le groupe", target: "groupe" };
  if (kinds.includes("adresse")) return { subject: `📮 « ${event.name} » : où t'envoyer ton cadeau ?`, title: "Où t'envoyer ton cadeau ?", lines, cta: "Donner mon adresse", target: "adresse" };
  return { subject: `✨ « ${event.name} » : ta liste d'envies est vide`, title: "Ta liste d'envies est vide", lines, cta: "Ajouter une envie", target: "envies" };
}
