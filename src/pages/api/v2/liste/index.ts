import { listName } from "@/lib/secret-santa/listTitle";
import { api, newInviteCode, prisma, requireUser } from "@/lib/secret-santa/server";

/** Le lien de partage de MA liste d'envies. */
export default api({
  GET: async (req, res) => {
    const user = await requireUser(req, res);
    return { code: user.listCode, name: listName(user) };
  },
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    // Deux appuis de suite donnent le même lien.
    await prisma.user.updateMany({ where: { id: user.id, listCode: null }, data: { listCode: newInviteCode() } });
    return { ok: true };
  },
  // Le lien cesse de marcher et ce que les proches ont réservé est oublié : un nouveau lien repart de zéro.
  DELETE: async (req, res) => {
    const user = await requireUser(req, res);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { listCode: null } }),
      prisma.wishlistItem.updateMany({ where: { userId: user.id }, data: { takenKey: null, groupGoal: null } }),
      prisma.giftShare.deleteMany({ where: { item: { userId: user.id } } }),
    ]);
    return { ok: true };
  },
});
