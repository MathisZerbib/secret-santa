import type { NextApiRequest, NextApiResponse } from "next";
import { localPath } from "@/lib/secret-santa/format";
import { prisma, requireUser } from "@/lib/secret-santa/server";

/** Retour de Google ou du lien e-mail : note l'accord donné à la connexion, puis file à la page voulue sans écran intermédiaire. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const to = localPath(req.query.to);
  try {
    const u = await requireUser(req, res);
    if (!u.termsAcceptedAt) await prisma.user.update({ where: { id: u.id }, data: { termsAcceptedAt: new Date() } });
    res.redirect(302, to);
  } catch {
    // La page de connexion sait réessayer, ou redemander la connexion.
    res.redirect(302, `/connexion?accepted=1&callbackUrl=${encodeURIComponent(to)}`);
  }
}
