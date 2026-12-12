import { useState } from "react";
import { useRouter } from "next/router";
import { Trash2, UserPlus, X } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Btn, Card, Display, Field, Input, TextArea, Select, apiCall } from "@/components/pwa/ui";
import { EVENT_TYPES, formatBudget, formatDate } from "@/lib/secret-santa/format";
import { cn } from "@/lib/utils";

interface Person { name: string; email: string; household: string }

const STEPS = ["Infos", "Paramètres", "Participants", "Règles", "Récap"];
const STEP_TITLES: Array<[string, string]> = [
  ["Étape 01", "Le nom de la fête"],
  ["Étape 02", "Date & budget"],
  ["Étape 03", "Les invités"],
  ["Étape 04", "Les règles du tirage"],
  ["Étape 05", "Tout est prêt ?"],
];

function nextChristmas() {
  const now = new Date();
  const y = now.getMonth() === 11 && now.getDate() > 25 ? now.getFullYear() + 1 : now.getFullYear();
  return `${y}-12-24`;
}

/** Écran 06 — Créer un Secret Santa (formulaire progressif en 5 étapes). */
function Nouveau() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState({
    name: `Secret Santa Noël ${new Date().getFullYear()}`,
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
    organizerHousehold: "",
    avoidPreviousEdition: true,
  });
  const [people, setPeople] = useState<Person[]>([]);
  const [draft, setDraft] = useState<Person>({ name: "", email: "", household: "" });
  const [bulk, setBulk] = useState("");
  const [showBulk, setShowBulk] = useState(false);
  const [exclusions, setExclusions] = useState<Array<[number, number]>>([]);
  const [exA, setExA] = useState("");
  const [exB, setExB] = useState("");
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  const addPerson = () => {
    if (!draft.name.trim()) return;
    setPeople((p) => [...p, { ...draft, name: draft.name.trim(), email: draft.email.trim() }]);
    setDraft({ name: "", email: "", household: draft.household });
  };
  const importBulk = () => {
    // Une personne par ligne : « Prénom, email, foyer » (email et foyer facultatifs)
    const rows = bulk.split(/\n+/).map((l) => l.split(/[,;\t]/).map((x) => x.trim())).filter((r) => r[0]);
    setPeople((p) => [...p, ...rows.map(([name, email = "", household = ""]) => ({ name, email, household }))]);
    setBulk("");
    setShowBulk(false);
  };
  const removePerson = (i: number) => {
    setPeople((p) => p.filter((_, j) => j !== i));
    setExclusions((ex) => ex.filter(([a, b]) => a !== i && b !== i).map(([a, b]) => [a > i ? a - 1 : a, b > i ? b - 1 : b]));
  };
  const nameOf = (i: number) => (i === -1 ? "Moi" : people[i]?.name ?? "?");
  const total = people.length + (f.organizerParticipates ? 1 : 0);

  const canNext = [
    !!f.name.trim(),
    !!f.exchangeDate && (!f.budgetMin || !f.budgetMax || Number(f.budgetMin) <= Number(f.budgetMax)),
    true,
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
        participants: people,
        exclusions,
      },
    });
    setSaving(false);
    if (r) router.replace(`/evenements/${r.id}?created=1`);
  };

  return (
    <AppShell title="Créer un Secret Santa" back="/evenements" hideTabs>
      <div className="mb-5 flex gap-1.5">
        {STEPS.map((s, i) => (
          <div key={s} className="flex-1">
            <div className={cn("h-1.5 rounded-full transition-colors duration-500", i <= step ? "bg-santa-red" : "bg-white/70")} />
            <p className={cn("mt-1 text-[11px] font-semibold", i === step ? "text-santa-red" : "text-stone-400")}>{s}</p>
          </div>
        ))}
      </div>

      <Display kicker={STEP_TITLES[step][0]} className="mb-5 text-[40px]">{STEP_TITLES[step][1]}</Display>

      {step === 0 && (
        <div className="space-y-4">
          <Field label="Nom de l'événement"><Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Secret Santa Noël 2026" /></Field>
          <Field label="Type d'événement">
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(EVENT_TYPES).map(([k, v]) => (
                <button key={k} type="button" onClick={() => set("type", k)}
                  className={cn("rounded-2xl px-3 py-4 text-sm font-bold transition", f.type === k ? "bg-gradient-to-b from-[#d0202f] to-santa-dark text-white shadow-lg" : "glass-light")}>
                  {v}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Description (facultatif)"><TextArea value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Un petit mot pour les participants…" /></Field>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <Field label="Date de l'échange"><Input type="date" value={f.exchangeDate} onChange={(e) => set("exchangeDate", e.target.value)} /></Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Budget min"><Input inputMode="numeric" value={f.budgetMin} onChange={(e) => set("budgetMin", e.target.value.replace(/\D/g, ""))} /></Field>
            <Field label="Budget max"><Input inputMode="numeric" value={f.budgetMax} onChange={(e) => set("budgetMax", e.target.value.replace(/\D/g, ""))} /></Field>
            <Field label="Devise">
              <Select value={f.currency} onChange={(e) => set("currency", e.target.value)}>
                <option>EUR</option><option>USD</option><option>GBP</option><option>CHF</option>
              </Select>
            </Field>
          </div>
          <Field label="Date limite d'inscription (facultatif)"><Input type="date" value={f.signupDeadline} onChange={(e) => set("signupDeadline", e.target.value)} /></Field>
          <label className="flex items-center gap-3 glass-light rounded-2xl p-4 text-sm font-semibold">
            <input type="checkbox" checked={f.isRemote} onChange={(e) => set("isRemote", e.target.checked)} className="h-5 w-5 accent-santa-red" />
            Échange à distance (envoi par la poste)
          </label>
          {!f.isRemote && <Field label="Lieu de rencontre"><Input value={f.location} onChange={(e) => set("location", e.target.value)} placeholder="Chez Mamie, 18h" /></Field>}
          <Field label="Règles particulières (facultatif)"><TextArea value={f.rules} onChange={(e) => set("rules", e.target.value)} placeholder="Fait main bienvenu, pas de cartes cadeaux…" /></Field>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <label className="flex items-center gap-3 glass-light rounded-2xl p-4 text-sm font-semibold">
            <input type="checkbox" checked={f.organizerParticipates} onChange={(e) => set("organizerParticipates", e.target.checked)} className="h-5 w-5 accent-santa-red" />
            Je participe aussi au tirage
          </label>
          <Card className="space-y-3">
            <p className="font-bold">Ajouter un participant</p>
            <Input placeholder="Prénom" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <Input type="email" placeholder="E-mail (pour l'inviter)" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
            <Input placeholder="Foyer (facultatif, ex. « Martin »)" value={draft.household} onChange={(e) => setDraft({ ...draft, household: e.target.value })} />
            <Btn block variant="green" onClick={addPerson} disabled={!draft.name.trim()}><UserPlus className="h-5 w-5" />Ajouter</Btn>
            <button type="button" onClick={() => setShowBulk(!showBulk)} className="w-full text-center text-sm font-semibold text-santa-red">
              Importer une liste
            </button>
            {showBulk && (
              <div className="space-y-2">
                <TextArea rows={5} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={"Une personne par ligne :\nCamille, camille@mail.fr, Martin\nLéo"} />
                <Btn block variant="secondary" onClick={importBulk}>Importer</Btn>
              </div>
            )}
          </Card>
          <p className="text-xs text-stone-500">
            Les personnes d'un même foyer ne se tireront jamais entre elles. Tu pourras aussi partager un lien, un QR code ou WhatsApp après la création.
          </p>
          <div className="space-y-2">
            {people.map((p, i) => (
              <div key={i} className="flex items-center gap-3 glass-light rounded-2xl px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{p.name}</p>
                  <p className="truncate text-xs text-stone-500">{[p.email || "Sans e-mail", p.household && `Foyer ${p.household}`].filter(Boolean).join(" · ")}</p>
                </div>
                <button aria-label="Retirer" onClick={() => removePerson(i)} className="p-2 text-stone-400"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <Card className="space-y-2 text-sm">
            <p className="font-bold">✅ Toujours appliqué</p>
            <p>Tirage aléatoire : chacun offre et reçoit un seul cadeau, personne ne se tire soi-même.</p>
            <p>Les membres d'un même foyer ne se tirent pas entre eux.</p>
          </Card>
          {f.organizerParticipates && (
            <Field label="Mon foyer (facultatif)" hint="Pour ne pas tomber sur quelqu'un de ta maison.">
              <Input value={f.organizerHousehold} onChange={(e) => set("organizerHousehold", e.target.value)} placeholder="ex. Martin" />
            </Field>
          )}
          <Card className="space-y-3">
            <p className="font-bold">Empêcher deux personnes de se tirer</p>
            <p className="text-xs text-stone-500">Par exemple un couple. Fonctionne dans les deux sens.</p>
            <div className="grid grid-cols-2 gap-2">
              {[exA, exB].map((v, k) => (
                <Select key={k} value={v} onChange={(e) => (k ? setExB : setExA)(e.target.value)}>
                  <option value="">Choisir…</option>
                  {f.organizerParticipates && <option value="-1">Moi</option>}
                  {people.map((p, i) => <option key={i} value={i}>{p.name}</option>)}
                </Select>
              ))}
            </div>
            <Btn block variant="secondary" disabled={!exA || !exB || exA === exB}
              onClick={() => { setExclusions((x) => [...x, [Number(exA), Number(exB)]]); setExA(""); setExB(""); }}>
              Ajouter l'exclusion
            </Btn>
            {exclusions.map(([a, b], i) => (
              <div key={i} className="flex items-center justify-between rounded-xl bg-rose-50 px-3 py-2 text-sm">
                <span>{nameOf(a)} ✕ {nameOf(b)}</span>
                <button aria-label="Supprimer" onClick={() => setExclusions((x) => x.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
              </div>
            ))}
          </Card>
          <label className="flex items-center gap-3 glass-light rounded-2xl p-4 text-sm font-semibold">
            <input type="checkbox" checked={f.avoidPreviousEdition} onChange={(e) => set("avoidPreviousEdition", e.target.checked)} className="h-5 w-5 accent-santa-red" />
            Éviter la même personne que l'an dernier
          </label>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-3">
          <Card className="space-y-1">
            <p className="font-display text-3xl leading-tight">{f.name}</p>
            <p className="text-sm text-stone-600">{EVENT_TYPES[f.type]} · {formatDate(f.exchangeDate)}</p>
            <p className="text-sm text-stone-600">💶 {formatBudget(f.budgetMin ? +f.budgetMin : null, f.budgetMax ? +f.budgetMax : null, f.currency)}</p>
            <p className="text-sm text-stone-600">📍 {f.isRemote ? "À distance" : f.location || "Lieu à préciser"}</p>
            <button onClick={() => setStep(1)} className="pt-2 text-sm font-semibold text-santa-red">Modifier</button>
          </Card>
          <Card>
            <p className="font-bold">{total} participant{total > 1 ? "s" : ""} pour l'instant</p>
            <p className="mt-1 text-sm text-stone-600">{[f.organizerParticipates && "Moi", ...people.map((p) => p.name)].filter(Boolean).join(", ") || "Aucun : tu partageras le lien d'invitation."}</p>
            {exclusions.length > 0 && <p className="mt-2 text-sm text-stone-600">{exclusions.length} exclusion(s)</p>}
            <button onClick={() => setStep(2)} className="pt-2 text-sm font-semibold text-santa-red">Modifier</button>
          </Card>
          <p className="text-center text-xs text-stone-500">Les personnes avec un e-mail recevront leur invitation dès la création.</p>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur">
        <div className="glass-light mx-auto flex max-w-lg gap-3 rounded-full p-1.5">
          {step > 0 && <Btn variant="secondary" onClick={() => setStep(step - 1)}>Retour</Btn>}
          {step < STEPS.length - 1 ? (
            <Btn block disabled={!canNext} onClick={() => setStep(step + 1)}>Continuer</Btn>
          ) : (
            <Btn block loading={saving} onClick={submit}>🎄 Créer le Secret Santa</Btn>
          )}
        </div>
      </div>
      <div className="h-24" />
    </AppShell>
  );
}
Nouveau.pwa = true;
export default Nouveau;
