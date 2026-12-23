import { useState } from "react";
import { Btn, Toggle } from "./ui";
import { usePush, type PushState } from "./usePush";

const HINTS: Partial<Record<NonNullable<PushState>, string>> = {
  install: "Sur iPhone, ajoute d'abord l'app : bouton Partager, puis « Sur l'écran d'accueil ». Ouvre-la de là et reviens ici.",
  denied: "Les notifications sont bloquées. Autorise-les pour ce site dans les réglages de ton téléphone ou du navigateur.",
  unsupported: "Ce navigateur ne sait pas recevoir de notifications. Tout arrive par e-mail.",
};

/** Réglage du profil, propre à cet appareil. */
export function PushToggle() {
  const { state, busy, enable, disable } = usePush();
  const hint = state && HINTS[state];
  if (hint) return <div><p className="font-bold">Notifications sur cet appareil</p><p className="text-[14px] text-santa-ink/65">{hint}</p></div>;
  return <Toggle checked={state === "on"} onChange={(v) => { if (!busy && state) void (v ? enable() : disable()); }} label="Notifications sur cet appareil" hint="Tirage, questions, rappels : elles remplacent l'e-mail. Un message au groupe arrive des deux façons." />;
}

const DISMISSED = "rappels-plus-tard";

/** Proposition sur l'accueil et la page d'un groupe, tant que la personne n'a pas répondu. */
export function ReminderCard({ title = "On te prévient tout de suite ?", text = "Une notification dès que le tirage est fait, qu'on écrit au groupe ou qu'on te pose une question. Et un rappel avant le jour J." }: { title?: string; text?: string }) {
  const { state, busy, enable } = usePush();
  const [hidden, setHidden] = useState(() => { try { return !!localStorage.getItem(DISMISSED); } catch { return false; } });
  if (hidden || (state !== "off" && state !== "install")) return null;
  const dismiss = () => { try { localStorage.setItem(DISMISSED, "1"); } catch { /* navigation privée */ } setHidden(true); };
  return (
    <section className="rounded-[28px] bg-white p-5 sm:flex sm:items-center sm:gap-6 sm:p-7">
      <div className="flex-1">
        <h2 className="text-[19px] font-bold">{title}</h2>
        <p className="mt-1 max-w-[52ch] text-[16px]">{state === "install" ? HINTS.install : text}</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 sm:mt-0">
        {state === "off" && <Btn size="sm" loading={busy} onClick={() => void enable()}>Me prévenir</Btn>}
        <Btn size="sm" variant="ghost" onClick={dismiss}>{state === "install" ? "Plus tard" : "Non merci"}</Btn>
      </div>
    </section>
  );
}
