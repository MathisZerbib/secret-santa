import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { Plus } from "lucide-react";
import AppShell from "@/components/pwa/AppShell";
import { BirthdaySheet, BirthdayTag, sortBirthdays, type BirthdayDraft, type BirthdayItem } from "@/components/pwa/Birthdays";
import { ReminderCard } from "@/components/pwa/Reminders";
import { Btn, Empty, LoadError, Spinner, apiCall, btnClass, useApi } from "@/components/pwa/ui";
import type { DayOfYear } from "@/lib/secret-santa/birthdays";

const BLANK: BirthdayDraft = { id: null, name: "", day: null, month: null, year: null, code: null };

/** Le carnet d'anniversaires. `?liste=<code>` : arrivée depuis la liste partagée d'un proche. */
export default function Anniversaires() {
  const router = useRouter();
  const { data, loading, failed, denied, reload } = useApi<BirthdayItem[]>("/api/v2/anniversaires");
  const [draft, setDraft] = useState<BirthdayDraft | null>(null);
  const ready = !!data;
  const code = typeof router.query.liste === "string" ? router.query.liste : null;
  const adding = router.query.ajouter === "1";

  useEffect(() => {
    if (!ready || (!code && !adding)) return;
    let live = true;
    const open = async () => {
      const known = code ? data.find((b) => b.list?.code === code) : null;
      if (known) { void router.replace(`/anniversaires/${known.id}`); return; }
      const list = code ? await apiCall<{ name: string | null; birthday: DayOfYear | null }>(`/api/v2/liste/${encodeURIComponent(code)}`) : null;
      if (live) setDraft({ ...BLANK, name: list?.name ?? "", ...list?.birthday, code: list && code });
    };
    void open();
    return () => { live = false; };
    // À l'arrivée seulement : l'adresse est nettoyée à la fermeture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, code, adding]);

  const close = () => {
    setDraft(null);
    if (code || adding) void router.replace("/anniversaires", undefined, { shallow: true });
  };

  const all = sortBirthdays(data ?? []);
  return (
    <AppShell mood="fete" title="Anniversaires" back="/accueil" action={all.length > 0 && <Btn size="sm" className="max-sm:w-11 max-sm:px-0" onClick={() => setDraft(BLANK)}><Plus aria-hidden className="h-4 w-4" /><span className="max-sm:sr-only">Ajouter</span></Btn>}>
      {loading ? <Spinner /> : denied ? (
        <Empty art="enveloppe" title="Il te faut un compte" text="Il sert à garder les anniversaires de tes proches et à t'envoyer les rappels. C'est gratuit et sans mot de passe." action={<Link href="/profil" className={btnClass()}>Créer mon compte</Link>} />
      ) : failed ? <LoadError onRetry={reload} /> : !all.length ? (
        <Empty art="cadeau" title="Aucun anniversaire pour l'instant" text="Ajoute ceux de tes proches. L'app te prévient deux semaines avant, trois jours avant et le jour même." action={<Btn onClick={() => setDraft(BLANK)}><Plus aria-hidden className="h-5 w-5" />Ajouter un anniversaire</Btn>} />
      ) : (
        <>
          <div className="settle grid gap-4 md:grid-cols-2 lg:grid-cols-3">{all.map((b) => <BirthdayTag key={b.id} b={b} />)}</div>
          <div className="mt-8 empty:hidden"><ReminderCard title="Recevoir les rappels en notification ?" text="L'app te prévient deux semaines avant, trois jours avant et le jour même. Sans notification, tu reçois un e-mail." /></div>
        </>
      )}
      {draft && <BirthdaySheet draft={draft} onClose={close} onSaved={reload} />}
    </AppShell>
  );
}
