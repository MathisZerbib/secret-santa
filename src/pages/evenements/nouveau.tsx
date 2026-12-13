import { useState } from "react";
import { useRouter } from "next/router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CalendarDays, Check, ChevronDown, Gift, Link2, Plus, Users, X } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Avatar, Btn, Card, Field, Input, TextArea, Select, apiCall, useApi } from "@/components/pwa/ui";
import { Velvet } from "@/components/pwa/Velvet";
import { EVENT_TYPES, daysUntil, formatBudget, formatDate } from "@/lib/secret-santa/format";
import { cn } from "@/lib/utils";
import { diagnose } from "@/lib/secret-santa/draw";
import type { EventSummary } from "@/components/pwa/EventCard";

interface Person { name: string; email: string; household: string }
interface ReusableEdition {
  event: {
    id: string;
    name: string;
    description: string | null;
    type: string;
    exchangeDate: string;
    budgetMin: number | null;
    budgetMax: number | null;
    currency: string;
    location: string | null;
    isRemote: boolean;
    rules: string | null;
  };
  participants: Array<{ id: string; displayName: string; status: string; isMe: boolean; email?: string | null; household?: string | null }>;
  exclusions: string[][];
}

/** Les 3 étapes, en langage de tous les jours. */
const STEPS = [
  { short: "Le groupe", title: "Organisons le moment." },
  { short: "Les personnes", title: "Qui participe ?" },
  { short: "Le récap", title: "Tout est prêt." },
];

function nextChristmas() {
  const now = new Date();
  const y = now.getMonth() === 11 && now.getDate() > 25 ? now.getFullYear() + 1 : now.getFullYear();
  return `${y}-12-24`;
}
const norm = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const localDateValue = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

