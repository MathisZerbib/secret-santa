import { useEffect, useRef, useState, type CSSProperties } from "react";
import Head from "next/head";
import Link from "next/link";
import type { GetStaticProps } from "next";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";
import ClickSpark, { type ClickSparkHandle } from "@/components/bits/ClickSpark";
import { Gift3D, Scraps } from "@/components/pwa/Gift3D";
import { Rising, Stagger, useSeen } from "@/components/pwa/motion";
import { ServerMood, useMood, useSetMood } from "@/components/pwa/mood";
import { AmazonNote } from "@/components/pwa/PaidNote";
import { PaperPicker } from "@/components/pwa/PaperPicker";
import { Btn, Input, TextArea, btnClass } from "@/components/pwa/ui";
import { Toy } from "@/components/pwa/Velvet";
import { Seo } from "@/components/pwa/Seo";
import { ParsedWishes, useSettledWishes } from "@/components/pwa/Wishes";
import { daysUntil } from "@/lib/secret-santa/format";
import { OCCASION, OCCASIONS, seasonMood, WORDS, type Mood } from "@/lib/secret-santa/occasions";
import { festive, isLight, paperById, papersOf, PAPERS } from "@/lib/secret-santa/papers";

const FAQ: Array<[string, string]> = [
  ["C'est vraiment gratuit ?", "Oui. Pas de version payante, pas de pub, pas de carte bancaire."],
  ["Et si quelqu'un n'a pas de compte ?", "Tu ajoutes son prénom, l'app te donne son lien personnel. Il ouvre son paquet et note ses envies avec, sans rien créer. Pratique pour les enfants et les grands-parents."],
  ["L'organisateur peut-il tricher ?", "Non. L'app montre à chacun son propre paquet et rien d'autre, même à la personne qui a créé le groupe."],
  ["On peut éviter que les couples se tirent ?", "Oui. Tu sépares deux personnes en deux clics. Si tes règles rendent le tirage impossible, l'app te dit lesquelles."],
  ["C'est seulement pour Noël ?", "Non. Anniversaire, pot de départ, fête entre collègues : tu dis ce que vous fêtez, l'app change de couleurs et de mots. Le tirage, lui, reste le même."],
  ["On habite loin les uns des autres, ça marche ?", "Oui. Coche « Échange à distance » et envoyez-vous les paquets par la poste. Chacun donne son adresse, et seule la personne qui l'a tiré la voit."],
];

const NAMES = ["Léa", "Hugo", "Mamie Jo", "Inès", "Marc", "Camille"];

/** Refaite au plus une fois par heure : la page change d'ambiance toute seule après Noël. */
export const getStaticProps: GetStaticProps<{ mood: Mood }> = async () => ({ props: { mood: seasonMood() }, revalidate: 3600 });

