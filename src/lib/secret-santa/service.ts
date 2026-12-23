import { prisma, HttpError, displayName } from "./server";
import { drawAssignments, DrawImpossibleError, diagnose, isFeasible, type DrawInput } from "./draw";
import { appUrl, escapeHtml, sendMail } from "./mail";

/** Lien personnel : la personne retrouve sa place même si elle se connecte avec une autre adresse. */
export function personalPath(inviteCode: string, claimToken: string | null) {
  return `/rejoindre/${inviteCode}${claimToken ? `?p=${encodeURIComponent(claimToken)}` : ""}`;
}

/** Écran du groupe où arriver. Sans compte (`claimToken` présent), on passe par le lien personnel, qui rouvre la session. */
export type MemberScreen = "" | "/tirage" | "/jour-j" | "#question" | "/wishlist";
export function memberPath(eventId: string, inviteCode: string, claimToken: string | null, screen: MemberScreen = "") {
  if (claimToken) return `${personalPath(inviteCode, claimToken)}${screen ? `&vers=${screen.slice(1)}` : ""}`;
  return screen === "/wishlist" ? screen : `/evenements/${eventId}${screen}`;
}

export async function sendInvitation(eventId: string, participantId: string) {
  const p = await prisma.participant.findUnique({
    where: { id: participantId },
    include: { event: { include: { organizer: true } } },
  });
  if (!p?.email || p.status !== "INVITED") return false;
  const e = p.event;
  const budget =
    e.budgetMin || e.budgetMax
      ? `<br/>Budget : ${[e.budgetMin, e.budgetMax].filter((x) => x != null).join(" à ")} ${e.currency}`
      : "";
  const ok = await sendMail({
    to: p.email,
    subject: `🎁 ${displayName(e.organizer)} t'invite au Secret Santa « ${e.name} »`,
    title: `Tu es invité·e au Secret Santa « ${escapeHtml(e.name)} »`,
    body: `${escapeHtml(displayName(e.organizer))} organise un échange de cadeaux.<br/>Date de l'échange : ${e.exchangeDate.toLocaleDateString("fr-FR")}${budget}`,
    cta: { label: "Rejoindre le Secret Santa", href: appUrl(personalPath(e.inviteCode, p.claimToken)) },
  });
  if (ok) await prisma.participant.update({ where: { id: p.id }, data: { invitedAt: new Date() } });
  return ok;
}

