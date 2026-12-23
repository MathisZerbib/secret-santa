import { useState } from "react";
import Head from "next/head";
import Link from "next/link";
import type { GetServerSideProps } from "next";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";
import AppShell from "@/components/pwa/AppShell";
import { Gift3D } from "@/components/pwa/Gift3D";
import { Seo } from "@/components/pwa/Seo";
import { Btn, Confirm, Field, LoadError, Spinner, TextArea, apiCall, btnClass, useApi } from "@/components/pwa/ui";
import { formatBudget, formatDate } from "@/lib/secret-santa/format";
import { paperFor } from "@/lib/secret-santa/papers";
import { previewFacts, previewSelect } from "@/lib/secret-santa/preview";
import prisma from "../../../prisma/prisma";

interface Invite {
  id: string; name: string; imageUrl: string | null; description: string | null; organizerName: string; exchangeDate: string; signupDeadline: string | null;
  budgetMin: number | null; budgetMax: number | null; currency: string; location: string | null; isRemote: boolean;
  status: string; joinedCount: number; invitedAs: string | null; alreadyJoined: boolean;
}

interface InviteMeta { title: string; description: string; path: string; image: string; imageAlt: string }

interface PageProps {
  meta: InviteMeta;
}

export const getServerSideProps: GetServerSideProps<PageProps> = async ({ params }) => {
  const code = typeof params?.code === "string" ? params.code : "";
  const event = code
    ? await prisma.event.findUnique({ where: { inviteCode: code }, select: previewSelect })
    : null;

  if (!event) return { notFound: true };

  const { host, exchange, version } = previewFacts(event);

  return {
    props: {
      meta: {
        title: `${host} t'invite à ${event.name}`,
        description: event.description?.trim().slice(0, 200) || `${exchange} Dis oui, note tes envies, et découvre à qui tu offres.`,
        path: `/rejoindre/${encodeURIComponent(code)}`,
        image: `/api/og/${encodeURIComponent(code)}?v=${version}`,
        imageAlt: `Un paquet cadeau et l'invitation : ${event.name}`,
      },
    },
  };
};

function InviteMetadata({ meta }: PageProps) {
  return (
    <>
      <Head>
        <title>{`${meta.title} · Secret Santa`}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <Seo {...meta} />
    </>
  );
}

