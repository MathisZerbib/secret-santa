import { useState } from "react";
import { Btn, Toggle } from "./ui";
import { usePush, type PushState } from "./usePush";

const HINTS: Partial<Record<NonNullable<PushState>, string>> = {
  install: "Sur iPhone, ajoute d'abord l'app : bouton Partager, puis « Sur l'écran d'accueil ». Ouvre-la de là et reviens ici.",
  denied: "Les notifications sont bloquées. Autorise-les pour ce site dans les réglages de ton téléphone ou du navigateur.",
  unsupported: "Ce navigateur ne sait pas recevoir de notifications. Les rappels arrivent par e-mail.",
};

/** Réglage du profil, propre à cet appareil. */
export function PushToggle() {
  const { state, busy, enable, disable } = usePush();
  const hint = state && HINTS[state];
  if (hint) return <div><p className="font-bold">Rappels sur cet appareil</p><p className="text-[14px] text-santa-ink/65">{hint}</p></div>;
  return <Toggle checked={state === "on"} onChange={(v) => { if (!busy && state) void (v ? enable() : disable()); }} label="Rappels sur cet appareil" hint="Paquet pas ouvert, liste vide, échange dans 2 jours. Ils remplacent alors l'e-mail." />;
}

const DISMISSED = "rappels-plus-tard";

/** Proposition sur l'accueil, tant que la personne n'a pas répondu. */
export function ReminderCard() {
  const { state, busy, enable } = usePush();
  const [hidden, setHidden] = useState(() => { try { return !!localStorage.getItem(DISMISSED); } catch { return false; } });
  if (hidden || state !== "off") return null;
  const dismiss = () => { try { localStorage.setItem(DISMISSED, "1"); } catch { /* navigation privée */ } setHidden(true); };
  return (
    <section className="mt-10 rounded-[28px] bg-white p-5 sm:flex sm:items-center sm:gap-6 sm:p-7">
      <div className="flex-1">
        <h2 className="text-[19px] font-bold">Un rappel avant l&apos;échange ?</h2>
        <p className="mt-1 max-w-[52ch] text-[16px]">Une notification si ton paquet reste fermé, si ta liste est vide, et deux jours avant le jour J. Rien d&apos;autre.</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 sm:mt-0">
        <Btn size="sm" loading={busy} onClick={() => void enable()}>Me le rappeler</Btn>
        <Btn size="sm" variant="ghost" onClick={dismiss}>Non merci</Btn>
      </div>
    </section>
  );
}
