import { appUrl } from "./appUrl.js";
import nodemailer, { type Transporter } from "nodemailer";
import { PRODUCT } from "@aeoncare/shared";

/**
 * Outgoing email through SMTP (Gmail by default).
 *
 * Settings (server/.env):
 *   SMTP_USER  the Gmail address that sends (e.g. hello.rentdesk@gmail.com)
 *   SMTP_PASS  a Gmail *app password* (Google Account → Security → 2-Step Verification → App passwords)
 *   SMTP_HOST / SMTP_PORT  optional, default smtp.gmail.com:465
 *   MAIL_FROM  optional display sender, default "<product name> <SMTP_USER>"
 *
 * Without SMTP_USER/SMTP_PASS nothing is sent: the message is written to the server log instead,
 * so local development keeps working.
 */

let transporter: Transporter | null | undefined;

function getTransport(): Transporter | null {
  if (transporter !== undefined) return transporter;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) return (transporter = null);
  const port = Number(process.env.SMTP_PORT ?? 465);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  return transporter;
}

export function emailConfigured(): boolean {
  return getTransport() !== null;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** A plain, mobile-friendly email with one button. */
function layout(o: { heading: string; lines: string[]; button: { label: string; url: string }; footer: string }) {
  const text = [o.heading, "", ...o.lines, "", `${o.button.label}: ${o.button.url}`, "", o.footer].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#EEF2F7;font-family:Segoe UI,Roboto,Arial,sans-serif;color:#1F2A37">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#13305A;color:#fff;padding:16px 24px;font-weight:700;font-size:16px">${esc(PRODUCT.name)}</td></tr>
<tr><td style="padding:24px">
<h1 style="margin:0 0 12px;font-size:20px">${esc(o.heading)}</h1>
${o.lines.map((l) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.5">${esc(l)}</p>`).join("")}
<p style="margin:20px 0"><a href="${esc(o.button.url)}" style="background:#1E4882;color:#fff;text-decoration:none;padding:11px 20px;border-radius:8px;font-weight:600;font-size:14px;display:inline-block">${esc(o.button.label)}</a></p>
<p style="margin:0;font-size:12px;color:#6B7280;line-height:1.5">If the button doesn't work, copy this link into your browser:<br><span style="word-break:break-all">${esc(o.button.url)}</span></p>
</td></tr>
<tr><td style="padding:14px 24px;border-top:1px solid #E3E8EF;font-size:12px;color:#6B7280">${esc(o.footer)}</td></tr>
</table></td></tr></table></body></html>`;
  return { text, html };
}

async function send(to: string, subject: string, body: { text: string; html: string }, logLabel: string, link: string): Promise<boolean> {
  const t = getTransport();
  if (!t) {
    console.log(`[mail] (email not configured) ${logLabel} for ${to}: ${link}`);
    return false;
  }
  try {
    const from = process.env.MAIL_FROM ?? `"${PRODUCT.name}" <${process.env.SMTP_USER}>`;
    await t.sendMail({ from, to, subject, text: body.text, html: body.html });
    console.log(`[mail] ${logLabel} sent to ${to}`);
    return true;
  } catch (err) {
    // Never break the request because email failed; the link is still shown in the app where possible.
    console.error(`[mail] could not send ${logLabel} to ${to}: ${(err as Error).message}`);
    return false;
  }
}

export function sendInviteEmail(to: string, o: { name: string; businessName: string; invitedBy: string; role: string; link: string }) {
  return send(
    to,
    `${o.invitedBy} invited you to ${o.businessName} on ${PRODUCT.name}`,
    layout({
      heading: `Join ${o.businessName}`,
      lines: [`Hi ${o.name},`, `${o.invitedBy} has added you to ${o.businessName} on ${PRODUCT.name} as ${o.role}.`, "Set your password to get started. This link works for 7 days."],
      button: { label: "Accept invite", url: o.link },
      footer: "If you weren't expecting this, you can ignore this email.",
    }),
    "Invite",
    o.link,
  );
}

export function sendPasswordResetEmail(to: string, o: { name: string; link: string }) {
  return send(
    to,
    `Reset your ${PRODUCT.name} password`,
    layout({
      heading: "Reset your password",
      lines: [`Hi ${o.name},`, "Someone (hopefully you) asked to reset your password. This link works for 24 hours and can be used once."],
      button: { label: "Choose a new password", url: o.link },
      footer: "If you didn't ask for this, ignore this email; your password stays the same.",
    }),
    "Password reset",
    o.link,
  );
}

export function sendWelcomeEmail(to: string, o: { name: string; businessName: string; trialDays: number; link: string }) {
  return send(
    to,
    `Welcome to ${PRODUCT.name}`,
    layout({
      heading: `Welcome, ${o.name}`,
      lines: [`${o.businessName} is set up on ${PRODUCT.name}. Your free trial runs for ${o.trialDays} days.`, "Next steps: add your assets, invite your team and create your first rentout."],
      button: { label: `Open ${PRODUCT.name}`, url: o.link },
      footer: "Reply to this email if you need help getting started.",
    }),
    "Welcome",
    o.link,
  );
}

type BillingMail =
  | { kind: "receipt"; name: string; plan: string; amountPaise: number; until: Date | null; invoiceNumber?: string; invoiceId?: number }
  | { kind: "payment_failed"; name: string; plan: string }
  | { kind: "trial_ending"; name: string; businessName: string; days: number }
  | { kind: "grace_started"; name: string; businessName: string; readOnlyOn: Date }
  | { kind: "read_only"; name: string; businessName: string };

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const longDate = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** Subscription emails. The button always opens Settings → Billing. */
export function sendBillingEmail(to: string, m: BillingMail) {
  const link = `${appUrl()}/settings/billing`;
  const button = { label: "Open billing", url: link };
  const footer = `You're receiving this because you own a ${PRODUCT.name} account.`;
  switch (m.kind) {
    case "receipt":
      return send(to, `Payment received: ${m.plan}`, layout({
        heading: "Thanks, payment received",
        lines: [
          `Hi ${m.name},`,
          `We received ${rupees(m.amountPaise)} (including GST) for the ${m.plan}.`,
          m.until ? `Your plan is paid until ${longDate(m.until)}.` : "",
          m.invoiceNumber ? `Your invoice ${m.invoiceNumber} is ready to view, print or save as PDF.` : "",
        ].filter(Boolean),
        button: m.invoiceId ? { label: "View invoice", url: `${appUrl()}/settings/billing/invoices/${m.invoiceId}` } : { label: "View invoices", url: link },
        footer,
      }), "Billing receipt", link);
    case "payment_failed":
      return send(to, "Your subscription payment didn't go through", layout({
        heading: "Payment failed",
        lines: [`Hi ${m.name},`, `We couldn't collect the payment for the ${m.plan}. Razorpay will retry automatically.`, "To avoid interruption, check your UPI AutoPay or card, or choose another payment method on the billing page."],
        button,
        footer,
      }), "Payment failed", link);
    case "trial_ending":
      return send(to, m.days === 0 ? `Your ${PRODUCT.name} trial ends today` : `Your ${PRODUCT.name} trial ends in ${m.days} days`, layout({
        heading: m.days === 0 ? "Your free trial ends today" : `${m.days} days left in your trial`,
        lines: [`Hi ${m.name},`, `Choose a plan to keep using ${PRODUCT.name} for ${m.businessName} without interruption. Plans start at ₹999/month including GST.`],
        button: { label: "Choose a plan", url: link },
        footer,
      }), "Trial reminder", link);
    case "grace_started":
      return send(to, `Action needed: ${m.businessName} becomes read-only on ${longDate(m.readOnlyOn)}`, layout({
        heading: "Your plan has ended",
        lines: [`Hi ${m.name},`, `You can keep using everything until ${longDate(m.readOnlyOn)}. After that ${m.businessName} becomes read-only (you can still view and print) until a plan is chosen. Nothing is deleted.`],
        button: { label: "Choose a plan", url: link },
        footer,
      }), "Grace period notice", link);
    case "read_only":
      return send(to, `${m.businessName} is now read-only`, layout({
        heading: "Your account is read-only",
        lines: [`Hi ${m.name},`, "Your data is safe and you can still view and print everything. Choose a plan to start adding and editing again."],
        button: { label: "Choose a plan", url: link },
        footer,
      }), "Read-only notice", link);
  }
}

/** One-line header values: no line breaks (they would let text slip into other headers). */
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

/**
 * An email a business sends to its customer (or to itself). Sent from RentDesk's address with the
 * business's name; replies go to the business. Text is plain; line breaks are kept.
 * Returns whether it went and, if not, why.
 */
export async function sendBusinessEmail(m: { to: string; subject: string; body: string; businessName: string; replyTo?: string | null }): Promise<{ ok: boolean; detail: string | null }> {
  const t = getTransport();
  const subject = oneLine(m.subject).slice(0, 200);
  const name = oneLine(m.businessName).replace(/["<>]/g, "").slice(0, 80) || PRODUCT.name;
  if (!t) {
    console.log(`[mail] (email not configured) "${subject}" for ${m.to}`);
    return { ok: false, detail: "Email sending isn't set up on the server yet" };
  }
  const footer = `Sent by ${name} using ${PRODUCT.name}.`;
  const paragraphs = m.body.split(/\n{2,}/).map((p) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.55">${esc(p).replace(/\n/g, "<br>")}</p>`);
  const html = `<!doctype html><html><body style="margin:0;background:#EEF2F7;font-family:Segoe UI,Roboto,Arial,sans-serif;color:#1F2A37">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#13305A;color:#fff;padding:16px 24px;font-weight:700;font-size:16px">${esc(name)}</td></tr>
<tr><td style="padding:24px">${paragraphs.join("")}</td></tr>
<tr><td style="padding:14px 24px;border-top:1px solid #E3E8EF;font-size:12px;color:#6B7280">${esc(footer)}</td></tr>
</table></td></tr></table></body></html>`;
  try {
    const fromAddress = process.env.SMTP_USER;
    await t.sendMail({
      from: `"${name}" <${fromAddress}>`,
      to: m.to,
      ...(m.replyTo ? { replyTo: m.replyTo } : {}),
      subject,
      text: `${m.body}\n\n--\n${footer}`,
      html,
    });
    return { ok: true, detail: null };
  } catch (err) {
    console.error(`[mail] could not send "${subject}" to ${m.to}: ${(err as Error).message}`);
    return { ok: false, detail: "The email server refused the message" };
  }
}
