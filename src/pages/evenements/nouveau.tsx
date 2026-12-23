import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { Mail, Plus, X } from "lucide-react";
import AppShell, { BackLink } from "@/components/pwa/AppShell";
import type { EventSummary } from "@/components/pwa/EventGift";
import { Gift3D } from "@/components/pwa/Gift3D";
import { DayField } from "@/components/pwa/DayField";
import { OccasionPicker } from "@/components/pwa/OccasionPicker";
import { PaperPicker } from "@/components/pwa/PaperPicker";
import { Avatar, Btn, Empty, Field, Input, Select, TextArea, Toggle, apiCall, btnClass, useApi } from "@/components/pwa/ui";
import { toast } from "@/hooks/use-toast";
import { diagnose } from "@/lib/secret-santa/draw";
import { daysUntil, formatBudget, formatDate } from "@/lib/secret-santa/format";
import { dayOf, isoDay } from "@/lib/secret-santa/days";
import { OCCASION, WORDS, defaultDate, isOccasion, moodOf, occasionOn, seasonMood, type Occasion } from "@/lib/secret-santa/occasions";
import { PAPERS, paperById, paperFor } from "@/lib/secret-santa/papers";

interface Person { key: number; name: string; email: string }
interface PastEdition {
  event: { id: string; name: string; imageUrl: string | null; occasion: Occasion; description: string | null; exchangeDate: string; budgetMin: number | null; budgetMax: number | null; currency: string; location: string | null; isRemote: boolean };
  participants: Array<{ id: string; displayName: string; status: string; isMe: boolean; email?: string | null; household?: string | null }>;
  exclusions: Array<[string, string]>;
}

/** L'organisateur, dans les paires à séparer. */
const ME = -1;
const fold = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const digits = (v: string) => v.replace(/\D/g, "");
/** Chaque occasion a son papier ; `kept`, choisi par la personne, reste s'il est de la même ambiance. */
const dress = (occasion: Occasion, kept?: string | false) => ({ occasion, paper: kept && paperById(kept)?.mood === moodOf(occasion) ? kept : OCCASION[occasion].paper });
const TITLES = ["Ton groupe", "Qui joue ?", "On emballe"];

