import { dayKey, isDayOfYear, parseDay } from "@/lib/secret-santa/birthdays";
import { listName } from "@/lib/secret-santa/listTitle";
import { HttpError, api, newInviteCode, prisma, requireUser } from "@/lib/secret-santa/server";

/** Le lien de partage de MA liste d'envies. */
export default api({
  GET: async (req, res) => {
    const user = await requireUser(req, res);
    return { code: user.listCode, name: listName(user), birthday: parseDay(user.listBirthday) };
  },
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    // Deux appuis de suite donnent le même lien.
    await prisma.user.updateMany({ where: { id: user.id, listCode: null }, data: { listCode: newInviteCode() } });
    return { ok: true };
  },
  // Mon anniversaire, montré à mes proches avec la liste. `null` le retire.
  PATCH: async (req, res) => {
    const user = await requireUser(req, res);
    const day = req.body?.birthday;
    if (day !== null && !isDayOfYear(day)) throw new HttpError(400, "Cette date n'existe pas.");
    if (!user.listCode) throw new HttpError(409, "Ta liste n'est pas partagée.");
    await prisma.user.update({ where: { id: user.id }, data: { listBirthday: day && dayKey(day) } });
    return { ok: true };
  },
  // Le lien cesse de marcher et ce que les proches ont réservé est oublié : un nouveau lien repart de zéro.
  DELETE: async (req, res) => {
    const user = await requireUser(req, res);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { listCode: null, listBirthday: null } }),
      prisma.wishlistItem.updateMany({ where: { userId: user.id }, data: { takenKey: null, groupGoal: null } }),
      prisma.giftShare.deleteMany({ where: { item: { userId: user.id } } }),
    ]);
    return { ok: true };
  },
});
