import { formatBudget } from "./format";
import type { Occasion } from "./occasions";

interface CalendarEvent { id: string; name: string; occasion: Occasion; description: string | null; exchangeDate: string; budgetMin: number | null; budgetMax: number | null; currency: string; location: string | null }

const esc = (v: string) => v.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
const day = (d: Date) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

/** Fichier .ics sur la journée de l'échange. */
export function calendarFile(e: CalendarEvent, url: string, now = new Date()): string {
  const start = new Date(e.exchangeDate);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  const description = [e.description, `Budget : ${formatBudget(e.budgetMin, e.budgetMax, e.currency)}`, url].filter(Boolean).join("\n");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Secret Santa//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${e.id}@secret-santa`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
    `DTSTART;VALUE=DATE:${day(start)}`, `DTEND;VALUE=DATE:${day(end)}`,
    `SUMMARY:${esc(`${e.occasion === "NOEL" ? "Secret Santa" : "Échange de cadeaux"} : ${e.name}`)}`, `DESCRIPTION:${esc(description)}`,
    ...(e.location ? [`LOCATION:${esc(e.location)}`] : []), `URL:${url}`, "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}

export function downloadCalendar(e: CalendarEvent, url: string) {
  const href = URL.createObjectURL(new Blob([calendarFile(e, url)], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = href;
  a.download = "secret-santa.ics";
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}
