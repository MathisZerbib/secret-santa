import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";
import ClickSpark, { type ClickSparkHandle } from "@/components/bits/ClickSpark";
import { Gift3D } from "@/components/pwa/Gift3D";
import { PaperPicker } from "@/components/pwa/PaperPicker";
import { Btn, Input, TextArea, btnClass } from "@/components/pwa/ui";
import { Velvet } from "@/components/pwa/Velvet";
import { ParsedWishes } from "@/components/pwa/Wishes";
import { daysUntil } from "@/lib/secret-santa/format";
import { parseWishes } from "@/lib/secret-santa/wishes";
import { PAPERS, paperById } from "@/lib/secret-santa/papers";

const FAQ: Array<[string, string]> = [
  ["C'est vraiment gratuit ?", "Oui. Pas de version payante, pas de pub, pas de carte bancaire."],
  ["Et si quelqu'un n'a pas de compte ?", "Tu ajoutes son prénom, l'app te donne son lien personnel. Le compte se crée au premier passage, avec Google ou un lien par e-mail."],
  ["L'organisateur peut-il tricher ?", "Non. L'app montre à chacun son propre paquet et rien d'autre, même à la personne qui a créé le groupe."],
  ["On peut éviter que les couples se tirent ?", "Oui. Tu sépares deux personnes en deux clics. Si tes règles rendent le tirage impossible, l'app te dit lesquelles."],
  ["On ne se voit pas à Noël, ça marche ?", "Oui. Coche « Échange à distance » et envoyez-vous les paquets par la poste."],
];

const NAMES = ["Léa", "Hugo", "Mamie Jo", "Inès", "Marc", "Camille"];