export default function Nouveau() {
  const router = useRouter();
  const me = useApi<{ displayName: string; guest: boolean; personalLink: string | null }>("/api/v2/me");
  const events = useApi<EventSummary[]>("/api/v2/events");
  const myName = me.data?.displayName || "Moi";
  const past = (events.data ?? []).filter((e) => e.isOrganizer && daysUntil(e.exchangeDate) < 0);

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  // Ce que la personne a choisi elle-même ne change plus tout seul.
  const own = useRef({ occasion: false, date: false, paper: false });
  const [f, setF] = useState(() => ({
    name: "", ...dress(seasonMood() === "noel" ? "NOEL" : "FETE"), exchangeDate: isoDay(defaultDate(seasonMood() === "noel" ? "NOEL" : "FETE")), budgetMin: "", budgetMax: "25", currency: "EUR",
    location: "", isRemote: false, description: "", signupDeadline: "", play: true, previousEditionId: "",
  }));
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  /** Une autre occasion change le papier (sauf s'il a été choisi et va avec) et la date proposée. */
  const setOccasion = (occasion: Occasion) => {
    own.current.occasion = true;
    setF((s) => ({ ...s, ...dress(occasion, own.current.paper && s.paper), ...(own.current.date ? {} : { exchangeDate: isoDay(defaultDate(occasion)) }) }));
  };
  /** Une date de printemps n'est pas un Noël : l'occasion suit, tant que personne ne l'a choisie. */
  const setDate = (exchangeDate: string) => {
    own.current.date = true;
    setF((s) => ({ ...s, exchangeDate, ...(own.current.occasion ? {} : dress(occasionOn(dayOf(exchangeDate)), own.current.paper && s.paper)), signupDeadline: s.signupDeadline > exchangeDate ? "" : s.signupDeadline }));
  };
  const [people, setPeople] = useState<Person[]>([]);
  const [pairs, setPairs] = useState<Array<[number, number]>>([]);
  const [draft, setDraft] = useState("");
  const [mailFor, setMailFor] = useState<number | null>(null);
  const [exA, setExA] = useState("");
  const [exB, setExB] = useState("");
  const nextKey = useRef(1);
  const title = useRef<HTMLHeadingElement>(null);

  const reuse = async (id: string) => {
    const d = await apiCall<PastEdition>(`/api/v2/events/${id}`);
    if (!d) return;
    const kept = d.participants.filter((p) => p.status !== "DECLINED");
    const keyOf = new Map<string, number>(kept.map((p) => [p.id, p.isMe ? ME : nextKey.current++]));
    const sameHome = kept.flatMap((a, i) => kept.slice(i + 1).filter((b) => a.household && a.household === b.household).map((b) => [a.id, b.id] as [string, string]));
    setPeople(kept.filter((p) => !p.isMe).map((p) => ({ key: keyOf.get(p.id)!, name: p.displayName, email: p.email ?? "" })));
    setPairs([...d.exclusions, ...sameHome].filter(([a, b]) => keyOf.has(a) && keyOf.has(b)).map(([a, b]) => [keyOf.get(a)!, keyOf.get(b)!]));
    own.current.occasion = own.current.paper = true;
    const year = new Date(d.event.exchangeDate).getFullYear();
    setF((s) => ({
      ...s, name: d.event.name.replace(String(year), (own.current.date ? s.exchangeDate : isoDay(defaultDate(d.event.occasion))).slice(0, 4)), occasion: d.event.occasion, paper: paperFor(d.event).id, exchangeDate: own.current.date ? s.exchangeDate : isoDay(defaultDate(d.event.occasion)), description: d.event.description ?? "",
      budgetMin: d.event.budgetMin?.toString() ?? "", budgetMax: d.event.budgetMax?.toString() ?? "", currency: d.event.currency,
      location: d.event.location ?? "", isRemote: d.event.isRemote, play: kept.some((p) => p.isMe), previousEditionId: d.event.id,
    }));
  };

  // Préremplissage : depuis la page d'accueil (?name, ?paper) ou un ancien groupe (?from).
  const filled = useRef(false);
  useEffect(() => {
    if (!router.isReady || filled.current) return;
    filled.current = true;
    const { name, paper, from, occasion } = router.query;
    const picked = typeof paper === "string" ? paperById(paper) : undefined;
    if (isOccasion(occasion)) setOccasion(occasion);
    if (picked) own.current.paper = true;
    setF((s) => ({
      ...s, name: typeof name === "string" ? name.slice(0, 120) : s.name,
      ...(picked && (picked.mood === moodOf(s.occasion) ? { paper: picked.id } : { occasion: picked.mood === "noel" ? "NOEL" as const : "FETE" as const, paper: picked.id })),
    }));
    if (typeof from === "string") void reuse(from);
  }, [router.isReady, router.query]);

  const go = (n: number) => {
    setStep(n);
    window.scrollTo({ top: 0 });
    window.setTimeout(() => title.current?.focus({ preventScroll: true }), 30);
  };

  const paper = paperById(f.paper) ?? PAPERS[0];
  const today = isoDay(new Date());
  const mood = moodOf(f.occasion);
  const badBudget = f.budgetMin && f.budgetMax && +f.budgetMin > +f.budgetMax ? "Plus petit que le minimum." : null;
  const everyone = [...(f.play ? [{ key: ME, name: myName }] : []), ...people];
  const nameOf = (k: number) => everyone.find((p) => p.key === k)?.name ?? "?";
  const activePairs = pairs.filter(([a, b]) => everyone.some((p) => p.key === a) && everyone.some((p) => p.key === b));
  const check = activePairs.length && everyone.length >= 3
    ? diagnose({ participants: everyone.map((p) => ({ id: String(p.key) })), exclusions: activePairs.map(([a, b]) => [String(a), String(b)]) }, (id) => nameOf(Number(id)))
    : null;

  const addDraft = () => {
    const known = new Set(everyone.map((p) => fold(p.name)));
    const mine = fold(myName).split(" ")[0];
    const fresh = draft.split(/[,;\n]+/).map((n) => n.trim().slice(0, 100)).filter((n) => {
      const k = fold(n);
      if (!k || known.has(k) || (f.play && k === mine)) return false;
      known.add(k);
      return true;
    });
    setPeople((p) => [...p, ...fresh.map((name) => ({ key: nextKey.current++, name, email: "" }))]);
    setDraft("");
  };
  const removePerson = (key: number) => {
    setPeople((p) => p.filter((x) => x.key !== key));
    setPairs((p) => p.filter(([a, b]) => a !== key && b !== key));
  };

  const submit = async () => {
    setSaving(true);
    const index = (k: number) => (k === ME ? -1 : people.findIndex((p) => p.key === k));
    const r = await apiCall<{ id: string; missed?: string[] }>("/api/v2/events", {
      method: "POST",
      body: {
        name: f.name.trim(), imageUrl: `paper:${f.paper}`, occasion: f.occasion, type: f.occasion === "COLLEGUES" ? "COMPANY" : "FAMILY", description: f.description, currency: f.currency,
        budgetMin: f.budgetMin, budgetMax: f.budgetMax, location: f.isRemote ? "" : f.location, isRemote: f.isRemote,
        exchangeDate: new Date(`${f.exchangeDate}T18:00:00`).toISOString(),
        signupDeadline: f.signupDeadline ? new Date(`${f.signupDeadline}T23:59:00`).toISOString() : null,
        organizerParticipates: f.play, avoidPreviousEdition: true, previousEditionId: f.previousEditionId,
        participants: people.map(({ name, email }) => ({ name, email })),
        exclusions: activePairs.map(([a, b]) => [index(a), index(b)]),
      },
    });
    if (r?.missed?.length) toast({ title: "Des invitations ne sont pas parties", description: `Envoie son lien toi-même à : ${r.missed.join(", ")}.`, variant: "destructive", duration: 30_000 });
    if (r) await router.replace(`/evenements/${r.id}?created=1`);
    setSaving(false);
  };

  const next = () => {
    if (step === 1 && draft.trim()) return addDraft();
    if (step < 2) go(step + 1); else void submit();
  };
  const ok = step === 0 ? !!f.name.trim() && !!f.exchangeDate && !badBudget : step === 1 ? !check || check.feasible : true;

  const top = (
    <section className="relative overflow-hidden transition-colors duration-300 lg:fixed lg:inset-y-0 lg:left-0 lg:w-[42vw]" style={{ background: paper.ground, color: paper.ink }}>
      <div className="flex h-full flex-col px-4 pb-1 pt-[calc(1rem+env(safe-area-inset-top))] sm:px-6 lg:p-8">
        <div className="relative z-10 flex items-center justify-between">
          {step === 0 ? <BackLink href="/evenements" /> : <button type="button" onClick={() => go(step - 1)} className="min-h-11 rounded-full bg-white px-5 font-bold text-santa-ink">Retour</button>}
          <p className="font-bold" aria-label={`Étape ${step + 1} sur 3`}>{step + 1} sur 3</p>
        </div>
        <div className="-mt-9 flex flex-1 items-center justify-center gap-1 lg:mt-0 lg:flex-col">
          <Gift3D hero paper={paper} size={128} className="shrink-0 lg:hidden" />
          <Gift3D hero paper={paper} size={270} turnable className="hidden lg:block" />
          <p className="line-clamp-3 min-w-0 max-w-[12ch] break-words pt-6 font-display text-[30px] leading-[0.98] lg:max-w-[14ch] lg:pt-0 lg:text-center lg:text-[clamp(2.6rem,4.4vw,4.6rem)] lg:leading-[0.92]">{f.name.trim() || (mood === "noel" ? "Ton Secret Santa" : "Ton échange")}</p>
        </div>
      </div>
    </section>
  );

  // Sans compte, on joue mais on n'organise pas : il faut pouvoir retrouver son groupe.
  if (me.data?.guest) return (
    <AppShell back="/accueil"><Empty art="moufle" title="Il te faut un compte pour organiser" text="Il se crée avec Google ou ton e-mail. Ton paquet et tes envies te suivent."
      action={me.data.personalLink && <Link href={`/connexion?callbackUrl=${encodeURIComponent(`${me.data.personalLink}&compte=1`)}`} className={btnClass({})}>Créer mon compte</Link>} /></AppShell>
  );

  return (
    <AppShell mood={mood} title="Nouveau groupe" hideTabs top={top}>
      <form className="mx-auto max-w-xl pb-28 pt-8 lg:absolute lg:left-[42vw] lg:right-0 lg:top-0 lg:mx-auto lg:px-8 lg:pt-14" onSubmit={(e) => { e.preventDefault(); if (ok) next(); }}>
        <h1 ref={title} tabIndex={-1} className="font-display text-[clamp(2.4rem,7vw,4rem)] leading-none outline-none">{TITLES[step]}</h1>

        {step === 0 && (
          <div className="mt-7 space-y-6">
            {past.length > 0 && !f.previousEditionId && (
              <div className="rounded-[24px] bg-santa-butter p-5">
                <p className="font-bold">{mood === "noel" ? "Les mêmes que l'an dernier ?" : "Les mêmes que la dernière fois ?"}</p>
                <p className="mb-3 mt-1">On reprend la liste, et on évite de refaire les mêmes duos.</p>
                <Select aria-label="Ancien groupe à reprendre" value="" onChange={(e) => { if (e.target.value) void reuse(e.target.value); }}>
                  <option value="">Choisir un ancien groupe</option>
                  {past.map((e) => <option key={e.id} value={e.id}>{e.name}, {new Date(e.exchangeDate).getFullYear()}</option>)}
                </Select>
              </div>
            )}
            <OccasionPicker value={f.occasion} onChange={setOccasion} />
            <Field label="Son nom"><Input required maxLength={120} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={OCCASION[f.occasion].example} /></Field>
            <div><p className="mb-2.5 text-[15px] font-bold">Son papier cadeau</p><PaperPicker mood={mood} value={f.paper} onChange={(p) => { own.current.paper = true; set("paper", p); }} /></div>
            <DayField label="On échange les cadeaux le" min={today} value={f.exchangeDate} onChange={setDate} />
            <div className="grid grid-cols-[1fr_1fr_6.2rem] items-start gap-2.5">
              <Field label="Budget min"><Input inputMode="numeric" placeholder="Aucun" value={f.budgetMin} onChange={(e) => set("budgetMin", digits(e.target.value))} /></Field>
              <Field label="Budget max" error={badBudget}><Input inputMode="numeric" placeholder="Aucun" value={f.budgetMax} onChange={(e) => set("budgetMax", digits(e.target.value))} /></Field>
              <Field label="Devise"><Select value={f.currency} onChange={(e) => set("currency", e.target.value)}>{["EUR", "CHF", "GBP", "USD"].map((c) => <option key={c}>{c}</option>)}</Select></Field>
            </div>
            <details className="rounded-[24px] bg-white p-5">
              <summary className="cursor-pointer font-bold">Lieu, message, date limite</summary>
              <div className="mt-5 space-y-5">
                <Toggle label="Échange à distance" hint={`Les cadeaux partent par la poste. Chacun donne son adresse, lue par son ${WORDS[moodOf(f.occasion)].santa} seulement.`} checked={f.isRemote} onChange={(v) => set("isRemote", v)} />
                {!f.isRemote && <Field label="Lieu"><Input maxLength={300} value={f.location} onChange={(e) => set("location", e.target.value)} placeholder="Chez Mamie, à 19 h" /></Field>}
                <Field label="Un mot pour le groupe"><TextArea maxLength={2000} value={f.description} onChange={(e) => set("description", e.target.value)} /></Field>
                <DayField label="Dernier jour pour rejoindre" min={today} max={f.exchangeDate} empty="Pas de limite" clear="Enlever la limite" value={f.signupDeadline} onChange={(d) => set("signupDeadline", d)} />
              </div>
            </details>
          </div>
        )}

        {step === 1 && (
          <div className="mt-4 space-y-6">
            <p className="text-[18px]">Écris les prénoms, séparés par des virgules. Tu peux aussi laisser vide et envoyer un lien : chacun s&apos;ajoutera tout seul.</p>
            <div className="flex gap-2">
              <Input aria-label="Prénoms" autoComplete="off" enterKeyHint="done" placeholder="Camille, Hugo, Mamie Jo" value={draft} onChange={(e) => setDraft(e.target.value)} />
              <Btn variant="green" className="px-5" aria-label="Ajouter ces prénoms" disabled={!draft.trim()} onClick={addDraft}><Plus className="h-5 w-5" /></Btn>
            </div>
            <div className="rounded-[24px] bg-white px-5 py-2">
              <div className="py-2"><Toggle label={`${myName} (toi)`} hint={f.play ? "Tu offres et tu reçois un cadeau." : "Tu organises sans jouer."} checked={f.play} onChange={(v) => set("play", v)} /></div>
              {people.map((p) => (
                <div key={p.key} className="border-t-2 border-dashed border-santa-ink/10 py-2.5">
                  <div className="flex items-center gap-3">
                    <Avatar name={p.name} size={40} />
                    <div className="min-w-0 flex-1"><p className="truncate text-[17px] font-bold">{p.name}</p>{p.email && mailFor !== p.key && <p className="truncate text-[14px] text-santa-ink/70">{p.email}</p>}</div>
                    <button type="button" aria-expanded={mailFor === p.key} aria-label={`E-mail de ${p.name}`} onClick={() => setMailFor(mailFor === p.key ? null : p.key)} className={`flex h-11 w-11 items-center justify-center rounded-full hover:bg-santa-blush ${p.email ? "text-santa-green" : "text-santa-ink/60"}`}><Mail className="h-5 w-5" /></button>
                    <button type="button" aria-label={`Retirer ${p.name}`} onClick={() => removePerson(p.key)} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-santa-ink/60 hover:bg-santa-blush"><X className="h-5 w-5" /></button>
                  </div>
                  {mailFor === p.key && <div className="pb-2 pt-3"><Field label="Son e-mail" hint="Son invitation partira dès la création du groupe."><Input autoFocus type="email" value={p.email} onChange={(e) => setPeople((all) => all.map((x) => (x.key === p.key ? { ...x, email: e.target.value } : x)))} placeholder="prenom@exemple.fr" /></Field></div>}
                </div>
              ))}
            </div>
            {everyone.length >= 3 && (
              <details className="rounded-[24px] bg-white p-5" open={activePairs.length > 0 || undefined}>
                <summary className="cursor-pointer font-bold">Des gens qui ne doivent pas se tirer ?</summary>
                <p className="mt-2">Pratique pour les couples, qui s&apos;offrent déjà un cadeau.</p>
                <div className="mt-4 grid grid-cols-[1fr_1fr_auto] gap-2">
                  {([[exA, setExA, "Première personne", exB], [exB, setExB, "Deuxième personne", exA]] as const).map(([v, change, label, other]) => (
                    <Select key={label} aria-label={label} value={v} onChange={(e) => change(e.target.value)}><option value="">Choisir…</option>{everyone.filter((p) => String(p.key) !== other).map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}</Select>
                  ))}
                  <Btn variant="green" className="px-5" aria-label="Séparer ces deux personnes" disabled={!exA || !exB} onClick={() => { setPairs((x) => [...x.filter(([a, b]) => !(a === +exA && b === +exB) && !(a === +exB && b === +exA)), [+exA, +exB]]); setExA(""); setExB(""); }}><Plus className="h-5 w-5" /></Btn>
                </div>
                {activePairs.map(([a, b]) => (
                  <div key={`${a}/${b}`} className="mt-2 flex items-center rounded-[18px] bg-santa-blush pl-4"><span className="min-w-0 flex-1 truncate"><b>{nameOf(a)}</b> et <b>{nameOf(b)}</b></span>
                    <button type="button" aria-label={`Ne plus séparer ${nameOf(a)} et ${nameOf(b)}`} onClick={() => setPairs((x) => x.filter(([c, d]) => !(c === a && d === b)))} className="flex h-12 w-12 items-center justify-center"><X className="h-5 w-5" /></button></div>
                ))}
              </details>
            )}
            {check && !check.feasible && <div role="alert" className="rounded-[20px] bg-santa-butter p-4"><p className="font-bold">Avec ces règles, aucun tirage n&apos;est possible.</p>{check.reasons.map((r) => <p key={r}>{r}</p>)}</div>}
          </div>
        )}

        {step === 2 && (
          <div className="mt-6 text-[20px] leading-relaxed">
            <p><b>{f.name}</b>, le <b>{formatDate(new Date(`${f.exchangeDate}T18:00:00`).toISOString(), { weekday: "long", day: "numeric", month: "long" })}</b>. {f.budgetMin || f.budgetMax ? <>Budget : <b>{formatBudget(f.budgetMin ? +f.budgetMin : null, f.budgetMax ? +f.budgetMax : null, f.currency)}</b>.</> : "Pas de budget fixé."}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {everyone.map((p) => <span key={p.key} className="flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-[16px] font-bold"><Avatar name={p.name} size={34} />{p.name}</span>)}
            </div>
            <p className="mt-6 rounded-[24px] bg-santa-pink p-5 text-[17px]">Le tirage ne part pas maintenant. Tu partages d&apos;abord le lien du groupe, puis tu lances quand tout le monde est là{everyone.length < 3 ? ", à trois minimum" : ""}.</p>
          </div>
        )}

        <div className="fixed inset-x-0 bottom-0 z-30 bg-santa-blush px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 sm:px-6 lg:static lg:mt-8 lg:p-0">
          <div className="mx-auto max-w-xl lg:mx-0 lg:max-w-none">
            <Btn type="submit" block disabled={!ok} loading={saving}>{step === 0 ? "Choisir les gens" : step === 1 ? (draft.trim() ? "Ajouter ces prénoms" : people.length ? "Vérifier" : "Continuer avec juste un lien") : "Créer le groupe"}</Btn>
          </div>
        </div>
      </form>
    </AppShell>
  );
}
