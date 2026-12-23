import { birthdayMessage, dueBirthday, NOTICE, type DueBirthday } from "./birthdays";
import { appUrl, escapeHtml } from "./mail";
import { contactUser, notify, reachable } from "./notify";
import { parisDay } from "./reminders";
import { prisma } from "./server";

const PARALLEL = 5;

/** Les listes encore partagées, parmi ces codes, et combien d'envies elles contiennent. */
export async function liveLists(codes: Array<string | null>): Promise<Map<string, number>> {
  const known = codes.filter((c) => c !== null);
  if (!known.length) return new Map();
  const owners = await prisma.user.findMany({ where: { listCode: { in: known } }, select: { listCode: true, _count: { select: { wishlistItems: true } } } });
  return new Map(owners.map((o) => [o.listCode!, o._count.wishlistItems]));
}

/** Un passage. Peut être relancé sans risque : chaque rappel est réservé en base avant de partir. */
export async function sendBirthdayReminders({ maxEmails, deadline, now = new Date() }: { maxEmails: number; deadline: number; now?: Date }) {
  const today = parisDay(now);
  const soon = Array.from({ length: NOTICE.tot + 1 }, (_, n) => {
    const [, month, day] = new Date(Date.parse(today) + n * 86_400_000).toISOString().slice(0, 10).split("-").map(Number);
    return { month, day };
  });
  const people = await prisma.birthday.findMany({
    // Le 29 février se fête parfois le 28 : dueBirthday tranche.
    where: { OR: [...soon, { month: 2, day: 29 }] },
    include: { user: { select: { ...contactUser.select, id: true } } },
  });
  const lists = await liveLists(people.map((p) => p.listCode));

  const byUser = new Map<string, { user: (typeof people)[number]["user"]; due: Array<DueBirthday & { key: string; before: string | null }> }>();
  for (const p of people) {
    const due = dueBirthday({ day: p.day, month: p.month, since: parisDay(p.createdAt), readyFor: p.readyFor, lastReminder: p.lastReminder }, today);
    if (!due || !reachable({ userId: p.userId, email: null, user: p.user })) continue;
    const mine = byUser.get(p.userId) ?? { user: p.user, due: [] };
    const count = p.listCode ? lists.get(p.listCode) : undefined;
    mine.due.push({ ...due, id: p.id, name: p.name, year: p.year, list: count === undefined ? null : { code: p.listCode!, count }, before: p.lastReminder });
    byUser.set(p.userId, mine);
  }

  const result = { sent: 0, failed: 0, postponed: 0 };
  let emails = 0;
  const deliver = async ({ user, due }: { user: (typeof people)[number]["user"]; due: Array<DueBirthday & { key: string; before: string | null }> }) => {
    const byMail = !user._count.pushSubscriptions;
    if (Date.now() > deadline || (byMail && emails >= maxEmails)) { result.postponed++; return; }
    if (byMail) emails++;
    const claimed: typeof due = [];
    for (const b of due) {
      const { count } = await prisma.birthday.updateMany({ where: { id: b.id, OR: [{ lastReminder: null }, { lastReminder: { not: b.key } }] }, data: { lastReminder: b.key } });
      if (count) claimed.push(b);
    }
    if (!claimed.length) return;
    const m = birthdayMessage(claimed.sort((a, b) => a.left - b.left));
    const ok = await notify({ userId: user.id, email: null, user }, {
      path: m.path,
      push: { title: m.title, body: m.lines.join(" ") },
      mail: {
        occasion: "ANNIVERSAIRE",
        subject: `🎂 ${m.title}`,
        title: m.title,
        body: `${m.lines.map(escapeHtml).join("<br/><br/>")}<br/><br/><a href="${escapeHtml(appUrl("/profil"))}" style="color:#756968;font-size:13px">Ne plus recevoir ces rappels</a>`,
        text: `${m.lines.join("\n\n")}\n\n${m.cta} : ${appUrl(m.path)}`,
        cta: m.cta,
        why: "Tu reçois cet e-mail car tu as ajouté cet anniversaire dans l'app.",
      },
    }).catch((e) => { console.error("[anniversaires]", e); return false; });
    if (ok) { result.sent++; return; }
    // Rien n'est parti : on rend les rappels, le passage suivant réessaiera.
    result.failed++;
    for (const b of claimed) await prisma.birthday.updateMany({ where: { id: b.id, lastReminder: b.key }, data: { lastReminder: b.before } });
  };

  const queue = byUser.values();
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    for (const job of queue) await deliver(job).catch((e) => { result.failed++; console.error("[anniversaires]", e); });
  }));
  return result;
}