export default function Landing({ mood }: { mood: Mood }) {
  useSetMood(mood);
  const { status } = useSession();
  const authed = status === "authenticated";
  return (
    <ServerMood.Provider value={mood}>
      <div className="overflow-x-clip bg-santa-pink text-santa-ink">
        <Head>
          <title>{`Secret Santa : le tirage au sort de ${mood === "noel" ? "Noël" : "cadeaux"}, gratuit et vraiment secret`}</title>
        </Head>
        <Seo path="/" title="Secret Santa : qui offre à qui ? Mystère." description="Crée ton groupe, envoie le lien, lance le tirage. Gratuit, sans pub, et vraiment secret : même toi, tu ne sauras pas." image={mood === "noel" ? undefined : "/og/site-fete.jpg"} />
        <Hero authed={authed} />
        <Reveal />
        <Secret />
        <WishesDemo />
        <section className="bg-santa-cream pb-24 pt-20 md:pb-32 md:pt-28">
          <div className="mx-auto grid max-w-6xl px-5 md:px-10 gap-10 lg:grid-cols-[1fr_1.3fr]">
            <Rising lines={["Avant de te lancer"]} className="font-display text-[clamp(2.6rem,7vw,5rem)] leading-[0.95]" />
            <Stagger>
              {FAQ.map(([q, a]) => (
                <details key={q} className="group border-b-2 border-dashed border-santa-ink/20 py-1">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 text-[19px] font-bold [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="text-[30px] font-normal leading-none text-santa-red transition-transform group-open:rotate-45">+</span></summary>
                  <p className="max-w-[56ch] pb-5 text-[18px] leading-relaxed">{a}</p>
                </details>
              ))}
            </Stagger>
          </div>
        </section>
        <Final authed={authed} />
      </div>
    </ServerMood.Provider>
  );
}

function Hero({ authed }: { authed: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const mood = useMood();
  const { example } = OCCASION[mood === "noel" ? "NOEL" : "ANNIVERSAIRE"];
  const [paperId, setPaperId] = useState(papersOf(mood)[0].id);
  const paper = paperById(paperId) ?? PAPERS[0];
  const light = isLight(paper);
  const start = () => {
    const to = `/evenements/nouveau?${new URLSearchParams({ ...(name.trim() ? { name: name.trim() } : {}), paper: paperId })}`;
    void router.push(authed ? to : `/connexion?callbackUrl=${encodeURIComponent(to)}`);
  };
  return (
    <header className="transition-colors duration-500" style={{ background: paper.ground, color: paper.ink }}>
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 pt-[calc(1rem+env(safe-area-inset-top))] md:px-10">
        <span className="font-display text-[24px]">Secret Santa</span>
        <Link href={authed ? "/accueil" : "/connexion"} className="inline-flex min-h-11 items-center rounded-full bg-white px-5 font-bold text-santa-ink">{authed ? "Mes groupes" : "Me connecter"}</Link>
      </nav>
      <div className="mx-auto grid max-w-6xl items-center px-5 pb-16 md:px-10 lg:min-h-[calc(100dvh-76px)] lg:grid-cols-[1.12fr_1fr] lg:pb-10">
        <div className="pt-8 lg:pt-0">
          <Rising as="h1" lines={["Qui offre", "à qui ?", "Mystère."]} className="font-display text-[clamp(3.5rem,15.5vw,7.3rem)] leading-[0.84] tracking-[-0.02em]" />
          <p className="mt-6 max-w-[38ch] text-[19px] leading-snug">Donne un nom à ton groupe, envoie le lien, lance le tirage. Chacun ouvre son paquet, personne ne voit celui des autres.</p>
          <form onSubmit={(e) => { e.preventDefault(); start(); }} className="mt-7 max-w-lg rounded-[30px] bg-white p-3 text-santa-ink">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input aria-label="Nom de ton groupe" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder={example} className="flex-1 border-transparent bg-santa-blush" />
              <Btn type="submit">Créer mon groupe</Btn>
            </div>
            <PaperPicker mood={mood} value={paperId} onChange={setPaperId} className="justify-between px-2 pb-1.5 pt-4 sm:justify-start sm:gap-4" />
          </form>
        </div>
        <div className="relative mt-4 flex justify-center lg:mt-0">
          <Gift3D hero paper={paper} size={210} turnable move="spin" className="lg:hidden" />
          <Gift3D hero paper={paper} size={350} turnable move="spin" className="hidden lg:block" />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[24%] flex justify-center"><div className="tag max-w-[74%]"><p className={`rotate-[-5deg] truncate rounded-[14px] px-5 py-3 font-display text-[22px] shadow-[0_10px_24px_-10px_rgb(var(--s-ink)/.6)] lg:text-[28px] ${light ? "bg-santa-ink text-santa-cream" : "bg-santa-cream text-santa-ink"}`}>{name.trim() || example}</p></div></div>
        </div>
      </div>
    </header>
  );
}

/** Un vrai paquet à ouvrir, comme le jour du tirage. */
function Reveal() {
  const [state, setState] = useState<"closed" | "shaking" | "open">("closed");
  const [turn, setTurn] = useState(0);
  const spark = useRef<ClickSparkHandle>(null);
  const timer = useRef<number>();
  const [box, seen] = useSeen<HTMLDivElement>(0.6);
  const [tease, setTease] = useState(false);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Tant que personne n'y touche, le paquet gigote de temps en temps.
  useEffect(() => {
    if (!seen || turn > 0 || state !== "closed") return;
    let stop = 0;
    const loop = window.setInterval(() => { setTease(true); stop = window.setTimeout(() => setTease(false), 520); }, 3600);
    return () => { window.clearInterval(loop); window.clearTimeout(stop); setTease(false); };
  }, [seen, turn, state]);
  const paper = papersOf(useMood())[4];
  const name = NAMES[turn % NAMES.length];
  const tap = () => {
    if (state === "shaking") return;
    if (state === "open") { setState("closed"); setTurn((t) => t + 1); return; }
    setState("shaking");
    timer.current = window.setTimeout(() => { setState("open"); spark.current?.spark(); }, 900);
  };
  return (
    <section className="relative bg-santa-green text-santa-cream">
      {state === "open" && <Scraps paper={paper} />}
      <div aria-hidden className="pinked absolute inset-x-0 -top-[13px] bg-santa-green" />
      <div className="mx-auto grid max-w-6xl items-center gap-4 px-5 py-20 md:px-10 lg:grid-cols-2 lg:py-28">
        <div ref={box} className="flex justify-center">
          <ClickSpark ref={spark} sparkColor={festive(paper).scraps.slice(1, 4)} sparkCount={16} sparkRadius={110} sparkSize={15} shape="star" duration={800} className="!h-auto !w-auto">
            <button type="button" onClick={tap} aria-label={state === "open" ? "Refermer le paquet d'essai" : "Ouvrir le paquet d'essai"} className="rounded-[40px] outline-none focus-visible:ring-4 focus-visible:ring-santa-gold">
              <Gift3D paper={paper} size={220} shake={state === "shaking" || (tease && state === "closed")} open={state === "open"}>
                <span className="block text-center font-display leading-[0.9] text-santa-cream" style={{ fontSize: name.length > 6 ? 58 : 82 }}>{name}</span>
              </Gift3D>
            </button>
          </ClickSpark>
        </div>
        <div>
          <Rising lines={["Le tirage se déballe"]} className="font-display text-[clamp(2.8rem,8vw,5.6rem)] leading-[0.92]" />
          <p className="mt-6 max-w-[42ch] text-[19px] leading-relaxed">Pas de petits papiers dans un bonnet, pas de tableur qui fuite. Le jour J, chacun reçoit un paquet à son nom et l&apos;ouvre sur son téléphone.</p>
          <Btn variant="cream" className="mt-7" onClick={tap}>{state === "open" ? "Refermer" : "Essayer d'ouvrir"}</Btn>
        </div>
      </div>
    </section>
  );
}

/** La liste des duos, caviardée : elle refuse de se laisser lire. */
function Secret() {
  const noel = useMood() === "noel";
  const [poked, setPoked] = useState<number | null>(null);
  const [tries, setTries] = useState(0);
  const [list, seen] = useSeen<HTMLUListElement>(0.4);
  return (
    <section className="relative bg-santa-ink text-santa-cream">
      <div aria-hidden className="pinked absolute inset-x-0 -top-[13px] bg-santa-ink" />
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:px-10 lg:grid-cols-2 lg:py-28">
        <div>
          <Rising lines={["Même toi, tu ne sauras pas"]} className="font-display text-[clamp(2.8rem,8vw,5.6rem)] leading-[0.92]" />
          <p className="mt-6 max-w-[42ch] text-[19px] leading-relaxed">Tu organises, tu joues, et tu gardes la surprise. L&apos;app ne montre les duos à personne, et les e-mails ne donnent jamais un prénom.</p>
        </div>
        <div>
          <ul ref={list} data-seen={seen || undefined} className="space-y-1">
            {NAMES.slice(0, 5).map((n, i) => (
              <li key={n} className="secret-row" style={{ "--i": i } as CSSProperties}>
                <button type="button" onClick={() => { setPoked(i); setTries((t) => t + 1); }} className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 rounded-[16px] py-2 text-left font-display text-[clamp(1.5rem,5vw,2.4rem)] outline-none focus-visible:ring-2 focus-visible:ring-santa-gold">
                  <span className="secret-name truncate">{n}</span>
                  <span className="font-sans text-[16px] text-santa-pink">offre à</span>
                  <span key={poked === i ? tries : "still"} className={poked === i ? "nope" : undefined}><span className="censor block h-[1.15em] rounded-[8px] bg-santa-red" style={{ width: `${[86, 62, 94, 70, 80][i]}%` }}><span className="sr-only">un prénom caché</span></span></span>
                </button>
              </li>
            ))}
          </ul>
          <p aria-live="polite" className="mt-5 min-h-[1.6em] text-[17px] text-santa-pink">{tries === 0 ? "Vas-y, essaie de lire." : tries < 4 ? "Raté." : `Tu es du genre à secouer les paquets ${noel ? "sous le sapin" : "en cachette"}.`}</p>
        </div>
      </div>
    </section>
  );
}

const EXAMPLE = "un arbre à chat, une tomme de fromage, un masque FPV et un polar à 10 €";

function WishesDemo() {
  const { santa } = WORDS[useMood()];
  const [text, setText] = useState("");
  const [card, seen] = useSeen<HTMLDivElement>(0.35);
  const mine = useRef(false);
  // L'exemple s'écrit tout seul, et s'efface devant la personne dès qu'elle touche au champ.
  useEffect(() => {
    if (!seen || mine.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = window.setTimeout(() => setText(EXAMPLE), 0);
      return () => window.clearTimeout(t);
    }
    let n = 0;
    const t = window.setInterval(() => {
      if (mine.current || n >= EXAMPLE.length) return window.clearInterval(t);
      n += 1;
      setText(EXAMPLE.slice(0, n));
    }, 42);
    return () => window.clearInterval(t);
  }, [seen]);
  return (
    <section className="relative bg-santa-butter">
      <div aria-hidden className="pinked absolute inset-x-0 -top-[13px] bg-santa-butter" />
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 md:px-10 lg:grid-cols-2 lg:py-28">
        <div className="lg:order-2">
          <Rising lines={["Fini, les bougies par défaut"]} className="font-display text-[clamp(2.8rem,8vw,5.6rem)] leading-[0.92]" />
          <p className="mt-6 max-w-[42ch] text-[19px] leading-relaxed">Chacun écrit ses envies comme elles viennent. L&apos;app les trie, et ton {santa} réserve son idée sans que tu le saches.</p>
          <div className="drift mt-8 hidden lg:block"><Toy name="botte" width={170} hang /></div>
        </div>
        <div ref={card} className="rounded-[32px] bg-white p-5 sm:p-7">
          <label htmlFor="demo-envies" className="mb-2 block text-[17px] font-bold">Toi, tu voudrais quoi ?</label>
          <TextArea id="demo-envies" value={text} placeholder="Un pull, un polar, une plante increvable" onFocus={() => { mine.current = true; }} onChange={(e) => setText(e.target.value)} />
          <div className="min-h-[190px] pt-4 sm:min-h-[120px]"><ParsedWishes wishes={useSettledWishes(text)} /></div>
        </div>
      </div>
      <div aria-hidden className="pinked absolute inset-x-0 -bottom-px z-10 bg-santa-cream" />
    </section>
  );
}

const NEW_GROUP = "/evenements/nouveau";
const signInTo = (authed: boolean, to: string) => (authed ? to : `/connexion?callbackUrl=${encodeURIComponent(to)}`);

function Final({ authed }: { authed: boolean }) {
  return (
    <footer className="relative overflow-hidden bg-santa-red text-santa-cream">
      <div className="mx-auto max-w-6xl px-5 pb-10 pt-20 text-center md:px-10 md:pt-28">
        {useMood() === "noel" ? <Countdown authed={authed} /> : <Parties authed={authed} />}
        <div aria-hidden className="mt-14 flex items-end justify-center gap-3 md:gap-14">
          <Toy name="pain-epices" width={78} /><Toy name="sapin" width={140} delay={1} /><Toy name="bonhomme-neige" width={92} delay={2} />
        </div>
        <AmazonNote className="mx-auto mt-12 max-w-[56ch] text-[16px]" />
        <Link href="/confidentialite" className="mt-4 inline-flex min-h-11 items-center underline underline-offset-4">Conditions et confidentialité</Link>
      </div>
    </footer>
  );
}

/** Hors Noël, pas de compte à rebours : chacun part de ce qu'il fête. */
function Parties({ authed }: { authed: boolean }) {
  return (
    <>
      <Rising lines={["Et vous,", "on fête quoi ?"]} className="font-display text-[clamp(3.2rem,13vw,9rem)] leading-[0.88]" />
      <div className="mx-auto mt-10 flex max-w-3xl flex-wrap justify-center gap-3">
        {OCCASIONS.filter((o) => o !== "NOEL").map((o) => <Link key={o} href={signInTo(authed, `${NEW_GROUP}?occasion=${o}`)} className={btnClass({ variant: "cream" })}>{OCCASION[o].label}</Link>)}
      </div>
    </>
  );
}

function Countdown({ authed }: { authed: boolean }) {
  // Calculé dans le navigateur : la page est générée à l'avance, la date du serveur serait fausse.
  const [nights, setNights] = useState<number | null>(null);
  useEffect(() => {
    const now = new Date();
    const y = now.getFullYear() + (now.getMonth() === 11 && now.getDate() > 25 ? 1 : 0);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNights(daysUntil(new Date(y, 11, 25)));
  }, []);
  // Le compte à rebours descend jusqu'au bon chiffre quand il arrive à l'écran.
  const [count, seen] = useSeen<HTMLParagraphElement>(0.5);
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    if (!seen || !nights || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t = 0;
    const down = (n: number) => { setExtra(n); if (n > 0) t = window.setTimeout(() => down(n - 1), 45 + (12 - n) ** 2 * 1.9); };
    t = window.setTimeout(() => down(12), 0);
    return () => window.clearTimeout(t);
  }, [seen, nights]);
  const shown = (nights ?? 0) + extra;
  return (
    <>
      <p ref={count} className="font-display text-[clamp(3.4rem,14vw,10rem)] leading-[0.86]">{nights === 0 ? <>C&apos;est<br />Noël !</> : nights ? <><span className="sr-only">Plus que {nights} dodo{nights > 1 ? "s" : ""}</span><span aria-hidden>Plus que<br /><span key={shown} className="pop inline-block tabular-nums">{shown}</span> dodo{shown > 1 ? "s" : ""}</span></> : <>Noël<br />approche</>}</p>
      <Link href={signInTo(authed, NEW_GROUP)} className={btnClass({ variant: "cream" }, "mt-10")}>Créer mon groupe</Link>
    </>
  );
}
