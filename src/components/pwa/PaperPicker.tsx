import { papersOf, type GiftPaper } from "@/lib/secret-santa/papers";
import { cn } from "@/lib/utils";
import { paperStyle } from "./Gift3D";

export function PaperPicker({ value, onChange, mood, className, label = "Papier cadeau" }: { value: string; onChange: (id: string) => void; mood: GiftPaper["mood"]; className?: string; label?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-2", className)}>
      {papersOf(mood).map((p) => (
        <button key={p.id} type="button" role="radio" aria-checked={value === p.id} aria-label={p.label} title={p.label} onClick={() => onChange(p.id)}
          className={cn("h-11 w-11 shrink-0 rounded-full border-[3px] border-white shadow-[0_0_0_2px_rgb(var(--s-ink)/.18)] outline-none transition focus-visible:ring-4 focus-visible:ring-santa-gold", value === p.id && "scale-110 shadow-[0_0_0_4px_rgb(var(--s-ink))]")}
          style={paperStyle(p, 26)} />
      ))}
    </div>
  );
}
