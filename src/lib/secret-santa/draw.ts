import { randomInt } from "crypto";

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
  rand: Random = (max) => randomInt(max)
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