/** Écran 06 — Créer un Secret Santa, en 3 étapes simples. */
function Nouveau() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const me = useApi<{ displayName: string }>("/api/v2/me");
  const events = useApi<EventSummary[]>("/api/v2/events");
  const myName = me.data?.displayName || "Moi";
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [more, setMore] = useState(false);
  const [f, setF] = useState({
    name: `Noël ${new Date().getFullYear()}`,
    description: "",
    type: "FAMILY",
    exchangeDate: nextChristmas(),
    signupDeadline: "",
    budgetMin: "15",
    budgetMax: "25",
    currency: "EUR",
    location: "",
    isRemote: false,
    rules: "",
    organizerParticipates: true,
    avoidPreviousEdition: true,
    previousEditionId: "",
    organizerHousehold: "",
  });
  const [people, setPeople] = useState<Person[]>([]);
  const [draft, setDraft] = useState("");
  const [draftEmail, setDraftEmail] = useState("");
  const [showEmail, setShowEmail] = useState(false);
  const [draftHousehold, setDraftHousehold] = useState("");
  const [showHousehold, setShowHousehold] = useState(false);
  const [sourceEditionId, setSourceEditionId] = useState("");
  const [loadingEdition, setLoadingEdition] = useState(false);
  const [exclusions, setExclusions] = useState<Array<[number, number]>>([]);
  const [exA, setExA] = useState("");
  const [exB, setExB] = useState("");
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const pastEditions = (events.data ?? []).filter((event) => event.isOrganizer && daysUntil(event.exchangeDate) < 0);

  const reuseEdition = async () => {
    if (!sourceEditionId) return;
    setLoadingEdition(true);
    const data = await apiCall<ReusableEdition>(`/api/v2/events/${sourceEditionId}`);
    setLoadingEdition(false);
    if (!data) return;

    const eligible = data.participants.filter((participant) => participant.status !== "DECLINED");
    const organizer = eligible.find((participant) => participant.isMe);
    const others = eligible.filter((participant) => !participant.isMe);
    const nextYear = new Date().getFullYear();
    const oldYear = new Date(data.event.exchangeDate).getFullYear();
    const oldIds = new Map(eligible.map((participant) => [participant.id, participant.isMe ? -1 : others.findIndex((other) => other.id === participant.id)]));
    const reusedExclusions = data.exclusions
      .map(([a, b]) => [oldIds.get(a), oldIds.get(b)] as const)
      .filter((pair): pair is readonly [number, number] => pair[0] !== undefined && pair[1] !== undefined && pair[0] !== pair[1])
      .map(([a, b]) => [a, b] as [number, number]);

    setF((current) => ({
      ...current,
      name: data.event.name.replace(new RegExp(String(oldYear), "g"), String(nextYear)),
      description: data.event.description ?? "",
      type: data.event.type,
      budgetMin: data.event.budgetMin == null ? "" : String(data.event.budgetMin),
      budgetMax: data.event.budgetMax == null ? "" : String(data.event.budgetMax),
      currency: data.event.currency,
      location: data.event.location ?? "",
      isRemote: data.event.isRemote,
      rules: data.event.rules ?? "",
      organizerParticipates: !!organizer,
      organizerHousehold: organizer?.household ?? "",
      previousEditionId: data.event.id,
      signupDeadline: "",
      avoidPreviousEdition: true,
    }));
    setPeople(others.map((participant) => ({
      name: participant.displayName,
      email: participant.email ?? "",
      household: participant.household ?? "",
    })));
    setExclusions(reusedExclusions);
    setMore(true);
  };

  // « Mathis » tapé dans la liste alors que Mathis organise : c'est presque toujours lui.
  const looksLikeMe = draft.trim().length > 1 && norm(draft) === norm(myName.split(" ")[0]);
  const duplicatePerson = !!draft.trim() && !looksLikeMe && people.some((person) => norm(person.name) === norm(draft));

  const addPerson = () => {
    const name = draft.trim();
    if (!name) return;
    if (looksLikeMe) {
      set("organizerParticipates", true);
      setDraft("");
      setDraftEmail("");
      return;
    }
    setPeople((p) => [...p, { name, email: draftEmail.trim(), household: draftHousehold.trim() }]);
    setDraft("");
    setDraftEmail("");
  };
  const removePerson = (i: number) => {
    setPeople((p) => p.filter((_, j) => j !== i));
    setExclusions((ex) => ex.filter(([a, b]) => a !== i && b !== i).map(([a, b]) => [a > i ? a - 1 : a, b > i ? b - 1 : b]));
  };
  const nameOf = (i: number) => (i === -1 ? myName : people[i]?.name ?? "?");
  const total = people.length + (f.organizerParticipates ? 1 : 0);
  // Vérifie en direct que les foyers et exclusions laissent un tirage possible.
  const ids = [...(f.organizerParticipates ? ["-1"] : []), ...people.map((_, i) => String(i))];
  const hasHouseholds = !!f.organizerHousehold.trim() || people.some((person) => !!person.household.trim());
  const drawCheck = (exclusions.length > 0 || hasHouseholds) && total >= 3
    ? diagnose({
        participants: ids.map((id) => ({ id, household: id === "-1" ? f.organizerHousehold : people[Number(id)]?.household })),
        exclusions: exclusions.map(([a, b]) => [String(a), String(b)] as [string, string]),
      }, (id) => nameOf(Number(id)))
    : null;

  const budgetIsValid = !f.budgetMin || !f.budgetMax || Number(f.budgetMin) <= Number(f.budgetMax);
  const dateIsValid = f.exchangeDate >= localDateValue();
  const deadlineIsValid = !f.signupDeadline || f.signupDeadline <= f.exchangeDate;
  const canNext = step === 0
    ? !!f.name.trim() && !!f.exchangeDate && dateIsValid && deadlineIsValid && budgetIsValid
    : step === 1
      ? !drawCheck || drawCheck.feasible
      : true;

  const submit = async () => {
    setSaving(true);
    const r = await apiCall<{ id: string }>("/api/v2/events", {
      method: "POST",
      body: {
        ...f,
        exchangeDate: new Date(`${f.exchangeDate}T18:00:00`).toISOString(),
        signupDeadline: f.signupDeadline ? new Date(`${f.signupDeadline}T23:59:00`).toISOString() : null,
        participants: people,
        exclusions,
      },
    });
    setSaving(false);
    if (r) router.replace(`/evenements/${r.id}?created=1`);
  };

  return (
    <AppShell title="Créer un groupe" back="/evenements" hideTabs wide>
      <div className="mx-auto max-w-6xl pb-2">
        <div className="grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)] lg:gap-10">
        <div className="min-w-0">
      <div className="mb-4 flex items-center justify-between md:hidden">
        <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-santa-red">Étape {step + 1} sur {STEPS.length}</span>
        <span className="text-xs font-semibold text-santa-ink/60">{STEPS[step].short}</span>
      </div>
      <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-santa-red/10 md:hidden">
        <motion.div className="h-full rounded-full bg-santa-red" animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }} transition={{ duration: 0.3 }} />
      </div>
      <ol className="mb-7 hidden items-center md:flex" aria-label="Étapes de création">
        {STEPS.map((s, i) => (
          <li key={s.short} className="flex flex-1 items-center last:flex-none" aria-current={step === i ? "step" : undefined}>
            <span
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors",
                i < step ? "bg-santa-green text-white" : i === step ? "bg-santa-red text-white shadow-[0_8px_20px_-8px_rgba(122,10,20,0.65)]" : "glass-light text-santa-ink/45",
              )}
            >
              {i < step ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span className={cn("ml-3 text-sm font-semibold", i === step ? "text-santa-ink" : "text-santa-ink/45")}>{s.short}</span>
            {i < STEPS.length - 1 && <span className="mx-4 h-px flex-1 bg-santa-ink/10" />}
          </li>
        ))}
      </ol>

      <section className="glass-light rounded-[30px] p-5 sm:p-7 md:rounded-[36px] md:p-9">
      <div className="mb-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-santa-red">{STEPS[step].short}</p>
        <h1 className="font-display mt-2 text-[clamp(2.4rem,6vw,3.8rem)] leading-[0.95] tracking-tight text-santa-ink">{STEPS[step].title}</h1>
        <p className="mt-3 max-w-[48ch] text-sm leading-relaxed text-santa-ink/65">
          {step === 0 && "On commence par l’essentiel. Tu pourras compléter les détails plus tard."}
          {step === 1 && "Ajoute les personnes déjà certaines. Les autres pourront rejoindre avec ton lien."}
          {step === 2 && "Vérifie les informations avant de créer le groupe. Le tirage se fera plus tard, quand tu le décideras."}
        </p>
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-santa-red/[0.05] px-4 py-2.5 md:hidden">
          <span className="text-xs font-semibold text-santa-ink/60">
            {step === 0 ? "Un échange à votre image" : step === 1 ? "Le groupe se remplit à votre rythme" : "Le tirage reste entre tes mains"}
          </span>
          <Velvet name={step === 0 ? "cadeau" : step === 1 ? "enveloppe" : "sapin"} width={64} shadow={false} />
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
      {step === 0 && (
        <motion.div key="group" initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} className="space-y-4">
          {pastEditions.length > 0 && !f.previousEditionId && (
            <Card className="!border !border-santa-red/10 !bg-[#fffaf6] !p-4 sm:!p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-santa-red/10 text-santa-red"><Users className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-santa-ink">Vous vous retrouvez chaque année ?</p>
                  <p className="mt-1 text-sm leading-relaxed text-santa-ink/60">Reprends la liste et les règles d’une ancienne édition. Le tirage essaiera de changer les attributions.</p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <Select aria-label="Édition précédente" value={sourceEditionId} onChange={(event) => setSourceEditionId(event.target.value)}>
                      <option value="">Choisir un ancien groupe</option>
                      {pastEditions.map((edition) => <option key={edition.id} value={edition.id}>{edition.name} · {formatDate(edition.exchangeDate, { year: "numeric" })}</option>)}
                    </Select>
                    <Btn className="shrink-0" disabled={!sourceEditionId} loading={loadingEdition} onClick={reuseEdition}>Reprendre ce groupe</Btn>
                  </div>
                </div>
              </div>
            </Card>
          )}
          {f.previousEditionId && (
              <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
              <Check className="h-4 w-4 shrink-0" /> Liste, foyers et exclusions repris ; le tirage tentera de changer les attributions.
            </div>
          )}
          <Field label="Nom du groupe" hint="Obligatoire · par exemple : Noël chez Mamie">
            <Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Notre Secret Santa" maxLength={120} />
          </Field>
          <Field label="Date de l'échange" hint="Obligatoire">
            <Input type="date" min={localDateValue()} value={f.exchangeDate} onChange={(e) => set("exchangeDate", e.target.value)} />
            {!dateIsValid && <span role="alert" className="block text-sm font-semibold text-red-700">Choisis une date à venir.</span>}
          </Field>
          <Field label="Budget par cadeau" hint="Facultatif. Laisse vide si vous n'avez pas fixé de budget.">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_92px]">
              <Input inputMode="numeric" aria-label="Budget minimum" placeholder="Min." value={f.budgetMin} onChange={(e) => set("budgetMin", e.target.value.replace(/\D/g, ""))} />
              <span className="text-stone-400">à</span>
              <Input inputMode="numeric" aria-label="Budget maximum" placeholder="Max." value={f.budgetMax} onChange={(e) => set("budgetMax", e.target.value.replace(/\D/g, ""))} />
              <Select aria-label="Devise" value={f.currency} onChange={(e) => set("currency", e.target.value)} className="col-span-3 px-2 sm:col-span-1">
                <option>EUR</option><option>USD</option><option>GBP</option><option>CHF</option>
              </Select>
            </div>
            {!budgetIsValid && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">Le budget minimum doit être inférieur ou égal au maximum.</p>}
          </Field>

          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex w-full items-center justify-between gap-3 border-t border-santa-ink/10 pt-4 text-left">
            <span>
              <span className="block text-sm font-bold text-santa-ink">Personnaliser le groupe</span>
              <span className="mt-0.5 block text-xs text-santa-ink/55">Type, lieu, message et date limite · tout est facultatif</span>
            </span>
            <ChevronDown className={cn("h-4 w-4 transition-transform", more && "rotate-180")} />
          </button>
          {more && (
            <div className="space-y-4">
              <Field label="Pour qui ?">
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(EVENT_TYPES).map(([k, v]) => (
                    <button key={k} type="button" onClick={() => set("type", k)}
                      aria-pressed={f.type === k}
                      className={cn("rounded-2xl px-3 py-3 text-sm font-bold transition", f.type === k ? "bg-santa-red text-white shadow-md" : "glass-light text-santa-ink hover:bg-white")}>
                      {v}
                    </button>
                  ))}
                </div>
              </Field>
              <label className="glass-light flex cursor-pointer items-center gap-3 rounded-2xl p-4 text-sm font-semibold">
                <input type="checkbox" checked={f.isRemote} onChange={(e) => set("isRemote", e.target.checked)} className="h-5 w-5 accent-santa-red" />
                L'échange se fera à distance
              </label>
              {!f.isRemote && <Field label="Lieu de l'échange"><Input value={f.location} onChange={(e) => set("location", e.target.value)} placeholder="Chez Mamie, à 18 h…" /></Field>}
              <Field label="Un mot pour le groupe"><TextArea value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Une précision utile pour tout le monde…" /></Field>
              <Field label="Date limite pour rejoindre le groupe"><Input type="date" min={localDateValue()} value={f.signupDeadline} onChange={(e) => set("signupDeadline", e.target.value)} /></Field>
            </div>
          )}
          {!deadlineIsValid && <p role="alert" className="text-sm font-semibold text-red-700">La date limite ne peut pas être après l'échange.</p>}
        </motion.div>
      )}

      {step === 1 && (
        <motion.div key="people" initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl bg-santa-red/[0.06] px-4 py-3">
            <span className="flex items-center gap-2 text-sm font-bold text-santa-ink"><Users className="h-4 w-4 text-santa-red" /> {total} participant{total === 1 ? "" : "s"}</span>
            <span className="text-xs text-santa-ink/55">3 minimum pour le tirage</span>
          </div>

          {/* La liste commence par l'organisateur : on ne se rajoute pas à la main */}
          <div className="space-y-2">
            <label className="glass-light flex cursor-pointer items-center gap-3 rounded-2xl p-4">
              <Avatar name={myName} size={42} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-santa-ink">{myName} <span className="font-normal text-santa-ink/55">(toi)</span></span>
                <span className="block text-xs text-santa-ink/60">{f.organizerParticipates ? "Tu participes au tirage" : "Tu organises sans participer"}</span>
              </span>
              <input type="checkbox" checked={f.organizerParticipates} onChange={(e) => {
                const participates = e.target.checked;
                set("organizerParticipates", participates);
                if (!participates) {
                  setExclusions((current) => current.filter(([a, b]) => a !== -1 && b !== -1));
                  if (exA === "-1") setExA("");
                  if (exB === "-1") setExB("");
                }
              }} className="h-5 w-5 accent-santa-red" aria-label="Je participe au tirage" />
            </label>
            {f.organizerParticipates && (
              <Field label="Ton foyer" hint="Même nom pour les personnes qui vivent ensemble ; elles ne se tireront pas entre elles.">
                <Input value={f.organizerHousehold} onChange={(event) => set("organizerHousehold", event.target.value)} placeholder="Ex. Famille Martin" maxLength={60} />
              </Field>
            )}
            {people.map((p, i) => (
              <div key={i} className="glass-light flex items-center gap-3 rounded-2xl px-4 py-3">
                <Avatar name={p.name} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{p.name}</p>
                  <p className="truncate text-xs text-santa-ink/55">{[p.email && `Invitation par e-mail · ${p.email}`, p.household && `Foyer ${p.household}`].filter(Boolean).join(" · ") || "Tu pourras partager le lien après création"}</p>
                </div>
                <button type="button" aria-label={`Retirer ${p.name}`} onClick={() => removePerson(i)} className="p-2 text-stone-400"><X className="h-4 w-4" /></button>
              </div>
            ))}
          </div>

          <Card className="space-y-3">
            <p className="text-sm font-bold text-santa-ink">Ajouter une personne</p>
            <form onSubmit={(e) => { e.preventDefault(); addPerson(); }} className="space-y-3">
              <Field label="Son prénom"><Input placeholder="Camille" value={draft} onChange={(e) => setDraft(e.target.value)} enterKeyHint="done" autoComplete="off" /></Field>
              {showEmail ? (
                <Field label="Son e-mail" hint="Une invitation lui sera envoyée après la création.">
                  <Input type="email" placeholder="camille@exemple.fr" value={draftEmail} onChange={(e) => setDraftEmail(e.target.value)} autoComplete="email" />
                </Field>
              ) : (
                <button type="button" onClick={() => setShowEmail(true)} className="text-left text-xs font-semibold text-santa-red">+ Ajouter son e-mail pour l'inviter directement</button>
              )}
              {showHousehold ? (
                <Field label="Son foyer" hint="Les personnes d’un même foyer ne se tireront pas entre elles.">
                  <Input placeholder="Ex. Famille Martin" value={draftHousehold} onChange={(e) => setDraftHousehold(e.target.value)} maxLength={60} />
                </Field>
              ) : (
                <button type="button" onClick={() => setShowHousehold(true)} className="text-left text-xs font-semibold text-santa-red">+ Indiquer son foyer (couples, parents, enfants…)</button>
              )}
              {duplicatePerson && <p role="alert" className="text-sm font-semibold text-red-700">Cette personne est déjà dans la liste.</p>}
              <Btn type="submit" variant="green" block disabled={!draft.trim() || duplicatePerson}><Plus className="h-4 w-4" /> Ajouter cette personne</Btn>
            </form>
            {looksLikeMe && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                C&apos;est toi ? Tu es déjà dans la liste, inutile de t&apos;ajouter. Appuie sur + pour confirmer que tu participes.
              </p>
            )}
          </Card>

          {total >= 2 && (
            <details className="group border-t border-santa-ink/10 pt-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-santa-ink [&::-webkit-details-marker]:hidden">
                <span>Règles entre participants <span className="font-normal text-santa-ink/50">(facultatif)</span></span>
                <ChevronDown className="h-4 w-4 text-santa-red transition-transform group-open:rotate-180" />
              </summary>
              <div className="space-y-3 pt-4">
              <p className="text-sm text-santa-ink/60">Par exemple, deux personnes d'un couple ne se tirent pas l'une l'autre.</p>
              <div className="flex items-center gap-2">
                {[exA, exB].map((v, k) => (
                  <Select key={k} aria-label={k ? "Deuxième personne" : "Première personne"} value={v} onChange={(e) => (k ? setExB : setExA)(e.target.value)}>
                    <option value="">Choisir…</option>
                    {f.organizerParticipates && <option value="-1">{myName}</option>}
                    {people.map((p, i) => <option key={i} value={i}>{p.name}</option>)}
                  </Select>
                ))}
                <Btn variant="secondary" className="shrink-0 px-4" disabled={!exA || !exB || exA === exB} aria-label="Ajouter ce duo"
                  onClick={() => { setExclusions((x) => [...x, [Number(exA), Number(exB)]]); setExA(""); setExB(""); }}>
                  <Plus className="h-5 w-5" />
                </Btn>
              </div>
              {exclusions.map(([a, b], i) => (
                <div key={i} className="flex items-center justify-between rounded-xl bg-rose-50 px-3 py-2 text-sm">
                  <span>{nameOf(a)} et {nameOf(b)} ne se tireront pas</span>
                  <button aria-label="Supprimer" onClick={() => setExclusions((x) => x.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
                </div>
              ))}
              </div>
            </details>
          )}
          {drawCheck && !drawCheck.feasible && (
            <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Ces règles empêchent le tirage avec ce groupe. Ajoute des participants ou retire une règle.
            </p>
          )}
        </motion.div>
      )}

      {step === 2 && (
        <motion.div key="review" initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} className="space-y-4">
          <Card className="space-y-2">
            <p className="font-display text-3xl leading-tight">{f.name}</p>
            <p className="flex items-center gap-2 text-sm text-santa-ink/70"><CalendarDays className="h-4 w-4 text-santa-red" />{formatDate(f.exchangeDate, { weekday: "long", day: "numeric", month: "long" })}</p>
            <p className="flex items-center gap-2 text-sm text-santa-ink/70"><Gift className="h-4 w-4 text-santa-red" />{formatBudget(f.budgetMin ? +f.budgetMin : null, f.budgetMax ? +f.budgetMax : null, f.currency)}</p>
            <p className="flex items-center gap-2 pt-2 text-sm text-santa-ink/70">
              <Users className="h-4 w-4 text-santa-red" />{total} participant{total === 1 ? "" : "s"} : {[f.organizerParticipates && myName, ...people.map((p) => p.name)].filter(Boolean).join(", ") || "personne pour le moment"}
            </p>
          </Card>

          <div>
            <p className="mb-3 text-sm font-bold text-santa-ink">Après la création</p>
            <ol className="space-y-3">
              {[
                [Link2, "Tu partages le lien du groupe", "Par message, WhatsApp ou QR code. Les autres peuvent rejoindre plus tard."],
                [Plus, "Chacun note ses envies", "Une liste d'idées pour aider son Secret Santa."],
                [Check, "Tu décides quand lancer le tirage", "À partir de 3 personnes. La création du groupe ne lance pas le tirage."],
              ].map(([Icon, t, d], i) => {
                const I = Icon as typeof Link2;
                return (
                  <li key={i} className="glass-light flex items-start gap-3 rounded-2xl p-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-santa-red/10 text-santa-red"><I className="h-4 w-4" /></span>
                    <span>
                      <span className="block font-semibold">{t as string}</span>
                      <span className="block text-sm text-stone-500">{d as string}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-xl md:static md:mt-5 md:p-0 md:backdrop-blur-none">
        <div className="glass-light mx-auto flex max-w-lg gap-3 rounded-full p-1.5 md:max-w-none">
          {step > 0 && <Btn type="button" variant="secondary" onClick={() => setStep(step - 1)}>Retour</Btn>}
          {step < STEPS.length - 1 ? (
            <Btn type="button" block disabled={!canNext} onClick={() => setStep(step + 1)}>
              {step === 1 && people.length === 0 ? "Continuer sans ajouter" : "Continuer"}
            </Btn>
          ) : (
            <Btn type="button" block loading={saving} onClick={submit}>Créer le groupe</Btn>
          )}
        </div>
      </div>
      <div className="h-24 md:hidden" />
      </div>

      <aside className="sticky top-24 hidden lg:block">
        <div className="velvet grain relative overflow-hidden rounded-[32px] p-6 text-white">
          <p className="relative z-10 text-[11px] font-bold uppercase tracking-[0.18em] text-white/65">Secret Santa · Noël</p>
          <p className="relative z-10 mt-2 max-w-[13ch] font-display text-4xl leading-[0.95]">Simple à organiser, secret jusqu’au bout.</p>
          <div className="relative z-10 mt-5 flex justify-end">
            <Velvet name={step === 0 ? "cadeau" : step === 1 ? "enveloppe" : "sapin"} className="w-[150px]" shadow={false} />
          </div>
          <div aria-hidden className="absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-santa-pink/20 blur-3xl" />
        </div>
        <Card className="mt-4 !rounded-[26px] !p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-santa-red">Ton récapitulatif</p>
          <p className="font-display mt-2 break-words text-2xl leading-tight text-santa-ink">{f.name || "Nom du groupe"}</p>
          <p className="mt-2 flex items-center gap-2 text-sm text-santa-ink/65"><CalendarDays className="h-4 w-4 text-santa-red" />{f.exchangeDate ? formatDate(f.exchangeDate, { day: "numeric", month: "long", year: "numeric" }) : "Choisis une date"}</p>
          <p className="mt-2 flex items-center gap-2 text-sm text-santa-ink/65"><Users className="h-4 w-4 text-santa-red" />{total} participant{total === 1 ? "" : "s"} pour le moment</p>
        </Card>
      </aside>
        </div>
      </div>
    </AppShell>
  );
}
export default Nouveau;