export default function Landing() {
  const { status } = useSession();
  const authed = status === "authenticated";
  return (
    <div className="overflow-x-clip bg-santa-pink text-santa-ink">
      <Head>
        <title>Secret Santa : le tirage au sort de Noël, gratuit et vraiment secret</title>
        <meta name="description" content="Crée ton Secret Santa gratuitement : un lien à partager, un tirage au sort secret qui respecte les couples, et des listes d'envies pour ne plus offrir de bougie." />
        <meta property="og:title" content="Secret Santa : qui offre à qui ? Mystère." />
        <meta property="og:description" content="Un lien à partager, un tirage vraiment secret, des listes d'envies. Gratuit et sans pub." />
        <meta property="og:image" content="https://secret-santa-wishlist.vercel.app/og.png" />
        <meta name="twitter:card" content="summary_large_image" />
      </Head>
      <Hero authed={authed} />
      <Reveal />
      <Secret />
      <WishesDemo />
      <section className="bg-santa-cream px-5 pb-24 pt-20 md:px-10 md:pb-32 md:pt-28">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1.3fr]">
          <h2 className="font-display text-[clamp(2.6rem,7vw,5rem)] leading-[0.95]">Avant de te lancer</h2>
          <div>
            {FAQ.map(([q, a]) => (
              <details key={q} className="group border-b-2 border-dashed border-santa-ink/20 py-1">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 text-[19px] font-bold [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="text-[30px] font-normal leading-none text-santa-red transition-transform group-open:rotate-45">+</span></summary>
                <p className="max-w-[56ch] pb-5 text-[18px] leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <Final authed={authed} />
    </div>
  );
}

function Hero({ authed }: { authed: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [paperId, setPaperId] = useState("berlingot");
  const paper = paperById(paperId) ?? PAPERS[0];
  const light = paper.ink === "#3d0511";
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
          <h1 className="font-display text-[clamp(3.5rem,15.5vw,7.3rem)] leading-[0.84] tracking-[-0.02em]">Qui offre<br />à qui ?<br />Mystère.</h1>
          <p className="mt-6 max-w-[38ch] text-[19px] leading-snug">Donne un nom à ton groupe, envoie le lien, lance le tirage. Chacun ouvre son paquet, personne ne voit celui des autres.</p>
          <form onSubmit={(e) => { e.preventDefault(); start(); }} className="mt-7 max-w-lg rounded-[30px] bg-white p-3 text-santa-ink">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input aria-label="Nom de ton groupe" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Noël chez Mamie" className="flex-1 border-transparent bg-santa-blush" />
              <Btn type="submit">Créer mon groupe</Btn>
            </div>
            <PaperPicker value={paperId} onChange={setPaperId} className="justify-between px-2 pb-1.5 pt-4 sm:justify-start sm:gap-4" />
          </form>
        </div>
        <div className="relative mt-4 flex justify-center lg:mt-0">
          <Gift3D paper={paper} size={210} turnable className="lg:hidden" />
          <Gift3D paper={paper} size={350} turnable className="hidden lg:block" />
          <p aria-hidden className={`absolute bottom-[24%] left-1/2 max-w-[74%] -translate-x-1/2 rotate-[-5deg] truncate rounded-[14px] px-5 py-3 font-display text-[22px] shadow-[0_10px_24px_-10px_rgba(61,5,17,.6)] lg:text-[28px] ${light ? "bg-santa-ink text-santa-cream" : "bg-santa-cream text-santa-ink"}`}>{name.trim() || "Noël chez Mamie"}</p>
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
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const paper = paperById("sapins") ?? PAPERS[4];
  const name = NAMES[turn % NAMES.length];
  const tap = () => {
    if (state === "shaking") return;
    if (state === "open") { setState("closed"); setTurn((t) => t + 1); return; }
    setState("shaking");
    timer.current = window.setTimeout(() => { setState("open"); spark.current?.spark(); }, 900);
  };
  return (
    <section className="relative bg-santa-green text-santa-cream">
      <div aria-hidden className="pinked absolute inset-x-0 -top-[13px] bg-santa-green" />
      <div className="mx-auto grid max-w-6xl items-center gap-4 px-5 py-20 md:px-10 lg:grid-cols-2 lg:py-28">
        <div className="flex justify-center">
          <ClickSpark ref={spark} sparkColor={["#f5b83d", "#ffc4cf", "#fff7ea"]} sparkCount={16} sparkRadius={110} sparkSize={15} shape="star" duration={800} className="!h-auto !w-auto">
            <button type="button" onClick={tap} aria-label={state === "open" ? "Refermer le paquet d'essai" : "Ouvrir le paquet d'essai"} className="rounded-[40px] outline-none focus-visible:ring-4 focus-visible:ring-santa-gold">
              <Gift3D paper={paper} size={220} shake={state === "shaking"} open={state === "open"}>
                <span className="block text-center font-display leading-[0.9] text-santa-cream" style={{ fontSize: name.length > 6 ? 58 : 82 }}>{name}</span>
              </Gift3D>
            </button>
          </ClickSpark>
        </div>
        <div>
          <h2 className="font-display text-[clamp(2.8rem,8vw,5.6rem)] leading-[0.92]">Le tirage se déballe</h2>
          <p className="mt-6 max-w-[42ch] text-[19px] leading-relaxed">Pas de petits papiers dans un bonnet, pas de tableur qui fuite. Le jour J, chacun reçoit un paquet à son nom et l&apos;ouvre sur son téléphone.</p>
          <Btn variant="cream" className="mt-7" onClick={tap}>{state === "open" ? "Refermer" : "Essayer d'ouvrir"}</Btn>
        </div>
      </div>
    </section>
  );
}

/** La liste des duos, caviardée : elle refuse de se laisser lire. */
function Secret() {
  const [poked, setPoked] = useState<number | null>(null);
  const [tries, setTries] = useState(0);
  return (
    <section className="relative bg-santa-ink text-santa-cream">
      <div aria-hidden className="pinked absolute inset-x-0 -top-[13px] bg-santa-ink" />
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:px-10 lg:grid-cols-2 lg:py-28">
        <div>
          <h2 className="font-display text-[clamp(2.8rem,8vw,5.6rem)] leading-[0.92]">Même toi, tu ne sauras pas</h2>
          <p className="mt-6 max-w-[42ch] text-[19px] leading-relaxed">Tu organises, tu joues, et tu gardes la surprise. L&apos;app ne montre les duos à personne, et les e-mails ne donnent jamais un prénom.</p>
        </div>
        <div>
          <ul className="space-y-1">
            {NAMES.slice(0, 5).map((n, i) => (
              <li key={n}>
                <button type="button" onClick={() => { setPoked(i); setTries((t) => t + 1); }} className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 rounded-[16px] py-2 text-left font-display text-[clamp(1.5rem,5vw,2.4rem)] outline-none focus-visible:ring-2 focus-visible:ring-santa-gold">
                  <span className="truncate">{n}</span>
                  <span className="font-sans text-[16px] text-santa-pink">offre à</span>
                  <span key={poked === i ? tries : "still"} className={`block h-[1.15em] rounded-[8px] bg-santa-red ${poked === i ? "nope" : ""}`} style={{ width: `${[86, 62, 94, 70, 80][i]}%` }}><span className="sr-only">un prénom caché</span></span>
                </button>
              </li>
            ))}
          </ul>
          <p aria-live="polite" className="mt-5 min-h-[1.6em] text-[17px] text-santa-pink">{tries === 0 ? "Vas-y, essaie de lire." : tries < 4 ? "Raté." : "Tu es du genre à secouer les paquets sous le sapin."}</p>
        </div>
      </div>
    </section>
  );
}

function WishesDemo() {
  const [text, setText] = useState("un arbre à chat, une tomme de fromage, un masque FPV et un polar à 10 €");
  return (
    <section className="relative bg-santa-butter">
      <div aria-hidden className="pinked absolute inset-x-0 -top-[13px] bg-santa-butter" />
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 md:px-10 lg:grid-cols-2 lg:py-28">
        <div className="lg:order-2">
          <h2 className="font-display text-[clamp(2.8rem,8vw,5.6rem)] leading-[0.92]">Fini, les bougies par défaut</h2>
          <p className="mt-6 max-w-[42ch] text-[19px] leading-relaxed">Chacun écrit ses envies comme elles viennent. L&apos;app les trie, et ton Secret Santa réserve son idée sans que tu le saches.</p>
          <Velvet name="botte" width={170} className="mt-8 hidden lg:block" />
        </div>
        <div className="rounded-[32px] bg-white p-5 sm:p-7">
          <label htmlFor="demo-envies" className="mb-2 block text-[17px] font-bold">Toi, tu voudrais quoi ?</label>
          <TextArea id="demo-envies" value={text} onChange={(e) => setText(e.target.value)} />
          <div className="min-h-[190px] pt-4 sm:min-h-[120px]"><ParsedWishes wishes={parseWishes(text)} /></div>
        </div>
      </div>
      <div aria-hidden className="pinked absolute inset-x-0 -bottom-px z-10 bg-santa-cream" />
    </section>
  );
}

function Final({ authed }: { authed: boolean }) {
  // Calculé dans le navigateur : la page est générée à l'avance, la date du serveur serait fausse.
  const [nights, setNights] = useState<number | null>(null);
  useEffect(() => {
    const now = new Date();
    const y = now.getFullYear() + (now.getMonth() === 11 && now.getDate() > 25 ? 1 : 0);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNights(daysUntil(new Date(y, 11, 25)));
  }, []);
  const to = "/evenements/nouveau";
  return (
    <footer className="relative overflow-hidden bg-santa-red text-santa-cream">
      <div className="mx-auto max-w-6xl px-5 pb-10 pt-20 text-center md:px-10 md:pt-28">
        <p className="font-display text-[clamp(3.4rem,14vw,10rem)] leading-[0.86]">{nights === 0 ? <>C&apos;est<br />Noël !</> : nights ? <>Plus que<br />{nights} dodo{nights > 1 ? "s" : ""}</> : <>Noël<br />approche</>}</p>
        <Link href={authed ? to : `/connexion?callbackUrl=${encodeURIComponent(to)}`} className={btnClass({ variant: "cream" }, "mt-10")}>Créer mon groupe</Link>
        <div aria-hidden className="mt-14 flex items-end justify-center gap-3 md:gap-14">
          <Velvet name="pain-epices" width={78} /><Velvet name="sapin" width={140} /><Velvet name="bonhomme-neige" width={92} />
        </div>
        <Link href="/confidentialite" className="mt-10 inline-flex min-h-11 items-center underline underline-offset-4">Conditions et confidentialité</Link>
      </div>
    </footer>
  );
}
