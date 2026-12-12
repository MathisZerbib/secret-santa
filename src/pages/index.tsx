import Head from "next/head";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { motion } from "framer-motion";
import { ArrowRight, Check, Lock, Shuffle, Gift, Bell, Smartphone, Heart } from "lucide-react";
import { Bauble, GiftBox, Ribbon, Sparkles, CATEGORY_ART } from "@/components/pwa/Illustrations";

const YEAR = new Date().getMonth() >= 1 ? new Date().getFullYear() : new Date().getFullYear() - 1;
const START = "/connexion?callbackUrl=%2Fevenements%2Fnouveau";

const STEPS = [
  { n: "01", t: "Crée ton événement", d: "Un nom, une date, un budget. Famille, amis ou collègues : deux minutes suffisent." },
  { n: "02", t: "Invite ta tribu", d: "Partage un lien, un QR code ou envoie les invitations par e-mail. Chacun rejoint en un clic." },
  { n: "03", t: "Tire au sort", d: "Le tirage respecte couples et exclusions. Chacun découvre en secret à qui il offre." },
];

const FEATURES = [
  { icon: Lock, t: "Vraiment secret", d: "Même l'organisateur ne voit pas le tirage. Personne ne triche, personne ne spoile." },
  { icon: Shuffle, t: "Exclusions & foyers", d: "Pas de cadeau à son conjoint, ni au même que l'an dernier. Le tirage s'adapte." },
  { icon: Gift, t: "Listes d'envies", d: "Chacun note ses idées. Tu réserves un cadeau sans que l'autre le sache." },
  { icon: Bell, t: "Rappels doux", d: "Un petit mot à ceux qui n'ont pas encore rejoint, en un geste." },
  { icon: Smartphone, t: "S'installe comme une app", d: "Ajoute-la à ton écran d'accueil. Pas de store, pas de téléchargement." },
  { icon: Heart, t: "100 % gratuit", d: "Sans abonnement ni publicité intrusive. Juste la magie de Noël." },
];

const FAQ = [
  ["C'est vraiment gratuit ?", "Oui. L'app est financée par des suggestions de cadeaux partenaires, jamais par tes données."],
  ["Faut-il que tout le monde crée un compte ?", "Chaque participant se connecte (Google ou lien par e-mail) pour voir son tirage en secret et remplir sa liste."],
  ["Et si on est un nombre impair ?", "Aucun souci : le tirage forme une chaîne où chacun offre et reçoit exactement un cadeau, dès 3 participants."],
  ["Mes données sont-elles revendues ?", "Jamais. Elles servent uniquement à organiser tes Secret Santa, et tu peux supprimer ton compte à tout moment."],
];

const rise = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] },
} as const;

function CTA({ children, href = START, light }: { children: React.ReactNode; href?: string; light?: boolean }) {
  return (
    <Link
      href={href}
      className={
        "group inline-flex h-14 items-center justify-center gap-2 rounded-full px-7 text-[15px] font-bold tracking-tight transition active:scale-[0.97] " +
        (light
          ? "bg-santa-cream text-santa-red shadow-[0_14px_30px_-12px_rgba(40,0,6,0.7)] hover:bg-white"
          : "bg-gradient-to-b from-[#d0202f] to-santa-dark text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_12px_26px_-10px_rgba(122,10,20,0.75)]")
      }
    >
      {children}
      <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
    </Link>
  );
}

