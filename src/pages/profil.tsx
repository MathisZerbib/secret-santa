import { useEffect, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { ChevronRight, Heart, LogOut } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Avatar, Btn, Card, Field, Input, Spinner, apiCall, useApi } from "@/components/pwa/ui";
import { toast } from "@/hooks/use-toast";

interface Me { name: string | null; email: string | null; nickname: string | null; displayName: string; avatar: string | null; birthDate: string | null; notifyEmail: boolean; notifyPush: boolean }
const AVATARS = ["🎅", "🤶", "🦌", "⛄", "🧝", "🎄", "🐧", "🍪"];

/** Écrans 03 (profil), 19 (mon profil) et 20 (paramètres essentiels). */
function Profil() {
  const { data, loading, reload } = useApi<Me>("/api/v2/me");
  const [f, setF] = useState<Partial<Me>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => { if (data) setF({ nickname: data.nickname ?? "", avatar: data.avatar, birthDate: data.birthDate?.slice(0, 10) ?? "", notifyEmail: data.notifyEmail, notifyPush: data.notifyPush }); }, [data]);

  if (loading || !data) return <AppShell title="Mon profil"><Spinner /></AppShell>;
  const save = async () => {
    if (await apiCall("/api/v2/me", { method: "PATCH", body: { ...f, birthDate: f.birthDate || null } })) { toast({ title: "Profil enregistré" }); reload(); }
  };

  return (
    <AppShell title="Mon profil">
      <div className="flex flex-col items-center py-4">
        <Avatar name={data.displayName} src={f.avatar} size={88} />
        <p className="mt-2 text-xl font-bold">{data.displayName}</p>
        <p className="text-sm text-stone-500">{data.email}</p>
      </div>

      <Link href="/wishlist">
        <Card className="flex items-center gap-3">
          <Heart className="h-6 w-6 text-santa-red" />
          <p className="flex-1 font-bold">Ma liste de souhaits</p>
          <ChevronRight className="h-5 w-5 text-stone-400" />
        </Card>
      </Link>
      <Link href="/evenements">
        <Card className="mt-3 flex items-center gap-3">
          <span className="text-2xl">🎄</span>
          <p className="flex-1 font-bold">Mes événements et historique</p>
          <ChevronRight className="h-5 w-5 text-stone-400" />
        </Card>
      </Link>

      <Card className="mt-6 space-y-4">
        <p className="font-bold">Informations</p>
        <Field label="Avatar">
          <div className="flex flex-wrap gap-2">
            {AVATARS.map((a) => (
              <button key={a} onClick={() => setF({ ...f, avatar: a })} className={`h-11 w-11 rounded-full text-2xl ${f.avatar === a ? "bg-rose-100 ring-2 ring-santa-red" : "bg-stone-100"}`}>{a}</button>
            ))}
          </div>
        </Field>
        <Field label="Prénom ou pseudo"><Input value={f.nickname ?? ""} onChange={(e) => setF({ ...f, nickname: e.target.value })} placeholder={data.name ?? ""} /></Field>
        <Field label="Date de naissance (facultatif)"><Input type="date" value={f.birthDate ?? ""} onChange={(e) => setF({ ...f, birthDate: e.target.value })} /></Field>
        <p className="font-bold">Notifications</p>
        {([["notifyEmail", "Par e-mail (invitations, tirage, rappels)"], ["notifyPush", "Notifications push"]] as const).map(([k, label]) => (
          <label key={k} className="flex items-center justify-between text-sm">
            {label}
            <input type="checkbox" checked={!!f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} className="h-5 w-5 accent-santa-red" />
          </label>
        ))}
        <Btn block onClick={save}>Enregistrer</Btn>
      </Card>

      <Card className="mt-6 space-y-3">
        <p className="font-bold">Compte</p>
        <Btn block variant="secondary" onClick={() => signOut({ callbackUrl: "/bienvenue" })}><LogOut className="h-4 w-4" />Se déconnecter</Btn>
        {confirmDelete ? (
          <div className="space-y-2 rounded-2xl bg-red-50 p-3 text-sm">
            <p>Ton compte, ta wishlist et tes données personnelles seront supprimés définitivement. Tes participations passées seront anonymisées.</p>
            <div className="flex gap-2">
              <Btn variant="secondary" onClick={() => setConfirmDelete(false)}>Annuler</Btn>
              <Btn block variant="danger" onClick={async () => { if (await apiCall("/api/v2/me", { method: "DELETE" })) signOut({ callbackUrl: "/bienvenue" }); }}>Supprimer</Btn>
            </div>
          </div>
        ) : (
          <Btn block variant="danger" onClick={() => setConfirmDelete(true)}>Supprimer mon compte</Btn>
        )}
      </Card>
    </AppShell>
  );
}
Profil.pwa = true;
export default Profil;
