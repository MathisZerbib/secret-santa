import { useState } from "react";
import Head from "next/head";
import type { GetServerSideProps } from "next";
import { useRouter } from "next/router";
import { signIn, useSession } from "next-auth/react";
import AppShell from "@/components/pwa/AppShell";
import { motion } from "framer-motion";
import { Btn, Card, Empty, Field, Spinner, TextArea, VelvetHero, apiCall, useApi } from "@/components/pwa/ui";
import { Sparkles } from "@/components/pwa/Illustrations";
import { Velvet } from "@/components/pwa/Velvet";
import { formatBudget, formatDate } from "@/lib/secret-santa/format";
import prisma from "../../../prisma/prisma";

interface Invite {
  id: string; name: string; description: string | null; organizerName: string; exchangeDate: string; signupDeadline: string | null;
  budgetMin: number | null; budgetMax: number | null; currency: string; location: string | null; isRemote: boolean;
  status: string; joinedCount: number; invitedAs: string | null; alreadyJoined: boolean;
}

interface InviteMeta {
  title: string;
  description: string;
  url: string;
  image: string;
}

interface PageProps {
  meta: InviteMeta;
}

export const getServerSideProps: GetServerSideProps<PageProps> = async ({ params }) => {
  const code = typeof params?.code === "string" ? params.code : "";
  const event = code
    ? await prisma.event.findUnique({
        where: { inviteCode: code },
        select: {
          name: true,
          organizer: { select: { name: true, nickname: true } },
          description: true,
        },
      })
    : null;

  if (!event) return { notFound: true };

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || "https://secret-santa-wishlist.vercel.app").replace(/\/$/, "");
  const organizerName = event.organizer.nickname || event.organizer.name || "Un proche";
  const title = `${organizerName} t'invite à ${event.name} · Secret Santa`;
  const description = event.description?.trim()
    || "Rejoins le groupe pour participer à un tirage Secret Santa et découvrir ton cadeau à offrir.";

  return {
    props: {
      meta: {
        title,
        description,
        url: `${baseUrl}/rejoindre/${encodeURIComponent(code)}`,
        image: `${baseUrl}/og.png`,
      },
    },
  };
};

/** Écrans 07 (invitation) et 08 (rejoindre un groupe). */
function InviteMetadata({ meta }: PageProps) {
  return (
    <Head>
      <title>{meta.title}</title>
      <meta name="description" content={meta.description} />
      <meta name="robots" content="noindex, nofollow" />
      <meta property="og:type" content="website" />
      <meta property="og:locale" content="fr_FR" />
      <meta property="og:title" content={meta.title} />
      <meta property="og:description" content={meta.description} />
      <meta property="og:url" content={meta.url} />
      <meta property="og:image" content={meta.image} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={meta.title} />
      <meta name="twitter:description" content={meta.description} />
      <meta name="twitter:image" content={meta.image} />
    </Head>
  );
}

function Rejoindre({ meta }: PageProps) {
  const router = useRouter();
  const { status } = useSession();
  const code = router.query.code as string | undefined;
  const claim = typeof router.query.p === "string" ? router.query.p : "";
  const { data, loading } = useApi<Invite>(code && status !== "loading" ? `/api/v2/join/${code}${claim ? `?p=${encodeURIComponent(claim)}` : ""}` : null);
  const [prefs, setPrefs] = useState("");
  const [joining, setJoining] = useState(false);

  if (loading || status === "loading") return <><InviteMetadata meta={meta} /><AppShell publicPage hideTabs><Spinner /></AppShell></>;
  if (!data) return <><InviteMetadata meta={meta} /><AppShell publicPage hideTabs><Empty art="galet-flocon" title="Invitation introuvable" text="Le lien est peut-être incomplet ou expiré." /></AppShell></>;

  const join = async () => {
    setJoining(true);
    const r = await apiCall<{ eventId: string }>(`/api/v2/join/${code}`, { method: "POST", body: { giftPreferences: prefs, claimToken: claim || undefined } });
    setJoining(false);
    if (r) router.replace(data.status === "OPEN" ? `/evenements/${r.eventId}` : `/evenements/${r.eventId}/tirage`);
  };

  return (
    <>
      <InviteMetadata meta={meta} />
      <AppShell publicPage hideTabs>
        <VelvetHero className="-mx-4 -mt-2 rounded-b-[40px] px-6 pb-10 pt-[calc(2rem+env(safe-area-inset-top))] text-center">
          <Sparkles count={8} />
          <motion.div className="relative flex justify-center" initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
            <Velvet name="enveloppe" width={130} priority />
          </motion.div>
          <p className="relative mt-4 text-[13px] text-white/80">( {data.organizerName} t'invite{data.invitedAs ? `, ${data.invitedAs},` : ""} )</p>
          <h1 className="font-display relative mt-2 text-[46px] leading-[0.95]">{data.name}</h1>
        </VelvetHero>
        <Card className="mt-6 space-y-2 text-sm">
          {data.description && <p>{data.description}</p>}
          <p>📅 Échange le <b>{formatDate(data.exchangeDate, { weekday: "long", day: "numeric", month: "long" })}</b></p>
          <p>💶 Budget : <b>{formatBudget(data.budgetMin, data.budgetMax, data.currency)}</b></p>
          <p>📍 {data.isRemote ? "Échange à distance" : data.location || "Lieu à préciser"}</p>
          <p>👥 {data.joinedCount} participant(s) déjà inscrit(s)</p>
          {data.signupDeadline && <p className="text-xs text-stone-500">Inscriptions jusqu'au {formatDate(data.signupDeadline)}</p>}
        </Card>

        {data.alreadyJoined ? (
          <Btn block className="mt-6" onClick={() => router.push(`/evenements/${data.id}`)}>Tu participes déjà · Ouvrir</Btn>
        ) : data.status !== "OPEN" && !data.invitedAs ? (
          <Card className="mt-6 text-center text-sm">
            Le tirage a déjà eu lieu. Si tu faisais partie de la liste, connecte-toi avec l'e-mail utilisé par l'organisateur ou demande-lui ton lien personnel.
            {status !== "authenticated" && <Btn block className="mt-4" onClick={() => signIn(undefined, { callbackUrl: router.asPath })}>Me connecter</Btn>}
            {status === "authenticated" && <Btn block className="mt-4" loading={joining} onClick={join}>Retrouver mon tirage</Btn>}
          </Card>
        ) : status !== "authenticated" ? (
          <div className="mt-6 space-y-4">
            <ol className="space-y-2 text-sm">
              {["Connecte-toi (Google ou un lien par e-mail)", "Appuie sur « Je participe »", "Le jour du tirage, tu découvres à qui tu offres"].map((t, i) => (
                <li key={t} className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-santa-red text-[13px] font-bold text-white">{i + 1}</span>
                  {t}
                </li>
              ))}
            </ol>
            <Btn block onClick={() => signIn(undefined, { callbackUrl: router.asPath })}>Me connecter pour participer</Btn>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {data.status === "OPEN" && (
              <Field label="Tes envies (facultatif)" hint="Tu pourras aussi remplir ta wishlist détaillée.">
                <TextArea value={prefs} onChange={(e) => setPrefs(e.target.value)} placeholder="Livres, plantes, thé… pas de bougies !" />
              </Field>
            )}
            <Btn block loading={joining} onClick={join}>Je participe</Btn>
            <p className="text-center text-xs text-stone-500">Un seul clic et tu es dans le tirage{data.invitedAs ? ` en tant que ${data.invitedAs}` : ""}.</p>
          </div>
        )}
      </AppShell>
    </>
  );
}
export default Rejoindre;
