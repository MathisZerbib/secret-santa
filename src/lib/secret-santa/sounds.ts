/**
 * Les sons du tirage et du déballage : de vrais enregistrements libres de droits (CC0), rangés bout à bout
 * dans un seul fichier. `scripts/sons.py` l'assemble et donne leurs auteurs.
 * Chaque son reçoit son heure de départ : il se joue en direct ou se calcule d'avance (OfflineAudioContext) pour une vidéo.
 */
const FILE = "/sons/paquet-1.mp3";

/** Début et durée dans le fichier, en secondes. Table écrite par `scripts/sons.py`. */
export const CLIPS = {
  satin: [0.120, 1.300],
  zip: [1.540, 0.420],
  drum: [2.080, 2.600],
  cymbal: [4.800, 1.400],
  shine: [6.320, 2.800],
  burst: [9.240, 0.650],
  paper: [10.010, 2.400],
  lid: [12.530, 0.420],
  gliss: [13.070, 2.700],
  harp: [15.890, 1.500],
  glock: [17.510, 1.600],
  pizz: [19.230, 0.450],
  chimes: [19.800, 2.800],
} as const;
type Clip = keyof typeof CLIPS;

/** Les boucles débordent de 0,1 s de chaque côté : le décalage d'un décodeur MP3 ne s'entend pas. */
const GUARD = 0.1;
/** Temps que met le glissando de harpe pour atteindre sa note la plus haute. */
const CLIMB = 0.68;

/** Gamme de do sans fa ni si, en demi-tons depuis do 6 : rien ne peut sonner faux. */
const SCALE = [-12, -8, -5, -3, 0, 2, 4, 7, 9];
const ratio = (semitones: number) => 2 ** (semitones / 12);

let file: Promise<ArrayBuffer> | null = null;
/** Télécharge les sons une seule fois. Un échec sera retenté au prochain appel. */
export function fetchSounds() {
  file ??= fetch(FILE).then((r) => { if (!r.ok) throw new Error(`Sons : ${r.status}`); return r.arrayBuffer(); });
  file.catch(() => { file = null; });
  return file;
}
/** Le décodage vide le tableau qu'on lui donne : on lui passe une copie. */
export const loadSounds = async (ctx: BaseAudioContext) => ctx.decodeAudioData((await fetchSounds()).slice(0));

/** Une petite pièce, pour que tous ces enregistrements semblent venir du même endroit. */
function room(ctx: BaseAudioContext) {
  const length = Math.round(ctx.sampleRate * 1.1);
  const b = ctx.createBuffer(2, length, ctx.sampleRate);
  for (const side of [0, 1]) {
    const d = b.getChannelData(side);
    let soft = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // De plus en plus sourd, comme dans une vraie pièce.
      soft += ((Math.random() * 2 - 1) - soft) * (0.5 - 0.38 * t);
      d[i] = soft * (1 - t) ** 3.2;
    }
  }
  return b;
}

export type SoundKit = ReturnType<typeof soundKit>;
export type RollVoice = ReturnType<SoundKit["roll"]>;
export type RibbonVoice = ReturnType<SoundKit["ribbon"]>;

