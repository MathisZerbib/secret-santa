import { useState } from "react";
import dynamic from "next/dynamic";
import { Plus, Pencil, Trash2, ExternalLink } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Btn, Card, Display, Empty, Field, Input, Spinner, TextArea, apiCall, useApi } from "@/components/pwa/ui";
import { CATEGORY_ART } from "@/components/pwa/Illustrations";
import { Velvet } from "@/components/pwa/Velvet";
import { WishlistItemCard, WishlistItemDetails } from "@/components/pwa/WishlistItemDetails";
import { CATEGORIES } from "@/lib/secret-santa/format";
import QuickWishes from "@/components/pwa/QuickWishes";

const Folder = dynamic(() => import("@/components/bits/Folder"), { ssr: false });

interface Item { id: string; title: string; description: string | null; url: string | null; imageUrl: string | null; category: string; priceMin: number | null; priceMax: number | null }
const EMPTY = { title: "", description: "", url: "", imageUrl: "", category: "OTHER", priceMin: "", priceMax: "" };

/** Écran 11 — Ma wishlist. */
function Wishlist() {
  const { data, loading, reload } = useApi<Item[]>("/api/v2/wishlist");
  const [form, setForm] = useState<typeof EMPTY | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [saving, setSaving] = useState(false);

  const open = (item?: Item) => {
    setEditId(item?.id ?? null);
    setForm(item ? {
      title: item.title, description: item.description ?? "", url: item.url ?? "", imageUrl: item.imageUrl ?? "",
      category: item.category, priceMin: item.priceMin?.toString() ?? "", priceMax: item.priceMax?.toString() ?? "",
    } : EMPTY);
  };
  const save = async () => {
    if (!form) return;
    setSaving(true);
    const ok = await apiCall(editId ? `/api/v2/wishlist/${editId}` : "/api/v2/wishlist", { method: editId ? "PATCH" : "POST", body: form });
    setSaving(false);
    if (ok) { setForm(null); reload(); }
  };

  return (
    <AppShell wide title="Ma wishlist" back="/profil" action={!form ? <button aria-label="Ajouter" onClick={() => open()} className="rounded-full bg-santa-red p-2 text-white"><Plus className="h-5 w-5" /></button> : null}>
      {form ? (
        <Card className="mx-auto max-w-2xl space-y-4">
          <Display kicker="Wishlist" className="text-[30px]">{editId ? "Modifier l'idée" : "Nouvelle idée"}</Display>
          <Field label="Quoi ?"><Input autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Un roman policier" /></Field>
          <Field label="Catégorie">
            <div className="grid grid-cols-4 gap-2">
              {Object.entries(CATEGORY_ART).map(([k, a]) => (
                <button type="button" key={k} onClick={() => setForm({ ...form, category: k })}
                  className={`flex aspect-square flex-col items-center justify-center rounded-2xl bg-gradient-to-br ${a.tone} transition ${form.category === k ? "ring-2 ring-santa-red scale-[1.04] shadow-lg" : "opacity-80"}`}>
                  <span className="text-2xl">{a.emoji}</span>
                  <span className="mt-0.5 px-1 text-center text-[9px] font-bold uppercase leading-tight text-santa-ink/70">{CATEGORIES[k].label.split(" ")[0]}</span>
                </button>
              ))}
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Prix min (€)"><Input inputMode="numeric" value={form.priceMin} onChange={(e) => setForm({ ...form, priceMin: e.target.value.replace(/\D/g, "") })} /></Field>
            <Field label="Prix max (€)"><Input inputMode="numeric" value={form.priceMax} onChange={(e) => setForm({ ...form, priceMax: e.target.value.replace(/\D/g, "") })} /></Field>
          </div>
          <Field label="Lien vers le produit"><Input type="url" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://…" /></Field>
          <Field label="Lien d'une image"><Input type="url" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://…" /></Field>
          <Field label="Précisions"><TextArea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Taille M, couleur bleue…" /></Field>
          <div className="flex gap-2">
            <Btn variant="secondary" onClick={() => setForm(null)}>Annuler</Btn>
            <Btn block loading={saving} disabled={!form.title.trim()} onClick={save}>Enregistrer</Btn>
          </div>
        </Card>
      ) : loading ? (
        <Spinner />
      ) : !data?.length ? (
        <div className="mx-auto max-w-lg space-y-4">
          <QuickWishes onAdded={reload} />
          <Empty art="botte" title="Ta liste est vide" text="Écris tes envies ci-dessus, ou ajoute-les une par une." action={<Btn variant="secondary" onClick={() => open()}><Plus className="h-5 w-5" />Ajouter une idée</Btn>} />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="velvet grain relative -mx-4 mb-6 overflow-hidden rounded-b-[36px] px-5 pb-7 pt-6 text-center text-white lg:mx-0 lg:rounded-[36px] lg:px-8">
            <div className="relative z-10">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">Ta hotte personnelle</p>
              <h2 className="font-display mt-1 text-4xl leading-none">Mes envies</h2>
              <div className="mx-auto mt-2 flex h-[230px] max-w-[440px] items-center justify-center sm:h-[260px]">
                <Folder
                  items={data.slice(0, 5).map((w) => ({
                    title: w.title,
                    description: `${CATEGORIES[w.category]?.label ?? "Autre"} · ${w.priceMin !== null || w.priceMax !== null ? `${w.priceMin ?? ""}${w.priceMin !== null && w.priceMax !== null ? "–" : ""}${w.priceMax ?? ""} €` : "prix à préciser"}`,
                  }))}
                  label="Mes envies"
                  color="#c4162a"
                  paperColor="#fffaf3"
                  size={1.08}
                  layout="spread"
                  theme="light"
                  variant="solid"
                  frost={0}
                  onItemClick={(_, index) => { if (data[index]) setSelectedItem(data[index]); }}
                />
              </div>
              <p className="text-sm text-white/80">{data.length} idée{data.length > 1 ? "s" : ""} · ouvre la pochette puis touche un objet pour voir sa fiche.</p>
            </div>
            <Velvet name="houx" width={82} shadow={false} className="pointer-events-none absolute right-0 top-3 z-10 rotate-12" />
            <div aria-hidden className="absolute -bottom-20 right-10 h-48 w-48 rounded-full bg-santa-pink/20 blur-3xl" />
          </div>
          <QuickWishes onAdded={reload} />
          <div className="grid gap-3 lg:grid-cols-2">
          {data.map((w) => (
            <div key={w.id} className="space-y-1">
              <WishlistItemCard item={w} onClick={() => setSelectedItem(w)} />
              <div className="flex items-center justify-end gap-3 px-3 py-1 text-stone-400">
                {w.url && <a href={w.url} target="_blank" rel="noopener noreferrer nofollow" aria-label={`Ouvrir le lien de ${w.title}`}><ExternalLink className="h-4 w-4" /></a>}
                <button aria-label={`Modifier ${w.title}`} onClick={() => open(w)}><Pencil className="h-4 w-4" /></button>
                <button aria-label={`Supprimer ${w.title}`} onClick={async () => { if (confirm(`Supprimer « ${w.title} » ?`) && (await apiCall(`/api/v2/wishlist/${w.id}`, { method: "DELETE" }))) reload(); }}><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
          </div>
          <WishlistItemDetails item={selectedItem} onClose={() => setSelectedItem(null)} onEdit={selectedItem ? () => { const item = selectedItem; setSelectedItem(null); open(item); } : undefined} />
        </div>
      )}
    </AppShell>
  );
}
export default Wishlist;
