import AnimatedList, { type AnimatedListEntry } from "@/components/bits/AnimatedList";
import ClickSpark from "@/components/bits/ClickSpark";
import FlipCard from "@/components/bits/FlipCard";
import { TagPaper, TagString, WaxSeal } from "@/components/pwa/GiftTag";
import { Velvet } from "@/components/pwa/Velvet";
import { motion, useReducedMotion } from "framer-motion";
import { Link2, Lock, Sparkle, Users } from "lucide-react";
import { useSession } from "next-auth/react";
import dynamic from "next/dynamic";
import Head from "next/head";
import Link from "next/link";
import { useState } from "react";

// GSAP + SplitText : chargés seulement côté client.
const Shuffle = dynamic(() => import("@/components/bits/Shuffle"), { ssr: false });
const Folder = dynamic(() => import("@/components/bits/Folder"), { ssr: false });

const START = "/connexion?callbackUrl=%2Fevenements%2Fnouveau";
const DEMO_NAMES = ["Léa", "Hugo", "Mamie Jo", "Camille", "Marc", "Inès"];
const EASE = [0.16, 1, 0.3, 1] as const;

/* Étiquette de démonstration : on la retourne, un prénom se mélange. */
function DemoTag() {
  const reduce = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const [round, setRound] = useState(0);
  const name = DEMO_NAMES[round % DEMO_NAMES.length];

  return (
    <div className="relative flex flex-col items-center">
      <span aria-hidden className="h-3 w-3 rounded-full bg-[#d9a441] shadow-[0_2px_4px_rgba(60,0,8,0.5),inset_0_1px_1px_rgba(255,255,255,0.6)]" />
      <TagString height={90} className="-mb-[30px] -mt-1.5" />
      <motion.div
        style={{ transformOrigin: "50% -90px" }}
        initial={reduce ? false : { rotate: -9, y: -40, opacity: 0 }}
        animate={{ rotate: 0, y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 60, damping: 7, mass: 1.1, delay: 0.25 }}
      >
        <ClickSpark sparkColor={["#d9a441", "#ffe3a1", "#f7c5cf"]} sparkCount={12} sparkRadius={46} sparkSize={12} shape="star" duration={620}>
          <FlipCard
            width={250}
            height={330}
            radius={0}
            background="transparent"
            shadow={false}
            glareOpacity={0.12}
            ariaLabel="Retourner l'étiquette de démonstration"
            flipped={flipped}
            onFlipChange={(f) => {
              setFlipped(f);
              if (!f) setRound((r) => r + 1);
            }}
            front={
              <TagPaper tone="pink">
                <p className="font-display text-[34px] leading-[0.95] text-santa-dark">
                  À ouvrir
                  <br />
                  le 25
                </p>
                <div className="mt-5">
                  <WaxSeal size={70} label="SS" />
                </div>
                <p className="mt-5 text-[13px] font-semibold text-santa-dark/70">Retourne-moi</p>
              </TagPaper>
            }
            back={
              <TagPaper tone="cream">
                <p className="text-[14px] font-semibold text-santa-dark/70">Cette année, tu offres à</p>
                <div className="mt-2 min-h-[64px] font-display text-[46px] leading-none text-santa-red">
                  {flipped ? (
                    <Shuffle
                      key={round}
                      text={name}
                      tag="span"
                      shuffleTimes={3}
                      duration={0.45}
                      stagger={0.05}
                      animationMode="evenodd"
                      triggerOnHover={false}
                      triggerOnce
                      threshold={0}
                      rootMargin="0px"
                      scrambleCharset="abcdefghijklmnopqrstuvwxyzéè"
                    />
                  ) : (
                    <span className="opacity-0">{name}</span>
                  )}
                </div>
                <p className="mt-5 max-w-[15ch] text-[13px] leading-snug text-santa-dark/60">Exemple. Ton vrai tirage reste dans l&apos;app.</p>
              </TagPaper>
            }
          />
        </ClickSpark>
      </motion.div>
    </div>
  );
}

