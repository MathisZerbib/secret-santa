import { useCallback, useEffect, useRef, useState } from "react";
import { QueryClient, QueryObserver, useQueries } from "@tanstack/react-query";
import type { Idea, IdeaResult } from "@/lib/secret-santa/ideas";
import { webUrl, type ProductResult } from "@/lib/secret-santa/products";
import { searchKey, type ParsedWish } from "@/lib/secret-santa/wishes";

export type Hunt = { state: "searching"; idea?: Idea } | { state: "ideas"; ideas: Idea[]; /** Des photos arrivent encore. */ more: boolean } | { state: "found"; result: ProductResult; /** D'autres boutiques arrivent encore. */ more: boolean; idea?: Idea } | { state: "none" | "limit" | "error" };
export interface Hunts {
  of: (w: ParsedWish) => Hunt | undefined;
  /** Cherche sans attendre la fin de la frappe. Sans `again`, une envie déjà cherchée ne repart pas. */
  search: (w: ParsedWish, again?: boolean) => void;
  /** Le produit est choisi : recherche complète, sans proposer de pistes. */
  choose: (w: ParsedWish, from?: { wish: ParsedWish; idea: Idea }) => void;
  /** Attend la fiche complète, même si l'envie a quitté l'écran. */
  complete: (w: ParsedWish) => Promise<ProductResult | null>;
}

const PAUSE = 1100; // une envie inchangée depuis ce délai est considérée comme finie
const AT_ONCE = 2;
const HOUR = 3_600_000;

class HuntError extends Error {
  constructor(readonly kind: "limit" | "error") { super(kind); }
}

// Un seul client pour toute l'app : revenir sur la page retrouve les résultats sans rappeler le serveur.
const client = new QueryClient({
  defaultOptions: { queries: { staleTime: HOUR, gcTime: HOUR, retry: false, retryOnMount: false, refetchOnWindowFocus: false, refetchOnReconnect: false } },
});

let running = 0;
const line: Array<() => void> = [];
/** Deux recherches à la fois. Une envie effacée pendant l'attente quitte la file sans rien coûter. */
async function inLine<T>(signal: AbortSignal, job: () => Promise<T>): Promise<T> {
  if (running >= AT_ONCE) {
    await new Promise<void>((resolve, reject) => {
      line.push(resolve); // la place est transmise par celui qui finit
      signal.addEventListener("abort", () => {
        const at = line.indexOf(resolve);
        if (at >= 0) { line.splice(at, 1); reject(signal.reason); }
      }, { once: true });
    });
  } else running++;
  try {
    return await job();
  } finally {
    const next = line.shift();
    if (next) next(); else running--;
  }
}

/** Une réponse par ligne : chacune remplace la précédente à l'écran. Rend la dernière. */
async function readLines<T>(body: ReadableStream<Uint8Array>, signal: AbortSignal, onLine: (data: T) => void): Promise<T | null> {
  const reader = body.pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array>).getReader();
  let last: T | null = null;
  let rest = "";
  const take = (line: string) => {
    if (!line.trim() || signal.aborted) return;
    last = JSON.parse(line) as T;
    onLine(last);
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (rest + value).split("\n");
      rest = lines.pop() ?? "";
      lines.forEach(take);
    }
    take(rest);
  } catch (e) {
    // Connexion coupée en route : ce qui est déjà arrivé reste bon.
    if (!last || signal.aborted) throw e;
  }
  return last;
}

/** La piste choisie pour chaque recherche : son nom et son prix s'affichent tout de suite, sa page est lue en premier. */
const picked = new Map<string, { key: string; idea: Idea }>();

/** Null quand la recherche a abouti sans rien trouver. */
const findProduct = (w: ParsedWish, signal: AbortSignal) => inLine(signal, async (): Promise<ProductResult | null> => {
  const from = picked.get(searchKey(w));
  const res = await fetch("/api/v2/products", {
    method: "POST", signal, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: [w.title, w.wants].filter(Boolean).join(" "), url: w.url, priceMax: w.priceMax, idea: from?.idea.url ? { key: from.key, url: from.idea.url } : undefined }),
  });
  if (res.status === 404) return null;
  if (!res.ok || !res.body) throw new HuntError(res.status === 429 ? "limit" : "error");
  const last = await readLines<ProductResult>(res.body, signal, (r) => client.setQueryData(["produit", searchKey(w)], r));
  if (!last) throw new HuntError("error");
  return last;
});

/** La photo touchée dans les pistes reste la première de la fiche : elle ne change pas quand les boutiques arrivent. */
function keepPhoto(result: ProductResult, idea?: Idea): ProductResult {
  const image = idea?.image;
  if (!image || !result.options.length) return result;
  const host = webUrl(idea.url)?.hostname;
  const mine = Math.max(0, result.options.findIndex((o) => o.offers.some((x) => webUrl(x.url)?.hostname === host)));
  return { ...result, options: result.options.map((o, n) => (n === mine ? { ...o, images: [...new Set([image, ...o.images])].slice(0, 5) } : o)) };
}

