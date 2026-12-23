import { prisma } from "./server";
import { isUnveiled } from "./unveil";

const face = (p: { id: string; displayName: string; user: { avatar: string | null; image: string | null } | null }) => ({ id: p.id, name: p.displayName, avatar: p.user?.avatar ?? p.user?.image ?? null });

/** Les souvenirs montrent qui offrait à qui : seulement après avoir ouvert le sien. */
export async function canSeeWall(event: { id: string; status: string; exchangeDate: Date }, meId?: string) {
  if (!isUnveiled(event)) return false;
  if (!meId) return true;
  const mine = await prisma.assignment.findUnique({ where: { receiverId: meId }, select: { unveiledAt: true } });
  return !mine || !!mine.unveiledAt;
}

/** Toute la chaîne, dans l'ordre : chacun est suivi de la personne qu'il a gâtée. */
export async function souvenirs(eventId: string, meId?: string) {
  const person = { select: { id: true, displayName: true, user: { select: { avatar: true, image: true } } } } as const;
  const all = await prisma.assignment.findMany({
    where: { eventId }, orderBy: { id: "asc" },
    include: { giver: person, receiver: person, photo: { select: { updatedAt: true } } },
  });
  const byGiver = new Map(all.map((a) => [a.giverId, a]));
  const chain: typeof all = [];
  // On part de moi, puis des boucles restantes.
  for (const start of [meId && byGiver.get(meId), ...all]) {
    let a = start || undefined;
    while (a && byGiver.delete(a.giverId)) { chain.push(a); a = byGiver.get(a.receiverId); }
  }
  return chain.map((a) => ({
    id: a.id,
    giver: face(a.giver),
    receiver: face(a.receiver),
    thanks: a.thanks,
    photo: a.photo ? `/api/v2/events/${eventId}/photo/${a.id}?v=${a.photo.updatedAt.getTime()}` : null,
    guessedRight: a.unveiledAt && a.guessedId ? a.guessedId === a.giverId : null,
    mine: a.receiverId === meId,
  }));
}
export type Souvenir = Awaited<ReturnType<typeof souvenirs>>[number];
