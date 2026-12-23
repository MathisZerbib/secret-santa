import { papersOf } from "@/lib/secret-santa/papers";
import { Gift3D } from "./Gift3D";
import { useMood } from "./mood";

/** Chargement plein écran : un paquet fermé tourne, puis la page arrive par-dessus en un seul fondu. */
export function Spinner() {
  const paper = papersOf(useMood())[1];
  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-center overflow-hidden bg-santa-pink pb-16 text-santa-ink md:pb-0 md:pt-16" data-loading role="status">
      <div aria-hidden className="rays" />
      <div className="relative"><Gift3D landed paper={paper} size={190} move="spin" /></div>
      <p className="relative mt-2 font-display text-[clamp(2.2rem,8vw,3.4rem)] leading-none">On déballe<span aria-hidden className="dots"><i>.</i><i>.</i><i>.</i></span></p>
    </div>
  );
}
