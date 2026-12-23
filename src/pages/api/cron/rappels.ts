import { api, HttpError } from "@/lib/secret-santa/server";
import { forgetAddresses } from "@/lib/secret-santa/postal";
import { sendReminders } from "@/lib/secret-santa/sendReminders";

// Maximum de l'offre gratuite.
export const config = { maxDuration: 60 };

/** Appelée deux fois chaque matin par Vercel (`schedules` dans vercel.json), qui joint CRON_SECRET. */
export default api({
  GET: async (req) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.authorization !== `Bearer ${secret}`) throw new HttpError(401, "Non autorisé.");
    const forgotten = await forgetAddresses();
    const result = { ...(await sendReminders()), forgotten };
    console.log("[rappels]", JSON.stringify(result));
    return result;
  },
});
