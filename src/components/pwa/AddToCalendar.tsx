import { useState } from "react";
import { CalendarPlus, ChevronRight } from "lucide-react";
import { calendarFile, calendarLinks, type CalendarEvent } from "@/lib/secret-santa/calendar";
import { isoDay } from "@/lib/secret-santa/days";
import { Btn, Sheet } from "./ui";
import { isIOS } from "./usePush";

interface Props { event: CalendarEvent & { exchangeDate: string; inviteCode: string }; url: string }

/** Un choix par agenda : aucun format ne s'ouvre partout. */
export function AddToCalendar({ event, url }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn size="sm" variant="secondary" className="mt-5" onClick={() => setOpen(true)}><CalendarPlus className="h-4 w-4" />Mettre dans mon agenda</Btn>
      <Sheet open={open} onClose={() => setOpen(false)} title="Dans quel agenda ?">
        <Choices event={event} url={url} onDone={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

const ROW = "flex min-h-[60px] w-full items-center gap-3 rounded-[20px] bg-white px-4 py-3 text-left transition hover:bg-santa-blush focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-santa-gold";

function Choices({ event, url, onDone }: Props & { onDone: () => void }) {
  const ios = isIOS();
  const android = /Android/.test(navigator.userAgent);
  const day = isoDay(new Date(event.exchangeDate));
  const links = calendarLinks(event, url, day, ios || android);
  const file = `/api/agenda/${event.inviteCode}.ics?jour=${day}`;

  const apple = { name: "Apple", hint: "Calendrier de l'iPhone, de l'iPad ou du Mac", href: file };
  const google = { name: "Google Agenda", hint: "", href: links.google };
  const rows = [
    ...(ios || /Macintosh/.test(navigator.userAgent) ? [apple, google] : android ? [google] : [google, apple]),
    { name: "Outlook", hint: "Compte personnel, Hotmail ou Live", href: links.outlook },
    { name: "Microsoft 365", hint: "Compte du travail ou de l'école", href: links.microsoft365 },
    { name: "Yahoo", hint: "", href: links.yahoo },
  ];

  // Sur iPhone, un fichier téléchargé se perd dans Fichiers : on le donne directement à l'app choisie.
  const shared = { files: [new File([calendarFile(event, url, day)], "secret-santa.ics", { type: "text/calendar" })] };
  const canShare = ios && !!navigator.canShare?.(shared);
  const other = <Label name="Un autre agenda" hint={canShare ? "Envoie le fichier à l'app de ton choix" : "Samsung, Proton, Thunderbird… Télécharge le fichier, puis ouvre-le"} />;

  return (
    <ul className="space-y-2">
      {rows.map((r) => <li key={r.name}><a href={r.href} target="_blank" rel="noopener noreferrer" className={ROW}><Label name={r.name} hint={r.hint} /></a></li>)}
      <li>{canShare ? <button type="button" className={ROW} onClick={() => navigator.share(shared).then(onDone, () => {})}>{other}</button> : <a href={`${file}&telecharger=1`} download="secret-santa.ics" className={ROW}>{other}</a>}</li>
    </ul>
  );
}

function Label({ name, hint }: { name: string; hint: string }) {
  return (
    <>
      <span className="min-w-0 flex-1"><span className="block text-[17px] font-bold">{name}</span>{hint && <span className="block text-[14px] text-santa-ink/70">{hint}</span>}</span>
      <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-santa-ink/50" />
    </>
  );
}
