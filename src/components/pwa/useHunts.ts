import { useCallback, useEffect, useRef, useState } from "react";
import { QueryClient, useQueries } from "@tanstack/react-query";
import type { ProductResult } from "@/lib/secret-santa/products";
import { searchKey, type ParsedWish } from "@/lib/secret-santa/wishes";

export type Hunt = { state: "searching" } | { state: "found"; result: ProductResult } | { state: "none" | "limit" | "error" };
export interface Hunts {
  of: (w: ParsedWish) => Hunt | undefined;
  /** Cherche sans attendre la fin de la frappe. Sans `again`, une envie déjà cherchée ne repart pas. */
  search: (w: ParsedWish, again?: boolean) => void;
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

/** Null quand la recherche a abouti sans rien trouver. */
const findProduct = (w: ParsedWish, signal: AbortSignal) => inLine(signal, async (): Promise<ProductResult | null> => {
  const res = await fetch("/api/v2/products", {
    method: "POST", signal, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: w.title, url: w.url, priceMax: w.priceMax }),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new HuntError(res.status === 429 ? "limit" : "error");
  return res.json();
});

/** Cherche chaque envie dès qu'elle ne bouge plus. */
export function useHunts(wishes: ParsedWish[]): Hunts {
  const [ready, setReady] = useState<string[]>([]);
  const [asked, setAsked] = useState<Record<string, ParsedWish>>({});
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
  const results = useQueries({
    queries: [...wanted].map(([key, w]) => ({ queryKey: ["produit", key], queryFn: ({ signal }: { signal: AbortSignal }) => findProduct(w, signal) })),
  }, client);

  const search = useCallback((w: ParsedWish, again = false) => {
    const key = searchKey(w);
    if (again) void client.refetchQueries({ queryKey: ["produit", key], exact: true });
    else setAsked((a) => (a[key] ? a : { ...a, [key]: w }));
  }, []);

  return {
    search,
    of: (w) => {
      const r = results[keys.indexOf(searchKey(w))];
      if (!r) return undefined;
      if (r.data) return { state: "found", result: r.data };
      if (r.isFetching || r.isPending) return { state: "searching" };
      if (r.isError) return { state: r.error instanceof HuntError ? r.error.kind : "error" };
      return { state: "none" };
    },
  };
}
