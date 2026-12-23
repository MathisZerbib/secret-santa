import type { DrawInput } from "./draw";

/** Qui offre à qui : [donneur, destinataire]. */
export type Edge = [giver: string, receiver: string];

export interface Repair {
  /** Attributions qui disparaissent, en plus des deux de la personne partie. */
  removed: Edge[];
  /** Attributions nouvelles : seules ces personnes ont un paquet à rouvrir. */
  added: Edge[];
  /** Vrai si un foyer ou une exclusion n'a pas pu être respecté. */
  relaxed: boolean;
}

/**
 * Referme la chaîne quand quelqu'un s'en va, en dérangeant le moins de monde possible.
 * D'abord une seule personne change de destinataire ; si les règles l'interdisent, deux.
 * `opened` : paquets déjà ouverts, qu'on évite de refaire. `rand(n)` donne un entier entre 0 et n - 1.
 */
export function repairChain(edges: Edge[], goneId: string, rules: Pick<DrawInput, "participants" | "exclusions">, opened: Set<string>, rand: (max: number) => number): Repair | null {
  const giver = edges.find(([, r]) => r === goneId)?.[0];
  const receiver = edges.find(([g]) => g === goneId)?.[1];
  if (!giver || !receiver) return null;

  const home = new Map(rules.participants.map((p) => [p.id, p.household?.trim().toLowerCase() || null]));
  const apart = new Set((rules.exclusions ?? []).flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]));
  const allowed = (g: string, r: string) => g !== r && !apart.has(`${g} ${r}`) && !(home.get(g) && home.get(g) === home.get(r));
  const others = edges.filter(([g, r]) => g !== goneId && r !== goneId);
  const pick = (list: Edge[]) => list[rand(list.length)];

  const swap = (ok: (g: string, r: string) => boolean): Repair | null => {
    const fits = others.filter(([a, b]) => ok(giver, b) && ok(a, receiver));
    if (!fits.length) return null;
    const closed = fits.filter(([a]) => !opened.has(a));
    const [a, b] = pick(closed.length ? closed : fits);
    return { removed: [[a, b]], added: [[giver, b], [a, receiver]], relaxed: false };
  };

  if (allowed(giver, receiver)) return { removed: [], added: [[giver, receiver]], relaxed: false };
  const fair = swap(allowed);
  if (fair) return fair;
  // Aucune solution dans les règles : mieux vaut un tirage complet qu'une personne sans cadeau.
  if (giver !== receiver) return { removed: [], added: [[giver, receiver]], relaxed: true };
  const forced = swap((g, r) => g !== r);
  return forced && { ...forced, relaxed: true };
}
