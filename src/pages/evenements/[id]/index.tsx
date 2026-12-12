import { useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import QRCode from "react-qr-code";
import { Share2, Copy, Link2, Trash2, Send, UserPlus, MessageCircle, QrCode, Calendar, MapPin, Wallet } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Avatar, Badge, Btn, Card, Field, Input, Spinner, TextArea, apiCall, useApi } from "@/components/pwa/ui";
import { toast } from "@/hooks/use-toast";
import OptionWheel from "@/components/bits/OptionWheel";
import AnimatedList from "@/components/bits/AnimatedList";
import ClickSpark from "@/components/bits/ClickSpark";
import { EVENT_STATUS, formatBudget, formatDate, countdownLabel } from "@/lib/secret-santa/format";

interface Detail {
  event: {
    id: string; name: string; description: string | null; exchangeDate: string; signupDeadline: string | null;
    budgetMin: number | null; budgetMax: number | null; currency: string; location: string | null; isRemote: boolean;
    rules: string | null; status: "OPEN" | "DRAWN" | "DONE"; inviteCode: string; organizerName: string;
  };
  isOrganizer: boolean;
  me: { id: string; status: string; giftPreferences: string | null } | null;
  participants: Array<{
    id: string; displayName: string; status: string; avatar: string | null; isMe: boolean; hasAccount: boolean;
    email?: string | null; household?: string | null; claimToken?: string | null;
  }>;
}

const P_STATUS: Record<string, { label: string; cls: string }> = {
  JOINED: { label: "Inscrit", cls: "bg-emerald-100 text-emerald-800" },
  INVITED: { label: "En attente", cls: "bg-amber-100 text-amber-800" },
  DECLINED: { label: "A décliné", cls: "bg-stone-200 text-stone-600" },
};

