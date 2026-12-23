import { useState } from "react";
import Link from "next/link";
import { Cake, Check } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { celebrates, daysApart, daysIn, inDays, isDayOfYear, listCodeOf, MONTHS, nextBirthday, type DayOfYear } from "@/lib/secret-santa/birthdays";
import { isoDay } from "@/lib/secret-santa/days";
import { ofName } from "@/lib/secret-santa/listTitle";
import { paperFor } from "@/lib/secret-santa/papers";
import { Btn, Confirm, Field, Input, Select, Sheet, apiCall, btnClass } from "./ui";

export interface BirthdayItem extends DayOfYear {
  id: string; name: string; year: number | null; readyFor: string | null;
  list: { code: string; count: number } | null;
  /** Son lien a marché, puis la personne a arrêté le partage. */
  listStopped: boolean;
}
export type UpcomingBirthday = BirthdayItem & { next: string; left: number; ready: boolean };

/** Le plus proche d'abord, à l'heure de l'appareil. */
export function sortBirthdays(all: BirthdayItem[]): UpcomingBirthday[] {
  const today = isoDay(new Date());
  return all.map((b) => { const next = nextBirthday(b, today); return { ...b, next, left: daysApart(today, next), ready: b.readyFor === next }; })
    .sort((a, b) => a.left - b.left || a.name.localeCompare(b.name, "fr"));
}

export const birthdayPaper = (id: string) => paperFor({ id, occasion: "ANNIVERSAIRE" });

/** Une personne, comme une page de calendrier. */
export function BirthdayTag({ b }: { b: UpcomingBirthday }) {
  const paper = birthdayPaper(b.id);
  const title = celebrates(b.year, b.next);
  return (
    <article className="relative flex min-w-0 items-stretch overflow-hidden rounded-[28px] bg-white">
      <div className="flex w-[92px] shrink-0 flex-col items-center justify-center py-4" style={{ background: paper.ground, color: paper.ink }}>
        <span className="font-display text-[44px] leading-none">{b.day}</span>
        <span className="mt-1 text-[14px] font-bold">{MONTHS[b.month - 1]}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center px-4 py-4">
        {/* Toute la carte ouvre sa page ; le bouton, au-dessus, va droit à sa liste. */}
        <h3 className="break-words font-display text-[24px] leading-[1.05]"><Link href={`/anniversaires/${b.id}`} className="outline-none after:absolute after:inset-0 after:rounded-[28px] focus-visible:after:ring-4 focus-visible:after:ring-inset focus-visible:after:ring-santa-gold">{b.name}</Link></h3>
        <p className="mt-1 text-[16px]"><b>{inDays(b.left).replace(/^./, (c) => c.toUpperCase())}</b>{b.year !== null && title.includes(" ans") && `, ${title.replace("fête ", "pour ")}`}</p>
        {b.ready ? <p className="mt-2 flex items-center gap-1.5 font-bold text-santa-green"><Check aria-hidden className="h-4 w-4" />Cadeau prêt</p>
          : !!b.list?.count && <Link href={`/liste/${b.list.code}`} aria-label={`Voir les envies ${ofName(b.name)}`} className={btnClass({ size: "sm", variant: "secondary" }, "relative z-10 mt-3 self-start")}>Voir ses envies</Link>}
      </div>
    </article>
  );
}

/** Sur l'accueil, tant que le carnet est vide. */
export function BirthdayPrompt() {
  return (
    <section className="mt-12 flex flex-col items-start gap-5 rounded-[28px] bg-santa-butter p-5 sm:flex-row sm:items-center sm:p-7">
      <div className="flex-1">
        <h2 className="font-display text-[28px] leading-tight">Les anniversaires de tes proches</h2>
        <p className="mt-1 max-w-[52ch] text-[17px]">Ajoute leurs dates. L&apos;app te prévient deux semaines avant et t&apos;aide à trouver un cadeau.</p>
      </div>
      <Link href="/anniversaires?ajouter=1" className={btnClass({ variant: "ink" })}><Cake aria-hidden className="h-5 w-5" />Ajouter un anniversaire</Link>
    </section>
  );
}

export interface DayDraft { day: number | null; month: number | null }
export const fullDay = (d: DayDraft): DayOfYear | null => (isDayOfYear(d) ? { day: d.day, month: d.month } : null);