/* Données de démonstration (synthétiques, signalées comme exemple). */
const PARTICIPANTS: AnimatedListEntry[] = [
  { id: 1, title: "Camille", description: "Organisatrice, participe aussi", meta: "a rejoint" },
  { id: 2, title: "Hugo", description: "Même foyer que Camille", meta: "a rejoint" },
  { id: 3, title: "Mamie Jo", description: "Ajoutée à la main, lien perso envoyé", meta: "invitée" },
  { id: 4, title: "Léa", description: "Ne tire pas Hugo, comme l'an dernier", meta: "a rejoint" },
  { id: 5, title: "Marc", description: "Liste d'envies remplie", meta: "a rejoint" },
  { id: 6, title: "Inès", description: "Relancée hier", meta: "invitée" },
];

const WISHES = [
  { title: "Gants en cuir, taille 7", description: "Doublés, couleur cognac de préférence." },
  { title: "Le dernier Joël Dicker", description: "En poche, je lis dans le métro." },
  { title: "Atelier céramique", description: "Une séance à deux, un samedi." },
  { title: "Bougie figue noire", description: "La grande, pas le format voyage." },
];

const STEPS = [
  { n: "1", t: "Crée le groupe", d: "Un nom, une date d'échange, un budget. Deux minutes." },
  { n: "2", t: "Invite tout le monde", d: "Un lien, un QR code ou WhatsApp. Chacun rejoint en un clic." },
  { n: "3", t: "Lance le tirage", d: "Couples et exclusions respectés. Chacun découvre son nom, seul." },
];

const FAQ = [
  ["C'est vraiment gratuit ?", "Oui, sans abonnement ni publicité. L'app pourra suggérer des idées cadeaux de partenaires, jamais revendre tes données."],
  ["Tout le monde doit créer un compte ?", "Chaque participant se connecte avec Google ou un lien reçu par e-mail. C'est ce qui garantit que lui seul voit son tirage."],
  ["À partir de combien de personnes ?", "Dès 3 participants. Le tirage forme une chaîne où chacun offre et reçoit exactement un cadeau."],
  ["Faut-il installer quelque chose ?", "Non. Sur ton téléphone, ajoute la page à ton écran d'accueil et elle s'ouvre comme une app."],
];

const ctaClass =
  "inline-flex min-h-[58px] items-center justify-center whitespace-nowrap rounded-full bg-[#fbeee6] px-5 text-[14px] font-bold text-santa-red shadow-[0_18px_30px_-14px_rgba(40,0,6,0.8)] transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:px-8 sm:text-[16px]";
const h2Class = "font-display text-[clamp(2.8rem,6vw,5.2rem)] leading-[0.92] tracking-[-0.03em] [text-wrap:balance]";

