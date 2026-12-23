import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { CalendarPlus, Copy, LogOut, Mail, MessageCircle, Pencil, Plus, Send, Settings2, Share2, Trash2, X } from "lucide-react";
import AppShell, { BackLink } from "@/components/pwa/AppShell";
import { DRAW_TIME, DrawCelebration } from "@/components/pwa/DrawCelebration";
import { Leaving, PersonSheet, Unveil } from "@/components/pwa/GroupChanges";
import { Gift3D } from "@/components/pwa/Gift3D";
import { PaperPicker } from "@/components/pwa/PaperPicker";
import { MyAddress } from "@/components/pwa/PostalAddress";
import { ReminderCard } from "@/components/pwa/Reminders";
import { QuestionBox, questionsUrl, type Questions } from "@/components/pwa/Questions";
import { GiftsReady, MyGiftReady } from "@/components/pwa/GiftReady";
import { ShareLink } from "@/components/pwa/ShareLink";
import { Avatar, Btn, Card, Confirm, Field, Input, LoadError, Select, Sheet, Spinner, TextArea, Toggle, apiCall, btnClass, useApi } from "@/components/pwa/ui";
import { toast } from "@/hooks/use-toast";
import { downloadCalendar } from "@/lib/secret-santa/calendar";
import { daysUntil, dodos, formatBudget, formatDate } from "@/lib/secret-santa/format";
import { isLight, paperFor } from "@/lib/secret-santa/papers";
import { moodOf, OCCASION, WORDS, type Occasion } from "@/lib/secret-santa/occasions";
import { isoDay } from "@/lib/secret-santa/days";
import { DayField } from "@/components/pwa/DayField";
import { OccasionPicker } from "@/components/pwa/OccasionPicker";

interface Person {
  id: string; displayName: string; status: "INVITED" | "JOINED" | "DECLINED"; avatar: string | null; isMe: boolean; hasAccount: boolean;
  email?: string | null; household?: string | null; claimToken?: string | null; addressMissing?: boolean;
}
interface Detail {
  event: {
    id: string; name: string; description: string | null; imageUrl: string | null; occasion: Occasion; exchangeDate: string; signupDeadline: string | null;
    budgetMin: number | null; budgetMax: number | null; currency: string; location: string | null; isRemote: boolean;
    rules: string | null; status: "OPEN" | "DRAWN" | "DONE"; inviteCode: string; organizerName: string;
    unveiled: boolean; canUnveil: boolean;
  };
  isOrganizer: boolean;
  /** Pour l'organisateur, après le tirage. */
  gifts?: { ready: number; total: number } | null;
  recipientCount?: number;
  me: { id: string; status: string; giftPreferences: string | null; postalAddress: string | null; santaWaiting: boolean; giftReady: boolean | null } | null;
  participants: Person[];
  exclusions: Array<[string, string]>;
}
interface DrawCheck { feasible: boolean; reasons: string[]; fix: "households" | "exclusions" | "both" | null }

const fold = (x: string) => x.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const digits = (v: string) => v.replace(/\D/g, "");

