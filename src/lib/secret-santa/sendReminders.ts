import { prisma } from "./server";
import { appUrl, escapeHtml, sendMail } from "./mail";
import { sendPush } from "./push";
import { memberPath } from "./service";
import { dueReminders, reminderMessage, type Due } from "./reminders";

/** Par passage. Gmail accepte environ 500 e-mails par jour : il en reste pour les connexions et les invitations. */
export const MAX_EMAILS = 100;
/** Vercel coupe à 60 s : on ne commence plus rien après ce délai, le passage suivant prend la suite. */
const TIME_BUDGET_MS = 35_000;
const PARALLEL = 5;

async function loadPeople(now: Date) {
  return prisma.participant.findMany({
    where: { status: { not: "DECLINED" }, event: { status: { in: ["OPEN", "DRAWN"] }, exchangeDate: { gte: new Date(now.getTime() - 86_400_000) } } },
    orderBy: [{ event: { exchangeDate: "asc" } }, { id: "asc" }],
    include: {
      event: true,
      giving: { select: { id: true, createdAt: true, revealedAt: true, readyAt: true } },
      reminders: { select: { key: true } },
      user: {
        select: {
          email: true,
          notifyEmail: true,
          _count: { select: { wishlistItems: true, pushSubscriptions: true } },
          participations: { where: { reminders: { some: { key: "envies", sentAt: { gte: new Date(now.getTime() - 30 * 86_400_000) } } } }, select: { id: true } },
        },
      },
    },
  });
}
type Person = Awaited<ReturnType<typeof loadPeople>>[number];

/** Un passage. Peut être relancé sans risque : chaque rappel est réservé en base avant de partir. */
export async function sendReminders(now = new Date()) {
  const deadline = Date.now() + TIME_BUDGET_MS;
  const people = await loadPeople(now);
  const result = { push: 0, email: 0, failed: 0, postponed: 0 };
  // La liste d'envies est commune à tous les groupes : un seul rappel, pour l'échange le plus proche.
  const askedForWishes = new Set<string>();
  const jobs: Array<{ p: Person; due: Due[] }> = [];
  for (const p of people) {
    const noWishes = p.userId && p.user && p.status === "JOINED" && !p.user._count.wishlistItems && !p.giftPreferences && !p.user.participations.length;
    const already = new Set(p.reminders.map((r) => r.key));
    const due = dueReminders({
      drawn: p.event.status === "DRAWN",
      exchangeDate: p.event.exchangeDate,
      assignment: p.giving,
      emptyWishesSince: noWishes ? p.joinedAt ?? p.invitedAt : null,
      noAddressSince: p.event.isRemote && p.userId && p.status === "JOINED" && !p.postalAddress ? p.joinedAt ?? p.invitedAt : null,
    }, now).filter((d) => !already.has(d.key) && !(d.kind === "envies" && askedForWishes.has(p.userId!)));
    if (!due.length || !(p.user?._count.pushSubscriptions || canEmail(p))) continue;
    if (due.some((d) => d.kind === "envies")) askedForWishes.add(p.userId!);
    jobs.push({ p, due });
  }

  let emails = 0;
  const deliver = async ({ p, due }: (typeof jobs)[number]) => {
    const hasPush = !!p.user?._count.pushSubscriptions;
    if (Date.now() > deadline || (!hasPush && emails >= MAX_EMAILS)) { result.postponed++; return; }
    const claimed = await prisma.reminder.createManyAndReturn({ data: due.map((d) => ({ participantId: p.id, key: d.key })), skipDuplicates: true });
    if (!claimed.length) return;
    const keys = claimed.map((c) => c.key);
    const m = reminderMessage(due.filter((d) => keys.includes(d.key)).map((d) => d.kind), p.event, !!p.giving?.revealedAt, now, !!p.giving?.readyAt);
    const path = memberPath(p.eventId, p.event.inviteCode, p.claimToken, m.target === "envies" ? "/wishlist" : m.target === "tirage" ? "/tirage" : m.target === "adresse" ? "#adresse" : "");

    if (hasPush && (await sendPush(p.userId!, { title: m.title, body: m.lines.join(" "), url: path }))) { result.push++; return; }
    if (canEmail(p) && emails < MAX_EMAILS) {
      emails++;
      const ok = await sendMail({
        to: p.email ?? p.user!.email!,
        occasion: p.event.occasion,
        subject: m.subject,
        title: m.title,
        body: m.lines.map(escapeHtml).join("<br/><br/>") + (p.userId && !p.claimToken ? `<br/><br/><a href="${escapeHtml(appUrl("/profil"))}" style="color:#756968;font-size:13px">Ne plus recevoir ces rappels</a>` : ""),
        text: `${m.lines.join("\n\n")}\n\n${m.cta} : ${appUrl(path)}`,
        cta: { label: m.cta, href: appUrl(path) },
      });
      if (ok) { result.email++; return; }
    }
    // Rien n'est parti : on rend les rappels, le passage suivant réessaiera.
    result.failed++;
    await prisma.reminder.deleteMany({ where: { participantId: p.id, key: { in: keys } } });
  };

  const queue = jobs.values();
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    for (const job of queue) await deliver(job).catch((e) => { result.failed++; console.error("[rappels]", e); });
  }));
  return result;
}

function canEmail(p: Person) {
  return p.userId ? !!p.user?.notifyEmail && !!(p.email ?? p.user.email) : !!p.email;
}
