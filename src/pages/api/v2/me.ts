import { api, requireUser, prisma, str, date, displayName, HttpError } from "@/lib/secret-santa/server";
import { deleteGuestsOf } from "@/lib/secret-santa/guest";
import { readPhoto } from "@/lib/secret-santa/photo";
import { personalPath } from "@/lib/secret-santa/service";
import { isUnveiled } from "@/lib/secret-santa/unveil";
import { withdraw } from "@/lib/secret-santa/withdraw";

export default api({
  GET: async (req, res) => {
    const u = await requireUser(req, res);
    const place = u.guest ? await prisma.participant.findFirst({ where: { userId: u.id, claimToken: { not: null } }, include: { event: { select: { inviteCode: true } } } }) : null;
    return {
      id: u.id,
      guest: u.guest,
      // Sans compte, ce lien est la seule façon de revenir depuis un autre appareil.
      personalLink: place && personalPath(place.event.inviteCode, place.claimToken),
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
    let avatar: string | null | undefined;
    if (b.avatar !== undefined) {
      if (b.avatar === null) avatar = null;
      else if (typeof b.avatar !== "string") throw new HttpError(400, "Cette photo n'est pas valide.");
      else if (b.avatar.length <= 80_000 && readPhoto(b.avatar)) avatar = b.avatar;
      else if (/^https?:\/\/[\S]{1,1990}$/.test(b.avatar)) avatar = b.avatar;
      else if (Array.from(b.avatar).length <= 16 && !/[\u0000-\u001f]/.test(b.avatar) && !b.avatar.includes(":")) avatar = b.avatar;
      else throw new HttpError(400, "La photo doit être une image JPEG ou WebP, pas trop lourde.");
    }
    await prisma.user.update({
      where: { id: u.id },
      data: {
        ...(b.nickname !== undefined && { nickname: str(b.nickname, 60) }),
        ...(b.avatar !== undefined && { avatar }),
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
    // Dans les échanges encore à venir, la place est rendue : personne ne reste avec un compte fantôme à gâter.
    const mine = await prisma.participant.findMany({ where: { userId: u.id, status: { not: "DECLINED" }, event: { organizerId: { not: u.id } } }, include: { event: true } });
    for (const p of mine) {
      if (isUnveiled(p.event)) continue;
      await withdraw(p.eventId, p.id).catch((e) => { if (!(e instanceof HttpError)) throw e; });
    }
    await deleteGuestsOf({ organizerId: u.id });
    await prisma.$transaction([
      prisma.giftPhoto.deleteMany({ where: { assignment: { receiver: { userId: u.id } } } }),
      prisma.assignment.updateMany({ where: { receiver: { userId: u.id } }, data: { thanks: null } }),
      // Avant de délier le compte : ses questions et ses réponses sont des textes personnels.
      prisma.question.deleteMany({ where: { OR: [{ asker: { userId: u.id } }, { target: { userId: u.id } }] } }),
      // Participations anonymisées (pour ne pas casser les tirages des autres).
      prisma.participant.updateMany({ where: { userId: u.id }, data: { email: null, giftPreferences: null, postalAddress: null, postalAddressAt: null, claimToken: null, displayName: "Compte supprimé" } }),
      // Un invité a pu disparaître avec sa place, juste au-dessus.
      prisma.user.deleteMany({ where: { id: u.id } }),
    ]);
    return { ok: true };
  },
});
