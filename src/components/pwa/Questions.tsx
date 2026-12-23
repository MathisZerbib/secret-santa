import { forwardRef, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Send } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { WORDS } from "@/lib/secret-santa/occasions";
import { ANSWER_MAX, MAX_WAITING, QUESTION_MAX, namesAsker } from "@/lib/secret-santa/questions";
import { isCalm } from "@/lib/secret-santa/stage";
import { useMood } from "./mood";
import { Btn, Card, Sheet, TextArea, apiCall, btnClass } from "./ui";

interface Question { id: string; text: string; answered: boolean; answer: string | null }
export interface Questions {
  open: boolean;
  myName: string;
  received: Question[];
  asked: Array<Question & { isNew: boolean }>;
}
interface Props { eventId: string; data: Questions; reload: () => Promise<void> }

export const questionsUrl = (eventId: string) => `/api/v2/events/${eventId}/questions`;
const wait = (ms: number) => new Promise((r) => setTimeout(r, isCalm() ? 0 : ms));

/** Enveloppe cousue. La feuille est du vrai contenu : on écrit dessus, puis elle descend dedans. */
function Letter({ state, received, children }: { state?: "sealing" | "flying"; received?: boolean; children: ReactNode }) {
  return (
    <div className={`letter ${received ? "letter--received" : ""}`} data-state={state}>
      <div className="letter__in">
        <svg aria-hidden viewBox="0 0 400 220" className="letter__back"><path d="M0 0H400V204Q400 220 384 220H16Q0 220 0 204Z" fill="rgb(var(--s-pine))" /></svg>
        <svg aria-hidden viewBox="0 0 400 144" className="letter__flap"><path d="M0 144L184 10Q200-2 216 10L400 144Z" /></svg>
        <div className="letter__sheet">{children}</div>
        <svg aria-hidden viewBox="0 0 400 220" className="letter__front">
          <path d="M0 0L184 108Q200 118 216 108L400 0V204Q400 220 384 220H16Q0 220 0 204Z" fill="rgb(var(--s-green))" />
          <path d="M8 16L180 117Q200 129 220 117L392 16V202Q392 212 382 212H18Q8 212 8 202Z" fill="none" stroke="rgb(var(--s-cream))" strokeOpacity=".38" strokeWidth="1.6" strokeDasharray="6 5" />
        </svg>
        <span aria-hidden className="letter__seal">?</span>
      </div>
    </div>
  );
}

const useSanta = () => WORDS[useMood()].santa;
const Signature = () => <p className="mt-2 text-center font-display text-[17px] leading-none text-santa-red">Ton {useSanta()}</p>;

/** Page du groupe : la question que je reçois, et le signal qu'une réponse m'attend. */
export function QuestionBox({ eventId, data, reload }: Props) {
  const santa = useSanta();
  const waiting = data.received.filter((q) => !q.answered);
  const past = data.received.filter((q) => q.answered);
  const box = useRef<HTMLDivElement>(null);
  const current = waiting[0];
  const hasNews = data.asked.some((q) => q.isNew);

  // Arrivée depuis l'e-mail ou l'accueil : la question d'abord.
  useEffect(() => {
    if (window.location.hash === "#question") box.current?.scrollIntoView({ block: "start" });
  }, []);
  // On revient sur l'app : une question a pu arriver entre-temps.
  useReturn(reload);

  if (!data.received.length && !hasNews) return null;
  return (
    <div ref={box} id="question" className="scroll-mt-6 space-y-6 md:scroll-mt-24">
      {hasNews && (
        <Card className="flex flex-wrap items-center justify-between gap-4 !bg-santa-butter">
          <div><p className="font-display text-[26px] leading-tight">Ta question a une réponse</p><p className="mt-1">Elle est dans ton paquet, à l&apos;abri des regards.</p></div>
          <Link href={`/evenements/${eventId}/tirage`} className={btnClass()}>La lire</Link>
        </Card>
      )}
      {current && <Received key={current.id} eventId={eventId} question={current} more={waiting.length - 1} reload={reload} />}
      {past.length > 0 && (
        <details className="rounded-[28px] bg-white px-5 sm:px-6">
          <summary className="flex min-h-[60px] cursor-pointer items-center font-bold">{past.length > 1 ? `Tes ${past.length} réponses à ton ${santa}` : `Ta réponse à ton ${santa}`}</summary>
          <ul className="space-y-4 pb-5">{past.map((q) => <li key={q.id}><p className="break-words text-santa-ink/75">{q.text}</p><p className="mt-1 whitespace-pre-wrap break-words text-[18px] font-bold">{q.answer ?? "Tu as préféré ne pas répondre."}</p></li>)}</ul>
        </details>
      )}
    </div>
  );
}

