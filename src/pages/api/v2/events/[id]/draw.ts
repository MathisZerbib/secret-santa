import { api, requireUser, HttpError, loadEventFor } from "@/lib/secret-santa/server";
import { runDraw } from "@/lib/secret-santa/service";

export default api({
  POST: async (req, res) => {
    const user = await requireUser(req, res);
    const { event, isOrganizer } = await loadEventFor(String(req.query.id), user.id);
    if (!isOrganizer) throw new HttpError(403, "Seul l'organisateur peut lancer le tirage.");
    return runDraw(event.id);
  },
});
