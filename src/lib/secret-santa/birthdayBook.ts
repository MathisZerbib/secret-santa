import type { NextApiRequest, NextApiResponse } from "next";
import { isDayOfYear, listCodeOf, OLDEST_YEAR } from "./birthdays";
import { liveLists } from "./sendBirthdays";
import { HttpError, int, requireUser, str } from "./server";

/** Un invité disparaît avec son groupe : son carnet serait perdu. Il lui faut un compte. */
export async function requireMember(req: NextApiRequest, res: NextApiResponse) {
  const user = await requireUser(req, res);
  if (user.guest) throw new HttpError(403, "Crée ton compte pour ajouter des anniversaires.");
  return user;
}

export async function readBirthday(b: Record<string, unknown>) {
  const name = str(b.name, 60);
  if (!name) throw new HttpError(400, "Écris son prénom.");
  const date = { day: b.day, month: b.month };
  if (!isDayOfYear(date)) throw new HttpError(400, "Cette date n'existe pas.");
  const year = int(b.year);
  if (year !== null && (year < OLDEST_YEAR || year > new Date().getFullYear())) throw new HttpError(400, "Vérifie l'année de naissance.");
  const link = str(b.list, 2000);
  const listCode = link && listCodeOf(link);
  if (link && !(listCode && (await liveLists([listCode])).size)) throw new HttpError(400, "Cette liste d'envies n'existe pas ou n'est plus partagée. Demande un nouveau lien.");
  return { name, ...date, year, listCode };
}
