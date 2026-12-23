import type { Prisma } from "@prisma/client";
import { HttpError, prisma } from "./server";

const DAY = 86_400_000;
const KEPT = 14 * DAY; // sert encore si la recherche est indisponible

/** Les pistes partagent la table des fiches, sous une clé que `searchKey` ne peut pas produire. */
const IDEAS = "idees:";
/** Le numéro change avec le classement des pistes, pour ne pas resservir l'ancien. */
export const ideasKey = (key: string) => `${IDEAS}2:${key}`;

/** Complète un résultat déjà gardé. */
export const amendSearch = (key: string, result: unknown) =>
  prisma.productSearch.updateMany({ where: { query: key.slice(0, 300) }, data: { result: result as Prisma.InputJsonObject } });

/** Cache partagé entre tous les utilisateurs, avec une limite par jour et par personne pour les recherches hors cache. */
export async function cachedSearch<T>({ userId, key, fresh, perDay, isEmpty, run }: { userId: string; key: string; fresh: number; perDay: number; isEmpty: (r: T) => boolean; run: () => Promise<T> }): Promise<T> {
  const query = key.slice(0, 300);
  const known = await prisma.productSearch.findFirst({ where: { query, createdAt: { gt: new Date(Date.now() - KEPT) } }, orderBy: { createdAt: "desc" } });
  const cached = known && (known.result as unknown as T);
  if (known && cached && known.createdAt.getTime() > Date.now() - fresh * DAY) return cached;
  const older = cached && !isEmpty(cached) ? cached : null;

  const kind = { startsWith: IDEAS };
  const today = await prisma.productSearch.count({ where: { userId, createdAt: { gt: new Date(Date.now() - DAY) }, ...(query.startsWith(IDEAS) ? { query: kind } : { NOT: { query: kind } }) } });
  if (today >= perDay) {
    if (older) return older;
    throw new HttpError(429, "Tu as beaucoup cherché aujourd'hui. La recherche revient demain.");
  }

  let result: T;
  try {
    result = await run();
  } catch (e) {
    console.error("Recherche produit", e);
    if (older) return older;
    throw new HttpError(502, "La recherche ne répond pas.");
  }
  // Même vide, le résultat est gardé : la recherche automatique ne la relance pas, et elle compte dans la limite du jour.
  await prisma.productSearch.create({ data: { userId, query, result: result as unknown as Prisma.InputJsonObject } });
  return result;
}
