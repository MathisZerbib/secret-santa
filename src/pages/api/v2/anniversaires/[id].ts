import { readBirthday, requireMember } from "@/lib/secret-santa/birthdayBook";
import { nextBirthday } from "@/lib/secret-santa/birthdays";
import { parisDay } from "@/lib/secret-santa/reminders";
import { HttpError, api, prisma } from "@/lib/secret-santa/server";

export default api({
  PATCH: async (req, res) => {
    const user = await requireMember(req, res);
    const where = { id: String(req.query.id), userId: user.id };
    const b = req.body ?? {};
    const known = await prisma.birthday.findFirst({ where });
    if (!known) throw new HttpError(404, "Cet anniversaire a été supprimé.");
    // Le cadeau est prêt : plus de rappel avant le jour même.
    const data = typeof b.ready === "boolean" ? { readyFor: b.ready ? nextBirthday(known, parisDay(new Date())) : null } : await readBirthday(b);
    await prisma.birthday.updateMany({ where, data });
    return { ok: true };
  },
  DELETE: async (req, res) => {
    const user = await requireMember(req, res);
    await prisma.birthday.deleteMany({ where: { id: String(req.query.id), userId: user.id } });
    return { ok: true };
  },
});
