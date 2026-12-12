import { useEffect, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { getProviders, signIn, useSession } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Mail } from "lucide-react";
import { Btn, Input, Spinner } from "@/components/pwa/ui";
import { Sparkles } from "@/components/pwa/Illustrations";
import { Velvet } from "@/components/pwa/Velvet";

const ERRORS: Record<string, string> = {
  OAuthAccountNotLinked: "Cet e-mail est déjà associé à une autre méthode de connexion. Utilise celle d'origine.",
  EmailSignin: "Le lien n'a pas pu être envoyé. Vérifie la configuration e-mail ou réessaie plus tard.",
  Verification: "Ce lien de connexion a expiré ou a déjà servi. Demandes-en un nouveau.",
  default: "La connexion a échoué. Réessaie dans un instant.",
};

/** Écran 02 : connexion / inscription (Google, Apple si configuré, lien magique par e-mail). */
export default function Connexion() {
  const router = useRouter();
  const { status } = useSession();
  const requestedCallback = typeof router.query.callbackUrl === "string" ? router.query.callbackUrl : "/accueil";
  const callbackUrl = requestedCallback.startsWith("/") && !requestedCallback.startsWith("//") ? requestedCallback : "/accueil";
  const accepted = router.query.accepted === "1";
  const verify = router.query.verify === "1";
  const error = typeof router.query.error === "string" ? ERRORS[router.query.error] ?? ERRORS.default : null;
  const [providers, setProviders] = useState<Awaited<ReturnType<typeof getProviders>>>(null);
  const [providersChecked, setProvidersChecked] = useState(false);
  const [email, setEmail] = useState("");
  const [consentError, setConsentError] = useState(false);
  const [consentRetry, setConsentRetry] = useState(0);
  const [busy, setBusy] = useState<null | "google" | "apple" | "email">(null);

  useEffect(() => {
    if (status !== "authenticated") return;
    let active = true;
    const finishSignIn = async () => {
      if (accepted) {
        try {
          const response = await fetch("/api/v2/me", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ acceptTerms: true }),
          });
          if (!response.ok) throw new Error("Could not save acceptance");
        } catch {
          if (active) setConsentError(true);
          return;
        }
      }
      if (active) router.replace(callbackUrl);
    };
    void finishSignIn();
    return () => { active = false; };
  }, [status, accepted, callbackUrl, consentRetry, router]);

  useEffect(() => {
    let active = true;
    getProviders()
      .then((available) => { if (active) { setProviders(available); setProvidersChecked(true); } })
      .catch(() => { if (active) setProvidersChecked(true); });
    return () => { active = false; };
  }, []);

  const go = async (provider: "google" | "apple" | "email") => {
    setBusy(provider);
    const consentCallback = `/connexion?accepted=1&callbackUrl=${encodeURIComponent(callbackUrl)}`;
    await signIn(provider, provider === "email" ? { email, callbackUrl: consentCallback } : { callbackUrl: consentCallback });
    setBusy(null);
  };

  return (
    <div className="grid min-h-[100dvh] w-full min-w-0 grid-cols-1 lg:grid-cols-[1.05fr_1fr]">
      <Head>
        <title>Connexion · Secret Santa</title>
      </Head>

      {/* Panneau velours : compact en haut sur mobile, colonne entière sur ordinateur */}
      <aside className="velvet grain relative overflow-hidden px-6 pb-10 pt-[calc(1.25rem+env(safe-area-inset-top))] text-white lg:flex lg:min-h-[100dvh] lg:flex-col lg:justify-between lg:px-12 lg:py-10">
        <Sparkles count={10} />
        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="glass flex h-10 w-10 items-center justify-center rounded-full" aria-label="Retour à l'accueil">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <Link href="/" className="font-display text-xl italic">Secret Santa</Link>
        </div>

        <div className="relative z-10 mt-6 lg:mt-0">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
            className="font-display max-w-[11ch] text-[clamp(2.7rem,8vw,5.5rem)] leading-[0.96] tracking-tight lg:leading-[0.88]"
          >
            Bon retour <span className="italic text-santa-pink">parmi les lutins.</span>
          </motion.h1>
          <p className="mt-4 max-w-sm text-[15px] text-white/80 md:text-[17px]">
            Connecte-toi pour retrouver tes Secret Santa, ton tirage et ta liste d&apos;envies.
          </p>
        </div>

        <div className="pointer-events-none relative hidden lg:flex lg:justify-end">
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 110, damping: 12, delay: 0.25 }}
          >
            <motion.div animate={{ y: [0, -10, 0], rotate: [-3, 3, -3] }} transition={{ repeat: Infinity, duration: 4.5 }}>
              <Velvet name="cadeau" width={220} priority />
            </motion.div>
          </motion.div>
          <Velvet name="boule" width={80} priority className="absolute right-64 -top-8" animate={{ y: [0, 8, 0] }} transition={{ repeat: Infinity, duration: 3.4 }} />
          <Velvet name="houx" width={110} priority className="absolute right-[300px] bottom-2 -rotate-12" />
        </div>
      </aside>

      {/* Formulaire */}
        <main className="relative -mt-8 flex min-w-0 justify-center rounded-t-[32px] bg-santa-cream px-5 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-8 lg:mt-0 lg:items-center lg:rounded-none lg:px-10">
        <div className="w-full max-w-sm">
          {status === "loading" || (status === "authenticated" && !consentError) ? (
            <Spinner />
          ) : (
            <AnimatePresence mode="wait">
              {verify ? (
                <motion.div key="verify" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-center">
                  <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-b from-[#d0202f] to-santa-dark text-white shadow-[0_14px_30px_-12px_rgba(122,10,20,0.8)]">
                    <Mail className="h-8 w-8" />
                  </span>
                  <h2 className="font-display mt-6 text-4xl leading-none">Vérifie ta boîte mail</h2>
                  <p className="mt-3 text-[15px] text-santa-ink/70">
                    Un lien de connexion vient de t&apos;être envoyé. Il est valable 24 heures. Pense à regarder dans les spams.
                  </p>
                  <Btn variant="ghost" className="mt-6" onClick={() => router.replace({ pathname: "/connexion", query: { callbackUrl } })}>
                    Utiliser une autre méthode
                  </Btn>
                </motion.div>
              ) : (
                <motion.div key="form" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                  <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-santa-red">Connexion ou inscription</p>
                  <h2 className="font-display mt-2 text-[40px] leading-none">On y va ?</h2>
                  <p className="mt-2 text-[14px] text-santa-ink/65">Pas encore de compte ? Il est créé automatiquement à ta première connexion.</p>

                  {error && (
                    <div role="alert" className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-semibold text-red-800">
                      {error}
                    </div>
                  )}

                  {consentError ? (
                    <div role="alert" className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-800">
                      <p>La connexion est faite, mais ton accord n&apos;a pas pu être enregistré.</p>
                      <Btn className="mt-3" onClick={() => { setConsentError(false); setConsentRetry((n) => n + 1); }}>Réessayer</Btn>
                    </div>
                  ) : (
                    <p className="mt-5 text-[12px] leading-relaxed text-santa-ink/55">
                      En continuant, tu acceptes les conditions d&apos;utilisation et la politique de confidentialité.
                    </p>
                  )}

                  <div className="mt-5 space-y-3">
                    {providers?.google ? (
                      <Btn block variant="secondary" loading={busy === "google"} onClick={() => go("google")} className="bg-white">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {busy !== "google" && <img src="/google-48.png" alt="" className="h-5 w-5" />}
                        Continuer avec Google
                      </Btn>
                    ) : null}
                    {process.env.NEXT_PUBLIC_APPLE_LOGIN === "1" && (
                      <Btn block loading={busy === "apple"} onClick={() => go("apple")} className="bg-black from-black to-black">
                         Continuer avec Apple
                      </Btn>
                    )}
                  </div>
                  {providersChecked && !providers?.google && (
                    <p className="mt-3 text-center text-[12px] text-santa-ink/50">
                      Google n&apos;est pas configuré dans cet environnement.
                    </p>
                  )}

                  <div className="my-6 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.18em] text-santa-ink/40">
                    <span className="h-px flex-1 bg-santa-ink/15" /> ou par e-mail <span className="h-px flex-1 bg-santa-ink/15" />
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      go("email");
                    }}
                    className="space-y-3"
                  >
                    <Input
                      type="email"
                      required
                      placeholder="ton@email.fr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      aria-label="Adresse e-mail"
                    />
                    <Btn block type="submit" disabled={!email} loading={busy === "email"}>
                      Recevoir un lien magique
                    </Btn>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
      </main>
    </div>
  );
}