/** Jour et mois en deux listes : un calendrier obligerait à remonter jusqu'à l'année de naissance. */
export function DayMonth({ value, onChange }: { value: DayDraft; onChange: (d: DayDraft) => void }) {
  const last = value.month ? daysIn(value.month) : 31;
  return (
    <div className="grid grid-cols-[2fr_3fr] gap-3">
      <Field label="Jour">
        <Select required value={value.day ?? ""} onChange={(e) => onChange({ ...value, day: Number(e.target.value) || null })}>
          <option value="" disabled>Jour</option>
          {Array.from({ length: last }, (_, n) => <option key={n} value={n + 1}>{n + 1}</option>)}
        </Select>
      </Field>
      <Field label="Mois">
        <Select required value={value.month ?? ""} onChange={(e) => { const month = Number(e.target.value); onChange({ month, day: value.day && value.day > daysIn(month) ? null : value.day }); }}>
          <option value="" disabled>Mois</option>
          {MONTHS.map((m, n) => <option key={m} value={n + 1}>{m}</option>)}
        </Select>
      </Field>
    </div>
  );
}

export interface BirthdayDraft extends DayDraft { id: string | null; name: string; year: number | null; code: string | null; stopped?: boolean }

/** Ajouter ou modifier. À monter avec une `key` par personne. */
export function BirthdaySheet({ draft, onClose, onSaved, onRemoved }: { draft: BirthdayDraft; onClose: () => void; onSaved: () => Promise<unknown>; onRemoved?: () => Promise<unknown> }) {
  const [name, setName] = useState(draft.name);
  const [when, setWhen] = useState<DayDraft>({ day: draft.day, month: draft.month });
  const [year, setYear] = useState(draft.year?.toString() ?? "");
  const [link, setLink] = useState(() => (draft.code ? `${window.location.origin}/liste/${draft.code}` : ""));
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const day = fullDay(when);
  const badYear = !!year && !(year.length === 4 && +year >= 1900 && +year <= new Date().getFullYear());
  const badLink = !!link.trim() && !listCodeOf(link);

  const save = async () => {
    setBusy(true);
    const ok = await apiCall(draft.id ? `/api/v2/anniversaires/${draft.id}` : "/api/v2/anniversaires", { method: draft.id ? "PATCH" : "POST", body: { name, ...day, year, list: link } });
    if (ok) {
      await onSaved();
      if (!draft.id) toast({ title: `Anniversaire ${ofName(name.trim())} enregistré` });
      onClose();
    }
    setBusy(false);
  };

  if (removing) return (
    <Confirm open onClose={() => setRemoving(false)} title="Supprimer cet anniversaire ?" text={`Tu ne recevras plus de rappel pour ${draft.name}.`} action="Supprimer"
      onConfirm={async () => { if (await apiCall(`/api/v2/anniversaires/${draft.id}`, { method: "DELETE" })) { await onRemoved?.(); onClose(); } }} />
  );
  return (
    <Sheet open onClose={onClose} title={draft.id ? "Modifier l'anniversaire" : "Ajouter un anniversaire"}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="Son prénom"><Input required maxLength={60} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} placeholder="Léa, Papa, Mamie…" /></Field>
        <DayMonth value={when} onChange={setWhen} />
        <Field label="Année de naissance (facultatif)" hint="Pour afficher son âge." error={badYear && year.length >= 4 ? "Vérifie l'année." : null}>
          <Input inputMode="numeric" maxLength={4} autoComplete="off" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))} placeholder="1997" />
        </Field>
        <Field label="Lien de sa liste d'envies (facultatif)" hint={draft.stopped ? "Cette personne a arrêté de partager sa liste. Demande-lui un nouveau lien." : "Si cette personne t'a envoyé le lien de sa liste, colle-le ici."} error={badLink ? "Ce n'est pas le lien d'une liste d'envies de l'app." : null}>
          <Input autoComplete="off" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…/liste/…" />
        </Field>
        <Btn type="submit" block loading={busy} disabled={!name.trim() || !day || badYear || badLink}>Enregistrer</Btn>
        {draft.id && <Btn block variant="ghost" onClick={() => setRemoving(true)}>Supprimer cet anniversaire</Btn>}
      </form>
    </Sheet>
  );
}
