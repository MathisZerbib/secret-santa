import { useState } from "react";
import { Sparkles, Trash2, Wand2 } from "lucide-react";
import { Btn, Card, Input, Select, TextArea, apiCall } from "./ui";
import { CATEGORIES, formatBudget } from "@/lib/secret-santa/format";
import { parseWishes, type ParsedWish } from "@/lib/secret-santa/wishParser";
import { canUseOnDeviceAI, refineWithAI } from "@/lib/secret-santa/wishAI";
import { toast } from "@/hooks/use-toast";

/**
 * « Écris tes envies comme tu les dirais » : la phrase devient une liste d'idées,
 * relue et modifiable avant d'être ajoutée. Découpage local gratuit, IA sur l'appareil en option.
 */
export default function QuickWishes({ onAdded }: { onAdded: () => void }) {
  const [text, setText] = useState("");
  const [items, setItems] = useState<ParsedWish[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [ai, setAi] = useState<{ ratio: number; label: string } | null>(null);
  const aiAvailable = canUseOnDeviceAI();

  const split = () => {
    const out = parseWishes(text);
    if (!out.length) return toast({ title: "Écris au moins une idée", description: "Par exemple : un plaid, un livre de cuisine, du chocolat noir." });
    setItems(out);
  };

  const refine = async () => {
    setAi({ ratio: 0, label: "Préparation de l'IA…" });
    try {
      const out = await refineWithAI(text, (ratio, label) => setAi({ ratio, label: ratio < 1 ? `Téléchargement du modèle, ${Math.round(ratio * 100)} %` : label }));
      if (out.length) setItems(out);
      else toast({ title: "L'IA n'a rien trouvé", description: "On garde le découpage simple." });
    } catch {
      toast({ title: "L'IA n'a pas pu démarrer sur cet appareil", description: "Le découpage simple reste disponible." });
      if (!items) split();
    } finally {
      setAi(null);
    }
  };

  const update = (i: number, patch: Partial<ParsedWish>) => setItems((xs) => xs!.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const save = async () => {
    if (!items) return;
    setSaving(true);
    let ok = 0;
    for (const w of items.filter((x) => x.title.trim())) {
      const r = await apiCall("/api/v2/wishlist", {
        method: "POST",
        body: { title: w.title.trim(), description: w.description, category: w.category, priceMin: w.priceMin ?? "", priceMax: w.priceMax ?? "", url: "", imageUrl: "" },
      });
      if (r) ok += 1;
    }
    setSaving(false);
    if (ok) {
      toast({ title: `${ok} idée${ok > 1 ? "s" : ""} ajoutée${ok > 1 ? "s" : ""}`, description: "Tu peux toujours les modifier une par une." });
      setItems(null);
      setText("");
      onAdded();
    }
  };

  return (
    <Card className="space-y-3">
      <div>
        <p className="font-display text-2xl leading-tight">Écris tes envies comme tu les dirais</p>
        <p className="mt-1 text-sm text-stone-500">L&apos;app en fait une liste. Tu relis, tu corriges, tu ajoutes.</p>
      </div>

      {!items ? (
        <>
          <TextArea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Un arbre à chat, une tomme de fromage, un masque FPV de la marque Skyzone, un livre de cuisine italienne vers 30 €"
          />
          <Btn block disabled={!text.trim()} onClick={split}><Wand2 className="h-5 w-5" />Transformer en idées</Btn>
        </>
      ) : (
        <>
          <ul className="space-y-2">
            {items.map((w, i) => (
              <li key={i} className="space-y-2 rounded-2xl bg-white/70 p-3">
                <div className="flex items-center gap-2">
                  <Input aria-label="Idée" value={w.title} onChange={(e) => update(i, { title: e.target.value })} />
                  <button aria-label={`Retirer ${w.title}`} className="p-2 text-stone-400" onClick={() => setItems((xs) => xs!.filter((_, j) => j !== i))}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <Select aria-label="Catégorie" value={w.category} onChange={(e) => update(i, { category: e.target.value })} className="flex-1">
                    {Object.entries(CATEGORIES).map(([k, c]) => <option key={k} value={k}>{c.emoji} {c.label}</option>)}
                  </Select>
                  {(w.priceMin || w.priceMax) ? <span className="shrink-0 text-xs text-stone-500">{formatBudget(w.priceMin, w.priceMax)}</span> : null}
                </div>
                <Input aria-label="Précision" value={w.description} onChange={(e) => update(i, { description: e.target.value })} placeholder="Précision (marque, taille, couleur…)" />
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Btn variant="secondary" onClick={() => setItems(null)}>Modifier le texte</Btn>
            <Btn block loading={saving} disabled={!items.some((x) => x.title.trim())} onClick={save}>
              Ajouter {items.length} idée{items.length > 1 ? "s" : ""}
            </Btn>
          </div>
        </>
      )}

      {aiAvailable && text.trim() && (
        <div className="rounded-2xl border border-santa-gold/40 bg-amber-50/60 p-3 text-sm">
          {ai ? (
            <div className="space-y-2">
              <p className="font-semibold">{ai.label}</p>
              <div className="h-2 overflow-hidden rounded-full bg-white">
                <div className="h-full bg-santa-red transition-[width]" style={{ width: `${Math.max(4, ai.ratio * 100)}%` }} />
              </div>
              <p className="text-xs text-stone-500">La première fois, le modèle se télécharge (plusieurs centaines de Mo), puis il reste sur ton appareil.</p>
            </div>
          ) : (
            <button onClick={refine} className="flex w-full items-center gap-2 text-left">
              <Sparkles className="h-4 w-4 shrink-0 text-santa-red" />
              <span>
                <span className="font-semibold">Affiner avec l&apos;IA</span>
                <span className="block text-xs text-stone-500">Gratuit et privé : un petit modèle tourne sur ton appareil, rien n&apos;est envoyé. Mieux en Wi-Fi.</span>
              </span>
            </button>
          )}
        </div>
      )}
    </Card>
  );
}
