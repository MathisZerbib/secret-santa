import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth/next";
import { randomBytes } from "crypto";
import { authOptions } from "@/pages/api/auth/[...nextauth]";
import prisma from "../../../prisma/prisma";

export { prisma };

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function requireUser(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  const id = session?.user?.id;
  if (!id) throw new HttpError(401, "Connexion requise.");
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new HttpError(401, "Compte introuvable.");
  return user;
}

type Handler = (req: NextApiRequest, res: NextApiResponse) => Promise<unknown>;

/** Route API avec gestion d'erreurs et méthodes autorisées. */
export function api(handlers: Partial<Record<string, Handler>>) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    const h = handlers[req.method ?? "GET"];
    if (!h) {
      res.setHeader("Allow", Object.keys(handlers).join(", "));
      return res.status(405).json({ error: "Méthode non autorisée." });
    }
    try {
      const data = await h(req, res);
      if (!res.headersSent) res.status(200).json(data ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return res.status(e.status).json({ error: e.message });
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  };
}

/** Réponse en plusieurs lignes de JSON : chacune part tout de suite et remplace la précédente. */
export function jsonLines(res: NextApiResponse) {
  return (data: unknown) => {
    if (res.writableEnded || res.destroyed) return;
    // « no-transform » : sans compression, rien n'est retenu en route.
    if (!res.headersSent) res.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" });
    res.write(`${JSON.stringify(data)}\n`);
  };
}

export function newInviteCode(): string {
  return randomBytes(9).toString("base64url");
}

export function str(v: unknown, max = 500): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

export function int(v: unknown): number | null {
  if (v === "" || v === null || v === undefined) return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function date(v: unknown): Date | null {
  if (typeof v !== "string" || !v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

export function email(v: unknown): string | null {
  const s = str(v, 255)?.toLowerCase() ?? null;
  return s && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null;
}

export function url(v: unknown): string | null {
  const s = str(v, 2000);
  if (!s) return null;
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Charge un événement et vérifie que l'utilisateur y a accès. */
export async function loadEventFor(eventId: string, userId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { organizer: { select: { id: true, name: true, nickname: true } } },
  });
  if (!event) throw new HttpError(404, "Événement introuvable.");
  const mine = await prisma.participant.findUnique({
    where: { eventId_userId: { eventId, userId } },
  });
  // Une personne qui a quitté le groupe n'y a plus accès.
  const me = mine?.status === "DECLINED" ? null : mine;
  const isOrganizer = event.organizerId === userId;
  if (!isOrganizer && !me) throw new HttpError(403, "Tu ne participes pas à cet événement.");
  return { event, me, isOrganizer };
}

export function displayName(u: { nickname?: string | null; name?: string | null; email?: string | null }) {
  return u.nickname || u.name || u.email?.split("@")[0] || "Participant";
}
