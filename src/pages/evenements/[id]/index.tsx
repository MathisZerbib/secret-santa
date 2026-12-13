import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { AnimatePresence, useReducedMotion } from "framer-motion";
import QRCode from "react-qr-code";
import { Check, Plus, Share2, Copy, Link2, Trash2, Send, UserPlus, MessageCircle, QrCode, Calendar, CalendarPlus, MapPin, Wallet, Mail, ChevronDown } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Avatar, Badge, Btn, Card, Field, Input, Select, Spinner, TextArea, apiCall, useApi } from "@/components/pwa/ui";
import { toast } from "@/hooks/use-toast";
import AnimatedList from "@/components/bits/AnimatedList";
import ClickSpark from "@/components/bits/ClickSpark";
import { DrawCelebration } from "@/components/pwa/DrawCelebration";
import { Velvet } from "@/components/pwa/Velvet";
import { EVENT_STATUS, formatBudget, formatDate, countdownLabel } from "@/lib/secret-santa/format";

interface Detail {
  event: {
    id: string; name: string; description: string | null; exchangeDate: string; signupDeadline: string | null;
    budgetMin: number | null; budgetMax: number | null; currency: string; location: string | null; isRemote: boolean;
    rules: string | null; status: "OPEN" | "DRAWN" | "DONE"; inviteCode: string; organizerName: string;
  };
  isOrganizer: boolean;
  emailRecipientCount?: number;
  me: { id: string; status: string; giftPreferences: string | null } | null;
  participants: Array<{
    id: string; displayName: string; status: string; avatar: string | null; isMe: boolean; hasAccount: boolean;
    email?: string | null; household?: string | null; claimToken?: string | null;
  }>;
  exclusions?: Array<[string, string]>;
}
interface DrawCheck { feasible: boolean; reasons: string[]; fix: "households" | "exclusions" | "both" | null }

const P_STATUS: Record<string, { label: string; cls: string }> = {
  JOINED: { label: "Inscrit", cls: "bg-emerald-100 text-emerald-800" },
  INVITED: { label: "Pas encore inscrit", cls: "bg-amber-100 text-amber-800" },
  DECLINED: { label: "A décliné", cls: "bg-stone-200 text-stone-600" },
};