/** `sounds` vient de `loadSounds`. `at` : heure du contexte audio, en secondes. */
export function soundKit(ctx: BaseAudioContext, out: AudioNode, sounds: AudioBuffer) {
  // Attaque lente et rapport doux : les coups gardent leur mordant, seuls les empilements sont retenus.
  const bus = ctx.createDynamicsCompressor();
  bus.threshold.value = -12;
  bus.ratio.value = 3;
  bus.attack.value = 0.008;
  bus.release.value = 0.22;
  const trim = ctx.createGain();
  trim.gain.value = 0.72;
  bus.connect(trim).connect(out);
  const echo = ctx.createConvolver();
  echo.buffer = room(ctx);
  const wet = ctx.createGain();
  wet.gain.value = 0.16;
  echo.connect(wet).connect(bus);

  const gain = (value: number) => { const g = ctx.createGain(); g.gain.value = value; g.connect(bus); g.connect(echo); return g; };
  /** Joue un enregistrement ; `shift` en demi-tons, `skip` pour partir plus loin dans le son. */
  const clip = (name: Clip, at: number, volume: number, shift = 0, skip = 0) => {
    const [from, length] = CLIPS[name];
    const s = ctx.createBufferSource();
    s.buffer = sounds;
    s.playbackRate.value = ratio(shift);
    s.connect(gain(volume));
    s.start(at, from + skip, length - skip);
  };
  /** Son tenu, qui tourne jusqu'à `stop`. */
  const held = (name: Clip, at: number, to: AudioNode) => {
    const [from, length] = CLIPS[name];
    const s = ctx.createBufferSource();
    s.buffer = sounds;
    s.loop = true;
    s.loopStart = from + GUARD;
    s.loopEnd = from + length - GUARD;
    s.connect(to);
    s.start(at, from + GUARD);
    return s;
  };
  const release = (g: GainNode, sources: AudioBufferSourceNode[], t: number, time: number) => {
    g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(0, t, time);
    sources.forEach((s) => s.stop(t + time * 8));
  };

  /** Une corde de harpe, de plus en plus haute avec `note` (0 à 8). */
  const bell = (at: number, note: number, force = 1) => clip("harp", at, 0.42 * force, SCALE[Math.max(0, Math.min(SCALE.length - 1, note))]);

  return {
    bell,
    /** Le couvercle se pose. */
    thud: (at: number, force = 1) => clip("lid", at, 0.6 * force),
    /** Le nœud lâche. */
    snap: (at: number) => clip("zip", at, 0.7),
    /** Le papier se déchire, le couvercle s'envole, les morceaux retombent. */
    boom: (at: number) => {
      clip("burst", at, 0.95);
      clip("shine", at, 0.5);
      clip("paper", at + 0.35, 0.3);
    },
    /** La harpe monte et arrive en haut à `end`, quand le prénom se pose. Toujours les mêmes notes : la musique ne dit rien du prénom. */
    reveal: (at: number, end: number) => {
      const start = Math.max(at, end - CLIMB);
      const top = start + CLIMB;
      clip("gliss", start, 0.85);
      clip("chimes", Math.max(at, top - 0.3), 0.2);
      // L'accord est égrené, comme sous des doigts.
      [-8, -5, 0, 4].forEach((n, i) => clip("harp", top + i * 0.034, 0.3, n));
      clip("glock", top + 0.05, 0.14, -7);
    },
    /** Un prénom tombe dans la boîte : une corde de violon pincée, un peu plus haute à chaque fois. */
    plop: (at: number, i: number) => clip("pizz", at, 0.6, [-7, -5, -3, 0, 2, 5][i % 6]),
    /** Tambour et cymbale qui enflent, tenus jusqu'à `stop` : la réponse du serveur peut tarder. */
    roll: (at: number) => {
      const g = gain(0.0001);
      const f = ctx.createBiquadFilter();
      f.type = "lowpass"; f.frequency.value = 700; f.Q.value = 0.3;
      f.connect(g);
      const metal = ctx.createGain();
      metal.gain.value = 0;
      metal.connect(g);
      const sources = [held("drum", at, f), held("cymbal", at, metal)];
      return {
        /** Tension de 0 à 1. */
        swell: (t: number, k: number) => {
          g.gain.setTargetAtTime(0.12 + 0.55 * k * k, t, 0.06);
          metal.gain.setTargetAtTime(0.9 * k ** 1.5, t, 0.08);
          f.frequency.setTargetAtTime(900 + 6000 * k * k, t, 0.06);
        },
        // La cymbale de l'explosion prend le relais.
        stop: (t: number) => release(g, sources, t, 0.03),
      };
    },
    /** Le ruban qui glisse, au rythme du doigt ; muet dès qu'il s'arrête. */
    ribbon: (at: number) => {
      const g = gain(0.0001);
      const s = held("satin", at, g);
      return {
        /** `speed` : part du ruban tirée par seconde ; `u` : part déjà tirée. */
        move: (t: number, speed: number, u: number) => {
          const v = Math.min(1, Math.abs(speed) / 1.8);
          g.gain.setTargetAtTime(0.5 * v ** 0.8, t, 0.04);
          s.playbackRate.setTargetAtTime(0.82 + 0.3 * v + 0.12 * u, t, 0.06);
        },
        stop: (t: number) => release(g, [s], t, 0.02),
      };
    },
  };
}
