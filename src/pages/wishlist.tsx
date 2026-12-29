import { useMemo, useState } from "react";
import Link from "next/link";
import { Eye, Pencil, Trash2 } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Btn, Confirm, Empty, Field, Input, LoadError, Select, Sheet, Spinner, TextArea, apiCall, btnClass, useApi } from "@/components/pwa/ui";
import { PhotoButton, PhotoPicker } from "@/components/pwa/PhotoPicker";
import { QuickWishes, WishPhoto, WishItem, WishTag } from "@/components/pwa/Wishes";
import { ShareList } from "@/components/pwa/ShareList";
import { useMood } from "@/components/pwa/mood";
import { WORDS } from "@/lib/secret-santa/occasions";
import { CATEGORIES } from "@/lib/secret-santa/format";

const digits = (v: string) => v.replace(/\D/g, "");
const toForm = (w: WishItem) => ({
  title: w.title, description: w.description ?? "", url: w.url ?? "", imageUrl: w.imageUrl ?? "", category: w.category,
  priceMin: w.priceMin?.toString() ?? "", priceMax: w.priceMax?.toString() ?? "",
});

export default function Wishlist() {
  const mood = useMood();
  const { data, loading, failed, reload } = useApi<WishItem[]>("/api/v2/wishlist");
  const [edit, setEdit] = useState<{ id: string; url: string; f: ReturnType<typeof toForm> } | null>(null);
  // La photo en cours de changement : enregistrée tout de suite depuis la liste, avec le reste depuis « Modifier ».
  const [photo, setPhoto] = useState<{ item: WishItem; inForm: boolean } | null>(null);
  const wish = useMemo(() => photo ? { title: photo.item.title, url: photo.item.url, category: photo.item.category, priceMin: null, priceMax: null } : undefined, [photo]);
  const [remove, setRemove] = useState<WishItem | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof ReturnType<typeof toForm>, v: string) => setEdit((s) => s && { ...s, f: { ...s.f, [k]: v } });
  const badPrice = !!edit?.f.priceMin && !!edit.f.priceMax && +edit.f.priceMin > +edit.f.priceMax;

  const save = async () => {
    if (!edit) return;
    setSaving(true);
    // Un nouveau lien remplace les boutiques trouvées par la recherche.
    const ok = await apiCall(`/api/v2/wishlist/${edit.id}`, { method: "PATCH", body: edit.f.url === edit.url ? edit.f : { ...edit.f, offers: null } });
    setSaving(false);
    if (ok) { setEdit(null); void reload(); }
  };

  const changePhoto = () => {
    const item = data?.find((w) => w.id === edit?.id);
    if (item && edit) setPhoto({ item: { ...item, title: edit.f.title || item.title, url: edit.f.url || null }, inForm: true });
  };

  return (
    <AppShell title="Tes envies">
      <section className="rounded-[32px] bg-santa-pink p-5 sm:p-8">
        <p className="mb-4 max-w-[54ch] text-[17px]">Écris en vrac, avec des virgules. Dès que tu fais une pause, l&apos;app te propose des produits précis. Touche le bon : photo, prix et boutiques arrivent.</p>
        <QuickWishes onSaved={reload} />
      </section>
      {loading ? <Spinner /> : failed ? <LoadError onRetry={reload} /> : !data?.length ? (
        <>
        <Empty art="botte" title={mood === "noel" ? "Ta botte est vide" : "Ta liste est vide"} text={`Trois idées suffisent pour sauver ton ${WORDS[mood].santa} de la panne sèche.`} />
        <PreviewLink />
        </>
      ) : (
        <>
        <PreviewLink />
        <ShareList />
        <div className="settle mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.map((w) => (
            <WishTag key={w.id} item={w} onPhoto={() => setPhoto({ item: w, inForm: false })} footer={
              <span className="ml-auto flex gap-1">
                <Btn size="sm" variant="ghost" aria-label={`Modifier ${w.title}`} onClick={() => setEdit({ id: w.id, url: w.url ?? "", f: toForm(w) })}><Pencil className="h-4 w-4" />Modifier</Btn>
                <Btn size="sm" variant="ghost" className="px-3" aria-label={`Supprimer ${w.title}`} onClick={() => setRemove(w)}><Trash2 className="h-4 w-4" /></Btn>
              </span>
            } />
          ))}
        </div>
        </>
      )}

      <Sheet open={!!edit} onClose={() => setEdit(null)} title="Modifier l'envie">
        {edit && (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
            <div className="flex items-center gap-4">
              <PhotoButton label="Changer la photo" onClick={changePhoto} className="h-20 w-20 shrink-0 rounded-[18px]"><WishPhoto item={{ imageUrl: edit.f.imageUrl || null, category: edit.f.category }} /></PhotoButton>
              <Btn size="sm" variant="ghost" onClick={changePhoto}>{edit.f.imageUrl ? "Changer la photo" : "Ajouter une photo"}</Btn>
            </div>
            <Field label="Quoi ?"><Input required maxLength={150} value={edit.f.title} onChange={(e) => set("title", e.target.value)} /></Field>
            <Field label="Rayon"><Select value={edit.f.category} onChange={(e) => set("category", e.target.value)}>{Object.entries(CATEGORIES).map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}</Select></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Prix min (€)"><Input inputMode="numeric" value={edit.f.priceMin} onChange={(e) => set("priceMin", digits(e.target.value))} /></Field>
              <Field label="Prix max (€)" error={badPrice ? "Plus petit que le minimum." : null}><Input inputMode="numeric" value={edit.f.priceMax} onChange={(e) => set("priceMax", digits(e.target.value))} /></Field>
            </div>
            <Field label="Précisions"><TextArea value={edit.f.description} onChange={(e) => set("description", e.target.value)} placeholder="Taille M, couleur verte…" /></Field>
            <Field label="Lien vers l'objet"><Input type="url" value={edit.f.url} onChange={(e) => set("url", e.target.value)} placeholder="https://…" /></Field>
            <Btn type="submit" block loading={saving} disabled={!edit.f.title.trim() || badPrice}>Enregistrer</Btn>
          </form>
        )}
      </Sheet>
      {photo && (
        <PhotoPicker value={(photo.inForm ? edit?.f.imageUrl : photo.item.imageUrl) || null} photos={photo.item.photos ?? []} wish={wish} onClose={() => setPhoto(null)}
          onPick={async (u) => {
            if (photo.inForm) return set("imageUrl", u ?? "");
            if (!(await apiCall(`/api/v2/wishlist/${photo.item.id}`, { method: "PATCH", body: { imageUrl: u } }))) return false;
            await reload();
          }} />
      )}
      <Confirm open={!!remove} onClose={() => setRemove(null)} title="Retirer cette envie ?" text={`« ${remove?.title} » disparaîtra de ta liste.`} action="Retirer"
        onConfirm={async () => { if (remove && (await apiCall(`/api/v2/wishlist/${remove.id}`, { method: "DELETE" }))) await reload(); }} />
    </AppShell>
  );
}

function PreviewLink() {
  const { santa } = WORDS[useMood()];
  return (
    <section className="mt-6 flex flex-col gap-4 rounded-[28px] bg-white p-5 sm:flex-row sm:items-center sm:p-6">
      <div className="min-w-0 flex-1">
        <h2 className="text-[19px] font-bold">Ce que voit ton {santa}</h2>
        <p className="mt-1 max-w-[56ch]">Regarde la page qui s&apos;affiche quand on tire ton prénom.</p>
      </div>
      <Link href="/wishlist/apercu" className={btnClass({ variant: "secondary" })}><Eye aria-hidden className="h-5 w-5" />Voir l&apos;aperçu</Link>
    </section>
  );
}
