import { OCCASION, OCCASIONS, type Occasion } from "@/lib/secret-santa/occasions";
import { cn } from "@/lib/utils";

/** Ce qu'on fête : le choix habille tout le groupe. */
export function OccasionPicker({ value, onChange }: { value: Occasion; onChange: (o: Occasion) => void }) {
  return (
    <div>
      <p className="mb-2.5 text-[15px] font-bold">On fête quoi ?</p>
      <div role="radiogroup" aria-label="On fête quoi ?" className="flex flex-wrap gap-2">
        {OCCASIONS.map((o) => (
          <button key={o} type="button" role="radio" aria-checked={value === o} onClick={() => onChange(o)}
            className={cn("min-h-11 rounded-full px-5 text-[16px] font-bold outline-none transition active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-santa-gold", value === o ? "bg-santa-ink text-santa-cream" : "bg-white hover:bg-santa-pink")}>
            {OCCASION[o].label}
          </button>
        ))}
      </div>
    </div>
  );
}
