import React, { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { ChevronDown, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { isChangingPage } from "./pageTransitions";
import { Toy, type VelvetName } from "./Velvet";

/** Dernières réponses, en mémoire seulement : une page déjà vue s'affiche aussitôt, puis se met à jour. */
const cache = new Map<string, unknown>();
const pending = new Map<string, Promise<unknown>>();

/** Charge d'avance ce que la prochaine page demandera. */
export function prefetchApi(url: string) {
  if (cache.has(url) || pending.has(url)) return;
  const p = apiCall(url, { quiet: true }).finally(() => pending.delete(url));
  pending.set(url, p);
}

/** Appel API JSON ; affiche un toast (sauf `quiet`) et renvoie null en cas d'erreur. */
export async function apiCall<T = unknown>(url: string, init?: { method?: string; body?: unknown; quiet?: boolean; onStatus?: (status: number) => void }): Promise<T | null> {
  const fail = (title: string, description: string) => {
    if (!init?.quiet) toast({ title, description, variant: "destructive" });
    return null;
  };
  try {
    const res = await fetch(url, {
      method: init?.method ?? "GET",
      headers: init?.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
    init?.onStatus?.(res.status);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return fail("Ça n'a pas marché", data?.error ?? "Réessaie dans un instant.");
    // Une écriture peut changer n'importe quelle liste : la page suivante attendra des données fraîches.
    if ((init?.method ?? "GET") === "GET") cache.set(url, data); else cache.clear();
    return data as T;
  } catch {
    return fail("Hors connexion", "Vérifie ta connexion internet.");
  }
}

/** Charge une ressource. `loading` ne vaut que pour le premier chargement : un `reload` garde l'écran en place. */
export function useApi<T>(url: string | null) {
  const [state, setState] = useState<{ url: string | null; data: T | null; failed: boolean; denied: boolean }>(() => ({ url: url && cache.has(url) ? url : null, data: url ? (cache.get(url) as T | undefined) ?? null : null, failed: false, denied: false }));
  const current = useRef(url);
  useEffect(() => { current.current = url; }, [url]);
  const load = useCallback(async () => {
    if (!url) return;
    let status = 0;
    const early = pending.get(url);
    const data = (early && (await early) as T | null) || await apiCall<T>(url, { quiet: true, onStatus: (s) => { status = s; } });
    if (current.current !== url) return;
    const show = () => setState((s) => (data === null && s.data !== null && s.url === url ? s : { url, data, failed: data === null, denied: status === 403 || status === 404 }));
    // Fin du chargement plein écran : la page arrive en fondu et le paquet glisse vers sa place.
    if (document.querySelector("[data-loading]") && !isChangingPage() && document.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.documentElement.dataset.moved = "";
      const t = document.startViewTransition(() => flushSync(show));
      t.ready.catch(() => {});
      t.finished.catch(() => {});
    } else show();
  }, [url]);
  useEffect(() => { void load(); }, [load]);
  const fresh = state.url === url;
  return { data: fresh ? state.data : null, loading: !fresh, failed: fresh && state.failed, denied: fresh && state.denied, reload: load };
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "green" | "cream" | "ink";
  size?: "md" | "sm";
  block?: boolean;
  loading?: boolean;
};
const VARIANTS: Record<NonNullable<BtnProps["variant"]>, string> = {
  primary: "stitch bg-santa-red text-white hover:bg-santa-redder",
  green: "stitch bg-santa-green text-white hover:bg-santa-pine",
  cream: "stitch bg-santa-cream text-santa-red hover:bg-white",
  ink: "stitch bg-santa-ink text-santa-cream hover:bg-santa-inker",
  secondary: "bg-white text-santa-ink ring-1 ring-inset ring-santa-ink/15 hover:ring-santa-ink/40",
  ghost: "text-santa-red hover:bg-santa-red/[0.07]",
  danger: "bg-white text-santa-red ring-1 ring-inset ring-santa-red/30 hover:bg-santa-red/[0.06]",
};
export function btnClass({ variant = "primary", size = "md", block }: Pick<BtnProps, "variant" | "size" | "block"> = {}, className?: string) {
  return cn(
    "inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-full text-center font-bold leading-tight transition duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40",
    "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-santa-gold",
    size === "md" ? "min-h-[54px] px-7 text-[16px]" : "min-h-11 px-4 text-[14px] after:!inset-[3px]",
    block && "w-full", VARIANTS[variant], className
  );
}
export function Btn({ variant, size, block, loading, className, children, disabled, type = "button", ...rest }: BtnProps) {
  return (
    <button {...rest} type={type} disabled={disabled || loading} className={btnClass({ variant, size, block }, className)}>
      {loading && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Card({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cn("rounded-[28px] bg-white p-5 sm:p-6", className)} />;
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[15px] font-bold text-santa-ink">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1.5 block text-[14px] font-semibold text-santa-red">{error}</span> : hint ? <span className="mt-1.5 block text-[14px] text-santa-ink/65">{hint}</span> : null}
    </label>
  );
}

const inputCls =
  "block w-full min-w-0 rounded-[18px] border-2 border-santa-ink/12 bg-white px-4 py-3 text-[16px] text-santa-ink placeholder:text-santa-ink/45 transition focus:border-santa-red focus:outline-none";
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} {...p} className={cn(inputCls, "min-h-[54px]", className)} />
));
Input.displayName = "Input";
export function TextArea({ className, rows = 3, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={rows} {...p} className={cn(inputCls, "resize-none leading-relaxed", className)} />;
}
export function Select({ className, children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={cn("relative block min-w-0", className)}>
      <select {...p} className={cn(inputCls, "min-h-[54px] appearance-none truncate pr-10")}>{children}</select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
    </span>
  );
}
export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex min-h-12 w-full items-center gap-4 text-left">
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{label}</span>
        {hint && <span className="block text-[14px] text-santa-ink/65">{hint}</span>}
      </span>
      <span className={cn("relative h-8 w-14 shrink-0 rounded-full transition", checked ? "bg-santa-green" : "bg-santa-ink/20")}>
        <span className={cn("absolute left-1 top-1 h-6 w-6 rounded-full bg-white transition-transform", checked && "translate-x-6")} />
      </span>
    </button>
  );
}

export function Empty({ art, title, text, action }: { art: VelvetName; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <section className="flex flex-col items-center px-4 py-10 text-center">
      <Toy name={art} width={132} />
      <h2 className="mt-5 font-display text-[28px] leading-tight">{title}</h2>
      {text && <p className="mt-2 max-w-[36ch] text-santa-ink/70">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </section>
  );
}
/** Chargement impossible : on le dit et on laisse réessayer, au lieu d'un écran vide. */
export function LoadError({ onRetry, denied }: { onRetry: () => void; denied?: boolean }) {
  if (denied) return <Empty art="moufle" title="Ce groupe ne s'ouvre pas" text="Tu n'en fais pas partie avec ce compte, ou il a été supprimé. Demande le lien d'invitation à la personne qui organise." action={<Link href="/evenements" className={btnClass({ variant: "secondary" })}>Voir mes groupes</Link>} />;
  return <Empty art="moufle" title="On n'arrive pas à charger la page" text="Le problème vient de notre côté ou de ta connexion. Tes données ne sont pas perdues." action={<Btn onClick={onRetry}>Réessayer</Btn>} />;
}

export { Spinner } from "./Spinner";

const TONES = ["rgb(var(--s-red))", "rgb(var(--s-green))", "rgb(var(--s-dark))", "#c2410c", "rgb(var(--s-pine))", "#a3225a"];
export function Avatar({ name, src, size = 44, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  const tone = TONES[Array.from(name).reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length];
  const box = cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full", className);
  if (src && (/^https?:\/\//.test(src) || /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(src)))
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" referrerPolicy="no-referrer" width={size} height={size} className={cn(box, "object-cover")} style={{ width: size, height: size }} />;
  return (
    <span aria-hidden className={cn(box, "font-display text-white")} style={{ width: size, height: size, background: src ? "rgb(var(--s-pink))" : tone, fontSize: size * (src ? 0.55 : 0.46) }}>
      {src || name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** Feuille (bas d'écran sur mobile, fenêtre sur ordinateur). Fond, Échap et piège à focus gérés par <dialog>. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d || !open) return;
    if (!d.open) d.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = before; d.close(); };
  }, [open]);
  if (!open) return null;
  return (
    <dialog
      ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="sheet w-full max-w-xl overflow-hidden rounded-t-[32px] bg-santa-cream p-0 text-santa-ink sm:rounded-[32px]"
    >
      {/* C'est l'intérieur qui défile : la barre reste dans les coins arrondis. */}
      <div data-scroll className="sheet-scroll max-h-[90dvh] overflow-y-auto overscroll-contain p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:p-8">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="font-display text-[28px] leading-[1.05]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-santa-ink/[0.07] hover:bg-santa-ink/15"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** Confirmation avant une action définitive. */
export function Confirm({ open, onClose, title, text, action, onConfirm }: { open: boolean; onClose: () => void; title: string; text: string; action: string; onConfirm: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="text-santa-ink/80">{text}</p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
        <Btn loading={busy} onClick={async () => { setBusy(true); await onConfirm(); setBusy(false); onClose(); }}>{action}</Btn>
        <Btn variant="ghost" onClick={onClose}>Annuler</Btn>
      </div>
    </Sheet>
  );
}
