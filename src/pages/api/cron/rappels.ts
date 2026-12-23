import { api, HttpError } from "@/lib/secret-santa/server";
import { sendReminders } from "@/lib/secret-santa/sendReminders";

export const config = { maxDuration: 300 };

/** Appelée chaque matin par Vercel (`schedules` dans vercel.json), qui joint CRON_SECRET. */
export default api({
  GET: async (req) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.authorization !== `Bearer ${secret}`) throw new HttpError(401, "Non autorisé.");
    const result = await sendReminders();
    console.log("[rappels]", JSON.stringify(result));
    return result;
  },
});
