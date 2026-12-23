import { calendarFile } from "@/lib/secret-santa/calendar";
import { appUrl } from "@/lib/secret-santa/mail";
import { api, HttpError, prisma } from "@/lib/secret-santa/server";

const parisDay = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(d);

export default api({
  // Fichier d'agenda à une vraie adresse : l'iPhone n'ouvre pas un fichier fabriqué dans la page.
  // Sans session (l'app installée et Safari ne la partagent pas), donc rien de plus que l'aperçu public de l'invitation.
  GET: async (req, res) => {
    const code = String(req.query.code).replace(/\.ics$/, "");
    const e = await prisma.event.findUnique({
      where: { inviteCode: code },
      select: { id: true, name: true, occasion: true, description: true, budgetMin: true, budgetMax: true, currency: true, location: true, isRemote: true, exchangeDate: true },
    });
    if (!e) throw new HttpError(404, "Groupe introuvable.");
    // Le jour affiché par l'appareil, qui peut différer d'un jour de celui de Paris.
    const asked = Date.parse(`${req.query.jour}T12:00:00Z`);
    const day = Math.abs(asked - e.exchangeDate.getTime()) < 36 * 3_600_000 ? new Date(asked).toISOString().slice(0, 10) : parisDay(e.exchangeDate);
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", `${req.query.telecharger ? "attachment" : "inline"}; filename="secret-santa.ics"`);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Robots-Tag", "noindex");
    res.status(200).send(calendarFile(e, appUrl(`/rejoindre/${code}`), day));
  },
});
