import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronDown, EyeOff } from "lucide-react";
import { CREAM, isLight, type GiftPaper } from "@/lib/secret-santa/papers";
import { graphemes, isCalm, leapLetters } from "@/lib/secret-santa/stage";
import { BackLink } from "./AppShell";
import { SoundToggle } from "./SoundToggle";
import { ShareStory, useStorySupport, type StoryText } from "./ShareStory";
import { SoundToggle } from "./SoundToggle";
import { Avatar, Btn } from "./ui";
import { useUnwrap } from "./useUnwrap";

interface Props {
  paper: GiftPaper;
  name: string;
  avatar: string | null;
  back: string;
  /** Paquet déjà ouvert une fois. */
  again: boolean;
  /** Budget et date, sous le prénom. */
  note: string;
  onReveal: () => Promise<boolean>;
  onOpen: (open: boolean) => void;
  onWishes: () => void;
  /** Les mots de la scène, si le paquet ne cache pas la personne à gâter. */
  words?: Partial<typeof WORDS>;
  /** Les mots de la vidéo à partager, qui ne montre jamais le prénom. */
  story?: StoryText;
}

const STORY: StoryText = { title: ["J'ai pioché", "un prénom."], lead: "J'offre un cadeau à" };

const WORDS = {
  title: "C'est pour toi.",
  text: "Vérifie que personne ne regarde ton écran, puis tire sur le ruban.",
  lead: "Tu offres à",
  next: "Voir ses envies",
};

