import { api, HttpError } from "@/lib/secret-santa/server";
import { forgetAddresses } from "@/lib/secret-santa/postal";
import { sendBirthdayReminders } from "@/lib/secret-santa/sendBirthdays";
import { MAX_EMAILS, sendReminders } from "@/lib/secret-santa/sendReminders";

/** Les anniversaires passent après les échanges, dans ce qui reste des 60 s et des e-mails. */
const BIRTHDAYS_UNTIL_MS = 42_000;

// Maximum de l'offre gratuite.
export const config = { maxDuration: 60 };

/** Appelée deux fois chaque matin par Vercel (`schedules` dans vercel.json), qui joint CRON_SECRET. */
export default api({
  GET: async (req) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.authorization !== `Bearer ${secret}`) throw new HttpError(401, "Non autorisé.");
    const started = Date.now();
    const forgotten = await forgetAddresses();
    const reminders = await sendReminders();
    const birthdays = await sendBirthdayReminders({ maxEmails: MAX_EMAILS - reminders.email, deadline: started + BIRTHDAYS_UNTIL_MS });
    const result = { ...reminders, forgotten, birthdays };
    console.log("[rappels]", JSON.stringify(result));
    return result;
  },
});
