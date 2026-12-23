import { createContext, useContext, useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import { SEASON, seasonMood, type Mood } from "@/lib/secret-santa/occasions";

/**
 * Ambiance de l'écran : `data-mood` sur <html> pour les couleurs (globals.css), useMood() pour les mots et les objets.
 * Un groupe pose la sienne ; elle reste en place sur les pages sans groupe (envies, profil), pour ne pas clignoter d'un onglet à l'autre.
 */
let current: Mood | null = null;
const listeners = new Set<() => void>();
const read = () => (current ??= seasonMood());
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

const BAR: Record<Mood, string> = { noel: "#ffc4cf", fete: "#ffd9b3" };

function setMood(mood: Mood) {
  document.documentElement.dataset.mood = mood;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR[mood]);
  if (current === mood) return;
  current = mood;
  listeners.forEach((f) => f());
}

/** Ambiance décidée par le serveur (page d'accueil publique), pour que le HTML et l'écran disent la même chose. */
export const ServerMood = createContext<Mood | null>(null);

export function useMood(): Mood {
  const fixed = useContext(ServerMood);
  const live = useSyncExternalStore(subscribe, read, () => "noel" as const);
  return fixed ?? live;
}

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;
/** Pose l'ambiance de la page ; sans valeur, garde celle en place. */
export function useSetMood(mood?: Mood) {
  useBeforePaint(() => setMood(mood ?? read()), [mood]);
}

/** Avant le premier affichage : évite de voir passer les couleurs de Noël en plein été. */
export const MOOD_SCRIPT = `var d=new Date(),n=(d.getMonth()+1)*100+d.getDate();document.documentElement.dataset.mood=n>=${SEASON.from}&&n<=${SEASON.to}?"noel":"fete"`;
