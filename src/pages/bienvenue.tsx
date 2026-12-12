import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { signIn, useSession } from "next-auth/react";
import { motion } from "framer-motion";
import AppShell from "@/components/pwa/AppShell";
import { Btn, Input } from "@/components/pwa/ui";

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

  return (
    <AppShell publicPage hideTabs>
      <div className="flex min-h-[85dvh] flex-col justify-between pt-8">
        <div className="text-center">
          <motion.div
            initial={{ scale: 0.6, rotate: -12, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 140, damping: 12 }}
            className="mx-auto flex h-28 w-28 items-center justify-center rounded-[2rem] bg-santa-red text-6xl shadow-xl shadow-rose-200"
          >
            🎁
          </motion.div>
          <motion.div aria-hidden className="pointer-events-none select-none text-2xl" animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 3 }}>
            ❄️ ✨ ❄️
          </motion.div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Secret Santa</h1>
          <p className="mx-auto mt-3 max-w-xs text-stone-600">
            Organise ton échange de cadeaux en 2 minutes : invitations, tirage au sort secret et listes d'envies.
          </p>
        </div>

        {verify ? (
          <div className="rounded-3xl bg-white p-6 text-center shadow-sm">
            <div className="text-4xl">📬</div>
            <p className="mt-2 font-bold">Vérifie ta boîte mail</p>
            <p className="mt-1 text-sm text-stone-500">Un lien de connexion vient de t'être envoyé.</p>
          </div>
        ) : mode === "intro" ? (
          <div className="space-y-3">
            <Btn block onClick={() => setMode("login")}>Commencer</Btn>
            <Btn block variant="secondary" onClick={() => setMode("login")}>J'ai déjà un compte</Btn>
            <ul className="space-y-1 pt-4 text-center text-sm text-stone-500">
              <li>🎲 Tirage au sort avec exclusions (couples, familles…)</li>
              <li>🤫 Personne ne voit le tirage des autres</li>
              <li>📝 Listes de souhaits partagées</li>
            </ul>
          </div>
        ) : (
          <div className="space-y-4">
            <label className="flex items-start gap-3 text-sm text-stone-600">
              <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-1 h-4 w-4 accent-santa-red" />
              <span>
                J'accepte les conditions d'utilisation et la politique de confidentialité (mes données servent uniquement à organiser mes Secret Santa).
              </span>
            </label>
            <Btn block variant="secondary" disabled={!terms} onClick={() => signIn("google", { callbackUrl })}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/google-48.png" alt="" className="h-5 w-5" /> Continuer avec Google
            </Btn>
            {process.env.NEXT_PUBLIC_APPLE_LOGIN === "1" && (
              <Btn block variant="secondary" disabled={!terms} onClick={() => signIn("apple", { callbackUrl })} className="bg-black text-white hover:bg-stone-800">
                 Continuer avec Apple
              </Btn>
            )}
            <div className="flex items-center gap-3 text-xs text-stone-400">
              <span className="h-px flex-1 bg-stone-200" /> ou par e-mail <span className="h-px flex-1 bg-stone-200" />
            </div>
            <form onSubmit={emailLogin} className="space-y-3">
              <Input type="email" required placeholder="ton@email.fr" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              <Btn block type="submit" disabled={!terms || !email} loading={sending}>
                Recevoir un lien de connexion
              </Btn>
            </form>
            <p className="text-center text-xs text-stone-400">Pas de mot de passe à retenir : on t'envoie un lien magique.</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
Bienvenue.pwa = true;
export default Bienvenue;
