/**
 * Les sons du tirage et du déballage, fabriqués par l'appareil : aucun fichier à charger, rien à payer.
 * Chaque son reçoit son heure de départ : il se joue en direct ou se calcule d'avance (OfflineAudioContext) pour une vidéo.
 */

/** Hasard rejouable : le même papier se déchire pareil partout. */
function dice(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function level(out: Float32Array, peak = 0.95) {
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  if (max) for (let i = 0; i < out.length; i++) out[i] *= peak / max;
  return out;
}

export function noiseSamples(rate: number) {
  const r = dice(7);
  return Float32Array.from({ length: rate * 2 }, () => r() * 2 - 1);
}

/** Papier : une pluie de petits craquements, `density(t)` par seconde. `fade` : ils s'éloignent jusqu'à la fin. */
export function crackleSamples(rate: number, seconds: number, density: (t: number) => number, seed = 11, fade = false) {
  const r = dice(seed);
  const out = new Float32Array(Math.round(rate * seconds));
  let env = 0;
  let fall = 0.99;
  for (let i = 0; i < out.length; i++) {
    if (r() < density(i / rate) / rate) { env = Math.max(env, 0.15 + 0.85 * r() ** 3); fall = Math.exp(-1 / (rate * (0.0006 + 0.004 * r()))); }
    out[i] = (r() * 2 - 1) * env * (fade ? (1 - i / out.length) ** 2 : 1);
    env *= fall;
  }
  return level(out);
}

/** Une seconde de roulement de caisse claire, qui boucle sans couture. */
export function rollSamples(rate: number) {
  const r = dice(23);
  const out = new Float32Array(rate);
  const strokes = 26;
  const long = Math.round(rate * 0.16);
  for (let k = 0; k < strokes; k++) {
    const at = Math.round(((k + (r() - 0.5) * 0.22) / strokes) * rate) + rate;
    const force = (k % 2 ? 0.78 : 1) * (0.8 + 0.2 * r());
    for (let i = 0; i < long; i++) {
      const t = i / rate;
      const attack = Math.min(1, t / 0.0012);
      out[(at + i) % rate] += force * attack * ((r() * 2 - 1) * Math.exp(-t / 0.032) + 0.35 * Math.sin(2 * Math.PI * 196 * t) * Math.exp(-t / 0.026));
    }
  }
  return level(out);
}

/** Do majeur, de quoi monter sans fausse note. */
const SCALE = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98, 1975.53, 2093];
/** Notes de la montée avant l'accord final. Fixe : autant de notes que de lettres trahirait le prénom. */
const RUN = 6;

export type SoundKit = ReturnType<typeof soundKit>;
export type RollVoice = ReturnType<SoundKit["roll"]>;
export type RibbonVoice = ReturnType<SoundKit["ribbon"]>;