/** Carte d'événement flottante (aperçu de l'app dans le héros). */
function PreviewCard() {
  return (
    <div className="glass w-[260px] rounded-[26px] p-4 text-white">
      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.18em] text-white/70">
        <span>Famille Martin</span>
        <span>J-13</span>
      </div>
      <p className="font-display mt-2 text-[26px] leading-none">Noël au chalet</p>
      <div className="mt-3 flex -space-x-2">
        {["🦊", "🐻", "🦉", "🐰", "🦌"].map((a) => (
          <span key={a} className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white/60 bg-santa-cream text-base">{a}</span>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between rounded-2xl bg-white/15 px-3 py-2 text-[12px] font-semibold">
        <span>Tu offres à…</span>
        <span className="font-display text-lg italic">Léa</span>
      </div>
    </div>
  );
}

export default function Landing() {
  const { status } = useSession();
  const authed = status === "authenticated";

  return (
    <>
      <Head>
        <title>Secret Santa — Organise ton échange de cadeaux en 2 minutes</title>
        <meta name="description" content="Crée ton Secret Santa gratuit : invitations par lien, tirage au sort secret avec exclusions, listes d'envies et réservation de cadeaux. S'installe comme une app." />
        <meta property="og:title" content="Secret Santa — l'échange de cadeaux, sans le casse-tête" />
        <meta property="og:description" content="Invitations, tirage au sort secret et listes d'envies. Gratuit." />
        <meta property="og:image" content="/og.png" />
        <meta name="twitter:card" content="summary_large_image" />
      </Head>

      {/* ------------------------------------------------------------ HÉROS */}
      <section className="velvet grain relative overflow-hidden text-white">
        <Sparkles count={14} />
        <nav className="relative z-20 mx-auto flex max-w-6xl items-center justify-between px-5 pt-[calc(1.25rem+env(safe-area-inset-top))] md:px-8">
          <Link href="/" className="font-display text-2xl italic">Secret Santa</Link>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <a href="#comment" className="hidden rounded-full px-4 py-2 text-white/80 hover:text-white md:block">Comment ça marche</a>
            <a href="#faq" className="hidden rounded-full px-4 py-2 text-white/80 hover:text-white md:block">FAQ</a>
            <Link href={authed ? "/accueil" : "/connexion"} className="glass rounded-full px-5 py-2.5">
              {authed ? "Ouvrir l'app" : "Se connecter"}
            </Link>
          </div>
        </nav>

        <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-10 px-5 pb-20 pt-10 md:grid-cols-[1.1fr_1fr] md:px-8 md:pb-28 md:pt-16">
          <div>
            <motion.p {...rise} className="text-[11px] font-bold uppercase tracking-[0.24em] text-white/75">
              Noël {YEAR} · Gratuit · Sans pub
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
              className="font-display mt-4 text-[64px] leading-[0.86] tracking-tight sm:text-[84px] lg:text-[104px]"
            >
              L&apos;échange
              <br />
              de cadeaux,
              <br />
              <span className="italic text-santa-pink">sans le casse-tête.</span>
            </motion.h1>
            <div className="-ml-1 mt-2 opacity-90"><Ribbon width={200} /></div>
            <motion.p {...rise} className="mt-4 max-w-md text-[17px] leading-relaxed text-white/85">
              Invite ta famille, tes amis ou tes collègues, lance un tirage au sort 100 % secret et laisse chacun partager sa liste d&apos;envies.
            </motion.p>
            <motion.div {...rise} className="mt-8 flex flex-col gap-3 sm:flex-row">
              <CTA light href={authed ? "/evenements/nouveau" : START}>Organiser mon Secret Santa</CTA>
              <a href="#comment" className="glass inline-flex h-14 items-center justify-center rounded-full px-7 text-[15px] font-bold">
                Comment ça marche
              </a>
            </motion.div>
            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[13px] font-semibold text-white/80">
              {["Prêt en 2 minutes", "Dès 3 participants", "Installable sur mobile"].map((t) => (
                <li key={t} className="flex items-center gap-1.5"><Check className="h-4 w-4 text-santa-pink" />{t}</li>
              ))}
            </ul>
          </div>

          {/* Composition 3D : cadeau géant, boules flottantes, carte en verre */}
          <div className="relative mx-auto h-[380px] w-full max-w-[460px] md:h-[520px]">
            <span aria-hidden className="font-display pointer-events-none absolute -top-6 right-0 select-none text-[150px] leading-none text-white/10 md:text-[210px]">
              {YEAR}
            </span>
            <div className="absolute inset-0 flex items-center justify-center pb-32 md:pb-40">
            <motion.div
              initial={{ scale: 0.5, opacity: 0, rotate: 12 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 90, damping: 12, delay: 0.2 }}
            >
              <motion.div animate={{ y: [0, -14, 0], rotate: [-2, 2, -2] }} transition={{ repeat: Infinity, duration: 5, ease: "easeInOut" }}>
                <GiftBox size={260} tone="green" ribbon="#f4b6c2" />
              </motion.div>
            </motion.div>
            </div>
            <Bauble tone="pink" size={84} className="absolute left-2 top-6" initial={{ y: -60, opacity: 0 }} animate={{ y: [0, 10, 0], opacity: 1 }} transition={{ y: { repeat: Infinity, duration: 3.6, ease: "easeInOut" }, opacity: { duration: 0.6, delay: 0.5 } }} />
            <Bauble tone="gold" size={58} className="absolute right-6 top-24" initial={{ opacity: 0 }} animate={{ y: [0, -8, 0], opacity: 1 }} transition={{ y: { repeat: Infinity, duration: 4.2, ease: "easeInOut" }, opacity: { duration: 0.6, delay: 0.7 } }} />
            <Bauble tone="silver" size={48} className="absolute bottom-24 left-0" initial={{ opacity: 0 }} animate={{ y: [0, 6, 0], opacity: 1 }} transition={{ y: { repeat: Infinity, duration: 3.2, ease: "easeInOut" }, opacity: { duration: 0.6, delay: 0.9 } }} />
            <motion.div
              className="absolute bottom-0 right-0 md:bottom-4"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.6 }}
            >
              <motion.div animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 4.6, ease: "easeInOut" }} style={{ rotate: -3 }}>
                <PreviewCard />
              </motion.div>
            </motion.div>
          </div>
        </div>
        {/* bord arrondi vers la section crème */}
        <div className="absolute inset-x-0 bottom-0 h-8 rounded-t-[32px] bg-santa-cream md:h-12 md:rounded-t-[48px]" />
      </section>

      {/* ------------------------------------------------- COMMENT ÇA MARCHE */}
      <section id="comment" className="mx-auto max-w-6xl scroll-mt-8 px-5 py-20 md:px-8 md:py-28">
        <motion.div {...rise} className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-santa-red">Comment ça marche</p>
          <h2 className="font-display mt-3 text-5xl leading-[0.95] tracking-tight md:text-7xl">
            Trois étapes, <span className="italic text-santa-red">zéro prise de tête.</span>
          </h2>
        </motion.div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <motion.div key={s.n} {...rise} transition={{ ...rise.transition, delay: i * 0.12 }} className="glass-light relative overflow-hidden rounded-[30px] p-7">
              <span className="font-display block text-[88px] leading-[0.8] text-santa-red/90">{s.n}</span>
              <h3 className="font-display mt-6 text-3xl leading-none">{s.t}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-santa-ink/70">{s.d}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------ SECRET (vert) */}
      <section className="px-3 md:px-6">
        <div className="velvet-green grain relative mx-auto max-w-6xl overflow-hidden rounded-[36px] px-6 py-16 text-white md:rounded-[48px] md:px-14 md:py-24">
          <Sparkles count={8} />
          <div className="relative grid items-center gap-10 md:grid-cols-[1.2fr_1fr]">
            <motion.div {...rise}>
              <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-white/70">Promis, juré</p>
              <h2 className="font-display mt-3 text-5xl leading-[0.92] tracking-tight md:text-7xl">
                Même l&apos;organisateur <span className="italic text-santa-pink">ne sait pas.</span>
              </h2>
              <p className="mt-5 max-w-md text-[16px] leading-relaxed text-white/85">
                Chaque participant ne voit que son propre résultat, et l&apos;organisateur n&apos;a aucun accès au tirage. Tu peux organiser et jouer, sans te gâcher la surprise.
              </p>
            </motion.div>
            <motion.div {...rise} className="relative mx-auto flex h-64 w-64 items-center justify-center md:h-80 md:w-80">
              <div className="glass absolute inset-6 rounded-full" />
              <motion.div animate={{ rotate: [0, 6, -6, 0] }} transition={{ repeat: Infinity, duration: 6 }}>
                <Bauble tone="red" size={170} />
              </motion.div>
              <span className="glass absolute bottom-6 right-2 flex h-14 w-14 items-center justify-center rounded-full"><Lock className="h-6 w-6" /></span>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------- FONCTIONNALITÉS */}
      <section className="mx-auto max-w-6xl px-5 py-20 md:px-8 md:py-28">
        <motion.h2 {...rise} className="font-display max-w-3xl text-5xl leading-[0.95] tracking-tight md:text-7xl">
          Tout ce qu&apos;il faut, <span className="italic text-santa-red">rien de trop.</span>
        </motion.h2>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.div key={f.t} {...rise} transition={{ ...rise.transition, delay: (i % 3) * 0.08 }} className="glass-light rounded-[28px] p-6">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-b from-[#d0202f] to-santa-dark text-white shadow-[0_8px_18px_-8px_rgba(122,10,20,0.8)]">
                <f.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-lg font-extrabold tracking-tight">{f.t}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-santa-ink/70">{f.d}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------ INSPIRATION */}
      <section className="mx-auto max-w-6xl px-5 pb-20 md:px-8 md:pb-28">
        <div className="grid items-end gap-6 md:grid-cols-2">
          <motion.div {...rise}>
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-santa-red">En panne d&apos;idée ?</p>
            <h2 className="font-display mt-3 text-5xl leading-[0.95] tracking-tight md:text-6xl">Des idées cadeaux pour chaque budget.</h2>
          </motion.div>
          <motion.p {...rise} className="text-[16px] leading-relaxed text-santa-ink/70 md:pb-2">
            Parcours les catégories, pioche dans la liste d&apos;envies de ton destinataire et réserve ton cadeau en toute discrétion.
          </motion.p>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["FASHION", "Mode"], ["BEAUTY", "Beauté"], ["HOME", "Maison"], ["CULTURE", "Culture"],
            ["FOOD", "Gourmand"], ["TECH", "High-tech"], ["EXPERIENCE", "Expériences"], ["OTHER", "Surprises"],
          ].map(([k, label], i) => (
            <motion.div
              key={k}
              {...rise}
              transition={{ ...rise.transition, delay: (i % 4) * 0.06 }}
              whileHover={{ y: -4 }}
              className={`flex aspect-square flex-col justify-between rounded-[26px] bg-gradient-to-br p-4 shadow-[0_12px_30px_-18px_rgba(120,20,30,0.5)] ${CATEGORY_ART[k].tone}`}
            >
              <span className="text-5xl md:text-6xl">{CATEGORY_ART[k].emoji}</span>
              <span className="font-display text-2xl leading-none md:text-3xl">{label}</span>
            </motion.div>
          ))}
        </div>
      </section>

      {/* -------------------------------------------------------------- FAQ */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-8 px-5 pb-20 md:pb-28">
        <motion.h2 {...rise} className="font-display text-center text-5xl leading-none tracking-tight md:text-6xl">Questions fréquentes</motion.h2>
        <div className="mt-10 space-y-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="glass-light group rounded-[24px] px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-bold">
                {q}
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-santa-red text-white transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-[15px] leading-relaxed text-santa-ink/70">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------- CTA FINAL */}
      <section className="px-3 pb-6 md:px-6">
        <div className="velvet grain relative mx-auto max-w-6xl overflow-hidden rounded-[36px] px-6 py-16 text-center text-white md:rounded-[48px] md:py-24">
          <Sparkles count={10} />
          <Bauble tone="green" size={70} className="absolute -left-2 top-8 hidden md:block" animate={{ y: [0, 10, 0] }} transition={{ repeat: Infinity, duration: 4 }} />
          <Bauble tone="pink" size={56} className="absolute right-10 top-10 hidden md:block" animate={{ y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 3.4 }} />
          <motion.h2 {...rise} className="font-display relative text-5xl leading-[0.9] tracking-tight md:text-8xl">
            Prêt pour
            <br />
            <span className="italic text-santa-pink">la magie ?</span>
          </motion.h2>
          <p className="relative mx-auto mt-5 max-w-md text-white/85">Crée ton Secret Santa maintenant, tes invités le rejoignent en un clic.</p>
          <div className="relative mt-8">
            <CTA light href={authed ? "/evenements/nouveau" : START}>C&apos;est parti</CTA>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-8 text-[13px] text-santa-ink/60 md:flex-row md:px-8">
        <span className="font-display text-lg italic text-santa-ink">Secret Santa</span>
        <span>Fait avec ❤️ pour Noël {YEAR}. Gratuit, sans revente de données.</span>
      </footer>
    </>
  );
}
