import { useState } from "react";
import { Check, Gift } from "lucide-react";
import { Btn, Card, apiCall } from "./ui";

/** Celui qui offre dit que c'est fait. Peut se reprendre : un cadeau se perd, se casse, arrive en retard. */
export function MyGiftReady({ eventId, ready, reload }: { eventId: string; ready: boolean; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const set = async (value: boolean) => {
    setBusy(true);
    // Même en cas d'échec : le paquet a pu être refait entre-temps, l'écran doit le montrer.
    await apiCall(`/api/v2/events/${eventId}/me`, { method: "POST", body: { action: "ready", ready: value } });
    await reload();
    setBusy(false);
  };
  return (
    <Card className={ready ? "!bg-santa-green text-white" : "!bg-santa-butter"}>
      <div aria-live="polite">
        <p className="flex items-center gap-2.5 font-display text-[26px] leading-tight">{ready && <Check aria-hidden className="h-7 w-7 shrink-0" strokeWidth={3} />}{ready ? "Ton cadeau est prêt" : "Ton cadeau est prêt ?"}</p>
        <p className="mt-1 text-[17px]">{ready ? "Il ne reste plus qu'à l'offrir." : "Dis-le ici. La personne qui organise verra seulement combien de cadeaux sont prêts, pas lesquels."}</p>
      </div>
      {ready
        ? <Btn size="sm" variant="secondary" className="mt-4" loading={busy} onClick={() => set(false)}>Finalement, pas encore</Btn>
        : <Btn variant="green" className="mt-4" loading={busy} onClick={() => set(true)}><Gift className="h-5 w-5" />Mon cadeau est prêt</Btn>}
    </Card>
  );
}

/** Pour l'organisateur : un total, jamais de noms. */
export function GiftsReady({ ready, total }: { ready: number; total: number }) {
  const all = ready === total;
  return (
    <Card>
      <h2 className="font-display text-[28px] leading-tight">{all ? "Tous les cadeaux sont prêts" : ready === 0 ? "Aucun cadeau prêt pour l'instant" : `${ready} cadeau${ready > 1 ? "x" : ""} prêt${ready > 1 ? "s" : ""} sur ${total}`}</h2>
      <div aria-hidden className="mt-4 h-4 overflow-hidden rounded-full bg-santa-ink/10">
        <div className="h-full rounded-full bg-santa-green transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${(ready / total) * 100}%` }} />
      </div>
      <p className="mt-3 text-santa-ink/75">{all ? `Les ${total} sont là. Tu peux souffler.` : "Chacun le signale quand il veut. On ne te dit pas qui, pour garder la surprise."}</p>
    </Card>
  );
}
