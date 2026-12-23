import { useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { setSound, soundOn, watchSound } from "@/lib/secret-santa/audio";

/** Coupe ou remet le son, pour toutes les scènes de cet appareil. */
export function SoundToggle({ className }: { className?: string }) {
  const on = useSyncExternalStore(watchSound, soundOn, () => true);
  const Icon = on ? Volume2 : VolumeX;
  return (
    <button type="button" aria-label={on ? "Couper le son" : "Remettre le son"} onClick={() => setSound(!on)}
      className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-santa-ink transition hover:bg-santa-cream focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-santa-gold", className)}>
      <Icon className="h-5 w-5" />
    </button>
  );
}