export default function EventPage() {
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const { data, loading, failed, denied, reload } = useApi<Detail>(id ? `/api/v2/events/${id}` : null);
  const questions = useApi<Questions>(id ? questionsUrl(id) : null);
  const myself = useApi<{ displayName: string }>("/api/v2/me");
  const canCheck = !!data?.isOrganizer && data.event.status === "OPEN" && data.participants.filter((p) => p.status !== "DECLINED").length >= 3;
  const stamp = data ? `${data.participants.map((p) => `${p.id}${p.household ?? ""}${p.status}`).join()}${data.exclusions.join()}` : "";
  const check = useApi<DrawCheck>(canCheck ? `/api/v2/events/${id}/draw?v=${encodeURIComponent(stamp).slice(-900)}` : null);

  const [sheet, setSheet] = useState<null | "invite" | "draw" | "rules" | "message" | "edit" | "delete" | "unveil" | "leave">(null);
  const [person, setPerson] = useState<Person | null>(null);
  const [draw, setDraw] = useState<null | "drawing" | "done">(null);
  const [news, setNews] = useState<Parameters<typeof toast>[0] | null>(null);
  const [prefs, setPrefs] = useState<string | null>(null);
  const [names, setNames] = useState("");
  const [busy, setBusy] = useState(false);

  // Juste après la création, on ouvre directement l'invitation.
  const justCreated = router.query.created === "1";
  useEffect(() => {
    if (!justCreated || !data) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSheet("invite");
    void router.replace(`/evenements/${id}`, undefined, { shallow: true });
  }, [justCreated, data, id, router]);

  if (loading || questions.loading) return <AppShell back="/evenements"><Spinner /></AppShell>;
  if (failed || !data) return <AppShell back="/evenements"><LoadError onRetry={reload} denied={denied} /></AppShell>;

  const { event: e, isOrganizer, me, participants } = data;
  const paper = paperFor(e);
  const light = isLight(paper);
  const onPaper = light ? "primary" as const : "cream" as const;
  const open = e.status === "OPEN";
  const missed = open && daysUntil(e.exchangeDate) < 0;
  // Après le tirage, le groupe bouge encore jusqu'à ce que le secret soit levé.
  const settled = e.unveiled;
  const active = participants.filter((p) => p.status !== "DECLINED");
  const waiting = active.filter((p) => p.status === "INVITED");
  const missing = Math.max(0, 3 - active.length);
  const inviteUrl = `${typeof window === "undefined" ? "" : window.location.origin}/rejoindre/${e.inviteCode}`;
  const words = WORDS[moodOf(e.occasion)];
  const inviteText = `Rejoins mon ${words.game} « ${e.name} »`;
  const whatsapp = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
  const api = `/api/v2/events/${e.id}`;
  const blocked = !!check.data && !check.data.feasible;

  const copy = async (text: string, title = "Lien copié") => {
    try { await navigator.clipboard.writeText(text); toast({ title }); }
    catch { toast({ title: "Copie impossible", description: text, variant: "destructive" }); }
  };
  const share = async (url: string, text: string) => {
    if (navigator.share) await navigator.share({ title: e.name, text, url }).catch(() => {});
    else await copy(url);
  };
  const run = async (method: string, path: string, body?: unknown) => {
    setBusy(true);
    const r = await apiCall(`${api}${path}`, { method, body });
    if (r) await reload();
    setBusy(false);
    return !!r;
  };

  // Un prénom de la liste qui ressemble au mien, sans compte relié : sans doute moi.
  const mine = !me && myself.data ? participants.find((p) => p.claimToken && p.status === "INVITED" && fold(p.displayName).split(" ")[0] === fold(myself.data!.displayName).split(" ")[0]) : undefined;
  const joinSelf = async (claimToken?: string | null) => {
    setBusy(true);
    if (await apiCall(`/api/v2/join/${e.inviteCode}`, { method: "POST", body: { claimToken: claimToken ?? undefined } })) { toast({ title: "Tu participes au tirage" }); await reload(); }
    setBusy(false);
  };

  const launch = async () => {
    setSheet(null);
    setDraw("drawing");
    const [r] = await Promise.all([
      apiCall<{ count: number; relaxed?: string[]; missed?: string[] }>(`${api}/draw`, { method: "POST", body: { relax: blocked } }),
      new Promise((res) => setTimeout(res, DRAW_TIME)),
    ]);
    if (!r) return setDraw(null);
    await reload();
    setDraw("done");
    // Dit en quittant la scène du tirage, qui couvre tout l'écran.
    if (r.missed?.length) setNews({ title: "Tout le monde n'est pas prévenu", description: `Le tirage est bon, mais le message n'est pas parti pour : ${r.missed.join(", ")}. Préviens-les toi-même.`, variant: "destructive", duration: 30_000 });
    else if (r.relaxed?.length) setNews({ title: "Une règle a été assouplie", description: "Sans ça, le tirage était impossible avec ce groupe." });
  };

  const addNames = async () => {
    const list = names.split(/[,;\n]+/).map((n) => n.trim()).filter(Boolean);
    setBusy(true);
    const left = [...list];
    for (const name of list) {
      if (!(await apiCall(`${api}/participants`, { method: "POST", body: { name } }))) break;
      left.shift();
    }
    setNames(left.join(", "));
    await reload();
    setBusy(false);
  };

  // Une seule action principale, selon l'étape du groupe et le rôle.
  const main = settled ? { title: me?.santaWaiting ? "Qui t'a gâté ?" : "C'était bien ?", text: "Le secret est levé. Les mots et les photos de tout le groupe sont dans les souvenirs.", cta: <><Link href={`/evenements/${e.id}/jour-j`} className={btnClass({ variant: onPaper })}>{me?.santaWaiting ? `Mon ${words.santa}` : "Voir les souvenirs"}</Link>{isOrganizer && <Link href={`/evenements/nouveau?from=${e.id}`} className={btnClass({ variant: light ? "secondary" : "ink" })}>Refaire un tour avec eux</Link>}</> }
    : missed ? { title: "La date est passée", text: isOrganizer ? "Le tirage n'a pas eu lieu. Choisis une nouvelle date et c'est reparti." : `Le tirage n'a pas eu lieu. ${e.organizerName} peut choisir une nouvelle date.`, cta: isOrganizer ? <Btn variant={onPaper} onClick={() => setSheet("edit")}>Changer la date</Btn> : null }
    : e.canUnveil ? { title: "C'est le jour J", text: isOrganizer ? "Une fois tous les cadeaux ouverts, lève le secret : chacun saura qui l'a gâté." : `Quand tous les cadeaux seront ouverts, ${e.organizerName} lèvera le secret.`, cta: <>{isOrganizer && <Btn variant={onPaper} onClick={() => setSheet("unveil")}>Lever le secret</Btn>}{me && <Link href={`/evenements/${e.id}/tirage`} className={btnClass({ variant: isOrganizer ? (light ? "secondary" : "ink") : onPaper })}>Voir à qui j&apos;offre</Link>}</> }
    : !open ? (me
      ? { title: dodos(e.exchangeDate), text: "Le tirage est fait. Ton paquet n'attend que toi.", cta: <Link href={`/evenements/${e.id}/tirage`} className={btnClass({ variant: onPaper })}>Voir à qui j&apos;offre</Link> }
      : { title: "C'est tiré", text: "Chacun a reçu son nom de son côté.", cta: null })
    : isOrganizer ? (missing > 0
      ? { title: `Encore ${missing} pour jouer`, text: "Il faut au moins trois personnes pour lancer le tirage.", cta: <Btn variant={onPaper} onClick={() => setSheet("invite")}><Share2 className="h-5 w-5" />Inviter</Btn> }
      : { title: "Prêt à tirer", text: waiting.length ? `${active.length} dans la boîte, dont ${waiting.length} sans réponse.` : `${active.length} dans la boîte, tout le monde a rejoint.`, cta: <><Btn variant={onPaper} onClick={() => setSheet("draw")}>Lancer le tirage</Btn><Btn variant={light ? "secondary" : "ink"} onClick={() => setSheet("invite")}><Share2 className="h-5 w-5" />Inviter</Btn></> })
    : { title: "Tu es dans la boîte", text: `${e.organizerName} lancera le tirage. En attendant, aide ton ${words.santa}.`, cta: <Link href="/wishlist" className={btnClass({ variant: onPaper })}>Noter mes envies</Link> };

  const hero = (
    <section className="overflow-hidden" style={{ background: paper.ground, color: paper.ink }}>
      <div className="mx-auto max-w-6xl px-5 pb-8 pt-[calc(1rem+env(safe-area-inset-top))] sm:px-6 md:px-8 md:pb-12 md:pt-6">
        <div className="flex items-center gap-3">
          <BackLink href="/evenements" />
          <h1 className="min-w-0 flex-1 truncate text-[18px] font-bold">{e.name}</h1>
          {isOrganizer && !settled && <Btn size="sm" variant="secondary" aria-label="Modifier le groupe" className="px-3 sm:px-4" onClick={() => setSheet("edit")}><Pencil className="h-4 w-4" /><span className="hidden sm:inline">Modifier</span></Btn>}
        </div>
        <div className="grid items-center md:grid-cols-[1.25fr_1fr]">
          <div className="settle order-2 md:order-1">
            <p className="font-display text-[clamp(3rem,13vw,6.5rem)] leading-[0.9] [text-wrap:balance]">{main.title}</p>
            <p className="mt-4 max-w-[40ch] text-[18px]">{main.text}</p>
            {main.cta && <div className="mt-6 flex flex-wrap gap-3">{main.cta}</div>}
          </div>
          <div className="order-1 -mt-5 flex min-h-[261px] justify-center md:order-2 md:m-0 md:min-h-[400px]">
            {/* Pendant le tirage, la scène a son propre paquet. */}
            {!draw && <Gift3D hero paper={paper} size={150} className="md:hidden" />}
            {!draw && <Gift3D hero paper={paper} size={230} turnable className="hidden md:block" />}
          </div>
        </div>
      </div>
    </section>
  );

  const pName = (pid: string) => participants.find((p) => p.id === pid)?.displayName ?? "?";

  return (
    <AppShell mood={moodOf(e.occasion)} title={e.name} top={hero}>
      <div className="mt-6 grid items-start gap-6 lg:mt-10 lg:grid-cols-[1.5fr_1fr] lg:gap-8">
        <div className="space-y-6">
          {me && questions.data && <QuestionBox eventId={e.id} data={questions.data} reload={questions.reload} />}
          {me && me.giftReady !== null && !settled && <MyGiftReady eventId={e.id} ready={me.giftReady} reload={reload} />}
          {data.gifts && data.gifts.total > 0 && !settled && <GiftsReady {...data.gifts} />}
          {me && e.isRemote && (me.postalAddress || !settled) && <MyAddress eventId={e.id} address={me.postalAddress} reload={reload} />}
          {me && !settled && <ReminderCard />}
          {isOrganizer && !me && open && (
            <Card className="!bg-santa-butter">
              <p className="text-[19px] font-bold">{mine ? `« ${mine.displayName} », c'est toi ?` : "Et toi, tu joues ?"}</p>
              <p className="mt-1">{mine ? "Relie ce prénom à ton compte pour pouvoir ouvrir ton paquet." : "Pour l'instant tu organises sans offrir ni recevoir de cadeau."}</p>
              <Btn className="mt-4" loading={busy} onClick={() => joinSelf(mine?.claimToken)}>{mine ? "Oui, c'est moi" : "Je joue aussi"}</Btn>
            </Card>
          )}

          <Card>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-[28px] leading-none">{active.length} participant{active.length > 1 ? "s" : ""}</h2>
              {isOrganizer && open && waiting.some((p) => p.email) && (
                <Btn size="sm" variant="ghost" disabled={busy} onClick={async () => { const r = await apiCall<{ sent: number }>(`${api}/participants`, { method: "PATCH", body: { action: "remind" } }); if (r) toast(r.sent ? { title: `${r.sent} relance${r.sent > 1 ? "s" : ""} envoyée${r.sent > 1 ? "s" : ""}` } : { title: "Aucun e-mail n'est parti", description: "Partage plutôt le lien du groupe.", variant: "destructive" }); }}><Send className="h-4 w-4" />Relancer</Btn>
              )}
            </div>
            <ul className="mt-4 divide-y-2 divide-dashed divide-santa-ink/10">
              {participants.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3">
                  <Avatar name={p.displayName} src={p.avatar} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[17px] font-bold">{p.displayName}{p.isMe && <span className="font-normal text-santa-ink/65"> (toi)</span>}</p>
                    <p className={`text-[14px] ${p.status === "JOINED" ? "text-santa-green" : "text-santa-ink/65"}`}>{p.status === "JOINED" ? `A rejoint${p.addressMissing && !settled ? ", adresse à donner" : ""}` : p.status === "DECLINED" ? "Ne participe pas" : "Pas encore rejoint"}</p>
                  </div>
                  {isOrganizer && p.claimToken && p.status !== "DECLINED" && (
                    <Btn size="sm" variant="secondary" aria-label={`Envoyer son lien personnel à ${p.displayName}`} onClick={() => share(`${inviteUrl}?p=${encodeURIComponent(p.claimToken!)}`, `${p.displayName}, voici ta place dans ${e.occasion === "NOEL" ? "le Secret Santa" : "l'échange de cadeaux"} « ${e.name} »`)}>Son lien</Btn>
                  )}
                  {isOrganizer && !settled && !p.isMe && p.status !== "DECLINED" && <button type="button" aria-label={`Modifier ${p.displayName}`} onClick={() => setPerson(p)} className="flex h-11 w-9 items-center justify-center rounded-full text-santa-ink/60 hover:bg-santa-blush hover:text-santa-ink"><Settings2 className="h-5 w-5" /></button>}
                </li>
              ))}
            </ul>
            {isOrganizer && open && (
              <form className="mt-3 flex gap-2" onSubmit={(ev) => { ev.preventDefault(); void addNames(); }}>
                <Input aria-label="Ajouter des prénoms" placeholder="Camille, Hugo…" value={names} onChange={(ev) => setNames(ev.target.value)} autoComplete="off" />
                <Btn type="submit" variant="green" className="px-5" aria-label="Ajouter" loading={busy && !!names} disabled={!names.trim()}><Plus className="h-5 w-5" /></Btn>
              </form>
            )}
            {isOrganizer && open && (
              <div className="mt-5 border-t-2 border-dashed border-santa-ink/10 pt-5">
                <p className="mb-3 font-bold">Ou envoie le lien, chacun s&apos;ajoute tout seul</p>
                <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                  <a href={whatsapp(`${inviteText} : ${inviteUrl}`)} target="_blank" rel="noopener noreferrer" className={btnClass({ variant: "green", block: true })}><MessageCircle className="h-5 w-5" />Inviter sur WhatsApp</a>
                  <Btn variant="secondary" onClick={() => copy(inviteUrl)}><Copy className="h-5 w-5" />Copier le lien</Btn>
                </div>
              </div>
            )}
          </Card>

          {me && open && (
            <Card>
              <h2 className="font-display text-[26px] leading-tight">Un mot pour ton {words.santa}</h2>
              <p className="mb-4 mt-1 text-santa-ink/75">Seule la personne qui te tire le lira.</p>
              <TextArea aria-label={`Un mot pour ton ${words.santa}`} maxLength={1000} value={prefs ?? me.giftPreferences ?? ""} onChange={(ev) => setPrefs(ev.target.value)} placeholder="Chocolat noir oui, parfum non. Je fais du 42." />
              <div className="mt-4 flex flex-wrap gap-2">
                <Btn size="sm" disabled={prefs === null} loading={busy && prefs !== null} onClick={async () => { if (await run("POST", "/me", { action: "preferences", giftPreferences: prefs })) { setPrefs(null); toast({ title: "C'est noté" }); } }}>Enregistrer</Btn>
                <Link href="/wishlist" className={btnClass({ variant: "ghost", size: "sm" })}>Remplir ma liste d&apos;envies</Link>
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="!bg-santa-cream">
            <dl className="space-y-4 text-[17px]">
              <div><dt className="text-[14px] text-santa-ink/70">Échange</dt><dd className="font-bold first-letter:uppercase">{formatDate(e.exchangeDate, { weekday: "long", day: "numeric", month: "long" })}</dd></div>
              <div><dt className="text-[14px] text-santa-ink/70">Budget</dt><dd className="font-bold">{formatBudget(e.budgetMin, e.budgetMax, e.currency)}</dd></div>
              <div><dt className="text-[14px] text-santa-ink/70">Lieu</dt><dd className="break-words font-bold">{e.isRemote ? "À distance, par la poste" : e.location || "À décider"}</dd></div>
              <div><dt className="text-[14px] text-santa-ink/70">Organise</dt><dd className="font-bold">{isOrganizer ? "Toi" : e.organizerName}</dd></div>
              {e.signupDeadline && open && <div><dt className="text-[14px] text-santa-ink/70">Inscriptions jusqu&apos;au</dt><dd className="font-bold">{formatDate(e.signupDeadline)}</dd></div>}
            </dl>
            {(e.description || e.rules) && <p className="mt-4 whitespace-pre-wrap break-words border-t-2 border-dashed border-santa-ink/15 pt-4">{[e.description, e.rules].filter(Boolean).join("\n\n")}</p>}
            {!settled && !missed && <Btn size="sm" variant="secondary" className="mt-5" onClick={() => downloadCalendar(e, inviteUrl)}><CalendarPlus className="h-4 w-4" />Mettre dans mon agenda</Btn>}
          </Card>
          {(isOrganizer || (me && !settled)) && (
            <div className="flex flex-col items-start gap-1">
              {isOrganizer && open && <Btn variant="ghost" onClick={() => setSheet("rules")}><Settings2 className="h-5 w-5" />Qui ne doit pas se tirer</Btn>}
              {isOrganizer && <Btn variant="ghost" onClick={() => setSheet("message")}><Mail className="h-5 w-5" />Écrire au groupe</Btn>}
              {me && !settled && <Btn variant="ghost" onClick={() => setSheet("leave")}><LogOut className="h-5 w-5" />{isOrganizer ? "Ne plus jouer" : "Quitter le groupe"}</Btn>}
              {isOrganizer && <Btn variant="ghost" onClick={() => setSheet("delete")}><Trash2 className="h-5 w-5" />Supprimer le groupe</Btn>}
            </div>
          )}
        </div>
      </div>

      <Sheet open={sheet === "invite"} onClose={() => setSheet(null)} title="Fais passer le lien">
        <p className="mb-5 text-[17px]">Chacun l&apos;ouvre, se connecte et rejoint la boîte. Pour quelqu&apos;un sans compte, ajoute son prénom à la liste et envoie-lui « Son lien ».</p>
        <ShareLink url={inviteUrl} title={e.name} text={inviteText} />
      </Sheet>

      <Sheet open={sheet === "draw"} onClose={() => setSheet(null)} title={blocked ? "Ça coince" : "On tire ?"}>
        {blocked && check.data ? (
          <div className="space-y-3 text-[17px]">
            {check.data.reasons.map((r) => <p key={r}>{r}</p>)}
            <div className="flex flex-col gap-2 pt-3">
              <Btn onClick={() => setSheet("rules")}>Revoir les règles</Btn>
              <Btn variant="secondary" onClick={launch}>Tirer en assouplissant les règles</Btn>
            </div>
          </div>
        ) : (
          <>
            <p className="text-[17px]">Après le tirage, plus personne ne peut s&apos;ajouter. Si quelqu&apos;un se désiste, tu pourras le retirer ou le remplacer sans tout refaire.</p>
            {waiting.length > 0 && <p className="mt-3 rounded-[20px] bg-santa-butter p-4">{waiting.map((p) => p.displayName).join(", ")} {waiting.length > 1 ? "n'ont" : "n'a"} pas encore rejoint, mais {waiting.length > 1 ? "seront tirés" : "sera tiré"} quand même. Pense à envoyer {waiting.length > 1 ? "à chacun son lien" : "son lien"} ensuite.</p>}
            <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse"><Btn onClick={launch}>Lancer le tirage</Btn><Btn variant="ghost" onClick={() => setSheet(null)}>Pas encore</Btn></div>
          </>
        )}
      </Sheet>

      {sheet === "rules" && <RulesSheet onClose={() => setSheet(null)} people={active} exclusions={data.exclusions} pName={pName} busy={busy} check={check.data} run={run} />}
      {sheet === "message" && <MessageSheet onClose={() => setSheet(null)} api={api} count={data.recipientCount ?? 0} />}
      {sheet === "edit" && <EditSheet onClose={() => setSheet(null)} event={e} drawn={!open} busy={busy} run={run} />}
      <Confirm open={sheet === "delete"} onClose={() => setSheet(null)} title="Supprimer le groupe ?" text="Le groupe, la liste des participants et le tirage seront effacés pour tout le monde." action="Supprimer"
        onConfirm={async () => { if (await apiCall(api, { method: "DELETE" })) await router.replace("/evenements"); }} />

      {person && <PersonSheet key={person.id} person={person} api={api} drawn={!open} link={person.claimToken ? `${inviteUrl}?p=${encodeURIComponent(person.claimToken)}` : null} onCopy={copy} onClose={() => setPerson(null)} onChanged={reload} />}
      <Leaving open={sheet === "leave"} onClose={() => setSheet(null)} api={api} drawn={!open} organizer={isOrganizer} onLeft={async () => { if (isOrganizer) await reload(); else await router.replace("/evenements"); }} />
      <Unveil open={sheet === "unveil"} onClose={() => setSheet(null)} api={api} onDone={async () => { if (me) await router.push(`/evenements/${e.id}/jour-j`); else await reload(); }} />

      {draw && <DrawCelebration paper={paper} people={active.map((p) => ({ name: p.displayName, me: p.id === me?.id }))} done={draw === "done"} continueLabel={me ? "Ouvrir mon paquet" : "Revenir au groupe"}
        onContinue={() => { if (news) toast(news); if (me) void router.push(`/evenements/${e.id}/tirage`); else setDraw(null); }} />}
    </AppShell>
  );
}

