import { useState } from "react";
import dynamic from "next/dynamic";
import { Plus, Pencil, Trash2, ExternalLink } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { Btn, Card, Display, Empty, Field, Input, Spinner, TextArea, apiCall, useApi } from "@/components/pwa/ui";
import { CATEGORY_ART } from "@/components/pwa/Illustrations";
import { CATEGORIES, formatBudget } from "@/lib/secret-santa/format";

const Folder = dynamic(() => import("@/components/bits/Folder"), { ssr: false });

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
        <div className="mx-auto max-w-lg">
          <Empty art="botte" title="Ta liste est vide" text="Ajoute quelques idées pour aider ton Secret Santa." action={<Btn onClick={() => open()}><Plus className="h-5 w-5" />Ajouter une idée</Btn>} />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="velvet -mx-4 mb-6 flex flex-col items-center rounded-b-[36px] px-6 pb-8 pt-6 text-center text-white md:mx-0 md:rounded-[36px]">
            <div className="mt-2 flex h-[230px] items-center justify-center">
              <Folder
                items={data.slice(0, 5).map((w) => ({ title: w.title, description: w.description ?? CATEGORIES[w.category]?.label }))}
                label="Mes envies"
                color="#c4162a"
                paperColor="#fbeee6"
                size={1.15}
                layout="spread"
                theme="dark"
                variant="glass"
              />
            </div>
            <p className="mt-2 text-sm text-white/80">{data.length} idée{data.length > 1 ? "s" : ""} dans ta pochette. Ouvre-la pour un aperçu.</p>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
          {data.map((w) => (
            <Card key={w.id} className="flex gap-3">
              {w.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={w.imageUrl} alt="" className="h-16 w-16 rounded-xl object-cover" />
              ) : (
                <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${CATEGORY_ART[w.category]?.tone} text-3xl`}>{CATEGORY_ART[w.category]?.emoji}</div>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg leading-tight">{w.title}</p>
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
        </div>
      )}
    </AppShell>
  );
}
export default Wishlist;