/** Le grand moment : tirer sur le ruban, retenir son souffle, voir le prénom jaillir. */
export function Unwrap({ paper, name, avatar, back, again, note, onReveal, onOpen, onWishes, words: custom, story = STORY }: Props) {
  const say = { ...WORDS, ...custom };
  const [phase, setPhase] = useState<"closed" | "busy" | "open">("closed");
  const [landed, setLanded] = useState(false);
  const filmable = useStorySupport();
  const block = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const light = isLight(paper);
  const open = phase === "open";
  const { stage, shaker, gift, storm, dark, rays, shadow, flat, tag, copy, scene, pull } = useUnwrap({
    paper,
    onSnap: async () => { setPhase("busy"); const ok = await onReveal(); if (!ok) setPhase("closed"); return ok; },
    onBoom: () => { setPhase("open"); onOpen(true); },
  });

  // Les prénoms composés peuvent passer à la ligne après leur trait d'union.
  const words = name.trim().split(/\s+/).flatMap((w) => (w.match(/[^-]+-?|-+/g) ?? [w]).map((part, i) => ({ letters: graphemes(part), space: i === 0 })));
  const longest = Math.max(...words.map((w) => w.letters.length), 4);
  const tall = 1.42 + (avatar ? 0.52 : 0);

  // Le paquet prend la place laissée par le prénom.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const [root, b] = [stage.current, block.current];
      if (!root || !b) return;
      const top = b.offsetTop + b.offsetHeight;
      const room = root.clientHeight - top;
      const size = Math.max(84, Math.min(root.clientWidth * 0.56, 300, (room - 24) / tall));
      scene.current?.settle({ x: root.clientWidth / 2, y: top + (room - size * tall) / 2 + size * (tall - 0.74), size });
      root.style.setProperty("--face", `${top + (room - size * tall) / 2 + size * 0.27}px`);
      root.style.setProperty("--face-size", String((size * 0.46) / 96));
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, tall, stage, scene]);

  useLayoutEffect(() => {
    const h = title.current;
    if (!open || !h) return;
    const letters = Array.from(h.querySelectorAll<HTMLElement>("[data-letter]"));
    const calm = isCalm();
    const end = calm || !scene.current ? 0 : leapLetters(letters, scene.current.mouth(), 230);
    scene.current?.sing(end);
    const t = window.setTimeout(() => {
      setLanded(true);
      const [r, root] = [h.getBoundingClientRect(), stage.current?.getBoundingClientRect()];
      if (root) scene.current?.cheer(r.left + r.width / 2 - root.left, r.top + r.height * 0.6 - root.top, Math.min(r.width, root.width * 0.86));
    }, end);
    return () => window.clearTimeout(t);
  }, [open, stage, scene]);
  useEffect(() => { if (open) block.current?.focus({ preventScroll: true }); }, [open]);

  const close = () => { setPhase("closed"); setLanded(false); onOpen(false); window.scrollTo({ top: 0 }); };
  // Une fois l'écran fermé remonté, la scène peut se recaler dessus.
  const wasOpen = useRef(false);
  useLayoutEffect(() => {
    if (wasOpen.current && !open) scene.current?.reset();
    wasOpen.current = open;
  }, [open, scene]);

  const later = (ms: number): CSSProperties => ({ opacity: landed ? 1 : 0, transform: landed ? "none" : "translateY(14px)", visibility: landed ? "visible" : "hidden", transition: landed ? `opacity .4s ${ms}ms, transform .6s cubic-bezier(.2,1.2,.35,1) ${ms}ms` : "none" });

  return (
    <section ref={stage} className="relative h-[calc(100dvh-64px)] min-h-[520px] select-none overflow-hidden text-center md:h-[calc(100dvh-68px)]" style={{ background: paper.ground, color: paper.ink }}>
      <div ref={shaker} className="absolute inset-0">
        <div ref={rays} aria-hidden className="rays rays--burst" />
        <div ref={dark} aria-hidden className="invisible absolute -inset-5 z-10" style={{ margin: 0 }} />
        <div ref={shadow} aria-hidden className="absolute z-[15] rounded-[50%]" style={{ background: "radial-gradient(closest-side,rgb(var(--s-ink)/.42),rgb(var(--s-ink)/0))" }} />
        <canvas ref={gift} aria-hidden width={1} height={1} className="pointer-events-none absolute z-20 max-w-none" />
        {/* Appareil sans WebGL : l'image du paquet. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={flat} src="/noel/cadeau.webp" alt="" loading="lazy" className="absolute z-20 hidden max-w-none" />
        <div ref={tag} aria-hidden className="pull-tag invisible pointer-events-none absolute left-0 top-0 z-[22]"><span>Tire</span></div>
        {phase !== "open" && <div aria-hidden {...pull} className="absolute inset-x-0 bottom-[22%] top-16 z-[25] cursor-grab touch-none active:cursor-grabbing md:left-1/2 md:right-auto md:w-[640px] md:-translate-x-1/2" />}
        <canvas ref={storm} aria-hidden width={1} height={1} className="pointer-events-none absolute z-40 max-w-none" />

        {!open && (
          <div ref={copy} className="absolute inset-x-0 bottom-0 z-30 h-[212px] px-5 md:h-[258px]">
            <h1 className="font-display text-[clamp(2.6rem,11vw,5rem)] leading-[0.92]">{say.title}</h1>
            <p className="mx-auto mt-3 max-w-[30ch] text-[17px]">{say.text}</p>
            <Btn className="mt-5" variant={light ? "primary" : "cream"} disabled={phase !== "closed"} onClick={() => scene.current?.auto()}>{again ? "Rouvrir mon paquet" : "Ouvrir mon paquet"}</Btn>
          </div>
        )}

        {open && avatar && (
          <span className="face absolute left-1/2 z-30" style={{ top: "var(--face)" }}><span className="face__bob"><Avatar name={name} src={avatar} size={96} className="ring-[6px] ring-white" /></span></span>
        )}
        <div ref={block} tabIndex={-1} aria-live="polite" className="absolute inset-x-0 top-[calc(4.6rem+env(safe-area-inset-top))] z-30 px-4 outline-none md:top-16">
          {/* La phrase commence dans le noir, le prénom la termine. */}
          {phase !== "closed" && <p className="text-[22px] font-bold transition-colors duration-200 md:text-[26px]" style={{ color: open ? undefined : CREAM }}><span className="rise relative inline-block whitespace-nowrap" style={{ animationDelay: open ? undefined : ".25s" }}>{say.lead}<span aria-hidden className="dots transition-opacity" style={{ position: "absolute", opacity: open ? 0 : 1 }}><i>.</i><i>.</i><i>.</i></span></span></p>}
          {open && (
            <>
              <h1 ref={title} aria-label={name} className="mt-1 font-display leading-[0.9]" style={{ fontSize: `min(${(86 / (longest * 0.72)).toFixed(1)}vw, ${(21 / Math.sqrt(Math.min(words.length, 3))).toFixed(1)}vh, 13rem)` }}>
                {words.map((w, i) => <span key={i} aria-hidden>{i > 0 && (w.space ? " " : <wbr />)}<span className="inline-block whitespace-nowrap">{w.letters.map((l, j) => <span key={j} data-letter className="inline-block will-change-transform">{l}</span>)}</span></span>)}
              </h1>
              <p className="mt-4 text-[17px]" style={later(60)}>{note}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2" style={later(180)}><Btn size="sm" variant={light ? "primary" : "cream"} onClick={onWishes}>{say.next}<ChevronDown className="h-4 w-4" /></Btn>{filmable && <ShareStory paper={paper} text={story} />}</div>
            </>
          )}
        </div>
      </div>
      <div className="absolute inset-x-0 top-0 z-50 mx-auto flex max-w-6xl items-center justify-between px-5 pt-[calc(1rem+env(safe-area-inset-top))]">
        <BackLink href={back} />
        <div className="flex items-center gap-2">
          {open && <Btn size="sm" variant="ink" className={light ? "" : "!bg-santa-cream !text-santa-ink"} style={later(300)} onClick={close}><EyeOff className="h-4 w-4" />Refermer</Btn>}
          <SoundToggle />
        </div>
      </div>
    </section>
  );
}