type Run = (method: string, path: string, body?: unknown) => Promise<boolean>;

function RulesSheet({ onClose, people, exclusions, pName, busy, check, run }: { onClose: () => void; people: Person[]; exclusions: Array<[string, string]>; pName: (id: string) => string; busy: boolean; check: DrawCheck | null; run: Run }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const homes = Array.from(people.reduce((m, p) => (p.household ? m.set(p.household, [...(m.get(p.household) ?? []), p]) : m), new Map<string, Person[]>()));
  const row = "flex items-center gap-3 rounded-[20px] bg-white py-2 pl-4 pr-2";
  const del = "flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-santa-blush";
  return (
    <Sheet open onClose={onClose} title="Qui ne doit pas se tirer">
      <p className="mb-5 text-[17px]">Pratique pour les couples, ou pour deux personnes qui s&apos;offrent déjà quelque chose.</p>
      <div className="grid grid-cols-2 gap-2">
        {([[a, setA, "Première personne", b], [b, setB, "Deuxième personne", a]] as const).map(([v, set, label, other]) => (
          <Select key={label} aria-label={label} value={v} onChange={(ev) => set(ev.target.value)}>
            <option value="">Choisir…</option>
            {people.filter((p) => p.id !== other).map((p) => <option key={p.id} value={p.id}>{p.displayName}</option>)}
          </Select>
        ))}
      </div>
      <Btn block className="mt-3" disabled={!a || !b} loading={busy} onClick={async () => { if (await run("PATCH", "/participants", { action: "exclusion", aId: a, bId: b })) { setA(""); setB(""); } }}>Les séparer</Btn>
      <div className="mt-5 space-y-2">
        {exclusions.map(([x, y]) => (
          <div key={`${x}-${y}`} className={row}><span className="min-w-0 flex-1 break-words"><b>{pName(x)}</b> et <b>{pName(y)}</b></span>
            <button type="button" className={del} disabled={busy} aria-label={`Ne plus séparer ${pName(x)} et ${pName(y)}`} onClick={() => run("PATCH", "/participants", { action: "exclusion", aId: x, bId: y, remove: true })}><X className="h-5 w-5" /></button></div>
        ))}
        {homes.map(([h, members]) => (
          <div key={h} className={row}><span className="min-w-0 flex-1 break-words"><b>Foyer {h}</b> : {members.map((m) => m.displayName).join(", ")}</span>
            <button type="button" className={del} disabled={busy} aria-label={`Retirer le foyer ${h}`} onClick={async () => { for (const m of members) if (!(await run("PATCH", "/participants", { participantId: m.id, household: "" }))) break; }}><X className="h-5 w-5" /></button></div>
        ))}
      </div>
      {check && !check.feasible && <div role="alert" className="mt-5 space-y-1 rounded-[20px] bg-santa-butter p-4"><p className="font-bold">Avec ces règles, aucun tirage n&apos;est possible.</p>{check.reasons.map((r) => <p key={r}>{r}</p>)}</div>}
    </Sheet>
  );
}

