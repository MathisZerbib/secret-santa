import { useEffect, useRef, useState } from "react";
import { Clapperboard, Copy, Download, Share2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { WORDS } from "@/lib/secret-santa/occasions";
import { CREAM, type GiftPaper } from "@/lib/secret-santa/papers";
import { isCalm } from "@/lib/secret-santa/stage";
import { cn } from "@/lib/utils";
import { SITE } from "./Seo";
import { Btn, btnClass, Sheet } from "./ui";

/** Faux tant qu'on ne sait pas, et sur les appareils qui ne peuvent pas fabriquer la vidéo. */
export function useStorySupport() {
  const [ok, setOk] = useState(false);
  useEffect(() => { void import("@/lib/secret-santa/story").then((m) => m.canMakeStory()).then(setOk, () => {}); }, []);
  return ok;
}

export interface StoryText { title: string[]; lead: string }

/** « Créer une vidéo » : le déballage en vidéo verticale, fabriquée sur l'appareil, sans le prénom. */
export function ShareStory({ paper, text }: { paper: GiftPaper; text: StoryText }) {
  const [open, setOpen] = useState(false);
  const [film, setFilm] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => () => { if (film) URL.revokeObjectURL(film.url); }, [film]);
  return (
    <div className="text-left">
      <Btn size="sm" variant={paper.ink === CREAM ? "cream" : "primary"} aria-haspopup="dialog" onClick={() => setOpen(true)}><Clapperboard className="h-4 w-4" />Créer une vidéo</Btn>
      <Sheet open={open} onClose={() => setOpen(false)} title="Ta vidéo à partager">
        <Film paper={paper} text={text} film={film} onReady={(file) => setFilm({ file, url: URL.createObjectURL(file) })} />
      </Sheet>
    </div>
  );
}

function Film({ paper, text, film, onReady }: { paper: GiftPaper; text: StoryText; film: { file: File; url: string } | null; onReady: (file: File) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  const ready = useRef(onReady);
  useEffect(() => { ready.current = onReady; });

  const { title, lead } = text;
  useEffect(() => {
    if (film || !canvas.current) return;
    const stop = new AbortController();
    const cv = canvas.current;
    void import("@/lib/secret-santa/story")
      .then((m) => m.makeStory(cv, paper, { title, lead, invite: `Organise ton ${WORDS[paper.mood].game} gratuitement :`, link: SITE.replace(/^https?:\/\//, "") }, stop.signal))
      .then((file) => { if (!stop.signal.aborted) ready.current(file); })
      .catch((e) => { if (stop.signal.aborted) return; console.warn("Vidéo", e); setFailed(true); });
    return () => stop.abort();
    // Le texte ne change pas pendant que la fenêtre est ouverte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [film, paper, round]);

  const sharable = !!film && !!navigator.canShare?.({ files: [film.file] });
  // Le fichier seul : avec un texte en plus, certaines applis de story n'acceptent plus la vidéo.
  const share = () => film && navigator.share({ files: [film.file] }).catch((e: Error) => {
    if (e.name !== "AbortError") toast({ title: "Le partage n'a pas marché", description: "Enregistre la vidéo, puis ajoute-la à ta story.", variant: "destructive" });
  });
  const copy = async () => {
    try { await navigator.clipboard.writeText(SITE); toast({ title: "Lien de l'app copié", description: "Colle-le dans ta story ou ton message." }); }
    catch { toast({ title: "Copie impossible", description: SITE, variant: "destructive" }); }
  };

  const frame = "mx-auto block aspect-[9/16] h-[min(44dvh,440px)] rounded-[22px] object-cover";
  return (
    <div className="text-center">
      {film
        ? <video key={film.url} src={film.url} className={frame} style={{ background: paper.ground }} autoPlay={!isCalm()} controls={isCalm()} loop muted playsInline aria-label="Aperçu de ta vidéo" />
        : failed
          ? <div className={cn(frame, "flex items-center justify-center p-6 font-bold")} style={{ background: paper.ground, color: paper.ink }}>La création de la vidéo a échoué.</div>
          : <canvas ref={canvas} width={9} height={16} aria-label="Ta vidéo se dessine" role="img" className={frame} style={{ background: paper.ground }} />}
      <p className="mx-auto mt-4 max-w-[36ch] text-[16px] text-santa-ink/80">On voit ton paquet s&apos;ouvrir, mais jamais le prénom. Tu peux la partager sans gâcher la surprise.</p>
      {failed ? (
        <Btn block className="mt-5" onClick={() => { setFailed(false); setRound((n) => n + 1); }}>Réessayer</Btn>
      ) : (
        <div className="mt-5 grid gap-3">
          {(!film || sharable) && <Btn block loading={!film} onClick={share}>{film && <Share2 className="h-5 w-5" />}{film ? "Partager la vidéo" : "Ta vidéo se prépare"}</Btn>}
          <div className="grid grid-cols-2 gap-3">
            <a href={film?.url} download={film?.file.name} aria-disabled={!film} className={btnClass({ variant: film && !sharable ? "primary" : "secondary" }, cn("px-3", !film && "pointer-events-none opacity-40"))}><Download className="h-5 w-5" />Enregistrer</a>
            <Btn variant="secondary" className="px-3" onClick={copy}><Copy className="h-5 w-5" />Lien de l&apos;app</Btn>
          </div>
        </div>
      )}
    </div>
  );
}
