import { useEffect, useState } from "react";
import Head from "next/head";
import { Seo } from "@/components/pwa/Seo";
import Link from "next/link";
import { useRouter } from "next/router";
import { getProviders, signIn, signOut, useSession } from "next-auth/react";
import { Gift3D } from "@/components/pwa/Gift3D";
import { AmazonNote } from "@/components/pwa/PaidNote";
import { Btn, Field, Input, Spinner } from "@/components/pwa/ui";
import { localPath } from "@/lib/secret-santa/format";
import { paperById, papersOf } from "@/lib/secret-santa/papers";
import { useMood, useSetMood } from "@/components/pwa/mood";

const ERRORS: Record<string, string> = {
  OAuthAccountNotLinked: "Cet e-mail est déjà associé à une autre méthode de connexion. Utilise celle d'origine.",
  EmailSignin: "Le lien n'a pas pu être envoyé. Vérifie l'adresse et réessaie dans quelques minutes.",
  Verification: "Ce lien de connexion a expiré ou a déjà servi. Demandes-en un nouveau.",
  default: "La connexion a échoué. Réessaie dans un instant.",
};

/** Écran 02 : connexion / inscription (Google, Apple si configuré, lien magique par e-mail). */
export default function Connexion() {
  const router = useRouter();
  const { data: session, status: current } = useSession();
  // Jouer sans compte n'empêche pas de se connecter pour de bon.
  const guest = !!session?.user?.guest;
  const status = guest ? "unauthenticated" : current;
  const callbackUrl = localPath(router.query.callbackUrl);
  const creating = callbackUrl.startsWith("/evenements/nouveau");
  const chosen = paperById(new URLSearchParams(callbackUrl.split("?")[1]).get("paper") ?? "");
  const mood = useMood();
  useSetMood(chosen?.mood);
  const paper = chosen ?? papersOf(mood)[1];
  const accepted = router.query.accepted === "1";
  const verify = router.query.verify === "1";
  const error = typeof router.query.error === "string" ? ERRORS[router.query.error] ?? ERRORS.default : null;
  const [providers, setProviders] = useState<Awaited<ReturnType<typeof getProviders>>>(null);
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
      .then((available) => { if (active) setProviders(available) })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const go = async (provider: "google" | "apple" | "email") => {
    setBusy(provider);
    // Sinon NextAuth rattacherait Google à l'invité. Le lien personnel, dans callbackUrl, ramène sa place et ses envies.
    if (guest) await signOut({ redirect: false });
    const consentCallback = `/api/v2/entree?to=${encodeURIComponent(callbackUrl)}`;
    await signIn(provider, provider === "email" ? { email, callbackUrl: consentCallback } : { callbackUrl: consentCallback });
    setBusy(null);
  };

  // Reprise après un accord mal enregistré : un seul écran de chargement jusqu'à la page voulue.
  if (accepted && status !== "unauthenticated" && !consentError) return <Spinner />;

  return (
    <div className="grid min-h-[100dvh] grid-cols-1 grid-rows-[auto_1fr] text-santa-ink lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1">
      <Head><title>Connexion · Secret Santa</title></Head>
      <Seo path="/connexion" title="Entre, on t'attendait" description="Connecte-toi pour retrouver tes groupes, tes envies et ton paquet. Sans mot de passe." />
      <aside className="relative flex flex-col overflow-hidden bg-santa-pink px-5 pt-[calc(1rem+env(safe-area-inset-top))] lg:p-10">
        <Link href="/" className="relative z-10 inline-flex min-h-11 items-center self-start font-display text-[24px]">Secret Santa</Link>
        <div className="flex flex-1 items-center justify-center">
          <Gift3D hero paper={paper} size={118} className="-mt-5 lg:hidden" />
          <Gift3D hero paper={paper} size={320} turnable className="hidden lg:block" />
        </div>
      </aside>

      <main className="flex justify-center bg-santa-cream px-5 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-9 lg:items-center">
        <div className="settle w-full max-w-md">
          {verify ? (
            <div className="rise">
              <h1 className="font-display text-[clamp(2.6rem,9vw,4rem)] leading-[0.95]">Regarde tes mails</h1>
              <p className="mt-4 text-[18px]">Le lien de connexion vient de partir. Il marche pendant 24 heures. Rien reçu ? Jette un œil aux indésirables.</p>
              <Btn variant="secondary" className="mt-7" onClick={() => router.replace({ pathname: "/connexion", query: { callbackUrl } })}>Essayer autrement</Btn>
            </div>
          ) : (
            <>
              <h1 className="font-display text-[clamp(2.6rem,9vw,4rem)] leading-[0.95]">{creating ? "Presque emballé" : mood === "noel" ? "Entre, il fait froid" : "Entre, on t'attendait"}</h1>
              <p className="mt-4 text-[18px]">{creating ? "Connecte-toi pour garder ton groupe. Le compte se crée tout seul." : "Pas de mot de passe. Si tu n'as pas de compte, il se crée tout seul."}</p>
              {error && <p role="alert" className="mt-5 rounded-[20px] bg-santa-butter p-4 font-semibold">{error}</p>}
              {consentError ? (
                <div role="alert" className="mt-6 rounded-[20px] bg-santa-butter p-4">
                  <p>La connexion est faite, mais ton accord n&apos;a pas pu être enregistré.</p>
                  <Btn className="mt-3" onClick={() => { setConsentError(false); setConsentRetry((n) => n + 1); }}>Réessayer</Btn>
                </div>
              ) : (
                <>
                  <div className={`mt-7 space-y-3 ${providers ? "empty:hidden" : "min-h-[54px]"}`}>
                    {providers?.google && (
                      <Btn block variant="secondary" loading={busy === "google"} onClick={() => go("google")}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {busy !== "google" && <img src="/google-48.png" alt="" className="h-5 w-5" />}Continuer avec Google
                      </Btn>
                    )}
                    {providers?.apple && <Btn block variant="ink" loading={busy === "apple"} onClick={() => go("apple")}>Continuer avec Apple</Btn>}
                  </div>
                  <form onSubmit={(e) => { e.preventDefault(); void go("email"); }} className="mt-7 border-t-2 border-dashed border-santa-ink/15 pt-6">
                    <Field label="Ou reçois un lien par e-mail"><Input type="email" required placeholder="toi@exemple.fr" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
                    <Btn block type="submit" className="mt-3" disabled={!email} loading={busy === "email"}>Recevoir le lien</Btn>
                  </form>
                  <p className="mt-6">Quelqu&apos;un t&apos;a envoyé ton lien personnel ? Ouvre-le directement, il marche sans compte.</p>
                  <p className="mt-4 text-[14px] text-santa-ink/75">En continuant, tu acceptes nos <Link href="/confidentialite" className="font-bold underline underline-offset-4">conditions et notre politique de confidentialité</Link>.</p>
                </>
              )}
            </>
          )}
          <AmazonNote className="mt-8 text-santa-ink/80" />
        </div>
      </main>
    </div>
  );
}
