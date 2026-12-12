import sgMail from "@sendgrid/mail";

const apiKey = process.env.SENDGRID_API_KEY;
if (apiKey) sgMail.setApiKey(apiKey);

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
    <h1 style="font-size:22px;margin:12px 0">${title}</h1>
    <div style="font-size:15px;line-height:1.6">${body}</div>
    ${cta ? `<p style="margin:28px 0"><a href="${cta.href}" style="background:#c8102e;color:#fff;padding:14px 22px;border-radius:999px;text-decoration:none;font-weight:bold">${cta.label}</a></p>` : ""}
    <p style="font-size:12px;color:#8a7b7b;margin-top:32px">Secret Santa · Tu reçois cet e-mail car quelqu'un t'a invité à un échange de cadeaux.</p>
  </div></body></html>`;
}

export async function sendMail(opts: {
  to: string;
  subject: string;
  title: string;
  body: string;
  cta?: { label: string; href: string };
}): Promise<boolean> {
  if (!apiKey || !process.env.SENDGRID_FROM_EMAIL) {
    console.warn(`[mail] SendGrid non configuré, e-mail non envoyé à ${opts.to}`);
    return false;
  }
  try {
    await sgMail.send({
      to: opts.to,
      from: {
        email: process.env.SENDGRID_FROM_EMAIL,
        name: process.env.SENDGRID_FROM_NAME || "Secret Santa",
      },
      subject: opts.subject,
      html: layout(opts.title, opts.body, opts.cta),
      text: `${opts.title}\n\n${opts.body.replace(/<[^>]+>/g, "")}${opts.cta ? `\n\n${opts.cta.label} : ${opts.cta.href}` : ""}`,
    });
    return true;
  } catch (e) {
    console.error("[mail] échec d'envoi", e);
    return false;
  }
}
