import nodemailer, { type Transporter } from "nodemailer";

/**
 * Envoi gratuit et sans nom de domaine : SMTP Gmail avec un mot de passe d'application
 * (GMAIL_USER + GMAIL_APP_PASSWORD, ~500 mails/jour). SMTP_URL permet de brancher
 * n'importe quel autre fournisseur SMTP plus tard (ex. Resend avec un domaine).
 */
const gmailUser = process.env.GMAIL_USER;
const fromAddress = process.env.MAIL_FROM || gmailUser;
let transporter: Transporter | null = null;
function getTransport(): Transporter | null {
  if (transporter) return transporter;
  if (process.env.SMTP_URL) transporter = nodemailer.createTransport(process.env.SMTP_URL);
  else if (gmailUser && process.env.GMAIL_APP_PASSWORD)
    transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: gmailUser, pass: process.env.GMAIL_APP_PASSWORD.replace(/\s+/g, "") },
    });
  return transporter;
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

function layout(title: string, body: string, cta?: { label: string; href: string }) {
  return `<!doctype html><html><body style="margin:0;background:#fff7f2;font-family:Arial,sans-serif;color:#2b1d1d">
  <div style="max-width:520px;margin:0 auto;padding:32px 24px">
    <div style="font-size:28px">🎅</div>
    <h1 style="font-size:22px;margin:12px 0">${escapeHtml(title)}</h1>
    <div style="font-size:15px;line-height:1.6">${body}</div>
    ${cta ? `<p style="margin:28px 0"><a href="${escapeHtml(cta.href)}" style="background:#c8102e;color:#fff;padding:14px 22px;border-radius:999px;text-decoration:none;font-weight:bold">${escapeHtml(cta.label)}</a></p>` : ""}
    <p style="font-size:12px;color:#8a7b7b;margin-top:32px">Secret Santa · Tu reçois cet e-mail car quelqu'un t'a invité à un échange de cadeaux.</p>
  </div></body></html>`;
}

export async function sendMail(opts: {
  to: string;
  subject: string;
  title: string;
  body: string;
  text?: string;
  cta?: { label: string; href: string };
}): Promise<boolean> {
  const transport = getTransport();
  if (!transport || !fromAddress) {
    console.warn(`[mail] envoi non configuré (GMAIL_USER / GMAIL_APP_PASSWORD), e-mail non envoyé à ${opts.to}`);
    return false;
  }
  try {
    await transport.sendMail({
      to: opts.to,
      from: { address: fromAddress, name: process.env.MAIL_FROM_NAME || "Secret Santa" },
      subject: opts.subject,
      html: layout(opts.title, opts.body, opts.cta),
      text: opts.text ?? `${opts.title}\n\n${opts.body.replace(/<[^>]+>/g, "")}${opts.cta ? `\n\n${opts.cta.label} : ${opts.cta.href}` : ""}`,
    });
    return true;
  } catch (e) {
    console.error("[mail] échec d'envoi", e);
    return false;
  }
}
