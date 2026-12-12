/** Entier aléatoire uniforme dans [0, max), via Web Crypto (serveur et navigateur). */
function secureRandomInt(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  for (;;) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}

export interface DrawParticipant {
  id: string;
  /** Membres d'un même foyer : jamais tirés entre eux. */
  household?: string | null;
}

export interface DrawInput {
  participants: DrawParticipant[];
  /** Paires interdites, dans les deux sens. */
  exclusions?: Array<[string, string]>;
  /** Paires interdites dans un seul sens (giver -> receiver), ex. l'an dernier. */
  forbiddenDirected?: Array<[string, string]>;
}

export class DrawImpossibleError extends Error {
  constructor(message = "Aucun tirage possible avec ces contraintes.") {
    super(message);
    this.name = "DrawImpossibleError";
  }
}

type Random = (max: number) => number;

function shuffle<T>(items: T[], rand: Random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Tire au sort un destinataire pour chaque participant.
 * Garanties : chacun offre exactement un cadeau et en reçoit exactement un,
 * personne ne se tire lui-même, toutes les contraintes sont respectées.
 * Retourne une Map giverId -> receiverId.
 */
export function drawAssignments(
  input: DrawInput,
  rand: Random = secureRandomInt
): Map<string, string> {
  const { participants } = input;
  const ids = participants.map((p) => p.id);
  if (ids.length < 2) throw new DrawImpossibleError("Il faut au moins 2 participants.");
  if (new Set(ids).size !== ids.length) throw new Error("Participants en double.");

  const forbidden = new Set<string>();
  const key = (g: string, r: string) => `${g}\u0000${r}`;
  for (const [a, b] of input.exclusions ?? []) {
    forbidden.add(key(a, b));
    forbidden.add(key(b, a));
  }
  for (const [g, r] of input.forbiddenDirected ?? []) forbidden.add(key(g, r));

  const household = new Map(participants.map((p) => [p.id, p.household?.trim().toLowerCase() || null]));
  const allowed = (g: string, r: string) => {
    if (g === r) return false;
    if (forbidden.has(key(g, r))) return false;
    const hg = household.get(g);
    return !(hg && hg === household.get(r));
  };

  // Candidats possibles par donneur ; on traite d'abord les plus contraints.
  const candidates = new Map(ids.map((g) => [g, ids.filter((r) => allowed(g, r))]));
  for (const [g, c] of Array.from(candidates)) {
    if (c.length === 0) throw new DrawImpossibleError(`Aucun destinataire possible pour ${g}.`);
  }
  const givers = shuffle(ids, rand).sort(
    (a, b) => candidates.get(a)!.length - candidates.get(b)!.length
  );

  const taken = new Set<string>();
  const result = new Map<string, string>();
  let steps = 0;
  const MAX_STEPS = 200_000;

  const solve = (i: number): boolean => {
    if (i === givers.length) return true;
    if (++steps > MAX_STEPS) return false;
    const g = givers[i];
    for (const r of shuffle(candidates.get(g)!, rand)) {
      if (taken.has(r)) continue;
      taken.add(r);
      result.set(g, r);
      if (solve(i + 1)) return true;
      taken.delete(r);
      result.delete(g);
    }
    return false;
  };

  if (!solve(0)) throw new DrawImpossibleError();
  return result;
}

/** Le tirage est-il possible avec ces contraintes ? */
export function isFeasible(input: DrawInput): boolean {
  try {
    drawAssignments(input, (max) => Math.floor(Math.random() * max));
    return true;
  } catch (e) {
    if (e instanceof DrawImpossibleError) return false;
    throw e;
  }
}

export interface Diagnosis {
  feasible: boolean;
  /** Explications lisibles, en français. */
  reasons: string[];
  /** Le plus petit assouplissement qui rend le tirage possible. */
  fix: "households" | "exclusions" | "both" | null;
}

/** Explique pourquoi un tirage est impossible, et comment le débloquer. */
export function diagnose(input: DrawInput, nameOf: (id: string) => string = (id) => id): Diagnosis {
  const n = input.participants.length;
  if (n < 3) return { feasible: false, reasons: ["Il faut au moins 3 participants."], fix: null };
  if (isFeasible(input)) return { feasible: true, reasons: [], fix: null };

  const reasons: string[] = [];
  const groups = new Map<string, { label: string; size: number }>();
  for (const p of input.participants) {
    const k = p.household?.trim().toLowerCase();
    if (!k) continue;
    const g = groups.get(k) ?? { label: p.household!.trim(), size: 0 };
    g.size += 1;
    groups.set(k, g);
  }
  Array.from(groups.values()).forEach((g) => {
    if (g.size > n - g.size)
      reasons.push(
        `Le foyer « ${g.label} » compte ${g.size} personnes sur ${n}. Ses membres ne peuvent offrir qu'aux ${n - g.size} autres, il n'y a pas assez de destinataires.`
      );
  });
  const noHouseholds = { ...input, participants: input.participants.map((p) => ({ id: p.id })) };
  const counts = new Map<string, number>();
  for (const [a, b] of input.exclusions ?? []) {
    counts.set(a, (counts.get(a) ?? 0) + 1);
    counts.set(b, (counts.get(b) ?? 0) + 1);
  }
  counts.forEach((c, id) => {
    if (c >= n - 2) reasons.push(`${nameOf(id)} a ${c} exclusions : il ne reste presque personne à qui offrir.`);
  });
  if (!reasons.length) reasons.push("Les foyers et les exclusions bloquent toutes les combinaisons possibles.");

  const fix = isFeasible(noHouseholds)
    ? "households"
    : isFeasible({ ...input, exclusions: [], forbiddenDirected: [] })
      ? "exclusions"
      : "both";
  return { feasible: false, reasons, fix };
}