/** `at` : heure du contexte audio, en secondes. */
export function soundKit(ctx: BaseAudioContext, out: AudioNode) {
  const bus = ctx.createDynamicsCompressor();
  bus.threshold.value = -14;
  bus.ratio.value = 5;
  bus.attack.value = 0.002;
  bus.release.value = 0.16;
  // Le compresseur remonte le niveau : on garde de la marge pour ne pas saturer.
  const trim = ctx.createGain();
  trim.gain.value = 0.7;
  bus.connect(trim);
  trim.connect(out);

  const stored = new Map<string, AudioBuffer>();
  const buffer = (name: string, make: (rate: number) => Float32Array) => {
    let b = stored.get(name);
    if (!b) {
      const samples = make(ctx.sampleRate);
      b = ctx.createBuffer(1, samples.length, ctx.sampleRate);
      b.getChannelData(0).set(samples);
      stored.set(name, b);
    }
    return b;
  };
  const noise = () => buffer("noise", noiseSamples);
  const roll = () => buffer("roll", rollSamples);
  const tear = () => buffer("tear", (rate) => crackleSamples(rate, 0.6, (t) => (t < 0.24 ? 1500 + 9000 * (t / 0.24) : t < 0.29 ? 500 : 7000 * (1 - (t - 0.29) / 0.31))));
  const flutter = () => buffer("flutter", (rate) => crackleSamples(rate, 2.2, (t) => 260 * (1 - t / 2.2) ** 1.5, 41, true));

  const gain = (value: number, to: AudioNode = bus) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };
  const filter = (type: BiquadFilterType, freq: number, q: number, to: AudioNode) => {
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    f.connect(to);
    return f;
  };
  const source = (b: AudioBuffer, to: AudioNode, loop = false) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = loop; s.connect(to); return s; };
  /** Coup bref : monte aussitôt, s'éteint en `time` secondes. */
  const hit = (at: number, peak: number, time: number, to: AudioNode = bus) => {
    const g = gain(0, to);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, at + time);
    return g;
  };
  const tone = (at: number, type: OscillatorType, from: number, to: number, time: number, peak: number) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + time * 0.7);
    o.connect(hit(at, peak, time));
    o.start(at); o.stop(at + time + 0.02);
  };
  const puff = (at: number, type: BiquadFilterType, from: number, to: number, q: number, time: number, peak: number) => {
    const f = filter(type, from, q, hit(at, peak, time));
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + time);
    const s = source(noise(), f);
    s.start(at, 0.3); s.stop(at + time + 0.02);
  };

  /** Clochette de boîte à musique. */
  const bell = (at: number, note: number, force = 1) => {
    const f = SCALE[Math.max(0, Math.min(SCALE.length - 1, note))];
    for (const [ratio, peak, time] of [[1, 0.2, 1.3], [2, 0.06, 0.8], [2.76, 0.05, 0.45], [5.4, 0.03, 0.16]]) tone(at, "sine", f * ratio, f * ratio, time, peak * force);
  };
  /** Le couvercle se pose. Assez d'aigus pour un haut-parleur de téléphone. */
  const thud = (at: number, force = 1) => {
    tone(at, "triangle", 230, 88, 0.2, 0.6 * force);
    puff(at, "lowpass", 1800, 300, 0.7, 0.09, 0.5 * force);
  };

  return {
    bell, thud,
    /** Cran du ruban qui cède. */
    notch: (at: number, u: number) => puff(at, "bandpass", 900 + 900 * u, 500, 3, 0.035, 0.2 + 0.25 * u),
    /** Le nœud lâche et claque. */
    snap: (at: number) => {
      puff(at, "bandpass", 1400, 6500, 1.1, 0.13, 0.9);
      tone(at, "triangle", 420, 120, 0.12, 0.35);
    },
    /** Battement de cœur pendant l'attente. */
    heart: (at: number) => { tone(at, "triangle", 150, 62, 0.24, 0.6); tone(at, "sine", 92, 50, 0.3, 0.6); },
    /** Le papier se déchire, le couvercle s'envole. */
    boom: (at: number) => {
      tone(at, "triangle", 360, 58, 0.42, 0.8);
      puff(at, "lowpass", 7000, 500, 0.6, 0.3, 0.7);
      source(tear(), filter("highpass", 900, 0.5, gain(0.75))).start(at + 0.015);
      puff(at, "highpass", 5200, 7600, 0.5, 1.5, 0.2);
      source(flutter(), filter("bandpass", 3400, 0.6, gain(0.3))).start(at + 0.3);
    },
    /** Le prénom jaillit entre `at` et `end`, puis se pose sur un accord. */
    reveal: (at: number, end: number) => {
      const first = Math.min(at + 0.25, end);
      for (let i = 0; i < RUN; i++) bell(first + ((end - first) * i) / RUN, i, 0.55 + 0.06 * i);
      [4, 5, 6, 8].forEach((n, i) => bell(end + i * 0.022, n, 1));
    },
    /** Un prénom tombe dans la boîte. */
    plop: (at: number, i: number) => {
      const f = 300 * 2 ** ((i % 8) / 12);
      tone(at, "sine", f, f * 1.9, 0.11, 0.45);
      puff(at, "bandpass", 2600, 1200, 1, 0.05, 0.22);
    },
    /** Roulement de tambour, tenu jusqu'à `stop` : la réponse du serveur peut tarder. */
    roll: (at: number) => {
      const g = gain(0.0001);
      const f = filter("lowpass", 900, 0.4, g);
      const s = source(roll(), f, true);
      s.start(at);
      return {
        /** Tension de 0 à 1. */
        swell: (t: number, k: number) => {
          g.gain.setTargetAtTime(0.08 + 0.62 * k * k, t, 0.05);
          f.frequency.setTargetAtTime(1200 + 7000 * k, t, 0.05);
        },
        stop: (t: number) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.012); s.stop(t + 0.1); },
      };
    },
    /** Satin qui glisse, au rythme du doigt ; muet dès qu'il s'arrête. */
    ribbon: (at: number) => {
      const g = gain(0.0001);
      const f = filter("bandpass", 2400, 0.9, g);
      const s = source(noise(), f, true);
      s.start(at);
      return {
        /** `speed` : part du ruban tirée par seconde ; `u` : part déjà tirée. */
        move: (t: number, speed: number, u: number) => {
          g.gain.setTargetAtTime(0.42 * Math.min(1, Math.abs(speed) / 1.6) ** 0.8, t, 0.03);
          f.frequency.setTargetAtTime(1900 + 2600 * u + 500 * Math.min(1, Math.abs(speed) / 3), t, 0.04);
        },
        stop: (t: number) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.015); s.stop(t + 0.12); },
      };
    },
  };
}