export default function Rejoindre({ meta }: PageProps) {
  const router = useRouter();
  const { status } = useSession();
  const code = router.query.code as string | undefined;
  const claim = typeof router.query.p === "string" ? router.query.p : "";
  const { data, loading, failed, reload } = useApi<Invite>(code && status !== "loading" ? `/api/v2/join/${code}${claim ? `?p=${encodeURIComponent(claim)}` : ""}` : null);
  const [prefs, setPrefs] = useState("");
  const [joining, setJoining] = useState(false);
  const [refusing, setRefusing] = useState(false);
  const [refused, setRefused] = useState(false);

  if (loading || failed || !data) return (
    <><InviteMetadata meta={meta} /><AppShell publicPage>{failed ? <LoadError onRetry={reload} /> : <Spinner />}</AppShell></>
  );

  const paper = paperFor(data);
  const light = paper.ink === "#3d0511";
  const open = data.status === "OPEN";
  const signedIn = status === "authenticated";
  const join = async () => {
    setJoining(true);
    const r = await apiCall<{ eventId: string }>(`/api/v2/join/${code}`, { method: "POST", body: { giftPreferences: prefs, claimToken: claim || undefined } });
    if (r) await router.replace(open ? `/evenements/${r.eventId}` : data.status === "DONE" ? `/evenements/${r.eventId}/jour-j` : `/evenements/${r.eventId}/tirage`);
    setJoining(false);
  };
  const login = `/connexion?callbackUrl=${encodeURIComponent(router.asPath)}`;
  const cta = light ? "primary" as const : "cream" as const;

  return (
    <>
      <InviteMetadata meta={meta} />
      <AppShell publicPage top={
        <section className="flex min-h-[100dvh] flex-col overflow-hidden px-5 pb-8 pt-[calc(1rem+env(safe-area-inset-top))]" style={{ background: paper.ground, color: paper.ink }}>
          <Link href="/" className="inline-flex min-h-11 items-center self-start font-display text-[22px]">Secret Santa</Link>
          <div className="mx-auto grid w-full max-w-6xl flex-1 items-center lg:grid-cols-2 lg:gap-10">
            <div className="-mt-6 flex justify-center lg:order-2 lg:mt-0">
              <Gift3D hero paper={paper} size={150} className="lg:hidden" />
              <Gift3D hero paper={paper} size={320} turnable className="hidden lg:block" />
            </div>
            <div className="settle">
              <p className="text-[19px] font-bold">{data.invitedAs ? `${data.invitedAs}, ${data.organizerName} t'attend pour` : `${data.organizerName} t'invite à`}</p>
              <h1 className="mt-2 break-words font-display text-[clamp(2.9rem,12vw,6rem)] leading-[0.9] [text-wrap:balance]">{data.name}</h1>
              <p className="mt-5 text-[18px]">
                Échange le {formatDate(data.exchangeDate, { weekday: "long", day: "numeric", month: "long" })}{data.isRemote ? ", à distance" : data.location ? `, ${data.location}` : ""}. {data.budgetMin || data.budgetMax ? `Budget : ${formatBudget(data.budgetMin, data.budgetMax, data.currency)}.` : ""}
                {data.joinedCount > 1 && ` ${data.joinedCount} personnes sont déjà dans la boîte.`}
              </p>
              {data.description && <p className="mt-3 max-w-[54ch] whitespace-pre-wrap text-[17px]">{data.description}</p>}
              <div className="mt-7">
                {refused ? (
                  <p role="status" className="max-w-[40ch] text-[19px] font-bold">C&apos;est noté, on ne t&apos;attend pas. {data.organizerName} est au courant. Si tu changes d&apos;avis, demande-lui de te rajouter.</p>
                ) : data.alreadyJoined ? (
                  <><p className="mb-4 text-[17px]">Tu en fais déjà partie.</p><Link href={`/evenements/${data.id}`} className={btnClass({ variant: cta })}>Ouvrir le groupe</Link></>
                ) : !open && !data.invitedAs ? (
                  <><p className="mb-4 max-w-[46ch] text-[17px]">Le tirage a déjà eu lieu. Si tu étais dans la liste, connecte-toi avec l&apos;adresse donnée à {data.organizerName}, ou demande ton lien personnel.</p>
                    {signedIn ? <Btn variant={cta} loading={joining} onClick={join}>Retrouver mon paquet</Btn> : <Link href={login} className={btnClass({ variant: cta })}>Me connecter</Link>}</>
                ) : !signedIn ? (
                  <><Link href={login} className={btnClass({ variant: cta })}>{open ? "Je joue" : "Ouvrir mon paquet"}</Link>
                    <p className="mt-4 max-w-[44ch]">Tu te connectes avec Google ou ton e-mail, sans mot de passe. C&apos;est gratuit.</p></>
                ) : (
                  <form onSubmit={(e) => { e.preventDefault(); void join(); }}>
                    {open && <div className="mb-4 max-w-lg rounded-[24px] bg-white p-4 text-santa-ink"><Field label="Un indice pour ton Secret Santa ?" hint="Facultatif. Seule la personne qui te tire le lira."><TextArea rows={2} maxLength={1000} value={prefs} onChange={(e) => setPrefs(e.target.value)} placeholder="Du thé, des livres, surtout pas de bougies" /></Field></div>}
                    <Btn type="submit" variant={cta} loading={joining}>{open ? "Je joue" : "Ouvrir mon paquet"}</Btn>
                  </form>
                )}
                {data.invitedAs && !data.alreadyJoined && !refused && data.status !== "DONE" && (
                  <button type="button" onClick={() => setRefusing(true)} className="mt-4 inline-flex min-h-11 items-center font-bold underline underline-offset-4">Je ne peux pas participer</button>
                )}
              </div>
            </div>
          </div>
        </section>
      }>
        <Confirm open={refusing} onClose={() => setRefusing(false)} title="Tu passes ton tour ?" action="Je ne participe pas"
          text={`${data.organizerName} sera au courant. ${open ? "" : "Le tirage se refermera sans toi, chacun aura quand même un cadeau."}`}
          onConfirm={async () => { if (await apiCall(`/api/v2/join/${code}?p=${encodeURIComponent(claim)}`, { method: "DELETE" })) setRefused(true); }} />
      </AppShell>
    </>
  );
}
