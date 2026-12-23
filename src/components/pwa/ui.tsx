import React from "react";
import {
  Avatar as MantineAvatar,
  Badge as MantineBadge,
  Button as MantineButton,
  Loader,
  NativeSelect,
  Paper,
  Textarea as MantineTextarea,
  TextInput,
} from "@mantine/core";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { Velvet, type VelvetName } from "./Velvet";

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

type BtnProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "color"> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "green" | "glass" | "cream";
  block?: boolean;
  loading?: boolean;
};

export function Btn({ variant = "primary", block, className, children, disabled, ...rest }: BtnProps) {
  const mantineVariant = variant === "ghost" ? "subtle" : variant === "secondary" ? "default" : "filled";
  return (
    <MantineButton
      {...rest}
      variant={mantineVariant}
      fullWidth={block}
      radius="xl"
      color={variant === "green" ? "green" : "red"}
      disabled={disabled}
      className={cn(
        "relative inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-6 text-[15px] font-bold tracking-tight transition active:scale-[0.98] disabled:opacity-45",
        variant === "primary" &&
          "bg-gradient-to-b from-[#d0202f] to-santa-dark text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_24px_-8px_rgba(122,10,20,0.45)] hover:brightness-105",
        variant === "green" &&
          "bg-gradient-to-b from-[#24804a] to-santa-pine text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_10px_24px_-8px_rgba(20,83,45,0.4)] hover:brightness-105",
        variant === "secondary" && "border border-white/80 bg-white/70 text-santa-ink shadow-sm hover:bg-white",
        variant === "glass" && "border border-white/35 bg-white/15 text-white backdrop-blur-md hover:bg-white/20",
        variant === "cream" && "bg-santa-cream text-santa-red shadow-[0_10px_24px_-10px_rgba(40,0,6,0.45)] hover:bg-white",
        variant === "ghost" && "text-santa-red hover:bg-rose-50/70",
        variant === "danger" && "border border-red-100 bg-red-50/80 text-red-700 hover:bg-red-100",
        className
      )}
    >
      {children}
    </MantineButton>
  );
}

export function Card({ className, children, glass, ...rest }: React.HTMLAttributes<HTMLDivElement> & { glass?: boolean }) {
  return (
    <Paper {...rest} p={0} radius="xl" shadow={glass ? "lg" : "sm"} className={cn("rounded-[24px] p-5", glass ? "glass text-white" : "glass-light", className)}>
      {children}
    </Paper>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[13px] font-bold uppercase tracking-[0.08em] text-santa-ink/70">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-stone-500">{hint}</span> : null}
    </label>
  );
}

const inputCls =
  "w-full rounded-2xl border border-white/80 bg-white/70 px-4 py-3.5 text-[16px] text-santa-ink placeholder:text-stone-400 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] backdrop-blur focus:border-santa-red focus:outline-none focus:ring-4 focus:ring-rose-100";

export const Input = React.forwardRef<HTMLInputElement, Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> & { size?: string }>(
  ({ className, ...p }, ref) => <TextInput ref={ref} {...p} classNames={{ root: "w-full", input: cn(inputCls, className) }} />
);
Input.displayName = "Input";

export function TextArea({ className, ...p }: Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "size"> & { size?: string }) {
  return <MantineTextarea autosize minRows={3} {...p} classNames={{ root: "w-full", input: cn(inputCls, "resize-none", className) }} />;
}

export function Select({ className, children, ...p }: Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "size"> & { size?: string }) {
  return (
    <NativeSelect {...p} classNames={{ root: cn("w-full", className), input: cn(inputCls, "appearance-none !h-[54px] !min-h-[54px] !py-0 pr-9 leading-[54px]") }}>
      {children}
    </NativeSelect>
  );
}

export function Badge({ className, children }: { className?: string; children: React.ReactNode }) {
  return <MantineBadge variant="light" radius="xl" className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold", className)}>{children}</MantineBadge>;
}

export function Empty({ emoji, art, title, text, action }: { emoji?: string; art?: VelvetName; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <Paper component="section" p="xl" radius="xl" shadow="sm" className="glass-light flex flex-col items-center rounded-[28px] text-center">
      {art ? <Velvet name={art} width={144} /> : <div className="text-6xl drop-shadow-[0_8px_12px_rgba(122,10,20,0.25)]">{emoji}</div>}
      <p className="font-display mt-3 text-2xl text-santa-ink">{title}</p>
      {text ? <p className="mt-1 text-sm text-stone-500">{text}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </Paper>
  );
}

export function Spinner() {
  return (
    <div className="flex justify-center py-16" role="status" aria-label="Chargement">
      <Loader size="lg" color="red" />
    </div>
  );
}

export function Avatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  if (src && (/^https?:\/\//.test(src) || /^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(src)))
    return <MantineAvatar src={src} alt="" size={size} radius="xl" />;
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

/** Titre éditorial (Bodoni) avec sur-titre optionnel. */
export function Display({ kicker, children, className, light }: { kicker?: string; children: React.ReactNode; className?: string; light?: boolean }) {
  return (
    <div className={className}>
      {kicker ? <p className={cn("text-[11px] font-bold uppercase tracking-[0.2em]", light ? "text-white/70" : "text-santa-red")}>{kicker}</p> : null}
      <h2 className={cn("font-display leading-[0.95] tracking-tight", light ? "text-white" : "text-santa-ink")}>{children}</h2>
    </div>
  );
}

/** Bloc plein cadre en velours rouge (ou vert) avec grain. */
export function VelvetHero({ green, className, children }: { green?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("grain relative overflow-hidden text-white", green ? "velvet-green" : "velvet", className)}>
      {children}
    </div>
  );
}
