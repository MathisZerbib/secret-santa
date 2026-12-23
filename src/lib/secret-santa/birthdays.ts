import { ofName } from "./listTitle";

/** Le carnet d'anniversaires : dates et textes. Aucun accès à la base ici : voir sendBirthdays.ts. Les jours s'écrivent « 2027-03-12 ». */
export interface DayOfYear { day: number; month: number }

export const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const OLDEST_YEAR = 1900;

const pad = (n: number) => String(n).padStart(2, "0");
/** 2000 est bissextile : le 29 février est accepté. */
export const daysIn = (month: number) => new Date(Date.UTC(2000, month, 0)).getUTCDate();

export function isDayOfYear(v: unknown): v is DayOfYear {
  const { day, month } = (v ?? {}) as Partial<DayOfYear>;
  return Number.isInteger(day) && Number.isInteger(month) && month! >= 1 && month! <= 12 && day! >= 1 && day! <= daysIn(month!);
}

/** « 03-12 », et retour. */
export const dayKey = ({ day, month }: DayOfYear) => `${pad(month)}-${pad(day)}`;
export function parseDay(v: string | null): DayOfYear | null {
  const [month, day] = (v ?? "").split("-").map(Number);
  const d = { day, month };
  return isDayOfYear(d) ? d : null;
}

/** « 1er mars », « 12 mars ». */
export const sayDay = ({ day, month }: DayOfYear) => `${day === 1 ? "1er" : day} ${MONTHS[month - 1]}`;

export const daysApart = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Le prochain, aujourd'hui compris. Né un 29 février : fêté le 28 les autres années, jamais en retard. */
export function nextBirthday({ day, month }: DayOfYear, today: string): string {
  const inYear = (y: number) => `${y}-${pad(month)}-${pad(Math.min(day, new Date(Date.UTC(y, month, 0)).getUTCDate()))}`;
  const year = Number(today.slice(0, 4));
  return inYear(year) >= today ? inYear(year) : inYear(year + 1);
}

/** « fête ses 30 ans », ou « fête son anniversaire » si l'année n'est pas connue. */
export function celebrates(year: number | null, next: string): string {
  const age = year === null ? 0 : Number(next.slice(0, 4)) - year;
  return age < 1 ? "fête son anniversaire" : age === 1 ? "fête son premier anniversaire" : `fête ses ${age} ans`;
}

export const inDays = (n: number) => (n === 0 ? "aujourd'hui" : n === 1 ? "demain" : `dans ${n} jours`);

/** Le code d'une liste, depuis le lien collé (ou un message entier qui le contient). */
export function listCodeOf(v: string): string | null {
  return /\/liste\/([\w-]{6,40})/.exec(v)?.[1] ?? null;
}

/** Le temps de choisir et de recevoir le cadeau, puis la dernière chance, puis le jour même. */
export const NOTICE = { tot: 14, bientot: 3, jour: 0 } as const;
export type BirthdayReminder = keyof typeof NOTICE;

export interface BirthdayState extends DayOfYear {
  /** Jour où la date a été notée. */
  since: string;
  readyFor: string | null;
  lastReminder: string | null;
}

/** Le rappel dû ce jour-là. Un passage manqué se rattrape le lendemain ; une date notée au dernier moment n'est pas rappelée aussitôt. */
export function dueBirthday(b: BirthdayState, today: string): { kind: BirthdayReminder; key: string; next: string; left: number } | null {
  const next = nextBirthday(b, today);
  const left = daysApart(today, next);
  const kind = left === 0 ? "jour" : left <= NOTICE.bientot ? "bientot" : left <= NOTICE.tot ? "tot" : null;
  if (!kind || daysApart(b.since, next) <= NOTICE[kind]) return null;
  if (kind !== "jour" && b.readyFor === next) return null;
  const key = `${next}:${kind}`;
  return key === b.lastReminder ? null : { kind, key, next, left };
}

export interface DueBirthday { id: string; name: string; year: number | null; kind: BirthdayReminder; next: string; left: number; list: { code: string; count: number } | null }
export interface BirthdayMessage { title: string; lines: string[]; cta: string; path: string }

/** Un seul message par personne et par jour, même si plusieurs proches sont nés la même semaine. */
export function birthdayMessage(due: DueBirthday[]): BirthdayMessage {
  if (due.length > 1) {
    return {
      title: `${due.length} anniversaires approchent`,
      lines: due.map((b) => `${b.name} ${celebrates(b.year, b.next)} ${inDays(b.left)}.`),
      cta: "Voir les anniversaires", path: "/anniversaires",
    };
  }
  const [b] = due;
  const page = `/anniversaires/${b.id}`;
  if (b.kind === "jour") return { title: `C'est l'anniversaire ${ofName(b.name)}`, lines: [`${b.name} ${celebrates(b.year, b.next)} aujourd'hui. Pense à lui écrire.`], cta: "Lui écrire", path: page };
  const list = b.list?.count ? b.list : null;
  const when = `${b.name} ${celebrates(b.year, b.next)} le ${sayDay({ day: Number(b.next.slice(8)), month: Number(b.next.slice(5, 7)) })}.`;
  const help = b.kind === "bientot"
    ? `Pas encore de cadeau ? ${list ? "Regarde sa liste d'envies." : "L'app te propose des idées."}`
    : list ? "Regarde sa liste d'envies pour choisir un cadeau." : "L'app te propose des idées de cadeaux.";
  return {
    title: `L'anniversaire ${ofName(b.name)}, c'est ${inDays(b.left)}`,
    lines: [when, help],
    cta: list ? "Voir ses envies" : "Trouver une idée",
    path: list ? `/liste/${list.code}` : page,
  };
}
