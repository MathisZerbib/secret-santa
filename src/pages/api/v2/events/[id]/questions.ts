import { api, requireUser, prisma, HttpError, loadEventFor, str } from "@/lib/secret-santa/server";
import { personalPath } from "@/lib/secret-santa/service";
import { appUrl, escapeHtml, sendMail } from "@/lib/secret-santa/mail";
import { ANSWER_MAX, MAX_TOTAL, MAX_WAITING, QUESTION_MAX } from "@/lib/secret-santa/questions";

type Req = Parameters<Parameters<typeof api>[0][string] & {}>[0];
type Res = Parameters<Parameters<typeof api>[0][string] & {}>[1];

/** Moi dans ce groupe, la personne à qui j'offre et celle qui m'offre. `giverId` reste côté serveur. */
async function context(req: Req, res: Res) {
  const user = await requireUser(req, res);
  const { event, me } = await loadEventFor(String(req.query.id), user.id);
  const [giving, receiving] = me
    ? await Promise.all([
        prisma.assignment.findUnique({ where: { giverId: me.id }, select: { receiverId: true } }),
        prisma.assignment.findUnique({ where: { receiverId: me.id }, select: { giverId: true } }),
      ])
    : [null, null];
  return { event, me, receiverId: giving?.receiverId ?? null, giverId: receiving?.giverId ?? null };
}

async function contextInGame(req: Req, res: Res) {
  const c = await context(req, res);
  if (!c.me) throw new HttpError(403, "Tu ne participes pas à ce tirage.");
  if (c.event.status === "OPEN") throw new HttpError(409, "Le tirage n'a pas encore eu lieu.");
  return { ...c, me: c.me };
}

const mailbox = { email: true, userId: true, claimToken: true, user: { select: { email: true, notifyEmail: true } } } as const;

/** Adresse où prévenir cette personne, ou null si elle n'en a pas ou refuse les e-mails. */
function addressOf(p: { email: string | null; userId: string | null; user: { email: string | null; notifyEmail: boolean } | null }) {
  return p.userId && !p.user?.notifyEmail ? null : p.email ?? p.user?.email ?? null;
}

export default api({
  GET: async (req, res) => {
    const { event, me, receiverId, giverId } = await context(req, res);
    if (!me) return { open: false, myName: "", received: [], asked: [] };
    const [received, asked] = await Promise.all([
      prisma.question.findMany({
        where: { targetId: me.id, OR: [{ answeredAt: { not: null } }, ...(giverId && event.status === "DRAWN" ? [{ askerId: giverId }] : [])] },
        orderBy: { createdAt: "asc" },
      }),
      receiverId ? prisma.question.findMany({ where: { askerId: me.id, targetId: receiverId }, orderBy: { createdAt: "asc" } }) : [],
    ]);
    return {
      open: event.status === "DRAWN",
      myName: me.displayName,
      // Ni auteur ni date : rien qui aide à deviner qui demande.
      received: received.map((q) => ({ id: q.id, text: q.text, answered: !!q.answeredAt, answer: q.answer })),
      asked: asked.map((q) => ({ id: q.id, text: q.text, answered: !!q.answeredAt, answer: q.answer, isNew: !!q.answeredAt && !q.seenAt })),
    };
  },

  // Poser une question à la personne que j'ai tirée.
  POST: async (req, res) => {
    const { event, me, receiverId } = await contextInGame(req, res);
    if (!receiverId) throw new HttpError(403, "Tu ne participes pas à ce tirage.");
    if (event.status !== "DRAWN") throw new HttpError(409, "L'échange est terminé.");
    const text = str(req.body?.text, QUESTION_MAX);
    if (!text) throw new HttpError(400, "Écris ta question avant de l'envoyer.");
    const mine = { eventId: event.id, askerId: me.id };
    const [waiting, total] = await Promise.all([
      prisma.question.count({ where: { ...mine, targetId: receiverId, answeredAt: null } }),
      prisma.question.count({ where: mine }),
    ]);
    if (waiting >= MAX_WAITING) throw new HttpError(429, `Tu as déjà ${MAX_WAITING} questions sans réponse. Laisse-lui le temps de répondre.`);
    if (total >= MAX_TOTAL) throw new HttpError(429, "Tu as posé toutes tes questions pour ce groupe.");
    const question = await prisma.question.create({ data: { ...mine, targetId: receiverId, text }, include: { target: { select: mailbox } } });

    const to = addressOf(question.target);
    const notified = !!to && (await sendMail({
      to,
      subject: `Ton Secret Santa a une question · « ${event.name} »`,
      title: "Ton Secret Santa a une question",
      body: `<p style="font-size:20px;font-weight:bold">${escapeHtml(text).replace(/\r\n|\r|\n/g, "<br/>")}</p>Réponds-lui dans l'application. Tu ne sauras pas qui demande, c'est le jeu.`,
      text: `${text}\n\nRéponds-lui ici : ${appUrl(question.target.userId ? `/evenements/${event.id}#question` : personalPath(event.inviteCode, question.target.claimToken))}`,
      cta: { label: "Répondre", href: appUrl(question.target.userId ? `/evenements/${event.id}#question` : personalPath(event.inviteCode, question.target.claimToken)) },
    }));
    return { notified };
  },

  // Répondre (`answer`), passer (`skip`) ou marquer mes réponses comme lues (`seen`).
  PATCH: async (req, res) => {
    const { event, me, receiverId, giverId } = await contextInGame(req, res);
    const b = req.body ?? {};
    if (b.seen) {
      if (receiverId) await prisma.question.updateMany({ where: { askerId: me.id, targetId: receiverId, answeredAt: { not: null }, seenAt: null }, data: { seenAt: new Date() } });
      return { ok: true };
    }
    if (event.status !== "DRAWN") throw new HttpError(409, "L'échange est terminé.");
    const answer = b.skip ? null : str(b.answer, ANSWER_MAX);
    if (!b.skip && !answer) throw new HttpError(400, "Écris ta réponse avant de l'envoyer.");
    const done = giverId
      ? await prisma.question.updateMany({ where: { id: String(b.id), targetId: me.id, askerId: giverId, answeredAt: null }, data: { answer, answeredAt: new Date() } })
      : { count: 0 };
    if (done.count !== 1) throw new HttpError(409, "Cette question n'attend plus de réponse.");

    const asker = await prisma.participant.findUnique({ where: { id: giverId! }, select: mailbox });
    const to = asker && addressOf(asker);
    // Ni le prénom tiré ni la réponse dans l'e-mail : quelqu'un peut lire par-dessus l'épaule.
    if (to) await sendMail({
      to,
      subject: `Ta question a une réponse · « ${event.name} »`,
      title: "Ta question a une réponse",
      body: `Elle t'attend dans <b>${escapeHtml(event.name)}</b>. Ouvre ton paquet pour la lire, à l'abri des regards.`,
      cta: { label: "Lire la réponse", href: appUrl(`/evenements/${event.id}/tirage`) },
    });
    return { ok: true };
  },

  // Retirer ma question tant qu'elle n'a pas de réponse.
  DELETE: async (req, res) => {
    const { me } = await contextInGame(req, res);
    const gone = await prisma.question.deleteMany({ where: { id: String(req.query.questionId), askerId: me.id, answeredAt: null } });
    if (gone.count !== 1) throw new HttpError(409, "Cette question a déjà reçu une réponse.");
    return { ok: true };
  },
});
