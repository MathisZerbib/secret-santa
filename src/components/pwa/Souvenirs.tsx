import { useRef, useState } from "react";
import { Camera, Send, X } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import type { Souvenir } from "@/lib/secret-santa/souvenirs";
import { shrink } from "./PhotoPicker";
import { Avatar, Btn, TextArea, apiCall } from "./ui";

/** Un mot et une photo pour la personne qui m'a gâté. */
export function Thanks({ api, mine, onSaved }: { api: string; mine: Souvenir; onSaved: () => Promise<void> }) {
  const [text, setText] = useState(mine.thanks ?? "");
  /** Non changée : undefined. Retirée : null. */
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const [editing, setEditing] = useState(!mine.thanks && !mine.photo);
  const [busy, setBusy] = useState<null | "photo" | "send">(null);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const shown = photo === undefined ? mine.photo : photo;

  const choose = async (file?: File) => {
    if (!file) return;
    setBusy("photo"); setError("");
    try { setPhoto(await shrink(file)); } catch { setError("Cette photo ne s'ouvre pas ici. Essaie avec une image JPEG ou PNG."); }
    setBusy(null);
  };
  const send = async () => {
    setBusy("send");
    if (await apiCall(api, { method: "POST", body: { action: "thanks", thanks: text, photo } })) {
      toast({ title: `${mine.giver.name} va fondre` });
      setPhoto(undefined);
      setEditing(false);
      await onSaved();
    }
    setBusy(null);
  };

  if (!editing) return (
    <section className="rounded-[28px] bg-santa-pink p-5 sm:p-7">
      <h2 className="font-display text-[28px] leading-tight">Ton merci est parti</h2>
      <p className="mt-2 text-[17px]">{mine.giver.name} et tout le groupe peuvent le voir.</p>
      <Btn size="sm" variant="secondary" className="mt-4" onClick={() => setEditing(true)}>Le modifier</Btn>
    </section>
  );
  return (
    <section className="rounded-[28px] bg-santa-pink p-5 sm:p-7">
      <h2 className="font-display text-[clamp(1.8rem,6vw,2.5rem)] leading-[1.02]">Dis merci à {mine.giver.name}</h2>
      <p className="mb-5 mt-2 text-[17px]">Tout le groupe verra ton mot et ta photo.</p>
      {shown ? (
        <div className="pop relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shown} alt="Ton cadeau" className="max-h-[420px] w-full rounded-[22px] bg-white object-cover" />
          <button type="button" aria-label="Retirer la photo" onClick={() => setPhoto(null)} className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-santa-ink text-santa-cream"><X className="h-5 w-5" /></button>
        </div>
      ) : (
        <button type="button" disabled={!!busy} onClick={() => input.current?.click()} className="flex min-h-[132px] w-full flex-col items-center justify-center gap-2 rounded-[22px] border-2 border-dashed border-santa-ink/35 font-bold transition hover:bg-white/50 active:scale-[0.99] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-santa-gold">
          <Camera className="h-8 w-8" aria-hidden />{busy === "photo" ? "Un instant…" : "Une photo de ton cadeau"}
        </button>
      )}
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
      {error && <p role="alert" className="mt-2 font-semibold text-santa-red">{error}</p>}
      <TextArea aria-label={`Ton mot pour ${mine.giver.name}`} className="mt-3" maxLength={400} value={text} onChange={(e) => setText(e.target.value)} placeholder="Comment tu as deviné pour les chaussettes ?" />
      <Btn block className="mt-4" loading={busy === "send"} disabled={!!busy || (!text.trim() && !shown)} onClick={send}><Send className="h-5 w-5" />Envoyer mon merci</Btn>
    </section>
  );
}

/** Qui a gâté qui : un seul ruban qui passe de main en main et revient au départ. */
export function Ribbon({ items }: { items: Souvenir[] }) {
  // Le tirage peut former plusieurs boucles, chacune a son ruban.
  const loops: Souvenir[][] = [];
  for (const s of items) {
    const loop = loops.at(-1);
    if (loop && loop.at(-1)!.receiver.id === s.giver.id) loop.push(s); else loops.push([s]);
  }
  const knot = (p: Souvenir["giver"], key?: string) => (
    <div key={key} className="relative z-10 flex items-center gap-4">
      <Avatar name={p.name} src={p.avatar} size={60} className="ring-[6px] ring-santa-blush" />
      <p className="min-w-0 break-words font-display text-[26px] leading-none">{p.name}</p>
    </div>
  );
  return (
    <div className="space-y-12">
      {loops.map((loop) => (
        <ol key={loop[0].id}>
          {loop.map((s) => (
            <li key={s.id} className="relative">
              <span aria-hidden className="absolute -bottom-6 left-[25px] top-6 w-[10px] bg-santa-red" />
              {knot(s.giver)}
              <div className="pb-7 pl-[76px] pt-2">
                <p className="text-[16px] text-santa-ink/75">a gâté {s.receiver.name}{s.guessedRight ? ", qui l'avait deviné" : ""}</p>
                {(s.photo || s.thanks) && (
                  <figure className="mt-3 max-w-md overflow-hidden rounded-[24px] bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {s.photo && <img src={s.photo} alt={`Le cadeau de ${s.receiver.name}`} loading="lazy" className="max-h-[420px] w-full object-cover" />}
                    {s.thanks && <figcaption className="p-4"><p className="whitespace-pre-wrap break-words text-[18px] leading-snug">{s.thanks}</p><p className="mt-2 text-[14px] font-bold text-santa-red">{s.receiver.name}</p></figcaption>}
                  </figure>
                )}
              </div>
            </li>
          ))}
          <li>{knot(loop.at(-1)!.receiver)}<p className="pl-[76px] pt-2 text-[16px] text-santa-ink/75">et la boucle est bouclée</p></li>
        </ol>
      ))}
    </div>
  );
}
