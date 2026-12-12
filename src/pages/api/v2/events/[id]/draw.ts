import { api, requireUser, HttpError, loadEventFor } from "@/lib/secret-santa/server";
import { checkDraw, runDraw } from "@/lib/secret-santa/service";

export default api({
  // Le tirage est-il possible ? (organisateur uniquement, ne révèle aucune attribution)
  GET: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, isOrganizer } = await loadEventFor(String(req.query.id), user.id);
    if (!isOrganizer) throw new HttpError(403, "Réservé à l'organisateur.");
    return checkDraw(event.id);
  },
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, isOrganizer } = await loadEventFor(String(req.query.id), user.id);
    if (!isOrganizer) throw new HttpError(403, "Seul l'organisateur peut lancer le tirage.");
    return runDraw(event.id, { relax: req.body?.relax === true });
  },
});
