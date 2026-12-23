import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Btn, Confirm, Empty, Field, Input, LoadError, Select, Sheet, Spinner, TextArea, apiCall, useApi } from "@/components/pwa/ui";
import { QuickWishes, WishItem, WishTag } from "@/components/pwa/Wishes";
import { CATEGORIES } from "@/lib/secret-santa/format";

const digits = (v: string) => v.replace(/\D/g, "");
const toForm = (w: WishItem) => ({
  title: w.title, description: w.description ?? "", url: w.url ?? "", imageUrl: w.imageUrl ?? "", category: w.category,
  priceMin: w.priceMin?.toString() ?? "", priceMax: w.priceMax?.toString() ?? "",
});

export default function Wishlist() {
  const { data, loading, failed, reload } = useApi<WishItem[]>("/api/v2/wishlist");
  const [edit, setEdit] = useState<{ id: string; url: string; f: ReturnType<typeof toForm> } | null>(null);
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

  return (
    <AppShell title="Tes envies">
      <section className="rounded-[32px] bg-santa-pink p-5 sm:p-8">
        <p className="mb-4 max-w-[54ch] text-[17px]">Écris en vrac, avec des virgules. L&apos;app retrouve chaque cadeau avec sa photo, son prix et où l&apos;acheter. Tu n&apos;as plus qu&apos;à valider.</p>
        <QuickWishes onSaved={reload} />
      </section>
      {loading ? <Spinner /> : failed ? <LoadError onRetry={reload} /> : !data?.length ? (
        <Empty art="botte" title="Ta botte est vide" text="Trois idées suffisent pour sauver ton Secret Santa de la panne sèche." />
      ) : (
        <div className="settle mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.map((w) => (
            <WishTag key={w.id} item={w} footer={
              <span className="ml-auto flex gap-1">
                <Btn size="sm" variant="ghost" aria-label={`Modifier ${w.title}`} onClick={() => setEdit({ id: w.id, url: w.url ?? "", f: toForm(w) })}><Pencil className="h-4 w-4" />Modifier</Btn>
                <Btn size="sm" variant="ghost" className="px-3" aria-label={`Supprimer ${w.title}`} onClick={() => setRemove(w)}><Trash2 className="h-4 w-4" /></Btn>
              </span>
            } />
          ))}
        </div>
      )}

      <Sheet open={!!edit} onClose={() => setEdit(null)} title="Modifier l'envie">
        {edit && (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
            <Field label="Quoi ?"><Input required maxLength={150} value={edit.f.title} onChange={(e) => set("title", e.target.value)} /></Field>
            <Field label="Rayon"><Select value={edit.f.category} onChange={(e) => set("category", e.target.value)}>{Object.entries(CATEGORIES).map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}</Select></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Prix min (€)"><Input inputMode="numeric" value={edit.f.priceMin} onChange={(e) => set("priceMin", digits(e.target.value))} /></Field>
              <Field label="Prix max (€)" error={badPrice ? "Plus petit que le minimum." : null}><Input inputMode="numeric" value={edit.f.priceMax} onChange={(e) => set("priceMax", digits(e.target.value))} /></Field>
            </div>
            <Field label="Précisions"><TextArea value={edit.f.description} onChange={(e) => set("description", e.target.value)} placeholder="Taille M, couleur verte…" /></Field>
            <Field label="Lien vers l'objet"><Input type="url" value={edit.f.url} onChange={(e) => set("url", e.target.value)} placeholder="https://…" /></Field>
            <Field label="Lien d'une image"><Input type="url" value={edit.f.imageUrl} onChange={(e) => set("imageUrl", e.target.value)} placeholder="https://…" /></Field>
            <Btn type="submit" block loading={saving} disabled={!edit.f.title.trim() || badPrice}>Enregistrer</Btn>
          </form>
        )}
      </Sheet>
      <Confirm open={!!remove} onClose={() => setRemove(null)} title="Retirer cette envie ?" text={`« ${remove?.title} » disparaîtra de ta liste.`} action="Retirer"
        onConfirm={async () => { if (remove && (await apiCall(`/api/v2/wishlist/${remove.id}`, { method: "DELETE" }))) await reload(); }} />
    </AppShell>
  );
}