function MessageSheet({ onClose, api, count }: { onClose: () => void; api: string; count: number }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    const r = await apiCall<{ sent: number; failed: number }>(`${api}/announcements`, { method: "POST", body: { message: text } });
    setBusy(false);
    if (!r) return;
    toast(r.sent ? { title: `Envoyé à ${r.sent} personne${r.sent > 1 ? "s" : ""}`, description: r.failed ? `${r.failed} envoi${r.failed > 1 ? "s" : ""} en échec.` : undefined } : { title: "Le message n'est pas parti", variant: "destructive" });
    if (r.sent) onClose();
  };
  return (
    <Sheet open onClose={onClose} title="Écrire au groupe">
      {count ? (
        <>
          <Field label="Ton message" hint={`Part à ${count} personne${count > 1 ? "s" : ""}, par e-mail et en notification sur les téléphones qui l'acceptent.`}><TextArea rows={5} maxLength={1200} value={text} onChange={(e) => setText(e.target.value)} placeholder="On se retrouve à 18 h chez Mamie. N'oubliez pas vos cadeaux !" /></Field>
          <Btn block className="mt-5" loading={busy} disabled={!text.trim()} onClick={send}><Send className="h-5 w-5" />Envoyer</Btn>
        </>
      ) : <p className="text-[17px]">Personne n&apos;a encore d&apos;adresse e-mail dans ce groupe. Les adresses arrivent quand les participants rejoignent avec leur compte.</p>}
    </Sheet>
  );
}