function Received({ eventId, question, more, reload }: { eventId: string; question: Question; more: number; reload: () => Promise<void> }) {
  const santa = useSanta();
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState<null | "answer" | "skip">(null);
  const reply = async (skip: boolean) => {
    setBusy(skip ? "skip" : "answer");
    const r = await apiCall(questionsUrl(eventId), { method: "PATCH", body: { id: question.id, ...(skip ? { skip } : { answer }) } });
    if (r) toast({ title: skip ? "Question passée" : "Réponse envoyée", description: skip ? undefined : `Ton ${santa} va pouvoir viser juste.` });
    await reload();
    setBusy(null);
  };
  return (
    <section className="overflow-hidden rounded-[28px] bg-santa-pink p-5 sm:p-7">
      <h2 className="font-display text-[clamp(1.9rem,7vw,2.6rem)] leading-[0.98] [text-wrap:balance]">Ton {santa} a une question</h2>
      <p className="mb-5 mt-2">{more > 0 ? `Et ${more} autre${more > 1 ? "s" : ""} juste après.` : "Tu ne sauras pas qui demande, c'est le jeu."}</p>
      <Letter received>
        <p className="whitespace-pre-wrap break-words py-3 text-center font-display text-[24px] leading-[1.15] [text-wrap:balance]">{question.text}</p>
        <Signature />
      </Letter>
      <form className="mt-5" onSubmit={(e) => { e.preventDefault(); void reply(false); }}>
        <TextArea aria-label="Ta réponse" rows={2} maxLength={ANSWER_MAX} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Ta réponse" />
        <div className="mt-3 flex flex-wrap gap-2">
          <Btn type="submit" className="flex-1" loading={busy === "answer"} disabled={!answer.trim() || !!busy}><Send className="h-5 w-5" />Répondre</Btn>
          <Btn variant="ghost" loading={busy === "skip"} disabled={!!busy} onClick={() => reply(true)}>Passer</Btn>
        </div>
      </form>
    </section>
  );
}

/** Écran du tirage : ce que la personne a répondu, avant ses envies. */
export function Answers({ eventId, name, data, reload }: Props & { name: string }) {
  const [removing, setRemoving] = useState<string | null>(null);
  const hasNews = data.asked.some((q) => q.isNew);
  useEffect(() => {
    if (hasNews) void apiCall(questionsUrl(eventId), { method: "PATCH", body: { seen: true }, quiet: true });
  }, [hasNews, eventId]);
  useReturn(reload);
  if (!data.asked.length) return null;
  const remove = async (id: string) => {
    setRemoving(id);
    await apiCall(`${questionsUrl(eventId)}?questionId=${id}`, { method: "DELETE" });
    await reload();
    setRemoving(null);
  };
  return (
    <ul aria-label="Tes questions" className="mt-6 grid items-start gap-4 md:grid-cols-2">
      {[...data.asked].reverse().map((q) => (
        <li key={q.id} className={`rounded-[28px] p-5 ${q.answer ? "bg-santa-butter" : "bg-white"}`}>
          <p className="whitespace-pre-wrap break-words text-santa-ink/75">{q.text}</p>
          {q.answered
            ? <p className={`mt-2 whitespace-pre-wrap break-words ${q.answer ? "font-display text-[26px] leading-[1.12]" : "font-bold"} ${q.isNew ? "pop" : ""}`}>{q.answer ?? `${name} préfère ne pas répondre.`}</p>
            : <div className="mt-1 flex items-center justify-between gap-3"><p className="font-bold">Pas encore de réponse</p>{data.open && <Btn size="sm" variant="ghost" className="-mr-3" loading={removing === q.id} onClick={() => remove(q.id)}>Retirer</Btn>}</div>}
        </li>
      ))}
    </ul>
  );
}

