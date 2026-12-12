import { useEffect, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { Camera, ChevronRight, Heart, LogOut } from "lucide-react";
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
  const [photoError, setPhotoError] = useState("");
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  useEffect(() => { if (data) setF({ nickname: data.nickname ?? "", avatar: data.avatar, birthDate: data.birthDate?.slice(0, 10) ?? "", notifyEmail: data.notifyEmail, notifyPush: data.notifyPush }); }, [data]);

  if (loading || !data) return <AppShell title="Mon profil"><Spinner /></AppShell>;
  const save = async () => {
    setSavingProfile(true);
    if (await apiCall("/api/v2/me", { method: "PATCH", body: { ...f, birthDate: f.birthDate || null } })) { toast({ title: "Profil enregistré" }); reload(); }
    setSavingProfile(false);
  };
  const choosePhoto = async (file?: File) => {
    if (!file) return;
    setPhotoError("");
    if (!file.type.startsWith("image/")) { setPhotoError("Choisis un fichier image."); return; }
    if (file.size > 10 * 1024 * 1024) { setPhotoError("La photo doit faire moins de 10 Mo."); return; }
    setCompressingPhoto(true);
    try {
      const source = URL.createObjectURL(file);
      const image = new Image();
      image.src = source;
      try { await image.decode(); } finally { URL.revokeObjectURL(source); }
      const edge = Math.min(image.naturalWidth, image.naturalHeight);
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Impossible de préparer cette photo.");
      context.drawImage(image, (image.naturalWidth - edge) / 2, (image.naturalHeight - edge) / 2, edge, edge, 0, 0, 256, 256);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Impossible de compresser cette photo.")), "image/webp", 0.78));
      if (blob.type !== "image/webp") throw new Error("Ce navigateur ne peut pas préparer la photo. Essaie un autre navigateur.");
      const photo = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Lecture de la photo impossible."));
        reader.onerror = () => reject(new Error("Lecture de la photo impossible."));
        reader.readAsDataURL(blob);
      });
      if (photo.length > 80_000) throw new Error("Cette photo reste trop volumineuse. Essaie une image plus simple.");
      setF((current) => ({ ...current, avatar: photo }));
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "Impossible de charger cette photo.");
    } finally {
      setCompressingPhoto(false);
    }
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
        <Field label="Photo de profil">
          <div className="flex items-center gap-4">
            <Avatar name={data.displayName} src={f.avatar} size={64} />
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-white/80 px-4 text-sm font-bold text-santa-red shadow-sm focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-santa-red">
              <Camera className="h-4 w-4" />{compressingPhoto ? "Préparation…" : "Choisir une photo"}
              <input className="sr-only" type="file" accept="image/*" disabled={compressingPhoto} onChange={(event) => { void choosePhoto(event.target.files?.[0]); event.currentTarget.value = ""; }} />
            </label>
            {f.avatar?.startsWith("data:image/webp;base64,") && <button type="button" className="min-h-11 px-2 text-sm font-semibold text-stone-500 underline underline-offset-4" onClick={() => setF({ ...f, avatar: null })}>Retirer</button>}
          </div>
          <span className="block text-xs text-stone-500">Carrée automatiquement, enregistrée avec le bouton ci-dessous.</span>
          {photoError && <span role="alert" className="block text-sm text-red-700">{photoError}</span>}
        </Field>
        <Field label="Ou choisir un avatar">
          <div className="flex flex-wrap gap-2">
            {AVATARS.map((a) => (
              <button type="button" aria-label={`Avatar ${a}`} aria-pressed={f.avatar === a} key={a} onClick={() => setF({ ...f, avatar: a })} className={`h-11 w-11 rounded-full text-2xl transition ${f.avatar === a ? "bg-rose-100 ring-2 ring-santa-red" : "bg-stone-100 hover:bg-rose-50"}`}>{a}</button>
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
        <Btn block loading={savingProfile || compressingPhoto} disabled={compressingPhoto} onClick={save}>Enregistrer</Btn>
      </Card>

      <Card className="mt-6 space-y-3">
        <p className="font-bold">Compte</p>
        <Btn block variant="secondary" onClick={() => signOut({ callbackUrl: "/" })}><LogOut className="h-4 w-4" />Se déconnecter</Btn>
        {confirmDelete ? (
          <div className="space-y-2 rounded-2xl bg-red-50 p-3 text-sm">
            <p>Ton compte, ta wishlist et tes données personnelles seront supprimés définitivement. Tes participations passées seront anonymisées.</p>
            <div className="flex gap-2">
              <Btn variant="secondary" onClick={() => setConfirmDelete(false)}>Annuler</Btn>
              <Btn block variant="danger" onClick={async () => { if (await apiCall("/api/v2/me", { method: "DELETE" })) signOut({ callbackUrl: "/" }); }}>Supprimer</Btn>
            </div>
          </div>
        ) : (
          <Btn block variant="danger" onClick={() => setConfirmDelete(true)}>Supprimer mon compte</Btn>
        )}
      </Card>
    </AppShell>
  );
}
export default Profil;
