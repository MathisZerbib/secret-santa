import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Check, Loader2, Pencil } from "lucide-react";
import { MAX_PHOTO } from "@/lib/secret-santa/photo";
import type { ParsedWish } from "@/lib/secret-santa/wishes";
import { cn } from "@/lib/utils";
import { useHunts } from "./useHunts";
import { Btn, Input, Sheet } from "./ui";

const LONG_SIDE = 900;
const NOTHING: ParsedWish[] = [];

/** Réduit une image sur l'appareil avant l'envoi : une photo de téléphone passe de plusieurs Mo à moins de 200 Ko. */
export async function shrink(file: Blob): Promise<string> {
  const source = URL.createObjectURL(file);
  const image = new Image();
  image.src = source;
  try { await image.decode(); } finally { URL.revokeObjectURL(source); }
  for (const [side, quality] of [[LONG_SIDE, 0.82], [LONG_SIDE, 0.6], [600, 0.6]]) {
    const ratio = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const c = canvas.getContext("2d");
    if (!c) break;
    c.fillStyle = "#fff";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(image, 0, 0, canvas.width, canvas.height);
    // Safari n'écrit pas toujours le WebP : le JPEG prend le relais.
    const webp = canvas.toDataURL("image/webp", quality);
    const out = webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", quality);
    if (out.length * 0.75 <= MAX_PHOTO) return out;
  }
  throw new Error("trop lourde");
}

const loads = (src: string) => new Promise<boolean>((done) => {
  const i = new Image();
  i.referrerPolicy = "no-referrer";
  i.onload = () => done(i.naturalWidth > 1);
  i.onerror = () => done(false);
  i.src = src;
});

/** Une photo qu'on touche pour la changer. */
export function PhotoButton({ label, onClick, className, children }: { label: string; onClick: () => void; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={cn("relative block outline-none transition-transform active:scale-95 focus-visible:ring-4 focus-visible:ring-santa-gold", className)}>
      {children}
      <span aria-hidden className="absolute -bottom-1.5 -right-1.5 flex h-8 w-8 items-center justify-center rounded-full border-[3px] border-white bg-santa-red text-white"><Pencil className="h-3.5 w-3.5" /></span>
    </button>
  );
}

/**
 * Changer la photo d'une envie : une photo trouvée, la sienne, ou un lien. Toucher une photo suffit, rien à confirmer.
 * `wish` sert à retrouver des photos quand il n'y en a pas encore. `onPick` renvoie false si l'enregistrement échoue.
 */
export function PhotoPicker({ value, photos, wish, onPick, onClose }: { value: string | null; photos: string[]; wish?: ParsedWish; onPick: (image: string | null) => unknown; onClose: () => void }) {
  const [broken, setBroken] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { of, search } = useHunts(NOTHING);
  const hunt = wish ? of(wish) : undefined;

  // Une envie ajoutée sans fiche n'a pas de photos : on les cherche à l'ouverture.
  useEffect(() => { if (wish && !photos.length) search(wish); }, [wish, photos.length, search]);

  const found = hunt?.state === "found" ? hunt.result.options.flatMap((o) => o.images) : [];
  const all = [...new Set([...(value ? [value] : []), ...photos, ...found])].filter((u) => !broken.includes(u)).slice(0, 14);

  const pick = useCallback(async (image: string | null, from: string) => {
    setBusy(from); setError("");
    if ((await onPick(image)) === false) setBusy(null); else onClose();
  }, [onPick, onClose]);
  const own = useCallback(async (file?: Blob | null) => {
    if (!file) return;
    setBusy("own"); setError("");
    let image: string;
    try { image = await shrink(file); } catch { setBusy(null); return setError("Cette photo ne s'ouvre pas ici. Essaie avec une image JPEG ou PNG."); }
    await pick(image, "own");
  }, [pick]);
  const fromLink = useCallback(async (v: string) => {
    const u = v.trim().replace(/^http:/i, "https:");
    setBusy("link"); setError("");
    if (/^https:\/\//i.test(u) && (await loads(u))) return pick(u, "link");
    setBusy(null);
    setError("Ce lien n'ouvre pas une image. Sur le site, garde le doigt sur la photo (ou clic droit), puis copie l'adresse de l'image.");
  }, [pick]);

  // Coller une image marche partout dans la fenêtre.
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
      if (file) { e.preventDefault(); void own(file); }
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, [own]);

  const tile = "relative aspect-square w-full overflow-hidden rounded-[22px] border-[3px] outline-none transition active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-santa-gold disabled:opacity-60";
  const wait = <span className="absolute inset-0 flex items-center justify-center bg-white/70"><Loader2 className="h-7 w-7 animate-spin text-santa-red" aria-hidden /></span>;
  return (
    <Sheet open onClose={onClose} title="Change la photo">
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void own([...e.dataTransfer.files].find((f) => f.type.startsWith("image/"))); }}
        className={cn("grid grid-cols-3 gap-2.5 rounded-[26px] sm:grid-cols-4", over && "outline-dashed outline-[3px] outline-offset-4 outline-santa-red")}
      >
        <button type="button" disabled={!!busy} onClick={() => input.current?.click()} className={cn(tile, "flex flex-col items-center justify-center gap-1.5 border-transparent bg-santa-red px-2 text-center text-[15px] font-bold leading-tight text-white")}>
          <Camera className="h-7 w-7" aria-hidden />Ma photo
          {busy === "own" && wait}
        </button>
        {all.map((u, n) => (
          <button key={u} type="button" disabled={!!busy} aria-pressed={u === value} aria-label={u === value ? "Photo actuelle" : `Choisir la photo ${n + 1}`} onClick={() => (u === value ? onClose() : void pick(u, u))} className={cn(tile, "pop bg-white", u === value ? "border-santa-red" : "border-transparent")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" referrerPolicy="no-referrer" onError={() => setBroken((b) => [...b, u])} className="h-full w-full object-contain p-1" />
            {u === value && <span aria-hidden className="absolute bottom-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-santa-red text-white"><Check className="h-4 w-4" /></span>}
            {busy === u && wait}
          </button>
        ))}
        {hunt?.state === "searching" && [0, 1, 2].map((n) => <span key={n} aria-hidden className="skeleton aspect-square rounded-[22px] bg-santa-pink" />)}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { void own(e.target.files?.[0]); e.target.value = ""; }} />
      <p aria-live="polite" className="mt-3 text-[14px] text-santa-ink/70">
        {hunt?.state === "searching" ? "On cherche d'autres photos…" : hunt && hunt.state !== "found" ? "Pas d'autre photo trouvée. Ajoute la tienne ou colle un lien." : "Touche une photo, et c'est fait."}
      </p>

      <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (link.trim()) void fromLink(link); }}>
        <Input aria-label="Lien d'une image" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Ou colle un lien d'image" />
        <Btn type="submit" variant="secondary" className="px-5" loading={busy === "link"} disabled={!link.trim() || !!busy}>OK</Btn>
      </form>
      {error && <p role="alert" className="mt-2 text-[15px] font-semibold text-santa-red">{error}</p>}
      <div className="mt-4 flex flex-wrap justify-center gap-x-2">
        {wish && !hunt && <Btn size="sm" variant="ghost" disabled={!!busy} onClick={() => search(wish)}>Chercher d&apos;autres photos</Btn>}
        {value && <Btn size="sm" variant="ghost" disabled={!!busy} onClick={() => void pick(null, "none")}>Retirer la photo</Btn>}
      </div>
    </Sheet>
  );
}