/** Écran du tirage : écrire sa question sur la feuille, puis la regarder partir. */
export const AskQuestion = forwardRef<HTMLElement, Props & { name: string; hasAccount: boolean }>(function AskQuestion({ eventId, name, hasAccount, data, reload }, ref) {
  const [text, setText] = useState("");
  const [state, setState] = useState<undefined | "sealing" | "flying">();
  const [warn, setWarn] = useState(false);
  const full = data.asked.filter((q) => !q.answered).length >= MAX_WAITING;

  const send = async () => {
    setWarn(false);
    setState("sealing");
    const [r] = await Promise.all([
      apiCall<{ notified: boolean }>(questionsUrl(eventId), { method: "POST", body: { text } }),
      wait(1400),
    ]);
    // Refusée : la feuille ressort avec son texte.
    if (!r) return setState(undefined);
    setState("flying");
    await wait(850);
    setText("");
    await reload();
    setState(undefined);
    toast({ title: "Question envoyée", description: r.notified ? `On prévient ${name} tout de suite, sans dire ton nom.` : `${name} la verra en ouvrant le groupe.` });
  };

  return (
    <section ref={ref} className="mt-14 scroll-mt-6 md:scroll-mt-24">
      <div className="grid items-center gap-7 overflow-x-clip md:grid-cols-2 md:gap-12">
        <div>
          <h2 className="font-display text-[clamp(2rem,6vw,3.25rem)] leading-none [text-wrap:balance]">Un doute ? Demande-lui.</h2>
          <p className="mt-4 max-w-[44ch] text-[17px] text-santa-ink/80">{name} lira ta question sans savoir de qui elle vient. Sa réponse arrivera ici, pour toi seulement.</p>
          {!hasAccount && <p className="mt-3 max-w-[44ch] text-[17px] text-santa-ink/80">{name} n&apos;a pas encore rejoint le groupe, la réponse peut tarder.</p>}
        </div>
        {full ? (
          <p className="rounded-[28px] bg-white p-5 text-[17px]">Tu as {MAX_WAITING} questions en attente. Tu pourras en poser une autre dès que {name} aura répondu.</p>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); if (namesAsker(text, data.myName)) setWarn(true); else void send(); }}>
            <Letter state={state}>
              <textarea
                aria-label={`Ta question pour ${name}`} rows={4} maxLength={QUESTION_MAX} value={text} readOnly={!!state} onChange={(e) => setText(e.target.value)}
                placeholder="Tu fais quelle taille ?"
                className="block w-full resize-none rounded-[10px] bg-transparent text-center font-display text-[23px] leading-[1.2] text-santa-ink outline-none placeholder:text-santa-ink/40 focus-visible:ring-2 focus-visible:ring-santa-gold"
              />
              <Signature />
            </Letter>
            <Btn type="submit" block className="mx-auto mt-5 flex max-w-[400px]" loading={!!state} disabled={!text.trim() || !!state}>{!state && <Send className="h-5 w-5" />}Envoyer sans mon nom</Btn>
          </form>
        )}
      </div>
      <Sheet open={warn} onClose={() => setWarn(false)} title="Ton prénom est dans la question">
        <p className="text-[17px]">En la lisant, {name} pourrait comprendre que c&apos;est toi.</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse"><Btn onClick={() => setWarn(false)}>Corriger</Btn><Btn variant="ghost" onClick={send}>Envoyer quand même</Btn></div>
      </Sheet>
    </section>
  );
});

/** Recharge quand la personne revient sur l'app, sans interroger le serveur en continu. */
function useReturn(reload: () => Promise<void>) {
  useEffect(() => {
    const back = () => { if (document.visibilityState === "visible") void reload(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [reload]);
}