function EditSheet({ onClose, event: e, drawn, busy, run }: { onClose: () => void; event: Detail["event"]; drawn: boolean; busy: boolean; run: Run }) {
  // L'échange ne peut pas reculer dans le passé.
  const earliest = [isoDay(new Date()), isoDay(new Date(e.exchangeDate))].sort()[0];
  const [f, setF] = useState({
    name: e.name, occasion: e.occasion, paper: paperFor(e).id, exchangeDate: isoDay(new Date(e.exchangeDate)),
    budgetMin: e.budgetMin?.toString() ?? "", budgetMax: e.budgetMax?.toString() ?? "", location: e.location ?? "", isRemote: e.isRemote, description: e.description ?? "",
  });
  const bad = !!f.budgetMin && !!f.budgetMax && +f.budgetMin > +f.budgetMax;
  return (
    <Sheet open onClose={onClose} title="Modifier le groupe">
        <form className="space-y-5" onSubmit={async (ev) => {
          ev.preventDefault();
          const { paper, exchangeDate, ...rest } = f;
          if (await run("PATCH", "", { ...rest, imageUrl: `paper:${paper}`, exchangeDate: exchangeDate === isoDay(new Date(e.exchangeDate)) ? undefined : new Date(`${exchangeDate}T18:00:00`).toISOString() })) onClose();
        }}>
          <Field label="Nom"><Input required maxLength={120} value={f.name} onChange={(ev) => setF({ ...f, name: ev.target.value })} /></Field>
          <OccasionPicker value={f.occasion} onChange={(occasion) => setF({ ...f, occasion, paper: moodOf(occasion) === moodOf(f.occasion) ? f.paper : OCCASION[occasion].paper })} />
          <PaperPicker mood={moodOf(f.occasion)} value={f.paper} onChange={(paper) => setF({ ...f, paper })} />
          <DayField label="Date de l'échange" min={earliest} value={f.exchangeDate} onChange={(exchangeDate) => setF({ ...f, exchangeDate })} />
          {!drawn && <div className="grid grid-cols-2 gap-3">
            <Field label="Budget min"><Input inputMode="numeric" value={f.budgetMin} onChange={(ev) => setF({ ...f, budgetMin: digits(ev.target.value) })} /></Field>
            <Field label="Budget max" error={bad ? "Plus petit que le minimum." : null}><Input inputMode="numeric" value={f.budgetMax} onChange={(ev) => setF({ ...f, budgetMax: digits(ev.target.value) })} /></Field>
          </div>}
          <Toggle label="Échange à distance" hint={`Les cadeaux partent par la poste. Chacun donne son adresse, lue par son ${WORDS[moodOf(f.occasion)].santa} seulement.`} checked={f.isRemote} onChange={(isRemote) => setF({ ...f, isRemote })} />
          {!f.isRemote && <Field label="Lieu"><Input maxLength={300} value={f.location} onChange={(ev) => setF({ ...f, location: ev.target.value })} placeholder="Chez Mamie, à 19 h" /></Field>}
          <Field label="Un mot pour le groupe"><TextArea maxLength={2000} value={f.description} onChange={(ev) => setF({ ...f, description: ev.target.value })} /></Field>
          {drawn && <p className="rounded-[20px] bg-santa-butter p-4">Le tirage ne bouge pas. Si tu changes la date ou le lieu, tout le groupe est prévenu. Le budget, lui, reste fixé : des cadeaux sont peut-être déjà achetés.</p>}
          <Btn type="submit" block loading={busy} disabled={bad || !f.name.trim() || !f.exchangeDate}>Enregistrer</Btn>
        </form>
    </Sheet>
  );
}
