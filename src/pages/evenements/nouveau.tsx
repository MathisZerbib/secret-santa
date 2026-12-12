import { useState } from "react";
import { useRouter } from "next/router";
import { Check, ChevronDown, Link2, Plus, X } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Avatar, Btn, Card, Field, Input, TextArea, Select, apiCall, useApi } from "@/components/pwa/ui";
import { Velvet } from "@/components/pwa/Velvet";
import { EVENT_TYPES, formatBudget, formatDate } from "@/lib/secret-santa/format";
import { cn } from "@/lib/utils";
import { diagnose } from "@/lib/secret-santa/draw";

interface Person { name: string; email: string }

/** Les 3 étapes, en langage de tous les jours. */
const STEPS = [
  { short: "Le groupe", title: "On fête quoi, et quand ?" },
  { short: "Qui joue", title: "Qui participe ?" },
  { short: "C'est parti", title: "Tout est prêt" },
];

function nextChristmas() {
  const now = new Date();
  const y = now.getMonth() === 11 && now.getDate() > 25 ? now.getFullYear() + 1 : now.getFullYear();
  return `${y}-12-24`;
}
const norm = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Écran 06 — Créer un Secret Santa, en 3 étapes simples. */
function Nouveau() {
  const router = useRouter();
  const me = useApi<{ displayName: string }>("/api/v2/me");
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
  });
  const [people, setPeople] = useState<Person[]>([]);
  const [draft, setDraft] = useState("");
  const [draftEmail, setDraftEmail] = useState("");
  const [showEmail, setShowEmail] = useState(false);
  const [exclusions, setExclusions] = useState<Array<[number, number]>>([]);
  const [exA, setExA] = useState("");
  const [exB, setExB] = useState("");
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  // « Mathis » tapé dans la liste alors que Mathis organise : c'est presque toujours lui.
  const looksLikeMe = draft.trim().length > 1 && norm(draft) === norm(myName.split(" ")[0]);

  const addPerson = () => {
    const name = draft.trim();
    if (!name) return;
    if (looksLikeMe) {
      set("organizerParticipates", true);
      setDraft("");
      return;
    }
    setPeople((p) => [...p, { name, email: draftEmail.trim() }]);
    setDraft("");
    setDraftEmail("");
  };
  const removePerson = (i: number) => {
    setPeople((p) => p.filter((_, j) => j !== i));
    setExclusions((ex) => ex.filter(([a, b]) => a !== i && b !== i).map(([a, b]) => [a > i ? a - 1 : a, b > i ? b - 1 : b]));
  };
  const nameOf = (i: number) => (i === -1 ? myName : people[i]?.name ?? "?");
  const total = people.length + (f.organizerParticipates ? 1 : 0);
  // Vérifie en direct que les exclusions laissent un tirage possible.
  const ids = [...(f.organizerParticipates ? ["-1"] : []), ...people.map((_, i) => String(i))];
  const drawCheck = exclusions.length && total >= 3
    ? diagnose({ participants: ids.map((id) => ({ id })), exclusions: exclusions.map(([a, b]) => [String(a), String(b)] as [string, string]) }, (id) => nameOf(Number(id)))
    : null;

  const canNext = [
    !!f.name.trim() && !!f.exchangeDate && (!f.budgetMin || !f.budgetMax || Number(f.budgetMin) <= Number(f.budgetMax)),
    true,
    true,
  ][step];

  const submit = async () => {
    setSaving(true);
    const r = await apiCall<{ id: string }>("/api/v2/events", {
      method: "POST",
      body: {
        ...f,
        exchangeDate: new Date(`${f.exchangeDate}T18:00:00`).toISOString(),
        signupDeadline: f.signupDeadline ? new Date(`${f.signupDeadline}T23:59:00`).toISOString() : null,
        participants: people.map((p) => ({ ...p, household: "" })),
        exclusions,
      },
    });
    setSaving(false);
    if (r) router.replace(`/evenements/${r.id}?created=1`);
  };

  return (
    <AppShell title="Nouveau Secret Santa" back="/evenements" hideTabs>
      {/* Fil d'étapes : on voit toujours où on en est et ce qui reste */}
      <ol className="mb-6 flex items-center gap-2" aria-label="Étapes">
        {STEPS.map((s, i) => (
          <li key={s.short} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold transition-colors",
                i < step ? "bg-santa-green text-white" : i === step ? "bg-santa-red text-white" : "bg-white/80 text-stone-400",
              )}
            >
              {i < step ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span className={cn("text-[13px] font-semibold", i === step ? "text-santa-ink" : "text-stone-400")}>{s.short}</span>
          </li>
        ))}
      </ol>

      <h2 className="font-display mb-5 text-[38px] leading-[0.95]">{STEPS[step].title}</h2>

      {step === 0 && (
        <div className="space-y-4">
          <Field label="Nom du groupe"><Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Noël chez Mamie" /></Field>
          <Field label="Jour de l'échange des cadeaux"><Input type="date" value={f.exchangeDate} onChange={(e) => set("exchangeDate", e.target.value)} /></Field>
          <Field label="Budget par cadeau" hint="Laisse vide si c'est libre.">
            <div className="flex items-center gap-2">
              <Input inputMode="numeric" aria-label="Budget minimum" value={f.budgetMin} onChange={(e) => set("budgetMin", e.target.value.replace(/\D/g, ""))} />
              <span className="text-stone-400">à</span>
              <Input inputMode="numeric" aria-label="Budget maximum" value={f.budgetMax} onChange={(e) => set("budgetMax", e.target.value.replace(/\D/g, ""))} />
              <Select aria-label="Devise" value={f.currency} onChange={(e) => set("currency", e.target.value)} className="w-24">
                <option>EUR</option><option>USD</option><option>GBP</option><option>CHF</option>
              </Select>
            </div>
          </Field>

          <button type="button" onClick={() => setMore(!more)} className="flex items-center gap-1 text-sm font-semibold text-santa-red">
            <ChevronDown className={cn("h-4 w-4 transition-transform", more && "rotate-180")} />
            Plus d&apos;options (lieu, message, date limite)
          </button>
          {more && (
            <div className="space-y-4">
              <Field label="Type de groupe">
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(EVENT_TYPES).map(([k, v]) => (
                    <button key={k} type="button" onClick={() => set("type", k)}
                      className={cn("rounded-2xl px-3 py-3 text-sm font-bold transition", f.type === k ? "bg-santa-red text-white" : "glass-light")}>
                      {v}
                    </button>
                  ))}
                </div>
              </Field>
              <label className="glass-light flex items-center gap-3 rounded-2xl p-4 text-sm font-semibold">
                <input type="checkbox" checked={f.isRemote} onChange={(e) => set("isRemote", e.target.checked)} className="h-5 w-5 accent-santa-red" />
                Échange à distance (envoi par la poste)
              </label>
              {!f.isRemote && <Field label="Lieu"><Input value={f.location} onChange={(e) => set("location", e.target.value)} placeholder="Chez Mamie, 18h" /></Field>}
              <Field label="Un mot pour les participants"><TextArea value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Fait main bienvenu, pas de cartes cadeaux…" /></Field>
              <Field label="Date limite pour s'inscrire"><Input type="date" value={f.signupDeadline} onChange={(e) => set("signupDeadline", e.target.value)} /></Field>
            </div>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <p className="text-[15px] leading-relaxed text-stone-600">
            Pas besoin de tout remplir maintenant. Après la création, tu auras un lien à envoyer : chacun s&apos;inscrit lui-même.
          </p>

          {/* La liste commence par l'organisateur : on ne se rajoute pas à la main */}
          <div className="space-y-2">
            <div className={cn("flex items-center gap-3 rounded-2xl px-4 py-3", f.organizerParticipates ? "glass-light" : "border border-dashed border-stone-300")}>
              <Avatar name={myName} size={36} />
              <div className="min-w-0 flex-1">
                <p className={cn("truncate font-semibold", !f.organizerParticipates && "text-stone-400 line-through")}>{myName} (toi)</p>
                <p className="text-xs text-stone-500">{f.organizerParticipates ? "Tu participes au tirage" : "Tu organises sans participer"}</p>
              </div>
              <button type="button" onClick={() => set("organizerParticipates", !f.organizerParticipates)} className="text-xs font-semibold text-santa-red">
                {f.organizerParticipates ? "Je ne joue pas" : "Je joue aussi"}
              </button>
            </div>
            {people.map((p, i) => (
              <div key={i} className="glass-light flex items-center gap-3 rounded-2xl px-4 py-3">
                <Avatar name={p.name} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{p.name}</p>
                  <p className="truncate text-xs text-stone-500">{p.email ? `Invitation envoyée à ${p.email}` : "Tu lui enverras son lien"}</p>
                </div>
                <button type="button" aria-label={`Retirer ${p.name}`} onClick={() => removePerson(i)} className="p-2 text-stone-400"><X className="h-4 w-4" /></button>
              </div>
            ))}
          </div>

          <Card className="space-y-3">
            <form onSubmit={(e) => { e.preventDefault(); addPerson(); }} className="flex gap-2">
              <Input placeholder="Prénom d'un participant" value={draft} onChange={(e) => setDraft(e.target.value)} enterKeyHint="done" />
              <Btn type="submit" variant="green" className="shrink-0 px-4" disabled={!draft.trim()} aria-label="Ajouter"><Plus className="h-5 w-5" /></Btn>
            </form>
            {looksLikeMe && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                C&apos;est toi ? Tu es déjà dans la liste, inutile de t&apos;ajouter. Appuie sur + pour confirmer que tu participes.
              </p>
            )}
            {showEmail ? (
              <Input type="email" placeholder="Son e-mail (on lui envoie l'invitation)" value={draftEmail} onChange={(e) => setDraftEmail(e.target.value)} />
            ) : (
              <button type="button" onClick={() => setShowEmail(true)} className="text-sm font-semibold text-santa-red">+ Ajouter son e-mail pour l&apos;inviter directement</button>
            )}
          </Card>

          {total >= 2 && (
            <Card className="space-y-3">
              <p className="font-bold">Deux personnes ne doivent pas se tirer ? <span className="font-normal text-stone-500">(facultatif)</span></p>
              <p className="text-sm text-stone-500">Par exemple un couple, qui s&apos;offre déjà des cadeaux.</p>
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
              {drawCheck && !drawCheck.feasible && (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  Avec {total} personnes, ces exclusions rendent le tirage impossible. Ajoute d&apos;autres participants ou retire une exclusion.
                </p>
              )}
              {exclusions.map(([a, b], i) => (
                <div key={i} className="flex items-center justify-between rounded-xl bg-rose-50 px-3 py-2 text-sm">
                  <span>{nameOf(a)} et {nameOf(b)} ne se tireront pas</span>
                  <button aria-label="Supprimer" onClick={() => setExclusions((x) => x.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
                </div>
              ))}
            </Card>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <Card className="space-y-1">
            <p className="font-display text-3xl leading-tight">{f.name}</p>
            <p className="text-sm text-stone-600">{formatDate(f.exchangeDate, { weekday: "long", day: "numeric", month: "long" })}, {formatBudget(f.budgetMin ? +f.budgetMin : null, f.budgetMax ? +f.budgetMax : null, f.currency)}</p>
            <p className="pt-1 text-sm text-stone-600">
              {total} participant{total > 1 ? "s" : ""} pour l&apos;instant : {[f.organizerParticipates && myName, ...people.map((p) => p.name)].filter(Boolean).join(", ") || "personne encore"}
            </p>
          </Card>

          <div>
            <p className="mb-3 font-bold">Et ensuite ?</p>
            <ol className="space-y-3">
              {[
                [Link2, "Tu envoies le lien du groupe", "Par WhatsApp, SMS ou QR code. Chacun s'inscrit en 1 clic."],
                [Plus, "Chacun note ses envies", "Une liste d'idées pour aider son Secret Santa."],
                [Check, "Tu lances le tirage", "Dès 3 inscrits. Personne ne voit les résultats des autres, pas même toi."],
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
          <div className="flex justify-center pt-2"><Velvet name="cadeau" width={120} /></div>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur">
        <div className="glass-light mx-auto flex max-w-lg gap-3 rounded-full p-1.5">
          {step > 0 && <Btn variant="secondary" onClick={() => setStep(step - 1)}>Retour</Btn>}
          {step < STEPS.length - 1 ? (
            <Btn block disabled={!canNext} onClick={() => setStep(step + 1)}>
              {step === 1 && people.length === 0 ? "Continuer, j'enverrai le lien" : "Continuer"}
            </Btn>
          ) : (
            <Btn block loading={saving} onClick={submit}>Créer le groupe</Btn>
          )}
        </div>
      </div>
      <div className="h-24" />
    </AppShell>
  );
}
export default Nouveau;
