import nodemailer, { type SendMailOptions, type Transporter } from "nodemailer";
import { moodOf, OCCASION, type Occasion } from "./occasions";

/**
 * Envoi gratuit et sans nom de domaine : SMTP Gmail avec un mot de passe d'application
 * (GMAIL_USER + GMAIL_APP_PASSWORD, ~500 mails/jour). SMTP_URL permet de brancher
 * n'importe quel autre fournisseur SMTP plus tard (ex. Resend avec un domaine).
 */
const gmailUser = process.env.GMAIL_USER;
const fromAddress = process.env.MAIL_FROM || gmailUser;
/** Gmail refuse les connexions simultanées au-delà d'une dizaine : tout un groupe passe par celles-ci, réutilisées. */
const POOL = { pool: true, maxConnections: 4, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 } as const;
const RETRY_AFTER_MS = [1_500, 5_000];
/** Avec une adresse, nodemailer ne lit que les réglages écrits dedans. */
const pooledUrl = (smtp: string) => {
  const u = new URL(smtp);
  for (const [k, v] of Object.entries(POOL)) u.searchParams.set(k, String(v));
  return u.toString();
};
let transporter: Transporter | null = null;
let sending = 0;
function getTransport(): Transporter | null {
  if (transporter) return transporter;
  if (process.env.SMTP_URL) transporter = nodemailer.createTransport(pooledUrl(process.env.SMTP_URL));
  else if (gmailUser && process.env.GMAIL_APP_PASSWORD)
    transporter = nodemailer.createTransport({
      ...POOL,
      service: "gmail",
      auth: { user: gmailUser, pass: process.env.GMAIL_APP_PASSWORD.replace(/\s+/g, "") },
    });
  return transporter;
}

/**
 * Refus passager (code 4xx) ou connexion jamais établie : rien n'est parti, on peut réessayer sans doublon.
 * Une coupure en cours d'envoi n'est pas retentée : le message est peut-être passé.
 */
export function canRetry(e: unknown) {
  const { code, syscall, message, responseCode } = (e ?? {}) as { code?: string; syscall?: string; message?: string; responseCode?: number };
  if (responseCode) return responseCode >= 400 && responseCode < 500;
  return code === "EDNS" || syscall === "connect" || message === "Connection timeout" || message === "Greeting never received";
}

async function deliver(message: SendMailOptions) {
  sending++;
  try {
    for (let n = 0; ; n++) {
      try {
        return await getTransport()!.sendMail(message);
      } catch (e) {
        if (n >= RETRY_AFTER_MS.length || !canRetry(e)) throw e;
        await new Promise((r) => setTimeout(r, RETRY_AFTER_MS[n]));
      }
    }
  } finally {
    // Plus rien à envoyer : on ferme, car Vercel endort la fonction et une connexion oubliée serait morte au réveil.
    if (!--sending) { transporter?.close(); transporter = null; }
  }
}

export function appUrl(path = ""): string {
  const base =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:3000";
  return `${base.replace(/\/$/, "")}${path}`;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!
  );
}

/** Rouge à Noël, cobalt le reste de l'année. */
const TONE = { noel: { page: "#fff7f2", text: "#2b1d1d", button: "#c8102e" }, fete: { page: "#fff5e9", text: "#171545", button: "#2a3bd0" } };

function layout(occasion: Occasion, title: string, body: string, cta?: { label: string; href: string }, why = "Tu reçois cet e-mail car quelqu'un t'a invité à un échange de cadeaux.") {
  const tone = TONE[moodOf(occasion)];
  return `<!doctype html><html><body style="margin:0;background:${tone.page};font-family:Arial,sans-serif;color:${tone.text}">
  <div style="max-width:520px;margin:0 auto;padding:32px 24px">
    <div style="font-size:28px">${OCCASION[occasion].emoji}</div>
    <h1 style="font-size:22px;margin:12px 0">${escapeHtml(title)}</h1>
    <div style="font-size:15px;line-height:1.6">${body}</div>
    ${cta ? `<p style="margin:28px 0"><a href="${escapeHtml(cta.href)}" style="background:${tone.button};color:#fff;padding:14px 22px;border-radius:999px;text-decoration:none;font-weight:bold">${escapeHtml(cta.label)}</a></p>` : ""}
    <p style="font-size:12px;color:#8a7b7b;margin-top:32px">Secret Santa · ${escapeHtml(why)}</p>
  </div></body></html>`;
}

export async function sendMail(opts: {
  to: string;
  /** Donne les couleurs et le pictogramme du message. */
  occasion: Occasion;
  subject: string;
  title: string;
  body: string;
  text?: string;
  cta?: { label: string; href: string };
  /** Pourquoi cette personne reçoit l'e-mail, en bas du message. */
  why?: string;
}): Promise<boolean> {
  if (!getTransport() || !fromAddress) {
    console.warn(`[mail] envoi non configuré (GMAIL_USER / GMAIL_APP_PASSWORD), e-mail non envoyé à ${opts.to}`);
    return false;
  }
  try {
    await deliver({
      to: opts.to,
      from: { address: fromAddress, name: process.env.MAIL_FROM_NAME || "Secret Santa" },
      subject: opts.subject,
      html: layout(opts.occasion, opts.title, opts.body, opts.cta, opts.why),
      text: opts.text ?? `${opts.title}\n\n${opts.body.replace(/<[^>]+>/g, "")}${opts.cta ? `\n\n${opts.cta.label} : ${opts.cta.href}` : ""}`,
    });
    return true;
  } catch (e) {
    console.error("[mail] échec d'envoi", e);
    return false;
  }
}
