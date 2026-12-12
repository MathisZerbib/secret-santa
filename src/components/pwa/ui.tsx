import React from "react";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

/** Appel API JSON ; affiche un toast et renvoie null en cas d'erreur. */
export async function apiCall<T = unknown>(url: string, init?: { method?: string; body?: unknown }): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: init?.method ?? "GET",
      headers: init?.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast({ title: "Oups", description: data?.error ?? "Une erreur est survenue.", variant: "destructive" });
      return null;
    }
    return data as T;
  } catch {
    toast({ title: "Hors connexion", description: "Vérifie ta connexion internet.", variant: "destructive" });
    return null;
  }
}

/** Charge une ressource et expose un `reload`. */
export function useApi<T>(url: string | null) {
  const [data, setData] = React.useState<T | null>(null);
  const [loading, setLoading] = React.useState(true);
  const load = React.useCallback(async () => {
    if (!url) return;
    setLoading(true);
    setData(await apiCall<T>(url));
    setLoading(false);
  }, [url]);
  React.useEffect(() => {
    load();
  }, [load]);
  return { data, loading, reload: load, setData };
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "green";
  block?: boolean;
  loading?: boolean;
};

export function Btn({ variant = "primary", block, loading, className, children, disabled, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full px-5 h-12 text-[15px] font-semibold transition active:scale-[0.98] disabled:opacity-50",
        variant === "primary" && "bg-santa-red text-white shadow-md shadow-rose-200 hover:bg-santa-dark",
        variant === "green" && "bg-santa-green text-white hover:opacity-90",
        variant === "secondary" && "bg-white text-santa-ink border border-stone-200 hover:bg-stone-50",
        variant === "ghost" && "text-santa-red hover:bg-rose-50",
        variant === "danger" && "bg-white text-red-700 border border-red-200 hover:bg-red-50",
        block && "w-full",
        className
      )}
    >
      {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : null}
      {children}
    </button>
  );
}

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={cn("rounded-3xl bg-white p-5 shadow-sm ring-1 ring-stone-100", className)}>
      {children}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-santa-ink">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-stone-500">{hint}</span> : null}
    </label>
  );
}

const inputCls =
  "w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-[16px] text-santa-ink placeholder:text-stone-400 focus:border-santa-red focus:outline-none focus:ring-2 focus:ring-rose-100";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...p }, ref) => <input ref={ref} {...p} className={cn(inputCls, className)} />
);
Input.displayName = "Input";

export function TextArea({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...p} className={cn(inputCls, "resize-none", className)} />;
}

export function Select({ className, children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...p} className={cn(inputCls, "appearance-none", className)}>
      {children}
    </select>
  );
}

export function Badge({ className, children }: { className?: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold", className)}>{children}</span>;
}

export function Empty({ emoji, title, text, action }: { emoji: string; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-rose-100 bg-white/60 px-6 py-10 text-center">
      <div className="text-5xl">{emoji}</div>
      <p className="mt-3 text-lg font-bold text-santa-ink">{title}</p>
      {text ? <p className="mt-1 text-sm text-stone-500">{text}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-santa-red border-t-transparent" />
    </div>
  );
}

export function Avatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  if (src && /^https?:\/\//.test(src))
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  const emoji = src && !/^https?:/.test(src) ? src : null;
  const hue = Array.from(name).reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: emoji ? "#fde8e8" : `hsl(${hue} 55% 50%)`, fontSize: size * 0.42 }}
    >
      {emoji ?? name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
