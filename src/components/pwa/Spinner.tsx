import { paperById, PAPERS } from "@/lib/secret-santa/papers";
import { Gift3D } from "./Gift3D";

const paper = paperById("ecossais") ?? PAPERS[1];

/**
 * Chargement. En plein écran, le paquet tombe et tourne, puis glisse vers sa place quand la page arrive.
 * `inline` : version discrète, dans un panneau déjà affiché.
 */
export function Spinner({ inline }: { inline?: boolean }) {
  if (inline) return <div className="spinner flex justify-center py-6" data-loading role="status" aria-label="Chargement"><Gift3D paper={paper} size={84} move="spin" /></div>;
  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-center overflow-hidden bg-santa-pink pb-16 text-santa-ink md:pb-0 md:pt-16" data-loading role="status">
      <div aria-hidden className="rays" />
      <div className="relative"><Gift3D hero paper={paper} size={190} move="spin" /></div>
      <p className="relative mt-2 font-display text-[clamp(2.2rem,8vw,3.4rem)] leading-none">On déballe<span aria-hidden className="dots"><i>.</i><i>.</i><i>.</i></span></p>
    </div>
  );
}
