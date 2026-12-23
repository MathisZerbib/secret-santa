import { useEffect, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { Camera, Copy, LogOut } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Avatar, Btn, Card, Confirm, Field, Input, LoadError, Spinner, Toggle, apiCall, btnClass, useApi } from "@/components/pwa/ui";
import { PushToggle } from "@/components/pwa/Reminders";
import { disablePush } from "@/components/pwa/usePush";
import { toast } from "@/hooks/use-toast";
import { useMood } from "@/components/pwa/mood";

interface Me { name: string | null; email: string | null; nickname: string | null; displayName: string; guest: boolean; personalLink: string | null; avatar: string | null; notifyEmail: boolean }
const AVATARS = { noel: ["🎅", "🤶", "🦌", "⛄", "🧝", "🎄", "🐧", "🍪"], fete: ["🎈", "🪩", "🦊", "🐙", "🌻", "🍉", "🐧", "🍪"] };

export default function Profil() {
  const mood = useMood();
  const { data, loading, failed, reload } = useApi<Me>("/api/v2/me");
  const [f, setF] = useState<Partial<Me>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  useEffect(() => { if (data) setF({ nickname: data.nickname ?? "", avatar: data.avatar, notifyEmail: data.notifyEmail }); }, [data]);

  if (loading) return <AppShell title="Profil" narrow><Spinner /></AppShell>;
  if (failed || !data) return <AppShell title="Profil" narrow><LoadError onRetry={reload} /></AppShell>;
  const save = async () => {
    setSavingProfile(true);
    if (await apiCall("/api/v2/me", { method: "PATCH", body: f })) { toast({ title: "Profil enregistré" }); reload(); }
    setSavingProfile(false);
  };
  const copyLink = async () => {
    const link = `${window.location.origin}${data.personalLink}`;
    try { await navigator.clipboard.writeText(link); toast({ title: "Lien copié", description: "Garde-le pour toi : il ouvre ton paquet." }); }
    catch { toast({ title: "Copie impossible", description: link, variant: "destructive" }); }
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
    <AppShell title={`Salut ${data.displayName.split(" ")[0]}`} narrow>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Card className="space-y-6">
          <div className="flex flex-wrap items-center gap-5">
            <Avatar name={data.displayName} src={f.avatar} size={96} />
            <div>
              <label className={btnClass({ variant: "secondary", size: "sm" }, "cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-santa-gold")}>
                <Camera className="h-4 w-4" />{compressingPhoto ? "Préparation…" : "Choisir une photo"}
                <input className="sr-only" type="file" accept="image/*" disabled={compressingPhoto} onChange={(event) => { void choosePhoto(event.target.files?.[0]); event.currentTarget.value = ""; }} />
              </label>
              {photoError && <p role="alert" className="mt-2 text-[14px] font-semibold text-santa-red">{photoError}</p>}
            </div>
          </div>
          <div role="group" aria-label="Ou choisir un avatar" className="grid grid-cols-8 gap-1.5 sm:gap-3">
            {AVATARS[mood].map((a) => (
              <button type="button" aria-label={`Avatar ${a}`} aria-pressed={f.avatar === a} key={a} onClick={() => setF({ ...f, avatar: f.avatar === a ? null : a })} className={`flex aspect-square items-center justify-center rounded-full text-[22px] transition sm:text-[30px] ${f.avatar === a ? "bg-santa-pink ring-[3px] ring-santa-red" : "bg-santa-blush hover:bg-santa-pink"}`}>{a}</button>
            ))}
          </div>
          <Field label="Prénom affiché dans les groupes"><Input value={f.nickname ?? ""} maxLength={60} onChange={(e) => setF({ ...f, nickname: e.target.value })} placeholder={data.name ?? "Ton prénom"} /></Field>
          {!data.guest && <Toggle checked={!!f.notifyEmail} onChange={(v) => setF({ ...f, notifyEmail: v })} label="Me prévenir par e-mail" hint="Tirage, messages du groupe, questions et rappels, quand aucun appareil n'est notifié." />}
          <Btn type="submit" block loading={savingProfile} disabled={compressingPhoto}>Enregistrer</Btn>
        </Card>
      </form>
      <Card className="mt-4"><PushToggle /></Card>

      <section className="mt-10">
        <h2 className="font-display text-[28px]">Ton compte</h2>
        {data.guest ? (
          <div className="mt-3 rounded-[28px] bg-santa-butter p-5">
            <p className="text-[19px] font-bold">Tu joues sans compte</p>
            <p className="mt-1">Pour revenir depuis un autre téléphone, rouvre ton lien personnel. Avec un compte, tu retrouves tout avec ton e-mail, et ton paquet et tes envies te suivent.</p>
            {data.personalLink && <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/connexion?callbackUrl=${encodeURIComponent(`${data.personalLink}&compte=1`)}`} className={btnClass({ size: "sm" })}>Créer mon compte</Link>
              <Btn size="sm" variant="secondary" onClick={copyLink}><Copy className="h-4 w-4" />Copier mon lien</Btn>
            </div>}
          </div>
        ) : <p className="mt-1 break-words text-santa-ink/75">{data.email}</p>}
        <div className="mt-5 flex flex-col items-start gap-2 sm:flex-row">
          <Btn variant="secondary" onClick={async () => { await disablePush(); await signOut({ callbackUrl: "/" }); }}><LogOut className="h-4 w-4" />Se déconnecter</Btn>
          <Btn variant="ghost" onClick={() => setConfirmDelete(true)}>{data.guest ? "Effacer mes données" : "Supprimer mon compte"}</Btn>
        </div>
        <Link href="/confidentialite" className="mt-5 inline-flex min-h-11 items-center underline underline-offset-4">Ce que l&apos;app garde sur toi</Link>
      </section>
      <Confirm open={confirmDelete} onClose={() => setConfirmDelete(false)} title={data.guest ? "Effacer tes données ?" : "Supprimer ton compte ?"} action="Tout supprimer"
        text={data.guest ? "Ton prénom et tes envies seront effacés, et tu quitteras le groupe si l'échange n'a pas encore eu lieu." : "Ton profil, tes envies et les groupes que tu organises seront effacés pour tout le monde, sans retour possible. Dans les autres groupes, ton nom sera remplacé par « Compte supprimé »."}
        onConfirm={async () => { if (await apiCall("/api/v2/me", { method: "DELETE" })) await signOut({ callbackUrl: "/" }); }} />
    </AppShell>
  );
}
