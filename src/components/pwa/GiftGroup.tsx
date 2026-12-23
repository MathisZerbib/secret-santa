import { useState } from "react";
import { ShoppingBag } from "lucide-react";
import { isGroup, myShare, progress, progressText, readAmount, type GiftGroup, type TakenState } from "@/lib/secret-santa/giftGroup";
import { euros } from "@/lib/secret-santa/products";
import { ShareLink } from "./ShareLink";
import { Btn, Field, Input, Sheet } from "./ui";
import type { WishItem } from "./Wishes";

const NAME = "ss-prenom";
const knownName = () => { try { return localStorage.getItem(NAME) ?? ""; } catch { return ""; } };

/** Où en est le groupe : ce qui est réuni, et ce qui manque. */
export function GroupProgress({ group, className }: { group: GiftGroup; className?: string }) {
  const { total, percent } = progress(group);
  return (
    <div className={className}>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[15px]">
        <span><strong>{euros(total)}</strong> promis sur {euros(group.goal)}</span>
        <span className="font-bold">{progressText(group)}</span>
      </p>
      <div aria-hidden className="mt-2 h-3 overflow-hidden rounded-full bg-santa-ink/10">
        <div className="h-full rounded-full bg-santa-green transition-[width] duration-500" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

type Join = { name: string; amount: string; goal?: string };

/** Se grouper pour une envie. L'app note qui met combien, l'argent passe ailleurs. */
export function GroupSheet({ item, state, who, url, onClose, onJoin, onBuy, onLeave }: {
  item: WishItem; state: TakenState | undefined; who: string; url: string; onClose: () => void;
  onJoin: (b: Join) => Promise<boolean>; onBuy: () => Promise<unknown>; onLeave: () => Promise<unknown>;
}) {
  const group = isGroup(state) ? state : null;
  const me = group && myShare(group);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const run = async <T,>(what: string, job: () => Promise<T>) => {
    setBusy(what);
    const r = await job();
    setBusy(null);
    return r;
  };
  const form = (
    <ShareForm key={me ? "edit" : "new"} item={item} group={group} busy={busy === "join"}
      onSubmit={async (b) => { if (await run("join", () => onJoin(b))) setEditing(false); }} />
  );
  return (
    <Sheet open onClose={onClose} title={group ? "Un cadeau commun" : "L'offrir à plusieurs"}>
      <p className="text-[17px]"><strong className="break-words">{item.title}</strong>, pour {who}.</p>
      {!group && <p className="mt-2">Dis combien tu mets. Tu pourras ensuite envoyer un lien aux autres, pour qu&apos;ils ajoutent leur montant.</p>}
      {group && (
        <>
          <GroupProgress group={group} className="mt-5" />
          <ul aria-label="Qui participe" className="mt-4 divide-y-2 divide-dashed divide-santa-ink/12 rounded-[24px] bg-white px-4">
            {group.members.map((m, i) => (
              <li key={i} className="flex min-h-[54px] items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-bold">{m.name}{m.me && <span className="font-normal"> (toi)</span>}</span>
                  {m.buyer && <span className="flex items-center gap-1.5 text-[14px] text-santa-ink/75"><ShoppingBag aria-hidden className="h-4 w-4" />{m.me ? "Tu te charges de l'acheter" : "Se charge de l'acheter"}</span>}
                </span>
                <span className="shrink-0 font-bold">{euros(m.amount)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {me ? (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {!me.buyer && <Btn size="sm" variant="secondary" loading={busy === "buy"} disabled={!!busy} onClick={() => run("buy", onBuy)}>C&apos;est moi qui l&apos;achète</Btn>}
            <Btn size="sm" variant="secondary" aria-expanded={editing} disabled={!!busy} onClick={() => setEditing(!editing)}>Changer mon montant</Btn>
          </div>
          {editing && <div className="mt-5">{form}</div>}
          <h3 className="mb-3 mt-7 text-[19px] font-bold">Invite les autres à participer</h3>
          <p className="mb-4">Envoie-leur ce lien. Surtout pas à {who} : c&apos;est une surprise.</p>
          <ShareLink url={url} title="Un cadeau commun" text={`Cadeau commun pour ${who}, « ${item.title} ». Dis combien tu mets ici`} />
          <div className="mt-5 border-t-2 border-dashed border-santa-ink/15 pt-4">
            <Btn size="sm" variant="ghost" loading={busy === "leave"} disabled={!!busy} onClick={() => run("leave", onLeave)}>Ne plus participer</Btn>
          </div>
        </>
      ) : <div className="mt-5">{form}</div>}
      <p className="mt-4 text-[14px] text-santa-ink/75">Aucun paiement dans l&apos;app : vous vous remboursez entre vous.</p>
    </Sheet>
  );
}

function ShareForm({ item, group, busy, onSubmit }: { item: WishItem; group: GiftGroup | null; busy: boolean; onSubmit: (b: Join) => void }) {
  const me = group && myShare(group);
  // Le prix se fixe en lançant le groupe, puis seule la personne qui achète peut le corriger.
  const setsGoal = !group || !!me?.buyer;
  const [name, setName] = useState(() => me?.name ?? knownName());
  const [amount, setAmount] = useState(me ? String(me.amount) : "");
  const [goal, setGoal] = useState(String(group?.goal ?? item.priceMax ?? item.priceMin ?? ""));
  // Dit dans le champ : un message d'erreur en haut de l'écran serait caché par la fenêtre.
  const [tried, setTried] = useState(false);
  const wrong = (v: string) => (tried && !readAmount(v) ? "Écris un montant d'au moins 1 €." : null);
  return (
    <form className="grid gap-4" onSubmit={(e) => {
      e.preventDefault();
      setTried(true);
      if (!readAmount(amount) || (setsGoal && !readAmount(goal))) return;
      try { localStorage.setItem(NAME, name.trim()); } catch { /* sera redemandé */ }
      onSubmit({ name, amount, ...(setsGoal ? { goal } : {}) });
    }}>
      <Field label="Ton prénom"><Input required maxLength={40} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <div className={setsGoal ? "grid grid-cols-2 gap-3" : undefined}>
        {setsGoal && <Field label="Prix du cadeau (€)" error={wrong(goal)}><Input required inputMode="decimal" maxLength={10} value={goal} onChange={(e) => setGoal(e.target.value)} /></Field>}
        <Field label="Ta participation (€)" error={wrong(amount)}><Input required inputMode="decimal" maxLength={10} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
      </div>
      <Btn type="submit" block loading={busy}>{me ? "Enregistrer" : group ? "Participer" : "Proposer un cadeau commun"}</Btn>
    </form>
  );
}
