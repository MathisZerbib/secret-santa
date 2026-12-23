import { formatBudget } from "./format";
import type { Occasion } from "./occasions";

export interface CalendarEvent { id: string; name: string; occasion: Occasion; description: string | null; budgetMin: number | null; budgetMax: number | null; currency: string; location: string | null; isRemote: boolean }

const esc = (v: string) => v.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
const compact = (iso: string) => iso.replace(/-/g, "");
const nextDay = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Une ligne de fichier agenda ne dépasse pas 75 octets : la suite va à la ligne, précédée d'une espace. */
function fold(line: string) {
  let out = "", size = 0;
  for (const c of Array.from(line)) {
    const n = new TextEncoder().encode(c).length;
    if (size + n > 75) { out += "\r\n "; size = 1; }
    out += c;
    size += n;
  }
  return out;
}

const texts = (e: CalendarEvent, url: string) => ({
  title: `${e.occasion === "NOEL" ? "Secret Santa" : "Échange de cadeaux"} : ${e.name}`,
  details: [e.description, `Budget : ${formatBudget(e.budgetMin, e.budgetMax, e.currency)}`, url].filter(Boolean).join("\n"),
  place: e.isRemote ? null : e.location,
});

/** Fichier .ics sur la journée de l'échange (`day` : « 2026-12-24 »), lu par tous les agendas. */
export function calendarFile(e: CalendarEvent, url: string, day: string, now = new Date()): string {
  const { title, details, place } = texts(e, url);
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Secret Santa//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${e.id}@secret-santa`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
    `DTSTART;VALUE=DATE:${compact(day)}`, `DTEND;VALUE=DATE:${compact(nextDay(day))}`,
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(details)}`,
    ...(place ? [`LOCATION:${esc(place)}`] : []), `URL:${url}`, "TRANSP:TRANSPARENT", "X-MICROSOFT-CDO-ALLDAYEVENT:TRUE", "END:VEVENT", "END:VCALENDAR", "",
  ].map(fold).join("\r\n");
}

/** Pages « nouvel événement » déjà remplies des agendas en ligne. */
export function calendarLinks(e: CalendarEvent, url: string, day: string, mobile: boolean) {
  const { title, details, place } = texts(e, url);
  // encodeURIComponent et non URLSearchParams : Outlook affiche les « + » tels quels.
  const link = (base: string, params: Record<string, string | null>) =>
    `${base}?${Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v!)}`).join("&")}`;
  // La fin est le lendemain, sauf dans la version mobile d'Outlook, qui compterait un jour de trop.
  const outlook = (host: string) => link(`https://${host}/calendar/0/deeplink/compose`, {
    path: "/calendar/action/compose", rru: "addevent", startdt: day, enddt: mobile ? day : nextDay(day), allday: "true", subject: title, body: details, location: place,
  });
  return {
    google: link("https://calendar.google.com/calendar/render", { action: "TEMPLATE", text: title, dates: `${compact(day)}/${compact(nextDay(day))}`, details, location: place }),
    outlook: outlook("outlook.live.com"),
    microsoft365: outlook("outlook.office.com"),
    yahoo: link("https://calendar.yahoo.com/", { v: "60", title, st: compact(day), dur: "allday", desc: details, in_loc: place }),
  };
}
