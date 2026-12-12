import { useState } from "react";
import { Plus, Pencil, Trash2, ExternalLink } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Btn, Card, Empty, Field, Input, Select, Spinner, TextArea, apiCall, useApi } from "@/components/pwa/ui";
import { CATEGORIES, formatBudget } from "@/lib/secret-santa/format";

interface Item { id: string; title: string; description: string | null; url: string | null; imageUrl: string | null; category: string; priceMin: number | null; priceMax: number | null }
const EMPTY = { title: "", description: "", url: "", imageUrl: "", category: "OTHER", priceMin: "", priceMax: "" };

/** Écran 11 — Ma wishlist. */
function Wishlist() {
  const { data, loading, reload } = useApi<Item[]>("/api/v2/wishlist");
  const [form, setForm] = useState<typeof EMPTY | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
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
    <AppShell title="Ma wishlist" back="/profil" action={!form ? <button aria-label="Ajouter" onClick={() => open()} className="rounded-full bg-santa-red p-2 text-white"><Plus className="h-5 w-5" /></button> : null}>
      {form ? (
        <Card className="space-y-4">
          <p className="text-lg font-bold">{editId ? "Modifier l'idée" : "Nouvelle idée cadeau"}</p>
          <Field label="Quoi ?"><Input autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Un roman policier" /></Field>
          <Field label="Catégorie">
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {Object.entries(CATEGORIES).map(([k, c]) => <option key={k} value={k}>{c.emoji} {c.label}</option>)}
            </Select>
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
        <Empty emoji="📝" title="Ta liste est vide" text="Ajoute quelques idées pour aider ton Secret Santa." action={<Btn onClick={() => open()}><Plus className="h-5 w-5" />Ajouter une idée</Btn>} />
      ) : (
        <div className="space-y-3">
          {data.map((w) => (
            <Card key={w.id} className="flex gap-3">
              {w.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={w.imageUrl} alt="" className="h-16 w-16 rounded-xl object-cover" />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-3xl">{CATEGORIES[w.category]?.emoji}</div>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-bold">{w.title}</p>
                <p className="text-xs text-stone-500">{CATEGORIES[w.category]?.label}{w.priceMin || w.priceMax ? ` · ${formatBudget(w.priceMin, w.priceMax)}` : ""}</p>
                {w.description && <p className="mt-1 line-clamp-2 text-sm">{w.description}</p>}
                <div className="mt-2 flex gap-3 text-stone-400">
                  {w.url && <a href={w.url} target="_blank" rel="noopener noreferrer" aria-label="Ouvrir le lien"><ExternalLink className="h-4 w-4" /></a>}
                  <button aria-label="Modifier" onClick={() => open(w)}><Pencil className="h-4 w-4" /></button>
                  <button aria-label="Supprimer" onClick={async () => { if (confirm("Supprimer cette idée ?") && (await apiCall(`/api/v2/wishlist/${w.id}`, { method: "DELETE" }))) reload(); }}><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
Wishlist.pwa = true;
export default Wishlist;
