import { useState } from "react";
import { Copy, Trash2, UserRoundPlus } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Btn, Confirm, Field, Input, Sheet, apiCall } from "./ui";

interface Person { id: string; displayName: string; status: string; hasAccount: boolean; email?: string | null; claimToken?: string | null }

/** Après un changement, on dit combien de paquets sont refaits, jamais lesquels. */
const remade = (n: number) => n === 0 ? "Le tirage des autres ne change pas."
  : `${n === 1 ? "Une personne a" : `${n} personnes ont`} un nouveau paquet. Dis au groupe de rouvrir le sien, on ne te dira pas qui.`;

/** Une personne de la liste, vue par l'organisateur : son lien, son remplacement, son départ. */
export function PersonSheet({ person, api, drawn, link, onCopy, onClose, onChanged }: { person: Person; api: string; drawn: boolean; link: string | null; onCopy: (text: string) => void; onClose: () => void; onChanged: () => Promise<void> }) {
  const [step, setStep] = useState<"menu" | "replace" | "remove">("menu");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const who = person.displayName;

  const send = async (title: string, url: string, init: { method: string; body?: unknown }) => {
    setBusy(true);
    const r = await apiCall<{ changed: number; relaxed?: boolean }>(url, init);
    if (r) {
      toast({ title, description: drawn ? `${remade(r.changed)}${r.relaxed ? " Une règle a dû être assouplie." : ""}` : undefined });
      await onChanged();
      onClose();
    }
    setBusy(false);
  };

  if (step === "replace") return (
    <Sheet open onClose={onClose} title={`Qui remplace ${who} ?`}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void send(`${name.trim()} prend la place`, `${api}/participants`, { method: "PATCH", body: { action: "replace", participantId: person.id, name, email } }); }}>
        <p className="text-[17px]">La nouvelle personne offre à celle que {who} avait tirée. Demande à {who} de garder le secret.</p>
        <Field label="Son prénom"><Input required autoFocus maxLength={100} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" placeholder="Camille" /></Field>
        <Field label="Son e-mail" hint="Facultatif. Sinon, envoie-lui son lien depuis la liste."><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" placeholder="camille@exemple.fr" /></Field>
        <Btn type="submit" block loading={busy} disabled={!name.trim()}>Faire le remplacement</Btn>
      </form>
    </Sheet>
  );

  if (step === "remove") return (
    <Sheet open onClose={onClose} title={`Retirer ${who} ?`}>
      <p className="text-[17px]">{drawn ? `Le tirage se referme sans ${who}. Une personne, deux au plus, change de destinataire. Les autres gardent leur paquet, et tout le monde a toujours un cadeau.` : `${who} ne fera plus partie du tirage.`}</p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
        <Btn loading={busy} onClick={() => send(`${who} ne fait plus partie du groupe`, `${api}/participants?participantId=${person.id}`, { method: "DELETE" })}>Retirer</Btn>
        <Btn variant="ghost" onClick={onClose}>Annuler</Btn>
      </div>
    </Sheet>
  );

  return (
    <Sheet open onClose={onClose} title={who}>
      <div className="space-y-4">
        {person.email && <p className="break-words">{person.email}</p>}
        <p className="text-[17px]">{person.hasAccount ? "Cette personne a rejoint le groupe avec son compte." : person.status === "JOINED" ? "Cette personne joue sans compte. Si elle change de téléphone, renvoie-lui son lien personnel. Il ouvre son paquet : ne l'ouvre pas à sa place." : "Envoie-lui son lien personnel : il ouvre sa place et son paquet, sans compte à créer."}</p>
        {link && <Btn block variant="secondary" onClick={() => onCopy(link)}><Copy className="h-5 w-5" />Copier son lien personnel</Btn>}
        {drawn && <Btn block variant="secondary" onClick={() => setStep("replace")}><UserRoundPlus className="h-5 w-5" />Remplacer par quelqu&apos;un</Btn>}
        <Btn block variant="danger" onClick={() => setStep("remove")}><Trash2 className="h-5 w-5" />Retirer du groupe</Btn>
      </div>
    </Sheet>
  );
}

/** Partir de soi-même, avant ou après le tirage. */
export function Leaving({ open, onClose, api, drawn, organizer, onLeft }: { open: boolean; onClose: () => void; api: string; drawn: boolean; organizer: boolean; onLeft: () => Promise<void> }) {
  return (
    <Confirm open={open} onClose={onClose} title={organizer ? "Tu ne joues plus ?" : "Quitter le groupe ?"} action={organizer ? "Ne plus jouer" : "Quitter"}
      text={[
        drawn ? "Le tirage se referme sans toi : quelqu'un d'autre gâtera la personne que tu avais tirée. Garde son prénom pour toi. Tu ne pourras pas revenir." : "Tu ne feras plus partie du tirage. Tu pourras revenir avec le lien du groupe tant qu'il n'est pas lancé.",
        organizer ? "Tu continues d'organiser." : "La personne qui organise sera prévenue.",
      ].join(" ")}
      onConfirm={async () => { if (await apiCall(`${api}/me`, { method: "DELETE" })) { toast({ title: organizer ? "Tu organises, sans jouer" : "Tu as quitté le groupe" }); await onLeft(); } }} />
  );
}

/** Le geste du jour J : on ne revient pas en arrière. */
export function Unveil({ open, onClose, api, onDone }: { open: boolean; onClose: () => void; api: string; onDone: () => Promise<void> }) {
  return (
    <Confirm open={open} onClose={onClose} title="Tous les cadeaux sont ouverts ?" action="Lever le secret"
      text="Chacun pourra découvrir qui l'a gâté, dire merci et ajouter une photo. On ne pourra plus remettre le secret. Si tu oublies, il se lèvera tout seul deux jours après l'échange."
      onConfirm={async () => { if (await apiCall(api, { method: "PATCH", body: { status: "DONE" } })) await onDone(); }} />
  );
}
