import { fetchSounds, loadSounds, soundKit, type SoundKit } from "./sounds";

/**
 * Le haut-parleur de l'app : un seul contexte audio, réveillé par un geste, endormi hors des scènes.
 * Sur iPhone, le bouton silencieux coupe aussi ces sons : c'est voulu.
 */
const KEY = "ss-son";
let ctx: AudioContext | null = null;
let kit: SoundKit | null = null;
let master: GainNode | null = null;
/** Scènes à l'écran. */
let scenes = 0;
let on: boolean | null = null;
const watchers = new Set<() => void>();

export function soundOn() {
  if (on === null) { try { on = localStorage.getItem(KEY) !== "0"; } catch { on = true; } }
  return on;
}
export const watchSound = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f); }; };

const wanted = () => soundOn() && scenes > 0 && !document.hidden;

/** Met le contexte en marche ou en pause selon ce qui est à l'écran. */
function settle() {
  if (!ctx) return;
  if (wanted()) { if (ctx.state !== "running") void ctx.resume().catch(() => {}); }
  else if (ctx.state === "running") void ctx.suspend().catch(() => {});
}

/** À appeler dans un geste : les navigateurs refusent le son avant. */
function unlock() {
  if (!soundOn()) return;
  if (ctx) { if (wanted()) { settle(); void prepare(); } return; }
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    // Se mélange à la musique en cours au lieu de l'arrêter.
    if (session) session.type = "ambient";
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
    // Une mise en pause encore en route, un appel qui se termine : on revient à l'état voulu.
    ctx.onstatechange = settle;
    void ctx.resume().then(settle).catch(() => {});
    if (scenes > 0) void prepare();
  } catch { ctx = null; }
}

const GESTURES = ["pointerup", "touchend", "click", "keydown"] as const;

/** Décode les sons et prépare la scène. Sans réseau, l'app reste muette et réessaie à la scène suivante. */
let loading: Promise<void> | null = null;
function prepare() {
  if (!ctx || !master || kit) return Promise.resolve();
  const [c, m] = [ctx, master];
  loading ??= loadSounds(c).then((sounds) => { kit = soundKit(c, m, sounds); }).catch(() => {}).finally(() => { loading = null; });
  return loading;
}

/** Dès le premier geste dans l'app, pour que le ruban s'entende dès qu'on le touche. */
export function installSound() {
  GESTURES.forEach((g) => window.addEventListener(g, unlock, { capture: true, passive: true }));
  document.addEventListener("visibilitychange", settle);
  return () => {
    GESTURES.forEach((g) => window.removeEventListener(g, unlock, { capture: true }));
    document.removeEventListener("visibilitychange", settle);
  };
}

/** Une scène sonore est à l'écran, jusqu'à l'appel de la fonction rendue. */
export function openSoundStage() {
  scenes++;
  settle();
  // Télécharge sans attendre le premier geste ; le décodage, lui, attend le contexte.
  if (soundOn()) { void fetchSounds().catch(() => {}); void prepare(); }
  // Un délai : la scène suivante enchaîne souvent, et les dernières notes finissent de sonner.
  return () => { scenes--; window.setTimeout(settle, 1500); };
}

/** Joue un son maintenant ; ne fait rien si le son est coupé ou pas encore permis. */
export function play<T>(sound: (kit: SoundKit, at: number) => T): T | null {
  if (!ctx || !kit || !soundOn() || ctx.state !== "running") return null;
  return sound(kit, ctx.currentTime);
}

/** Arrête un son tenu, même si le contexte dort. */
export function hush(voice: { stop: (at: number) => void } | null) {
  if (voice && ctx) voice.stop(ctx.currentTime);
  return null;
}

export function setSound(next: boolean) {
  on = next;
  try { localStorage.setItem(KEY, next ? "1" : "0"); } catch { /* navigation privée */ }
  if (next) {
    unlock();
    void ctx?.resume().then(prepare).then(() => play((k, at) => k.bell(at + 0.02, 4, 0.8))).catch(() => {});
  } else settle();
  watchers.forEach((f) => f());
}
