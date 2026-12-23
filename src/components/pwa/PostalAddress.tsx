import { useEffect, useRef, useState } from "react";
import { Copy, Pencil } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { ADDRESS_KEPT_DAYS, ADDRESS_MAX, cleanAddress } from "@/lib/secret-santa/address";
import { WORDS } from "@/lib/secret-santa/occasions";
import { useMood } from "./mood";
import { Btn, Card, TextArea, apiCall } from "./ui";
import { Toy } from "./Velvet";

/** Échange à distance : où m'envoyer mon cadeau. Bien visible tant qu'elle manque, discret ensuite. */
export function MyAddress({ eventId, address, reload }: { eventId: string; address: string | null; reload: () => Promise<void> }) {
  const mood = useMood();
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<null | "save" | "remove">(null);
  const box = useRef<HTMLDivElement>(null);
  // Arrivée depuis le rappel : l'adresse d'abord.
  useEffect(() => {
    if (window.location.hash === "#adresse") box.current?.scrollIntoView({ block: "start" });
  }, []);

  const editing = !address || text !== null;
  const save = async (value: string) => {
    if (value && !cleanAddress(value)) return setError("Il manque quelque chose : ton nom, ta rue, puis ton code postal et ta ville, chacun sur sa ligne.");
    setError("");
    setBusy(value ? "save" : "remove");
    if (await apiCall(`/api/v2/events/${eventId}/me`, { method: "POST", body: { action: "address", address: value } })) {
      toast(value ? { title: "Adresse enregistrée", description: `Seul ton ${WORDS[mood].santa} peut la lire.` } : { title: "Adresse retirée" });
      await reload();
      setText(null);
    }
    setBusy(null);
  };

  return (
    <div ref={box} id="adresse" className="scroll-mt-6 md:scroll-mt-24">
      <Card className={address ? "" : "!bg-santa-butter"}>
        <h2 className="font-display text-[26px] leading-tight">{address ? "Ton cadeau arrivera ici" : "Où t'envoyer ton cadeau\u00a0?"}</h2>
        {editing ? (
          <form className="mt-1" onSubmit={(e) => { e.preventDefault(); void save((text ?? "").trim()); }}>
            <p id="adresse-aide" className="mb-4">Dans l&apos;app, seule la personne qui te tire verra ton adresse. Elle est effacée {ADDRESS_KEPT_DAYS} jours après l&apos;échange.</p>
            <TextArea aria-label="Ton adresse postale" aria-describedby="adresse-aide" aria-invalid={!!error} autoComplete="street-address" rows={4} maxLength={ADDRESS_MAX}
              value={text ?? address ?? ""} onChange={(e) => { setText(e.target.value); setError(""); }} placeholder={"Camille Martin\n12 rue des Lilas\n69003 Lyon"} />
            {error && <p role="alert" className="mt-1.5 text-[14px] font-semibold text-santa-red">{error}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <Btn type="submit" size="sm" loading={busy === "save"} disabled={!text?.trim() || !!busy}>Enregistrer</Btn>
              {address && <Btn size="sm" variant="ghost" disabled={!!busy} onClick={() => { setText(null); setError(""); }}>Annuler</Btn>}
              {address && <Btn size="sm" variant="ghost" loading={busy === "remove"} disabled={!!busy} onClick={() => save("")}>Retirer mon adresse</Btn>}
            </div>
          </form>
        ) : (
          <div className="mt-2 flex items-end justify-between gap-3">
            <p className="min-w-0 whitespace-pre-line break-words text-[17px]">{address}</p>
            <Btn size="sm" variant="secondary" onClick={() => setText(address)}><Pencil className="h-4 w-4" />Modifier</Btn>
          </div>
        )}
      </Card>
    </div>
  );
}

/** Écran du tirage : l'étiquette à recopier sur le colis. */
export function ShippingLabel({ name, address, onAsk }: { name: string; address: string | null; onAsk?: () => void }) {
  const copy = async () => {
    try { await navigator.clipboard.writeText(address!); toast({ title: "Adresse copiée" }); }
    catch { toast({ title: "Copie impossible", description: "Sélectionne l'adresse à la main.", variant: "destructive" }); }
  };
  if (!address) return (
    <Card className="max-w-xl !bg-santa-butter">
      <h2 className="font-display text-[26px] leading-tight">Pas encore d&apos;adresse</h2>
      <p className="mt-1">{name} n&apos;a pas encore dit où envoyer son cadeau. On te prévient dès que c&apos;est fait.</p>
      {onAsk && <Btn size="sm" variant="secondary" className="mt-4" onClick={onAsk}>Lui rappeler, sans ton nom</Btn>}
    </Card>
  );
  return (
    <section aria-label="Adresse d'envoi" className="max-w-xl rounded-[28px] bg-white p-3">
      <div className="rounded-[20px] border-2 border-dashed border-santa-ink/20 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-4">
          <h2 className="font-display text-[26px] leading-tight">À envoyer ici</h2>
          <span aria-hidden className="shrink-0 rounded-[6px] bg-santa-pink p-2"><Toy name="galet-flocon" width={44} /></span>
        </div>
        <address className="mt-2 select-all whitespace-pre-line break-words text-[20px] font-bold not-italic leading-snug">{address}</address>
        <Btn size="sm" variant="secondary" className="mt-4" onClick={copy}><Copy className="h-4 w-4" />Copier l&apos;adresse</Btn>
      </div>
    </section>
  );
}