/** L'envie est ajoutée avant la fin : un observateur garde la recherche en vie jusqu'au bout. */
const complete = (w: ParsedWish) => new Promise<ProductResult | null>((done) => {
  const resolve = (r: ProductResult | null) => done(r && keepPhoto(r, picked.get(searchKey(w))?.idea));
  const watch = new QueryObserver<ProductResult | null>(client, { queryKey: ["produit", searchKey(w)], queryFn: ({ signal }) => findProduct(w, signal) });
  const end = watch.subscribe((r) => { if (!r.isFetching) { resolve(r.data ?? null); window.setTimeout(() => end()); } });
  if (!watch.getCurrentResult().isFetching) { resolve(watch.getCurrentResult().data ?? null); end(); }
});

/** Des produits précis à proposer. Une panne ne bloque rien : null, et la recherche complète prend le relais. */
const findIdeas = (w: ParsedWish, signal: AbortSignal) => inLine(signal, async (): Promise<IdeaResult | null> => {
  try {
    const res = await fetch("/api/v2/ideas", {
      method: "POST", signal, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: w.title, wants: w.wants, priceMin: w.priceMin, priceMax: w.priceMax }),
    });
    return res.ok && res.body ? await readLines<IdeaResult>(res.body, signal, (r) => client.setQueryData(["pistes", searchKey(w)], r)) : null;
  } catch (e) {
    if (signal.aborted) throw e;
    return null;
  }
});

/** Cherche chaque envie dès qu'elle ne bouge plus : des pistes d'abord, puis les boutiques du seul produit choisi. */
export function useHunts(wishes: ParsedWish[]): Hunts {
  const [ready, setReady] = useState<string[]>([]);
  const [asked, setAsked] = useState<Record<string, ParsedWish>>({});
  const [chosen, setChosen] = useState<string[]>([]);
  const timers = useRef(new Map<string, number>());

  // Un minuteur par envie : corriger l'une ne retarde pas les autres.
  useEffect(() => {
    const waiting = timers.current;
    const keys = new Set(wishes.map(searchKey));
    for (const [key, t] of waiting) if (!keys.has(key)) { window.clearTimeout(t); waiting.delete(key); }
    for (const w of wishes) {
      const key = searchKey(w);
      if (w.title.length < 3 || waiting.has(key)) continue;
      waiting.set(key, window.setTimeout(() => setReady((r) => (r.includes(key) ? r : [...r, key])), PAUSE));
    }
  }, [wishes]);
  useEffect(() => {
    const waiting = timers.current;
    return () => { waiting.forEach((t) => window.clearTimeout(t)); waiting.clear(); };
  }, []);

  const wanted = new Map(Object.entries(asked));
  for (const w of wishes) if (ready.includes(searchKey(w))) wanted.set(searchKey(w), w);
  const keys = [...wanted.keys()];
  const direct = [...wanted].map(([key, w]) => !!w.url || chosen.includes(key));
  const ideas = useQueries({
    queries: [...wanted].map(([key, w], n) => ({ queryKey: ["pistes", key], enabled: !direct[n], queryFn: ({ signal }: { signal: AbortSignal }) => findIdeas(w, signal) })),
  }, client);
  // Déjà précis, ou rien à proposer : on passe aux boutiques sans rien demander.
  const full = direct.map((d, n) => d || (ideas[n].isFetched && (!ideas[n].data?.ideas.length || ideas[n].data.precise)));
  const results = useQueries({
    queries: [...wanted].map(([key, w], n) => ({ enabled: full[n], queryKey: ["produit", key], queryFn: ({ signal }: { signal: AbortSignal }) => findProduct(w, signal) })),
  }, client);

  const search = useCallback((w: ParsedWish, again = false) => {
    const key = searchKey(w);
    if (again) void client.refetchQueries({ queryKey: ["produit", key], exact: true });
    else setAsked((a) => (a[key] ? a : { ...a, [key]: w }));
  }, []);

  const choose = useCallback((w: ParsedWish, from?: { wish: ParsedWish; idea: Idea }) => {
    const key = searchKey(w);
    if (from) picked.set(key, { key: searchKey(from.wish), idea: from.idea });
    setChosen((c) => (c.includes(key) ? c : [...c, key]));
    setAsked((a) => (a[key] ? a : { ...a, [key]: w }));
  }, []);

  return {
    search, choose, complete,
    of: (w) => {
      const n = keys.indexOf(searchKey(w));
      const r = results[n];
      if (!r) return undefined;
      const list = ideas[n].data?.ideas;
      if (!full[n]) return list?.length ? { state: "ideas", ideas: list, more: ideas[n].isFetching } : { state: "searching" };
      const idea = picked.get(keys[n])?.idea;
      if (r.data) return { state: "found", result: keepPhoto(r.data, idea), more: r.isFetching, idea };
      if (r.isFetching || r.isPending) return { state: "searching", idea };
      if (r.isError) return { state: r.error instanceof HuntError ? r.error.kind : "error" };
      return { state: "none" };
    },
  };
}
