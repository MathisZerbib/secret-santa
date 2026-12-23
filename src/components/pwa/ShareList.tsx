import { useState } from "react";
import Link from "next/link";
import { Share2 } from "lucide-react";
import type { DayOfYear } from "@/lib/secret-santa/birthdays";
import { listTitle } from "@/lib/secret-santa/listTitle";
import { DayMonth, fullDay, type DayDraft } from "./Birthdays";
import { ShareLink } from "./ShareLink";
import { Btn, Confirm, Field, Input, Sheet, apiCall, btnClass, useApi } from "./ui";

/** Partager sa liste d'envies hors d'un Secret Santa : la famille, un anniversaire. */
export function ShareList() {
  const { data, reload } = useApi<{ code: string | null; name: string | null; birthday: DayOfYear | null }>("/api/v2/liste");
  const [open, setOpen] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  if (!data) return null;
  const { code } = data;
  const path = `/liste/${code}`;

  const create = async () => {
    setBusy(true);
    const named = data.name || (await apiCall("/api/v2/me", { method: "PATCH", body: { nickname: name } }));
    if (named && (await apiCall("/api/v2/liste", { method: "POST" }))) await reload();
    setBusy(false);
  };

  return (
    <section className="mt-6 flex flex-col gap-4 rounded-[28px] bg-santa-butter p-5 sm:flex-row sm:items-center sm:p-6">
      <div className="min-w-0 flex-1">
        <h2 className="text-[19px] font-bold">{code ? "Ta liste est partagée" : "Un anniversaire, ou la famille qui demande ?"}</h2>
        <p className="mt-1 max-w-[56ch]">{code ? "Tes proches la voient avec ton lien. Ce que tu ajoutes ici y apparaît tout de suite." : "Envoie ta liste par un lien. Tes proches l'ouvrent sans compte et réservent sans que tu le saches."}</p>
      </div>
      <Btn variant="ink" onClick={() => setOpen(true)}><Share2 aria-hidden className="h-5 w-5" />{code ? "Voir mon lien" : "Partager ma liste"}</Btn>

      <Sheet open={open} onClose={() => setOpen(false)} title={code ? "Fais passer ta liste" : "Partager ta liste"}>
        {code ? (
          <>
            <p className="mb-5 text-[17px]">Tes proches verront « {listTitle(data.name)} ». Ils réservent entre eux pour éviter les doublons, et tu n&apos;en sauras rien.</p>
            <ShareLink url={`${window.location.origin}${path}`} title={listTitle(data.name)} text="Voici ma liste d'envies" />
            <MyBirthday key={JSON.stringify(data.birthday)} value={data.birthday} reload={reload} />
            <div className="mt-5 flex flex-wrap gap-2 border-t-2 border-dashed border-santa-ink/15 pt-4">
              <Link href={path} className={btnClass({ variant: "ghost", size: "sm" })}>Voir comme un proche</Link>
              <Btn variant="ghost" size="sm" onClick={() => { setOpen(false); setStopping(true); }}>Arrêter le partage</Btn>
            </div>
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void create(); }}>
            <p className="mb-5 text-[17px]">Toute personne qui a le lien verra {data.name ? <>ton prénom ({data.name})</> : "ton prénom"} et tes envies, rien d&apos;autre. Tu peux arrêter quand tu veux.</p>
            {!data.name && <div className="mb-5"><Field label="Ton prénom"><Input required maxLength={60} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} /></Field></div>}
            <Btn type="submit" block loading={busy} disabled={!data.name && !name.trim()}>Créer mon lien</Btn>
          </form>
        )}
      </Sheet>
      <Confirm open={stopping} onClose={() => setStopping(false)} title="Arrêter le partage ?" text="Le lien ne marchera plus, et ce que tes proches ont réservé sera oublié. Si tu repartages ta liste, ce sera avec un nouveau lien." action="Arrêter le partage"
        onConfirm={async () => { if (await apiCall("/api/v2/liste", { method: "DELETE" })) await reload(); }} />
    </section>
  );
}

/** Mon anniversaire sur ma liste : mes proches se le font rappeler d'une touche, et reviennent ici. */
function MyBirthday({ value, reload }: { value: DayOfYear | null; reload: () => Promise<void> }) {
  const [draft, setDraft] = useState<DayDraft>({ day: value?.day ?? null, month: value?.month ?? null });
  const [busy, setBusy] = useState(false);
  const chosen = fullDay(draft);
  const changed = chosen && (chosen.day !== value?.day || chosen.month !== value?.month);
  const save = async (birthday: DayOfYear | null) => {
    setBusy(true);
    if (await apiCall("/api/v2/liste", { method: "PATCH", body: { birthday } })) await reload();
    setBusy(false);
  };
  return (
    <fieldset className="mt-5 rounded-[24px] bg-santa-butter p-4 sm:p-5">
      <legend className="sr-only">Ton anniversaire</legend>
      <p className="font-bold">{value ? "Ton anniversaire est affiché sur ta liste" : "Tu veux afficher ton anniversaire ?"}</p>
      <p className="mb-3 mt-1 text-[15px]">Les personnes qui ont ton lien verront le jour et le mois. Elles pourront demander à l&apos;app de leur rappeler la date.</p>
      <DayMonth value={draft} onChange={setDraft} />
      {(changed || value) && <div className="mt-3 flex flex-wrap gap-2">
        {changed && <Btn size="sm" loading={busy} onClick={() => void save(chosen)}>Enregistrer</Btn>}
        {value && !changed && <Btn size="sm" variant="ghost" loading={busy} onClick={() => void save(null)}>Retirer la date</Btn>}
      </div>}
    </fieldset>
  );
}