function EventPage() {
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const { data, loading, reload } = useApi<Detail>(id ? `/api/v2/events/${id}` : null);
  const [showQr, setShowQr] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [confirmDraw, setConfirmDraw] = useState(false);
  const [spin, setSpin] = useState(0);
  const [add, setAdd] = useState({ name: "", email: "", household: "" });
  const [prefs, setPrefs] = useState<string | null>(null);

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

  const doDraw = async () => {
    setDrawing(true);
    setSpin((n) => n + 1);
    // La roue tourne pendant que le serveur fait le vrai tirage (elle ne révèle rien).
    const [r] = await Promise.all([
      apiCall<{ count: number }>(`/api/v2/events/${e.id}/draw`, { method: "POST" }),
      new Promise((res) => setTimeout(res, 2600)),
    ]);
    setDrawing(false);
    setConfirmDraw(false);
    if (r) {
      toast({ title: "🎉 Tirage effectué !", description: `${r.count} participants ont reçu leur Secret Santa.` });
      reload();
    }
  };

  return (
    <AppShell title={e.name} back="/evenements">
      {router.query.created && e.status === "OPEN" && (
        <Card className="mb-4 bg-emerald-50 ring-emerald-200">
          <p className="font-bold">🎄 Ton Secret Santa est créé !</p>
          <p className="text-sm text-stone-600">Partage le lien d'invitation, puis lance le tirage quand tout le monde est inscrit.</p>
        </Card>
      )}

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
      </Card>

      {/* Tirage */}
      {e.status !== "OPEN" && me && (
        <Link href={`/evenements/${e.id}/tirage`} className="mt-4 block">
          <Btn block>🎅 Voir mon Secret Santa</Btn>
        </Link>
      )}
      {e.status === "OPEN" && !isOrganizer && (
        <Card className="mt-4 text-center">
          <p className="text-3xl">⏳</p>
          <p className="font-bold">En attente du tirage</p>
          <p className="text-sm text-stone-500">{active.length} participant(s) inscrit(s). Tu seras prévenu·e dès que le tirage sera fait.</p>
        </Card>
      )}
      {e.status === "OPEN" && isOrganizer && (
        <Card className="mt-4 space-y-3">
          <p className="font-bold">Lancer le tirage</p>
          <p className="text-sm text-stone-500">
            {active.length} participant(s){pending.length ? `, dont ${pending.length} pas encore inscrit(s)` : ""}. Une fois lancé, plus personne ne peut rejoindre.
            Même toi, tu ne verras que ta propre attribution.
          </p>
          {confirmDraw ? (
            <>
              <div className="velvet grain relative h-[240px] overflow-hidden rounded-[26px] py-2">
                <OptionWheel
                  items={active.map((p) => p.displayName)}
                  defaultSelected={0}
                  loop
                  spin={spin}
                  smoothing={drawing ? 900 : 200}
                  side="left"
                  inset={40}
                  fontSize={2}
                  textColor="rgba(253,227,232,0.45)"
                  activeColor="#ffffff"
                  className="font-display"
                />
              </div>
              <p className="text-xs text-stone-500">La roue est là pour le plaisir : elle ne montre aucune attribution.</p>
              <div className="flex gap-2">
                <Btn variant="secondary" disabled={drawing} onClick={() => setConfirmDraw(false)}>Annuler</Btn>
                <ClickSpark className="flex-1" sparkColor={["#d9a441", "#ffe3a1", "#f7c5cf"]} shape="star" sparkCount={14} sparkRadius={50}>
                  <Btn block loading={drawing} onClick={doDraw}>Faire tourner et tirer</Btn>
                </ClickSpark>
              </div>
            </>
          ) : (
            <Btn block disabled={active.length < 3} onClick={() => setConfirmDraw(true)}>🎲 Lancer le tirage</Btn>
          )}
          {active.length < 3 && <p className="text-xs text-stone-500">Il faut au moins 3 participants.</p>}
        </Card>
      )}

      {/* Invitation */}
      {e.status === "OPEN" && (
        <Card className="mt-4 space-y-3">
          <p className="font-bold">Inviter des participants</p>
          <div className="grid grid-cols-4 gap-2 text-xs font-semibold">
            {[
              { icon: Share2, label: "Partager", on: share },
              { icon: MessageCircle, label: "WhatsApp", on: whatsapp },
              { icon: Copy, label: "Copier", on: () => copy(inviteUrl) },
              { icon: QrCode, label: "QR code", on: () => setShowQr(!showQr) },
            ].map((a) => (
              <button key={a.label} onClick={a.on} className="flex flex-col items-center gap-1 rounded-2xl bg-white/70 py-3 shadow-[inset_0_1px_0_#fff]">
                <a.icon className="h-5 w-5 text-santa-red" />{a.label}
              </button>
            ))}
          </div>
          {showQr && (
            <div className="flex justify-center rounded-2xl bg-white p-4 ring-1 ring-stone-100">
              <QRCode value={inviteUrl} size={180} />
            </div>
          )}
        </Card>
      )}

      {/* Mes préférences */}
      {me && e.status === "OPEN" && (
        <Card className="mt-4 space-y-2">
          <p className="font-bold">Mes envies pour ce Secret Santa</p>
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
            <Link href="/wishlist" className="flex-1"><Btn block variant="ghost">Ma wishlist détaillée</Btn></Link>
          </div>
        </Card>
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
                  <button aria-label="Copier son lien personnel" title="Copier son lien personnel" className="p-1 text-stone-400"
                    onClick={() => copy(`${inviteUrl}?p=${p.claimToken}`, `Lien personnel de ${p.displayName} copié`)}>
                    <Link2 className="h-4 w-4" />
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
        <p className="mt-2 text-xs text-stone-500">🔗 Envoie son lien personnel à chaque personne ajoutée sans compte : elle pourra rattacher son tirage en toute sécurité.</p>
      )}

      {isOrganizer && e.status === "OPEN" && (
        <Card className="mt-4 space-y-3">
          <p className="font-bold">Ajouter quelqu'un</p>
          <Field label="Prénom"><Input value={add.name} onChange={(ev) => setAdd({ ...add, name: ev.target.value })} /></Field>
          <Input type="email" placeholder="E-mail (facultatif)" value={add.email} onChange={(ev) => setAdd({ ...add, email: ev.target.value })} />
          <Input placeholder="Foyer (facultatif)" value={add.household} onChange={(ev) => setAdd({ ...add, household: ev.target.value })} />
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
    </AppShell>
  );
}
export default EventPage;
