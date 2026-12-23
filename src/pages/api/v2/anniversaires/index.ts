import { readBirthday, requireMember } from "@/lib/secret-santa/birthdayBook";
import { liveLists } from "@/lib/secret-santa/sendBirthdays";
import { HttpError, api, prisma } from "@/lib/secret-santa/server";

const MAX = 200;

/** MON carnet d'anniversaires, lu par moi seul. */
export default api({
  GET: async (req, res) => {
    const user = await requireMember(req, res);
    const all = await prisma.birthday.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });
    const lists = await liveLists(all.map((b) => b.listCode));
    return all.map(({ id, name, day, month, year, listCode, readyFor }) => ({
      id, name, day, month, year, readyFor,
      list: listCode && lists.has(listCode) ? { code: listCode, count: lists.get(listCode)! } : null,
      // Le lien a marché, puis le partage a été arrêté.
      listStopped: !!listCode && !lists.has(listCode),
    }));
  },
  POST: async (req, res) => {
    const user = await requireMember(req, res);
    const data = await readBirthday(req.body ?? {});
    if ((await prisma.birthday.count({ where: { userId: user.id } })) >= MAX) throw new HttpError(400, `Tu ne peux pas enregistrer plus de ${MAX} anniversaires.`);
    const { id } = await prisma.birthday.create({ data: { ...data, userId: user.id } });
    return { id };
  },
});