function EventPage() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const id = router.query.id as string | undefined;
  const { data, loading, reload } = useApi<Detail>(id ? `/api/v2/events/${id}` : null);
  const [showQr, setShowQr] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [confirmDraw, setConfirmDraw] = useState(false);
  const [drawPhase, setDrawPhase] = useState<"drawing" | "done" | null>(null);
  const [add, setAdd] = useState({ name: "", email: "", household: "" });
  const [householdParticipantId, setHouseholdParticipantId] = useState("");
  const [householdName, setHouseholdName] = useState("");
  const [prefs, setPrefs] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [sendingAnnouncement, setSendingAnnouncement] = useState(false);
  const [announcementCooling, setAnnouncementCooling] = useState(false);
  const myself = useApi<{ displayName: string }>("/api/v2/me");
  const canCheck = !!data?.isOrganizer && data.event.status === "OPEN" && data.participants.filter((p) => p.status !== "DECLINED").length >= 3;
  const check = useApi<DrawCheck>(canCheck && id ? `/api/v2/events/${id}/draw?v=${data?.participants.length}-${data?.exclusions?.length}-${data?.participants.map((p) => p.household ?? "").join("|")}` : null);
  const [exA, setExA] = useState("");
  const [exB, setExB] = useState("");

  useEffect(() => {
    if (!announcementCooling) return;
    const timer = window.setTimeout(() => setAnnouncementCooling(false), 60_000);
    return () => window.clearTimeout(timer);
  }, [announcementCooling]);

  if (loading || !data) return <AppShell title="" back="/evenements">{loading ? <Spinner /> : null}</AppShell>;
  const { event: e, isOrganizer, me, participants } = data;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const inviteUrl = `${origin}/rejoindre/${e.inviteCode}`;
  const active = participants.filter((p) => p.status !== "DECLINED");
  const pending = participants.filter((p) => p.status === "INVITED");
  const st = EVENT_STATUS[e.status];

  const copy = async (text: string, msg = "Lien copié !") => {
    await navigator.clipboard.writeText(text);
    toast({ title: msg });
  };
  const share = async () => {
    const text = `🎁 Rejoins mon Secret Santa « ${e.name} » !`;
    if (navigator.share) await navigator.share({ title: e.name, text, url: inviteUrl }).catch(() => {});
    else copy(inviteUrl);
  };
  const whatsapp = () =>
    window.open(`https://wa.me/?text=${encodeURIComponent(`🎁 Rejoins mon Secret Santa « ${e.name} » : ${inviteUrl}`)}`, "_blank");
  const addToCalendar = () => {
    const escape = (value: string) => value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
    const day = (value: Date) => `${value.getFullYear()}${String(value.getMonth() + 1).padStart(2, "0")}${String(value.getDate()).padStart(2, "0")}`;
    const start = new Date(e.exchangeDate);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const description = [
      e.description,
      `Budget : ${formatBudget(e.budgetMin, e.budgetMax, e.currency)}`,
      `Invitation : ${inviteUrl}`,
    ].filter(Boolean).join("\\n");
    const lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Secret Santa//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "BEGIN:VEVENT", `UID:${e.id}@secret-santa`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z")}`,
      `DTSTART;VALUE=DATE:${day(start)}`, `DTEND;VALUE=DATE:${day(end)}`, `SUMMARY:${escape(`Secret Santa · ${e.name}`)}`,
      `DESCRIPTION:${escape(description)}`,
      ...(e.location ? [`LOCATION:${escape(e.location)}`] : []), `URL:${escape(inviteUrl)}`,
      "END:VEVENT", "END:VCALENDAR",
    ];
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${e.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "secret-santa"}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const firstName = (myself.data?.displayName ?? "").split(" ")[0];
  const norm = (x: string) => x.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const selfMatch = !me && firstName ? participants.find((p) => !p.hasAccount && p.claimToken && norm(p.displayName).split(" ")[0] === norm(firstName)) : undefined;
  const joinSelf = async (claimToken?: string) => {
    if (await apiCall(`/api/v2/join/${e.inviteCode}`, { method: "POST", body: { claimToken } })) {
      toast({ title: "C'est fait, tu participes au tirage." });
      reload();
    }
  };

  const doDraw = async (relax = false) => {
    setDrawing(true);
    setDrawPhase("drawing");
    const [r] = await Promise.all([
      apiCall<{ count: number; relaxed?: string[] }>(`/api/v2/events/${e.id}/draw`, { method: "POST", body: { relax } }),
      new Promise((res) => setTimeout(res, reduceMotion ? 700 : 4200)),
    ]);
    setDrawing(false);
    setConfirmDraw(false);
    if (r) {
      const relaxedLabels: Record<string, string> = { households: "foyers", exclusions: "exclusions", previousEdition: "attributions de l’édition précédente" };
      const relaxedText = r.relaxed?.length ? ` Règles adaptées : ${r.relaxed.map((rule) => relaxedLabels[rule] ?? rule).join(", ")}.` : "";
      toast({ title: "🎉 Tirage effectué !", description: `${r.count} participants ont reçu leur Secret Santa.${relaxedText}` });
      await reload();
      setDrawPhase("done");
    } else setDrawPhase(null);
  };

  const sendAnnouncement = async () => {
    if (!id || !announcement.trim() || !data.emailRecipientCount) return;
    setSendingAnnouncement(true);
    const result = await apiCall<{ sent: number; failed: number; recipientCount: number; sentAt: string }>(
      `/api/v2/events/${id}/announcements`,
      { method: "POST", body: { message: announcement } },
    );
    setSendingAnnouncement(false);
    if (!result) return;
    setAnnouncement("");
    if (result.sent > 0) setAnnouncementCooling(true);
    toast({
      title: result.sent ? `Message envoyé à ${result.sent} personne${result.sent > 1 ? "s" : ""}` : "Aucun message envoyé",
      description: result.failed ? `${result.failed} e-mail(s) n'ont pas pu partir.` : undefined,
      variant: result.sent ? "default" : "destructive",
    });
  };

  const inviteBody = (
    <div className="space-y-3">
      <Btn block onClick={share}><Share2 className="h-5 w-5" />Envoyer le lien du groupe</Btn>
      <div className="grid grid-cols-3 gap-2 text-xs font-semibold">
        {[
          { icon: MessageCircle, label: "WhatsApp", on: whatsapp },
          { icon: Copy, label: "Copier le lien", on: () => copy(inviteUrl) },
          { icon: QrCode, label: "QR code", on: () => setShowQr(!showQr) },
        ].map((x) => (
          <button key={x.label} onClick={x.on} className="flex flex-col items-center gap-1 rounded-2xl bg-white/70 py-3 shadow-[inset_0_1px_0_#fff]">
            <x.icon className="h-5 w-5 text-santa-red" />{x.label}
          </button>
        ))}
      </div>
      {showQr && (
        <div className="flex justify-center rounded-2xl bg-white p-4 ring-1 ring-stone-100">
          <QRCode value={inviteUrl} size={180} />
        </div>
      )}
      <p className="text-xs text-stone-500">Chacun ouvre le lien, se connecte et appuie sur « Je participe ». Tu le verras passer en « Inscrit » ci-dessous.</p>
    </div>
  );

  const blocked = !!check.data && !check.data.feasible;
  const refresh = () => { reload(); };
  const pName = (pid: string) => participants.find((p) => p.id === pid)?.displayName ?? "?";
  const households = Array.from(
    participants.reduce((m, p) => (p.household ? m.set(p.household, [...(m.get(p.household) ?? []), p]) : m), new Map<string, typeof participants>())
  );
  const exclusions = data.exclusions ?? [];

  const drawBody = (
    <div className="space-y-3">
      {blocked && check.data && (
        <div className="space-y-2 rounded-2xl bg-rose-50 p-4 text-sm text-rose-950">
          <p className="font-bold">Avec ces règles, le tirage est impossible.</p>
          {check.data.reasons.map((t) => <p key={t}>{t}</p>)}
          <p className="pt-1 font-semibold">
            Deux solutions : {check.data.fix === "households" ? "retirer un foyer" : check.data.fix === "exclusions" ? "retirer une exclusion" : "retirer des foyers ou des exclusions"} dans « Règles du tirage » plus bas, ou laisser l&apos;app assouplir {check.data.fix === "households" ? "les foyers" : check.data.fix === "exclusions" ? "les exclusions" : "les règles"} juste pour ce tirage.
          </p>
        </div>
      )}
      {pending.length > 0 && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {pending.length} personne{pending.length > 1 ? "s ne sont" : " n'est"} pas encore inscrite{pending.length > 1 ? "s" : ""}. Elles seront quand même dans le tirage et pourront voir leur nom en ouvrant leur lien personnel.
        </p>
      )}
      {confirmDraw ? (
        <>
          <div className="velvet grain relative flex min-h-44 items-center gap-4 overflow-hidden rounded-[26px] p-5 text-white">
            <Velvet name="enveloppe" width={84} shadow={false} className="relative z-10 shrink-0" />
            <div className="relative z-10">
              <p className="font-display text-2xl leading-tight">Les petits papiers sont prêts.</p>
              <p className="mt-1 text-sm text-white/75">Une surprise privée attend chacune des {active.length} personnes.</p>
            </div>
            <div aria-hidden className="absolute -bottom-16 -right-10 h-40 w-40 rounded-full bg-santa-gold/20 blur-3xl" />
          </div>
          <p className="text-xs text-stone-500">Une fois lancé, plus personne ne peut rejoindre. L&apos;animation célèbre le tirage sans révéler les attributions.</p>
          <div className="flex gap-2">
            <Btn variant="secondary" disabled={drawing} onClick={() => setConfirmDraw(false)}>Annuler</Btn>
            <ClickSpark className="flex-1" sparkColor={["#d9a441", "#ffe3a1", "#f7c5cf"]} shape="star" sparkCount={14} sparkRadius={50}>
              <Btn block loading={drawing} onClick={() => doDraw(blocked)}>{blocked ? "Lancer en assouplissant les règles" : "Lancer le tirage au sort"}</Btn>
            </ClickSpark>
          </div>
        </>
      ) : (
        <Btn block onClick={() => setConfirmDraw(true)}>{blocked ? "Lancer en assouplissant les règles" : "Lancer le tirage au sort"}</Btn>
      )}
    </div>
  );

  const prefsBody = me && (
    <div className="space-y-2">
      <TextArea
        value={prefs ?? me.giftPreferences ?? ""}
        onChange={(ev) => setPrefs(ev.target.value)}
        placeholder="Décoration, livres, chocolat noir… pas de parfum !"
      />
      <div className="flex gap-2">
        <Btn variant="secondary" disabled={prefs === null}
          onClick={async () => { if (await apiCall(`/api/v2/events/${e.id}/me`, { method: "POST", body: { action: "preferences", giftPreferences: prefs } })) { toast({ title: "Envies enregistrées" }); setPrefs(null); reload(); } }}>
          Enregistrer
        </Btn>
        <Link href="/wishlist" className="flex-1"><Btn block variant="ghost">Liste détaillée</Btn></Link>
      </div>
    </div>
  );

  const revealBody = (
    <Link href={`/evenements/${e.id}/tirage`} className="block"><Btn block>Découvrir à qui j&apos;offre</Btn></Link>
  );

  type Step = { title: string; text?: string; state: "done" | "current" | "todo"; body?: React.ReactNode };
  const joined = active.filter((p) => p.status === "JOINED").length;
  const open = e.status === "OPEN";
  const enough = active.length >= 3;
  const steps: Step[] = isOrganizer
    ? [
        { title: "Créer le groupe", state: "done" },
        {
          title: "Inviter les participants",
          text: `${joined} inscrit${joined > 1 ? "s" : ""}${pending.length ? `, ${pending.length} en attente` : ""}.${open && !enough ? ` Il en faut au moins 3.` : ""}`,
          state: !open ? "done" : enough ? "done" : "current",
          body: inviteBody,
        },
        {
          title: "Lancer le tirage",
          text: open ? (enough ? "Quand tout le monde est là, lance-le. Tu pourras toujours partager le lien avant." : undefined) : "Fait. Chacun a reçu son nom.",
          state: !open ? "done" : enough ? "current" : "todo",
          body: drawBody,
        },
        ...(me
          ? [{ title: "Découvrir à qui tu offres", state: (open ? "todo" : "current") as Step["state"], text: "Ton nom n'apparaît que sur ton téléphone.", body: revealBody }]
          : [{ title: "Chacun découvre son nom", state: (open ? "todo" : "done") as Step["state"], text: "Sur son propre téléphone." }]),
      ]
    : [
        { title: "Rejoindre le groupe", state: "done" },
        { title: "Noter tes envies", text: "Pour aider ton Secret Santa. Facultatif.", state: open ? (me?.giftPreferences ? "done" : "current") : "done", body: prefsBody },
        { title: "Attendre le tirage", text: open ? `${e.organizerName} le lancera. Tu seras prévenu·e.` : "Fait !", state: open ? (me?.giftPreferences ? "current" : "todo") : "done" },
        { title: "Découvrir à qui tu offres", state: open ? "todo" : "current", body: revealBody },
      ];
  if (isOrganizer && me && open) {
    // L'organisateur qui joue peut aussi noter ses envies, sans en faire une étape bloquante.
    steps.splice(2, 0, { title: "Noter tes envies", text: me.giftPreferences ? "C'est noté." : "Facultatif, mais ça aide ton Secret Santa.", state: me.giftPreferences ? "done" : enough ? "todo" : "current", body: prefsBody });
  }

  return (
    <AppShell title={e.name} back="/evenements">
      <Card className="space-y-2">
        <div className="flex items-center justify-between">
          <Badge className={st.cls}>{st.label}</Badge>
          <span className="font-display text-4xl text-santa-red">{e.status !== "DONE" ? countdownLabel(e.exchangeDate) : "🎁"}</span>
        </div>
        <p className="text-sm text-stone-500">Organisé par {isOrganizer ? "toi" : e.organizerName}</p>
        {e.description && <p className="text-sm">{e.description}</p>}
        <div className="space-y-1.5 pt-2 text-sm">
          <p className="flex items-center gap-2"><Calendar className="h-4 w-4 text-stone-400" />{formatDate(e.exchangeDate, { weekday: "long", day: "numeric", month: "long" })}</p>
          <p className="flex items-center gap-2"><Wallet className="h-4 w-4 text-stone-400" />{formatBudget(e.budgetMin, e.budgetMax, e.currency)}</p>
          <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-stone-400" />{e.isRemote ? "Échange à distance" : e.location || "Lieu à préciser"}</p>
          {e.signupDeadline && <p className="text-xs text-stone-500">Inscriptions jusqu'au {formatDate(e.signupDeadline)}</p>}
        </div>
        {e.rules && <p className="rounded-2xl bg-santa-cream p-3 text-sm">📜 {e.rules}</p>}
        <Btn variant="secondary" block onClick={addToCalendar}><CalendarPlus className="h-4 w-4" />Ajouter à mon agenda</Btn>
      </Card>

      {/* Pas encore dans le tirage alors qu'on organise : on le dit clairement et on règle ça en 1 clic */}
      {isOrganizer && !me && e.status === "OPEN" && (
        <Card className="mt-4 space-y-3 !bg-amber-50/90">
          {selfMatch ? (
            <>
              <p className="font-bold">« {selfMatch.displayName} » dans la liste, c&apos;est toi ?</p>
              <p className="text-sm text-stone-600">Pour l&apos;instant ce nom n&apos;est relié à aucun compte, donc tu ne pourrais pas voir ton tirage.</p>
              <Btn block onClick={() => joinSelf(selfMatch.claimToken ?? undefined)}>Oui, c&apos;est moi</Btn>
            </>
          ) : (
            <>
              <p className="font-bold">Tu ne participes pas au tirage</p>
              <p className="text-sm text-stone-600">Tu organises seulement. Si tu veux aussi offrir et recevoir un cadeau, rejoins le tirage.</p>
              <Btn block onClick={() => joinSelf()}>Je participe aussi</Btn>
            </>
          )}
        </Card>
      )}

      {/* Le guide : une seule chose à faire à la fois */}
      <section className="mt-6">
        <h2 className="font-display text-[30px] leading-none">{router.query.created && e.status === "OPEN" ? "C'est créé ! La suite :" : "Où on en est"}</h2>
        <ol className="mt-4 space-y-3">
          {steps.map((st, i) => (
            <li key={st.title} className={`rounded-[24px] p-4 ${st.state === "current" ? "glass-light ring-2 ring-santa-red/70" : "bg-white/40"}`}>
              <div className="flex items-start gap-3">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${st.state === "done" ? "bg-santa-green text-white" : st.state === "current" ? "bg-santa-red text-white" : "bg-white text-stone-400"}`}>
                  {st.state === "done" ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`font-semibold ${st.state === "todo" ? "text-stone-400" : ""}`}>{st.title}</p>
                  {st.text && st.state !== "todo" && <p className="mt-0.5 text-sm text-stone-600">{st.text}</p>}
                </div>
              </div>
              {st.state === "current" && st.body && <div className="mt-4">{st.body}</div>}
            </li>
          ))}
        </ol>
      </section>

      {/* Règles du tirage : visibles et modifiables, pour ne jamais rester bloqué */}
      {isOrganizer && e.status === "OPEN" && (
        <details className="glass-light group mt-6 rounded-[28px] p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-left [&::-webkit-details-marker]:hidden">
            <span className="min-w-0">
              <span className="block font-bold">Règles du tirage</span>
              <span className="mt-0.5 block text-xs text-stone-500">
                Facultatif · {households.length} foyer{households.length > 1 ? "s" : ""}, {exclusions.length} exclusion{exclusions.length > 1 ? "s" : ""}
              </span>
            </span>
            <ChevronDown className="h-5 w-5 shrink-0 text-santa-red transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-4 space-y-3 border-t border-santa-ink/10 pt-4">
            <p className="text-sm text-stone-600">Tout le monde offre et reçoit un cadeau. Ajoute ici les exceptions, comme les couples.</p>
            {households.map(([h, members]) => (
              <div key={h} className="flex items-center gap-2 rounded-xl bg-white/70 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <b>Foyer {h}</b> : {members.map((m) => m.displayName).join(", ")} ne se tirent pas entre eux.
                  {members.length * 2 > active.length && <span className="block text-rose-700">Ce foyer est trop grand pour le groupe.</span>}
                </span>
                <button className="shrink-0 text-xs font-semibold text-santa-red"
                  onClick={async () => { for (const m of members) await apiCall(`/api/v2/events/${e.id}/participants`, { method: "PATCH", body: { participantId: m.id, household: "" } }); refresh(); }}>
                  Retirer
                </button>
              </div>
            ))}
            <div className="space-y-3 rounded-2xl bg-white/70 p-4">
              <div>
                <p className="text-sm font-bold">Qui vit sous le même toit ?</p>
                <p className="mt-0.5 text-xs leading-relaxed text-stone-500">Les personnes d’un foyer ne seront jamais tirées l’une pour l’autre. Applique le même nom à chaque membre.</p>
              </div>
              <Select aria-label="Personne à rattacher à un foyer" value={householdParticipantId} onChange={(event) => {
                const participant = active.find((item) => item.id === event.target.value);
                setHouseholdParticipantId(event.target.value);
                setHouseholdName(participant?.household ?? "");
              }}>
                <option value="">Choisir une personne</option>
                {active.map((participant) => <option key={participant.id} value={participant.id}>{participant.displayName}{participant.household ? ` · ${participant.household}` : ""}</option>)}
              </Select>
              <Input aria-label="Nom du foyer" value={householdName} onChange={(event) => setHouseholdName(event.target.value)} placeholder="Ex. Famille Martin" maxLength={60} />
              <Btn block variant="secondary" disabled={!householdParticipantId} onClick={async () => {
                if (await apiCall(`/api/v2/events/${e.id}/participants`, { method: "PATCH", body: { participantId: householdParticipantId, household: householdName } })) {
                  setHouseholdParticipantId("");
                  setHouseholdName("");
                  refresh();
                }
              }}>{householdName.trim() ? "Enregistrer le foyer" : "Retirer cette personne de son foyer"}</Btn>
            </div>
            {exclusions.map(([x, y]) => (
              <div key={`${x}-${y}`} className="flex items-center gap-2 rounded-xl bg-white/70 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1">{pName(x)} et {pName(y)} ne se tirent pas.</span>
                <button className="shrink-0 text-xs font-semibold text-santa-red"
                  onClick={async () => { if (await apiCall(`/api/v2/events/${e.id}/participants`, { method: "PATCH", body: { action: "exclusion", aId: x, bId: y, remove: true } })) refresh(); }}>
                  Retirer
                </button>
              </div>
            ))}
            <div className="flex items-center gap-2">
              {[exA, exB].map((v, k) => (
                <Select key={k} aria-label={k ? "Deuxième personne" : "Première personne"} value={v} onChange={(ev) => (k ? setExB : setExA)(ev.target.value)}>
                  <option value="">{k ? "et…" : "Empêcher…"}</option>
                  {active.map((p) => <option key={p.id} value={p.id}>{p.displayName}</option>)}
                </Select>
              ))}
              <Btn variant="secondary" className="shrink-0 px-4" disabled={!exA || !exB || exA === exB} aria-label="Ajouter cette exclusion"
                onClick={async () => { if (await apiCall(`/api/v2/events/${e.id}/participants`, { method: "PATCH", body: { action: "exclusion", aId: exA, bId: exB } })) { setExA(""); setExB(""); refresh(); } }}>
                <Plus className="h-5 w-5" />
              </Btn>
            </div>
          </div>
        </details>
      )}

      {/* Participants */}
      <div className="mt-6 flex items-center justify-between">
        <h2 className="font-display text-[30px] leading-none">Participants <span className="text-santa-red">{active.length}</span></h2>
        {isOrganizer && pending.some((p) => p.email) && e.status === "OPEN" && (
          <button className="inline-flex items-center gap-1 text-sm font-semibold text-santa-red"
            onClick={async () => { const r = await apiCall<{ sent: number }>(`/api/v2/events/${e.id}/participants`, { method: "PATCH", body: { action: "remind" } }); if (r) toast({ title: `${r.sent} relance(s) envoyée(s)` }); }}>
            <Send className="h-4 w-4" />Relancer
          </button>
        )}
      </div>
      {isOrganizer && (
        <details className="glass-light group mt-4 rounded-[24px] p-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-left [&::-webkit-details-marker]:hidden">
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-santa-red/10 text-santa-red"><Mail className="h-5 w-5" /></span>
              <span className="min-w-0">
                <span className="block font-bold">Informer le groupe</span>
                <span className="block text-xs text-stone-500">
                  {data.emailRecipientCount
                    ? `${data.emailRecipientCount} personne${data.emailRecipientCount > 1 ? "s" : ""} par e-mail`
                    : "Ajoute un e-mail à un participant pour lui écrire"}
                </span>
              </span>
            </span>
            <ChevronDown className="h-5 w-5 shrink-0 text-santa-red transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-4 border-t border-santa-ink/10 pt-4">
            {data.emailRecipientCount ? (
              <div className="space-y-3">
                <Field label="Ton message">
                  <TextArea
                    value={announcement}
                    onChange={(event) => setAnnouncement(event.target.value)}
                    maxLength={1200}
                    placeholder="Petit rappel : on se retrouve à 18 h chez Mamie. Apportez vos cadeaux !"
                    aria-label="Message à envoyer aux participants par e-mail"
                  />
                </Field>
                <div className="flex items-center justify-between gap-3 text-xs text-stone-500">
                  <span>Chacun le reçoit séparément, sans voir les adresses des autres.</span>
                  <span className="shrink-0 tabular-nums">{announcement.length}/1200</span>
                </div>
                <Btn
                  block
                  variant="green"
                  loading={sendingAnnouncement}
                  disabled={!announcement.trim() || sendingAnnouncement || announcementCooling}
                  onClick={sendAnnouncement}
                >
                  <Send className="h-4 w-4" />
                  {announcementCooling ? "Message envoyé · attends une minute" : `Envoyer à ${data.emailRecipientCount} personne${data.emailRecipientCount > 1 ? "s" : ""}`}
                </Btn>
              </div>
            ) : (
              <p className="text-sm text-stone-600">Ajoute l’adresse e-mail des participants dans la liste ci-dessous. Les personnes qui ont coupé les e-mails ne recevront pas le message.</p>
            )}
          </div>
        </details>
      )}
      <AnimatedList
        className="mt-3"
        items={participants.map((p) => ({ id: p.id, title: p.displayName }))}
        theme="light"
        frame={false}
        width="100%"
        maxHeight="none"
        animateOnce
        selectOnHover={false}
        enableArrowNavigation={false}
        showGradients={false}
        displayScrollbar={false}
        style={{ "--al-tile": "rgba(255,255,255,0.62)", "--al-tile-shadow": "0 10px 30px -18px rgba(120,20,30,0.35)" } as React.CSSProperties}
        renderItem={(_item, i) => {
          const p = participants[i];
          return (
              <div className="flex w-full items-center gap-3" onClick={(ev) => ev.stopPropagation()}>
                <Avatar name={p.displayName} src={p.avatar} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{p.displayName}{p.isMe ? " (moi)" : ""}</p>
                  {isOrganizer && (p.email || p.household) && (
                    <p className="truncate text-xs text-stone-500">{[p.email, p.household && `Foyer ${p.household}`].filter(Boolean).join(" · ")}</p>
                  )}
                </div>
                <Badge className={P_STATUS[p.status]?.cls}>{P_STATUS[p.status]?.label}</Badge>
                {isOrganizer && p.claimToken && (
                  <button aria-label={`Copier le lien personnel de ${p.displayName}`} className="flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 text-xs font-semibold text-santa-red"
                    onClick={() => copy(`${inviteUrl}?p=${p.claimToken}`, `Lien de ${p.displayName} copié, envoie-le-lui`)}>
                    <Link2 className="h-3.5 w-3.5" />Son lien
                  </button>
                )}
                {isOrganizer && e.status === "OPEN" && !p.isMe && (
                  <button aria-label="Retirer" className="p-1 text-stone-400"
                    onClick={async () => { if (confirm(`Retirer ${p.displayName} ?`) && (await apiCall(`/api/v2/events/${e.id}/participants?participantId=${p.id}`, { method: "DELETE" }))) reload(); }}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
          );
        }}
      />
      {isOrganizer && participants.some((p) => p.claimToken) && (
        <p className="mt-2 text-xs text-stone-500">Les personnes « pas encore inscrites » ont été ajoutées par leur prénom. Envoie à chacune son lien (bouton « Son lien ») : en l&apos;ouvrant, elle récupère sa place et son tirage.</p>
      )}

      {isOrganizer && e.status === "OPEN" && (
        <Card className="mt-4 space-y-3">
          <p className="font-bold">Ajouter quelqu'un par son prénom</p>
          <p className="text-xs text-stone-500">Pratique pour ceux qui n'ont pas le lien. Pour toi, inutile : utilise le bouton en haut.</p>
          <Field label="Prénom"><Input value={add.name} onChange={(ev) => setAdd({ ...add, name: ev.target.value })} /></Field>
          <Input type="email" placeholder="E-mail (facultatif)" value={add.email} onChange={(ev) => setAdd({ ...add, email: ev.target.value })} />
          <Field label="Foyer (facultatif)" hint="Même nom pour les personnes qui vivent ensemble."><Input value={add.household} onChange={(ev) => setAdd({ ...add, household: ev.target.value })} placeholder="Ex. Famille Martin" maxLength={60} /></Field>
          <Btn block variant="green" disabled={!add.name.trim()}
            onClick={async () => { if (await apiCall(`/api/v2/events/${e.id}/participants`, { method: "POST", body: add })) { setAdd({ name: "", email: "", household: "" }); reload(); } }}>
            <UserPlus className="h-5 w-5" />Ajouter
          </Btn>
        </Card>
      )}

      {isOrganizer && (
        <div className="mt-8 space-y-2">
          {e.status === "DRAWN" && (
            <Btn block variant="secondary" onClick={async () => { if (await apiCall(`/api/v2/events/${e.id}`, { method: "PATCH", body: { status: "DONE" } })) reload(); }}>
              Marquer l'échange comme terminé
            </Btn>
          )}
          <Btn block variant="danger"
            onClick={async () => { if (confirm("Supprimer définitivement ce Secret Santa ?") && (await apiCall(`/api/v2/events/${e.id}`, { method: "DELETE" }))) router.replace("/evenements"); }}>
            Supprimer l'événement
          </Btn>
        </div>
      )}
      <AnimatePresence>
        {drawPhase && <DrawCelebration eventName={e.name} participantCount={active.length} done={drawPhase === "done"} onContinue={() => setDrawPhase(null)} />}
      </AnimatePresence>
    </AppShell>
  );
}
export default EventPage;
