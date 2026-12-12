import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { signIn, useSession } from "next-auth/react";
import { motion } from "framer-motion";
import AppShell from "@/components/pwa/AppShell";
import { Btn, Input, VelvetHero } from "@/components/pwa/ui";
import { GiftBox, Bauble, Sparkles } from "@/components/pwa/Illustrations";

/** Écrans 01 (Bienvenue) et 02 (Inscription / Connexion). */
function Bienvenue() {
  const router = useRouter();
  const { status } = useSession();
  const callbackUrl = typeof router.query.callbackUrl === "string" ? router.query.callbackUrl : "/accueil";
  const [mode, setMode] = useState<"intro" | "login">("intro");
  const [email, setEmail] = useState("");
  const [terms, setTerms] = useState(false);
  const [sending, setSending] = useState(false);
  const verify = router.query.verify === "1";

  useEffect(() => {
    if (status === "authenticated") router.replace(callbackUrl);
  }, [status, callbackUrl, router]);

  const emailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    await signIn("email", { email, callbackUrl });
    setSending(false);
  };

  const glassInput = "border-white/30 bg-white/15 text-white placeholder:text-white/60 focus:border-white focus:ring-white/20";
  return (
    <AppShell publicPage hideTabs>
      <VelvetHero className="fixed inset-0 -z-0" ><Sparkles count={9} /></VelvetHero>
      <div className="relative z-10 flex min-h-[92dvh] flex-col justify-between pt-[calc(1.5rem+env(safe-area-inset-top))] text-white">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.2em] text-white/75">
          <span>Secret Santa</span>
          <span>Noël {new Date().getFullYear()}</span>
        </div>

        <div className="relative mt-4">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
            className="font-display text-[84px] leading-[0.82] tracking-tight"
          >
            Secret
            <br />
            <span className="italic">Santa</span>
          </motion.h1>
          <motion.div
            className="absolute -right-2 top-6"
            initial={{ scale: 0.4, rotate: 20, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 120, damping: 12, delay: 0.3 }}
          >
            <motion.div animate={{ y: [0, -10, 0], rotate: [-3, 3, -3] }} transition={{ repeat: Infinity, duration: 4 }}>
              <GiftBox size={150} tone="green" ribbon="#f4b6c2" />
            </motion.div>
          </motion.div>
          <Bauble tone="pink" size={56} className="absolute right-[120px] top-[-6px]" animate={{ y: [0, 8, 0] }} transition={{ repeat: Infinity, duration: 3.4 }} />
          <p className="mt-10 max-w-[19rem] text-[15px] leading-relaxed text-white/85">
            ( Organise ton échange de cadeaux en 2 minutes : invitations, tirage au sort secret et listes d&apos;envies. )
          </p>
        </div>

        {verify ? (
          <div className="glass rounded-[28px] p-6 text-center">
            <div className="text-4xl">📬</div>
            <p className="font-display mt-2 text-2xl">Vérifie ta boîte mail</p>
            <p className="mt-1 text-sm text-white/80">Un lien de connexion vient de t'être envoyé.</p>
          </div>
        ) : mode === "intro" ? (
          <div className="space-y-3 pb-4">
            <Btn block variant="cream" onClick={() => setMode("login")}>Commencer</Btn>
            <Btn block variant="glass" onClick={() => setMode("login")}>J'ai déjà un compte</Btn>
            <div className="grid grid-cols-3 gap-2 pt-3 text-center text-[11px] font-semibold text-white/85">
              {[["🎲", "Tirage avec exclusions"], ["🤫", "100 % secret"], ["📝", "Listes d'envies"]].map(([e, t]) => (
                <div key={t} className="glass rounded-2xl px-2 py-3"><div className="text-xl">{e}</div>{t}</div>
              ))}
            </div>
          </div>
        ) : (
          <div className="glass space-y-4 rounded-[28px] p-5 pb-6">
            <label className="flex items-start gap-3 text-[13px] text-white/90">
              <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 h-5 w-5 accent-santa-pink" />
              <span>J'accepte les conditions d'utilisation et la politique de confidentialité (mes données servent uniquement à organiser mes Secret Santa).</span>
            </label>
            <Btn block variant="cream" disabled={!terms} onClick={() => signIn("google", { callbackUrl })}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/google-48.png" alt="" className="h-5 w-5" /> Continuer avec Google
            </Btn>
            {process.env.NEXT_PUBLIC_APPLE_LOGIN === "1" && (
              <Btn block disabled={!terms} onClick={() => signIn("apple", { callbackUrl })} className="bg-black from-black to-black">
                 Continuer avec Apple
              </Btn>
            )}
            <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.15em] text-white/60">
              <span className="h-px flex-1 bg-white/25" /> ou par e-mail <span className="h-px flex-1 bg-white/25" />
            </div>
            <form onSubmit={emailLogin} className="space-y-3">
              <Input type="email" required placeholder="ton@email.fr" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={glassInput} />
              <Btn block variant="glass" type="submit" disabled={!terms || !email} loading={sending}>Recevoir un lien magique</Btn>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
Bienvenue.pwa = true;
export default Bienvenue;