/** Lance le tirage d'un événement. Seul l'organisateur peut l'appeler. */
export async function runDraw(eventId: string, opts: { relax?: boolean } = {}) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { participants: { include: { user: { select: { notifyEmail: true } } } }, exclusions: true },
  });
  if (!event) throw new HttpError(404, "Événement introuvable.");
  if (event.status !== "OPEN") throw new HttpError(409, "Le tirage a déjà été effectué.");
  if (event.exchangeDate.getTime() < Date.now() - 24 * 3_600_000) throw new HttpError(409, "La date de l'échange est passée. Change-la avant de lancer le tirage.");

  const pool = event.participants.filter((p) => p.status !== "DECLINED");
  if (pool.length < 3) throw new HttpError(400, "Il faut au moins 3 participants pour un tirage secret.");

  // Éviter de retrouver la même personne que l'édition précédente.
  const forbiddenDirected: Array<[string, string]> = [];
  if (event.avoidPreviousEdition && event.previousEditionId) {
    const prev = await prisma.assignment.findMany({
      where: { eventId: event.previousEditionId },
      include: { giver: true, receiver: true },
    });
    const keyOf = (p: { userId: string | null; email: string | null; displayName: string }) => {
      if (p.userId) return `user:${p.userId}`;
      if (p.email) return `email:${p.email.toLowerCase()}`;
      return `name:${p.displayName.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`;
    };
    const byKey = new Map<string, string | null>();
    for (const p of pool) {
      const key = keyOf(p);
      byKey.set(key, byKey.has(key) ? null : p.id);
    }
    for (const a of prev) {
      const g = byKey.get(keyOf(a.giver));
      const r = byKey.get(keyOf(a.receiver));
      if (g && r && g !== r) forbiddenDirected.push([g, r]);
    }
  }

  const names = new Map(pool.map((p) => [p.id, p.displayName]));
  let input: DrawInput = {
    participants: pool.map((p) => ({ id: p.id, household: p.household })),
    exclusions: event.exclusions.map((x) => [x.aId, x.bId] as [string, string]),
    forbiddenDirected,
  };
  const relaxed: string[] = [];
  // Changer les binômes est un bonus : si c'est incompatible avec les autres règles, on le signale et on continue.
  if (forbiddenDirected.length && !isFeasible(input)) {
    input = { ...input, forbiddenDirected: [] };
    relaxed.push("previousEdition");
  }
  if (!isFeasible(input)) {
    const d = diagnose(input, (id) => names.get(id) ?? "?");
    if (!opts.relax) throw new HttpError(400, `Tirage impossible. ${d.reasons.join(" ")}`);
    if (d.fix === "households" || d.fix === "both") {
      input = { ...input, participants: input.participants.map((p) => ({ id: p.id })) };
      relaxed.push("households");
    }
    if (!isFeasible(input)) {
      input = { ...input, exclusions: [] };
      relaxed.push("exclusions");
    }
  }
  let result: Map<string, string>;
  try {
    result = drawAssignments(input);
  } catch (e) {
    if (e instanceof DrawImpossibleError) throw new HttpError(400, "Tirage impossible avec ces règles.");
    throw e;
  }

  await prisma.$transaction(async (tx) => {
    // Verrou optimiste : un seul tirage même en cas de double clic.
    const updated = await tx.event.updateMany({
      where: { id: eventId, status: "OPEN" },
      data: { status: "DRAWN", drawnAt: new Date() },
    });
    if (updated.count !== 1) throw new HttpError(409, "Le tirage a déjà été effectué.");
    // Quelqu'un est arrivé ou parti pendant le calcul : on recommence avec la bonne liste.
    const now = await tx.participant.findMany({ where: { eventId, status: { not: "DECLINED" } }, select: { id: true } });
    if (now.length !== pool.length || now.some((p) => !result.has(p.id))) throw new HttpError(409, "Le groupe vient de changer. Relance le tirage.");
    await tx.assignment.createMany({
      data: Array.from(result).map(([giverId, receiverId]) => ({ eventId, giverId, receiverId })),
    });
  });

  // Notification : on n'indique JAMAIS le nom tiré dans l'e-mail.
  await Promise.all(
    pool
      .filter((p) => p.email && (!p.userId || p.user?.notifyEmail))
      .map((p) =>
        sendMail({
          to: p.email!,
          subject: `🎅 Le tirage de « ${event.name} » est disponible !`,
          title: "Ton Secret Santa t'attend",
          body: `Le tirage au sort de <b>${escapeHtml(event.name)}</b> vient d'être effectué. Ouvre l'application pour découvrir à qui tu vas offrir un cadeau.`,
          cta: {
            label: "Découvrir mon tirage",
            href: appUrl(memberPath(event.id, event.inviteCode, p.claimToken, "/tirage")),
          },
        })
      )
  );
  return { count: result.size, relaxed };
}

/** Écrit à tout le groupe, une personne à la fois, en respectant les préférences de chacun. */
export async function mailGroup(eventId: string, mail: (p: { inviteCode: string; claimToken: string | null }) => { subject: string; title: string; body: string; cta: { label: string; path: string } }, exceptUserId?: string) {
  const people = await prisma.participant.findMany({
    where: { eventId, status: { not: "DECLINED" }, email: { not: null } },
    include: { user: { select: { notifyEmail: true } }, event: { select: { inviteCode: true } } },
  });
  const sent = await Promise.all(
    people
      .filter((p) => (!p.userId || p.user?.notifyEmail) && (!p.userId || p.userId !== exceptUserId))
      .map((p) => {
        const { cta, ...rest } = mail({ inviteCode: p.event.inviteCode, claimToken: p.claimToken });
        return sendMail({ to: p.email!, ...rest, cta: { label: cta.label, href: appUrl(cta.path) } });
      })
  );
  return sent.filter(Boolean).length;
}

/** Pour l'écran de l'organisateur : le tirage passera-t-il, et sinon pourquoi ? */
export async function checkDraw(eventId: string) {
  const event = await prisma.event.findUnique({ where: { id: eventId }, include: { participants: true, exclusions: true } });
  if (!event) throw new HttpError(404, "Événement introuvable.");
  const pool = event.participants.filter((p) => p.status !== "DECLINED");
  const names = new Map(pool.map((p) => [p.id, p.displayName]));
  return diagnose(
    {
      participants: pool.map((p) => ({ id: p.id, household: p.household })),
      exclusions: event.exclusions.map((x) => [x.aId, x.bId] as [string, string]),
    },
    (id) => names.get(id) ?? "?"
  );
}