export default function Landing() {
  const { status } = useSession();
  const authed = status === "authenticated";
  const startHref = authed ? "/evenements/nouveau" : START;

  return (
    <div className="landing">
      <Head>
        <title>Secret Santa : organise ton échange de cadeaux de Noël</title>
        <meta
          name="description"
          content="Crée ton Secret Santa gratuitement : invitations par lien, tirage au sort secret qui respecte couples et exclusions, listes d'envies et réservation discrète."
        />
        <meta property="og:title" content="Secret Santa : tire au sort, garde le secret" />
        <meta property="og:description" content="Invitations, tirage secret et listes d'envies. Gratuit et sans pub." />
        <meta property="og:image" content="/og.png" />
        <meta name="twitter:card" content="summary_large_image" />
      </Head>

      {/* HÉROS */}
      <header className="velvet grain relative overflow-hidden text-[#fde3e8]">
        <nav className="relative z-20 mx-auto flex max-w-[1240px] items-center justify-between px-5 pt-[calc(1rem+env(safe-area-inset-top))] md:px-10">
          <Link href="/" className="font-display shrink-0 whitespace-nowrap text-[24px] leading-none text-white sm:text-[26px]">
            Secret Santa
          </Link>
          <div className="flex items-center gap-1 text-[15px] font-semibold">
            <a href="#etapes" className="hidden rounded-full px-4 py-2 text-[#fde3e8]/80 transition hover:text-white md:block">
              Comment ça marche
            </a>
            <a href="#questions" className="hidden rounded-full px-4 py-2 text-[#fde3e8]/80 transition hover:text-white md:block">
              Questions
            </a>
            <Link href={authed ? "/accueil" : "/connexion"} className="shrink-0 whitespace-nowrap rounded-full border border-[#fde3e8]/40 px-3 py-2.5 text-[13px] text-white transition hover:bg-white/10 sm:px-5 sm:text-[15px]">
              {authed ? "Ouvrir l'app" : "Se connecter"}
            </Link>
          </div>
        </nav>

        <div className="relative z-10 mx-auto grid max-w-[1240px] items-start gap-6 px-5 pb-24 pt-10 xl:grid-cols-[1.25fr_0.75fr] xl:px-10 xl:pb-32 xl:pt-6">
          <div className="xl:pt-20">
            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, ease: EASE }}
              className="font-display text-[clamp(3rem,9.5vw,8.4rem)] leading-[0.86] tracking-[-0.035em] text-white"
            >
              Tire au sort,
              <br />
              garde le secret.
            </motion.h1>
            <p className="mt-8 max-w-[34rem] text-[18px] leading-[1.6] text-[#fde3e8]/90">
              Réunis ta famille, tes amis ou ton équipe avec un simple lien. Le tirage respecte les couples et les exclusions ; personne, pas même toi qui organises, ne voit qui offre à qui.
            </p>
            <div className="mt-9 flex flex-col gap-4 sm:flex-row sm:items-center">
              <Link href={startHref} className={ctaClass}>
                <span className="sm:hidden">Créer mon Secret Santa</span>
                <span className="hidden sm:inline">Organiser mon Secret Santa</span>
              </Link>
              <p className="text-[14px] text-[#fde3e8]/75">Gratuit, sans pub, dès 3 personnes.</p>
            </div>
          </div>

          <div className="relative mt-2 flex justify-center xl:mt-6 xl:justify-end xl:pr-10">
            <DemoTag />
            <Velvet name="cadeau" width={200} priority className="absolute -bottom-20 -left-6 z-10 hidden -rotate-6 xl:block" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6, type: "spring", damping: 14 }} />
            <Velvet name="boule" width={96} priority className="absolute -right-4 top-[46%] hidden rotate-6 xl:block" animate={{ rotate: [4, -4, 4] }} transition={{ repeat: Infinity, duration: 5, ease: "easeInOut" }} />
          </div>
        </div>
      </header>

      {/* ÉTAPES */}
      <section id="etapes" className="relative scroll-mt-4 overflow-hidden bg-[#f7c5cf] text-santa-dark">
        <div className="mx-auto max-w-[1240px] px-5 pb-24 pt-20 md:px-10 md:pb-32 md:pt-28">
          <h2 className={`${h2Class} max-w-[14ch]`}>Prêt en trois étapes</h2>
          <div className="relative mt-14 md:mt-20">
            <svg aria-hidden className="absolute left-0 right-0 top-0 hidden h-10 w-full md:block" preserveAspectRatio="none" viewBox="0 0 1000 40">
              <path d="M0 6 C 250 34, 750 34, 1000 6" stroke="#b8862f" strokeWidth="2.5" fill="none" vectorEffect="non-scaling-stroke" />
            </svg>
            <ol className="grid gap-14 lg:grid-cols-3 lg:gap-8">
              {STEPS.map((s, i) => (
                <li key={s.n} className="relative flex flex-col items-center pb-24 md:pt-4" style={{ transform: `rotate(${[-2.5, 1.5, -1][i]}deg)` }}>
                  <span aria-hidden className="h-8 w-[2.5px] bg-[#b8862f]" />
                  <div className="relative z-10 -mt-3 h-[250px] w-full max-w-[290px] md:h-[290px]">
                    <TagPaper tone={(["cream", "red", "green"] as const)[i]}>
                      <span className="font-display text-[72px] leading-none">{s.n}</span>
                      <h3 className="font-display mt-3 text-[30px] leading-none">{s.t}</h3>
                      <p className="mt-3 text-[15px] leading-snug opacity-85">{s.d}</p>
                    </TagPaper>
                  </div>
                  <Velvet name={(["sapin", "enveloppe", "clochettes"] as const)[i]} width={[172, 176, 184][i]} className={`absolute bottom-0 z-20 ${["-right-8 -rotate-6", "-left-8 rotate-6", "-right-7 -rotate-6"][i]}`} />
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* SECRET */}
      <section className="velvet-green grain relative overflow-hidden text-[#e4f5e9]">
        <div className="relative mx-auto grid max-w-[1240px] grid-cols-1 items-center gap-14 px-5 py-24 lg:grid-cols-[1fr_minmax(0,460px)] lg:px-10 lg:py-32">
          <div className="min-w-0">
            <Velvet name="moufle" width={110} className="mb-6 -rotate-12" />
            <h2 className={`${h2Class} max-w-[13ch] text-white`}>L&apos;organisateur joue aussi, sans rien voir.</h2>
            <p className="mt-7 max-w-[32rem] text-[18px] leading-[1.6] text-[#e4f5e9]/90">
              Tu gères les invitations, les relances et les règles. Le résultat du tirage, lui, n&apos;apparaît que sur le téléphone de chaque participant.
            </p>
            <ul className="mt-9 space-y-4 text-[16px]">
              {(
                [
                  [Users, "Les membres d'un même foyer ne se tirent jamais entre eux."],
                  [Lock, "Une exclusion vaut dans les deux sens, et l'an dernier est évité."],
                  [Link2, "Un oncle sans compte ? Il reçoit son lien personnel."],
                ] as const
              ).map(([Icon, t]) => (
                <li key={t} className="flex items-start gap-3">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#d9a441]" strokeWidth={2} />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative min-w-0">
            <Velvet name="tasse" width={150} className="absolute -right-6 -top-24 z-10 rotate-6 md:-right-14" />
            <p className="mb-3 text-[13px] text-[#e4f5e9]/70">Exemple de groupe, vu par l&apos;organisatrice</p>
            <AnimatedList
              items={PARTICIPANTS}
              theme="dark"
              accentColor="#d9a441"
              width="100%"
              maxHeight={420}
              animateOnce
              selectOnHover={false}
              displayScrollbar={false}
              style={
                {
                  "--al-frame": "rgba(6, 40, 20, 0.45)",
                  "--al-frame-edge": "rgba(217, 164, 65, 0.25)",
                  "--al-tile": "linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.05) 100%)",
                  "--al-tile-edge": "rgba(255, 255, 255, 0.10)",
                  "--al-tile-shadow": "0 6px 14px -8px rgba(0, 20, 8, 0.7)",
                } as React.CSSProperties
              }
              renderItem={(item) => {
                const p = item as AnimatedListEntry;
                return (
                  <div className="flex w-full items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f7c5cf] font-display text-[18px] text-santa-dark">
                      {String(p.title).charAt(0)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-bold text-white">{p.title}</span>
                      <span className="block truncate text-[13px] text-[#e4f5e9]/70">{p.description}</span>
                    </span>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${p.meta === "invitée" ? "bg-white/10 text-[#e4f5e9]/80" : "bg-[#d9a441]/20 text-[#ffe3a1]"}`}>
                      {p.meta}
                    </span>
                  </div>
                );
              }}
            />
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-[#d9a441]/40 bg-black/15 px-4 py-3 text-[14px]">
              <Lock className="h-4 w-4 shrink-0 text-[#d9a441]" />
              Tirage fait le 12 décembre. Tu ne vois que le tien.
            </div>
          </div>
        </div>
      </section>

      {/* ENVIES */}
      <section className="relative isolate overflow-hidden bg-[#4a0710] text-[#fde3e8]">
        <div aria-hidden className="pointer-events-none absolute -left-36 top-1/4 h-[28rem] w-[28rem] rounded-full bg-[#1d6b3c]/25 blur-[100px]" />
        <div aria-hidden className="pointer-events-none absolute -right-36 bottom-0 h-[34rem] w-[34rem] rounded-full bg-[#c4162a]/30 blur-[110px]" />
        <div className="mx-auto grid max-w-[1240px] grid-cols-1 items-center gap-12 px-5 py-24 lg:grid-cols-[minmax(0,1fr)_1fr] lg:px-10 lg:py-32">
          <div className="relative order-2 flex min-h-[540px] min-w-0 items-center justify-center overflow-hidden md:order-1 md:min-h-[560px]">
            <div aria-hidden className="absolute inset-x-[8%] top-[15%] h-[68%] rounded-[48%] border border-white/10 bg-white/[0.035] shadow-[inset_0_1px_40px_rgba(255,255,255,0.06)] backdrop-blur-2xl" />
            <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-1 py-4">
              <Folder items={WISHES} label="Envies de Léa" color="#c4162a" paperColor="#fbeee6" size={0.9} layout="spread" theme="dark" variant="glass" frost={0.72} />
              <Velvet name="botte" className="w-[110px] rotate-[-12deg] md:w-[135px]" />
            </div>
          </div>
          <div className="relative order-1 md:order-2">
            <div className="glass relative overflow-hidden rounded-[2rem] p-6 sm:p-8 md:p-10">
              <div className="mb-2 flex h-[148px] items-center justify-end md:h-[180px]">
                <Velvet name="poinsettia" className="w-[128px] md:w-[160px]" />
              </div>
              <h2 className={`${h2Class} max-w-[12ch] text-white`}>Votre liste de souhaits enfin respectée</h2>
              <p className="mt-7 max-w-[30rem] text-[18px] leading-[1.6] text-[#fde3e8]/85">
                Chaque participant y glisse ses idées, avec un lien et un prix s&apos;il veut. Quand tu réserves l&apos;une d&apos;elles, la personne n&apos;en sait rien jusqu&apos;au jour J.
              </p>
              <p className="mt-6 flex items-center gap-2 text-[14px] text-[#fde3e8]/65">
                <Sparkle className="h-4 w-4 text-[#d9a441]" /> Ouvre la pochette pour voir un exemple.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* QUESTIONS */}
      <section id="questions" className="scroll-mt-4 bg-[#f7c5cf] text-santa-dark">
        <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-10 px-5 py-24 lg:grid-cols-[0.8fr_1.2fr] lg:px-10 lg:py-32">
          <div>
            <h2 className={h2Class}>Questions</h2>
            <Velvet name="bonhomme-neige" width={150} className="mt-10 hidden -rotate-3 md:block" />
          </div>
          <div className="border-t-2 border-santa-dark/80">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group border-b border-santa-dark/25 py-6 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-baseline justify-between gap-6 font-display text-[26px] leading-tight focus-visible:underline focus-visible:outline-none">
                  {q}
                  <span aria-hidden className="shrink-0 font-sans text-[26px] font-light transition-transform duration-300 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-[60ch] text-[17px] leading-[1.6] text-santa-dark/80">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* FIN */}
      <section className="velvet grain relative overflow-hidden text-[#fde3e8]">
        <div className="relative mx-auto max-w-[1240px] px-5 pb-16 pt-24 md:px-10 md:pt-32">
          <Velvet name="couronne" className="absolute bottom-24 right-4 w-[110px] md:bottom-28 md:right-10 md:w-[220px]" />
          <Velvet name="sucre-orge" width={80} className="absolute bottom-24 right-[250px] hidden rotate-12 md:block" />
          <p className="relative font-display text-[clamp(4rem,14vw,12rem)] leading-[0.82] tracking-[-0.04em] text-white">
            Rendez-vous
            <br />
            le 25.
          </p>
          <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
            <Link href={startHref} className={ctaClass}>
              Organiser mon Secret Santa
            </Link>
            <Link href="/connexion" className="text-[15px] font-semibold text-[#fde3e8]/85 underline decoration-[#fde3e8]/40 underline-offset-4 hover:text-white">
              J&apos;ai déjà un groupe
            </Link>
          </div>
          <footer className="mt-24 flex flex-col justify-between gap-2 border-t border-[#fde3e8]/20 pt-6 text-[13px] text-[#fde3e8]/60 md:flex-row">
            <span>Secret Santa, Noël {new Date().getFullYear()}</span>
            <span>Gratuit, sans revente de données.</span>
          </footer>
        </div>
      </section>
    </div>
  );
}
