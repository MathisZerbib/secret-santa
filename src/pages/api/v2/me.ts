import { api, requireUser, prisma, str, date, displayName } from "@/lib/secret-santa/server";

export default api({
  GET: async (req, res) => {
    const u = await requireUser(req, res);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      nickname: u.nickname,
      displayName: displayName(u),
      avatar: u.avatar ?? u.image,
      birthDate: u.birthDate,
      notifyEmail: u.notifyEmail,
      notifyPush: u.notifyPush,
      termsAcceptedAt: u.termsAcceptedAt,
    };
  },
  PATCH: async (req, res) => {
    const u = await requireUser(req, res);
    const b = req.body ?? {};
    await prisma.user.update({
      where: { id: u.id },
      data: {
        ...(b.nickname !== undefined && { nickname: str(b.nickname, 60) }),
        ...(b.avatar !== undefined && { avatar: str(b.avatar, 500) }),
        ...(b.birthDate !== undefined && { birthDate: date(b.birthDate) }),
        ...(typeof b.notifyEmail === "boolean" && { notifyEmail: b.notifyEmail }),
        ...(typeof b.notifyPush === "boolean" && { notifyPush: b.notifyPush }),
        ...(b.acceptTerms === true && !u.termsAcceptedAt && { termsAcceptedAt: new Date() }),
      },
    });
    return { ok: true };
  },
  // RGPD : suppression du compte et des données associées.
  DELETE: async (req, res) => {
    const u = await requireUser(req, res);
    await prisma.$transaction([
      // Participations anonymisées (pour ne pas casser les tirages des autres).
      prisma.participant.updateMany({ where: { userId: u.id }, data: { email: null, giftPreferences: null, displayName: "Compte supprimé" } }),
      prisma.user.delete({ where: { id: u.id } }),
    ]);
    return { ok: true };
  },
});
