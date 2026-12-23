import { useCallback, useEffect, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import type { GetServerSideProps } from "next";
import { getServerSession } from "next-auth/next";
import { Cake, Check, ExternalLink, Eye, Users } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { GroupProgress, GroupSheet } from "@/components/pwa/GiftGroup";
import { Gift3D } from "@/components/pwa/Gift3D";
import { PaidNote } from "@/components/pwa/PaidNote";
import { Seo } from "@/components/pwa/Seo";
import { Btn, Empty, apiCall, btnClass } from "@/components/pwa/ui";
import { WishItem, WishTag } from "@/components/pwa/Wishes";
import { toast } from "@/hooks/use-toast";
import { sayDay, type DayOfYear } from "@/lib/secret-santa/birthdays";
import { isGroup, myShare, worthSharing } from "@/lib/secret-santa/giftGroup";
import { listTitle } from "@/lib/secret-santa/listTitle";
import { isLight, PAPERS, paperById } from "@/lib/secret-santa/papers";
import { listVersion, loadSharedList } from "@/lib/secret-santa/sharedList";
import { shopLinks } from "@/lib/secret-santa/shops";
import type { Taken } from "@/pages/api/v2/liste/[code]";
import { authOptions } from "@/pages/api/auth/[...nextauth]";

interface PageProps { code: string; name: string | null; paper: string; items: WishItem[]; mine: boolean; image: string; invited: string | null; birthday: DayOfYear | null }

export const getServerSideProps: GetServerSideProps<PageProps> = async ({ params, query, req, res }) => {
  const code = String(params?.code ?? "");
  const list = await loadSharedList(code);
  if (!list) return { notFound: true };
  const session = await getServerSession(req, res, authOptions);
  const { ownerId, name, paper, items, birthday } = list;
  return {
    props: {
      // Lien envoyé par un proche qui a lancé un groupe : la page ne dit rien de plus que ce que l'adresse contient déjà.
      invited: items.find((i) => i.id === query.groupe)?.id ?? null,
      code, name, paper, birthday, items: items as unknown as WishItem[], mine: session?.user?.id === ownerId,
      image: `/api/og/${encodeURIComponent(code)}?liste=1&v=${listVersion(name, items.length, paper)}`,
    },
  };
};

const DEVICE = "ss-proche";
/** Le code de cet appareil, créé à la première réservation : c'est lui qui permet d'annuler, sans compte. */
function device(create: boolean): string | null {
  try {
    const known = localStorage.getItem(DEVICE);
    if (known || !create) return known;
    const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(DEVICE, key);
    return key;
  } catch {
    return null;
  }
}

/** Une liste d'envies ouverte par un lien, sans compte. */
export default function Liste({ code, name, paper: paperId, items, mine, image, invited, birthday }: PageProps) {
  const paper = paperById(paperId) ?? PAPERS[0];
  const title = listTitle(name);
  const who = name ?? "Cette personne";
  const [taken, setTaken] = useState<Taken>({});
  // Rien n'est montré d'office : la personne à qui est la liste ouvre souvent son propre lien sans être connectée.
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  // L'envie dont le groupe est ouvert à l'écran.
  const [sharing, setSharing] = useState<WishItem | null>(null);
  const seen = `ss-liste-${code}`;

  const send = useCallback(async (body: { action: "look" | "take" | "leave" | "join" | "buy"; itemId?: string; all?: boolean; name?: string; amount?: string; goal?: string }, quiet = false) => {
    const key = device(!quiet);
    if (!key) {
      if (!quiet) toast({ title: "Réservation impossible", description: "Ton navigateur bloque la mémoire du site. Essaie hors navigation privée.", variant: "destructive" });
      return null;
    }
    return apiCall<Taken>(`/api/v2/liste/${code}`, { method: "POST", quiet, body: { ...body, key } });
  }, [code]);

  useEffect(() => {
    if (mine) return;
    let everything = false;
    try { everything = localStorage.getItem(seen) === "1"; } catch { /* mémoire du site bloquée */ }
    void send({ action: "look", all: everything }, true).then((r) => { if (r) { setTaken(r); setAll(everything); } });
  }, [mine, seen, send]);

  const showAll = async () => {
    setBusy("all");
    const r = await send({ action: "look", all: true });
    if (r) {
      setTaken(r);
      setAll(true);
      try { localStorage.setItem(seen, "1"); } catch { /* sera redemandé */ }
      if (!Object.values(r).some((t) => t === "other" || (isGroup(t) && !myShare(t)))) toast({ title: "Personne d'autre n'a encore réservé" });
    }
    setBusy(null);
  };
  /** Une action sur une envie. Renvoie son nouvel état, `undefined` si elle est libre, `null` en cas d'échec. */
  const act = async (w: WishItem, body: Parameters<typeof send>[0]) => {
    const r = await send({ ...body, itemId: w.id });
    if (!r) return null;
    setTaken((t) => { const next = { ...t }; delete next[w.id]; return { ...next, ...r }; });
    if (r[w.id] === "other") toast({ title: "Quelqu'un l'offre déjà", description: "Choisis une autre envie." });
    return r[w.id];
  };
  const toggle = async (w: WishItem) => {
    setBusy(w.id);
    const t = await act(w, { action: taken[w.id] === "me" ? "leave" : "take" });
    // Des proches se groupent déjà : on propose de les rejoindre.
    if (t && isGroup(t)) setSharing(w);
    setBusy(null);
  };
  const openGroup = async (w: WishItem) => {
    setBusy(`groupe-${w.id}`);
    const t = await act(w, { action: "look" });
    if (t !== null && t !== "other") setSharing(w);
    setBusy(null);
  };
  const invitedItem = !mine && items.find((w) => w.id === invited);
  const joined = (w: WishItem) => { const t = taken[w.id]; return isGroup(t) && !!myShare(t); };

  const cards = items.map((w) => ({ w, shops: shopLinks(w.title, w.category, undefined, [w.url ?? "", ...(w.offers ?? []).map((o) => o.url)]).slice(0, 2) }));
  const count = `${items.length} idée${items.length > 1 ? "s" : ""}`;

  return (
    <>
      <Head>
        <title>{`${title} · Secret Santa`}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <Seo title={title} description={items.length ? `${count} de cadeau, avec où les trouver. Réserve la tienne, sans compte et sans doublon.` : "La liste se remplit bientôt."} path={`/liste/${code}`} image={image} imageAlt={`Un paquet cadeau et le titre : ${title}`} />
      <AppShell mood={paper.mood} publicPage top={
        <section className="overflow-hidden" style={{ background: paper.ground, color: paper.ink }}>
          <div className="mx-auto max-w-6xl px-5 pb-8 pt-[calc(1rem+env(safe-area-inset-top))] sm:px-6 md:px-8 md:pb-12">
            <Link href="/" className="inline-flex min-h-11 items-center font-display text-[22px]">Secret Santa</Link>
            <div className="grid items-center md:grid-cols-[1.25fr_1fr]">
              <div className="settle order-2 md:order-1">
                <h1 className="break-words font-display text-[clamp(2.9rem,12vw,6rem)] leading-[0.9] [text-wrap:balance]">{title}</h1>
                {items.length > 0 && <p className="mt-4 max-w-[42ch] text-[18px]">{mine ? "Voilà ce que voient tes proches. Eux peuvent réserver, et tu n'en sauras rien." : `Dis ce que tu offres, pour éviter les doublons. ${who} n'en saura rien, et tu n'as pas besoin de compte.`}</p>}
                {mine && <Link href="/wishlist" className={btnClass({ variant: isLight(paper) ? "primary" : "cream" }, "mt-6")}>Modifier ma liste</Link>}
              </div>
              <div className="order-1 -mt-6 flex justify-center md:order-2 md:mt-0">
                <Gift3D hero paper={paper} size={130} className="md:hidden" />
                <Gift3D hero paper={paper} size={210} turnable className="hidden md:block" />
              </div>
            </div>
          </div>
        </section>
      }>
        {!items.length ? <div className="mt-6"><Empty art="botte" title="Rien pour l'instant" text={mine ? "Ajoute tes envies, elles apparaîtront ici." : `${who} n'a pas encore noté d'envie. Garde le lien et repasse plus tard.`} /></div> : (
          <>
            {invitedItem && !joined(invitedItem) && (
              <section className="mt-6 flex flex-col gap-4 rounded-[28px] bg-santa-butter p-5 sm:flex-row sm:items-center sm:p-6">
                <div className="min-w-0 flex-1">
                  <h2 className="text-[19px] font-bold">On t&apos;invite à un cadeau commun</h2>
                  <p className="mt-1 max-w-[56ch] break-words">Des proches veulent offrir «&nbsp;{invitedItem.title}&nbsp;» à {name ?? "cette personne"}. Regarde qui participe, et ajoute ton montant si tu veux.</p>
                </div>
                <Btn variant="ink" loading={busy === `groupe-${invitedItem.id}`} onClick={() => openGroup(invitedItem)}><Users aria-hidden className="h-5 w-5" />Voir qui participe</Btn>
              </section>
            )}
            {!mine && !all && (
              <div className="mt-6 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-4">
                <Btn variant="secondary" loading={busy === "all"} onClick={showAll}><Eye aria-hidden className="h-5 w-5" />Voir ce qui est déjà pris</Btn>
                <p className="text-[15px] text-santa-ink/75">C&apos;est ta liste ? N&apos;y touche pas, tu gâcherais la surprise.</p>
              </div>
            )}
            <PaidNote shops={cards.flatMap((c) => c.shops)} className="mt-6 max-w-[70ch]" />
            <div className="settle mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {cards.map(({ w, shops }) => {
                const state = taken[w.id];
                const group = isGroup(state) ? state : null;
                const share = group && myShare(group);
                return <WishTag key={w.id} item={w}
                  extra={<>
                    {shops.length > 0 && state !== "other" && <p className="flex flex-wrap items-center gap-x-4 px-4 pb-3 text-[14px]">
                      <span className="text-santa-ink/70">Chercher sur</span>
                      {shops.map((s) => (
                        <a key={s.shop} href={s.url} target="_blank" rel={`noopener nofollow${s.paid ? " sponsored" : ""}`} className="inline-flex min-h-11 items-center gap-1.5 font-bold underline-offset-4 hover:underline">
                          {s.shop}{s.paid && <span className="font-normal">(rémunéré)</span>}<ExternalLink aria-hidden className="h-3.5 w-3.5" />
                        </a>
                      ))}
                    </p>}
                    {group && <GroupProgress group={group} className="px-4 pb-4" />}
                  </>}
                  footer={mine ? undefined : state === "other"
                    ? <span className="ml-auto flex min-h-11 items-center font-bold text-santa-ink/65">Déjà pris</span>
                    : group
                    ? <Btn size="sm" className="ml-auto" loading={busy === `groupe-${w.id}`} variant={share ? "green" : "secondary"} aria-label={`${share ? `Je participe, ${share.amount} €` : "Participer"} : ${w.title}`} onClick={() => openGroup(w)}><Users aria-hidden className="h-4 w-4" />{share ? `Je participe : ${share.amount} €` : "Participer"}</Btn>
                    : <div className="ml-auto flex flex-wrap justify-end gap-2">
                        {worthSharing(w) && <Btn size="sm" variant="ghost" loading={busy === `groupe-${w.id}`} aria-label={`L'offrir à plusieurs : ${w.title}`} onClick={() => openGroup(w)}><Users aria-hidden className="h-4 w-4" />L&apos;offrir à plusieurs</Btn>}
                        <Btn size="sm" loading={busy === w.id} variant={state ? "green" : "secondary"} aria-pressed={!!state} aria-label={`${state ? "Réservé par toi" : "Je l'offre"} : ${w.title}`} onClick={() => toggle(w)}>{state ? <><Check aria-hidden className="h-4 w-4" />Réservé par toi</> : "Je l'offre"}</Btn>
                      </div>} />;
              })}
            </div>
            {sharing && (
              <GroupSheet key={sharing.id} item={sharing} state={taken[sharing.id]} who={name ?? "cette personne"}
                url={`${window.location.origin}/liste/${code}?groupe=${sharing.id}`} onClose={() => setSharing(null)}
                onJoin={async (b) => {
                  const t = await act(sharing, { action: "join", ...b });
                  if (t === "other") setSharing(null);
                  return !!t && isGroup(t);
                }}
                onBuy={() => act(sharing, { action: "buy" })}
                onLeave={async () => { if ((await act(sharing, { action: "leave" })) !== null) setSharing(null); }} />
            )}
          </>
        )}
        {!mine && (
          <section className="mt-12 flex flex-col items-start gap-5 rounded-[32px] bg-santa-butter p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="flex-1">
              <h2 className="font-display text-[clamp(1.8rem,6vw,2.6rem)] leading-none">{birthday ? `Son anniversaire, c'est le ${sayDay(birthday)}` : "Tu veux penser à son anniversaire ?"}</h2>
              <p className="mt-3 max-w-[48ch] text-[17px]">{birthday ? "L'app peut te prévenir" : "Ajoute la date, et l'app te prévient"} deux semaines avant, avec le lien vers cette liste.</p>
            </div>
            <Link href={`/anniversaires?liste=${code}`} className={btnClass({ variant: "ink" })}><Cake aria-hidden className="h-5 w-5" />{birthday ? "Me le rappeler" : "Ajouter la date"}</Link>
          </section>
        )}
        {!mine && (
          <section className="mt-4 rounded-[32px] bg-santa-pink p-6 sm:p-8">
            <h2 className="font-display text-[clamp(1.8rem,6vw,2.6rem)] leading-none">Et toi, tu as envie de quoi ?</h2>
            <p className="mt-3 max-w-[48ch] text-[17px]">Écris ta liste en vrac, l&apos;app trouve les photos et les prix. C&apos;est gratuit.</p>
            <Link href="/wishlist" className={btnClass({}, "mt-5")}>Faire ma liste</Link>
          </section>
        )}
      </AppShell>
    </>
  );
}
