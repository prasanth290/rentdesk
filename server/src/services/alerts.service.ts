import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { currentTenant } from "../lib/tenant.js";
import { emailConfigured, sendBusinessEmail } from "../lib/mailer.js";
import { accessFor } from "./billing.service.js";
import {
  EMAIL_EVENT_INFO,
  SAMPLE_VALUES,
  fillTemplate,
  formatCentsINR,
  formatDDMMYYYY,
  readAlertSettings,
  todayISO,
  todayInKolkata,
  type AlertSettings,
  type EmailEvent,
  type EmailLogDTO,
  type EmailPlaceholder,
  type EmailTemplateDTO,
} from "@aeoncare/shared";

/** Orders with equipment still at the customer's place. */
export const OUT_STATUSES = ["Delivered", "Partially delivered", "Ongoing", "Overdue"];
/** Most emails one business can send in a day, so a mistake can't flood anyone. */
const DAILY_CAP = 300;
/** Most emails sent by hand for one order in a day. */
const MANUAL_PER_ORDER = 10;
const EMAIL_RE = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

export const isEmail = (s: string | null | undefined): s is string => !!s && s.length <= 200 && EMAIL_RE.test(s);

const dayOf = (d: Date) => d.toISOString().slice(0, 10);
const daysBetween = (a: Date, b: Date) => Math.round((Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate()) - Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate())) / 864e5);

async function org() {
  return prisma.organization.findUniqueOrThrow({ where: { id: currentTenant().organizationId } });
}

export async function getAlertSettings(): Promise<AlertSettings> {
  return readAlertSettings((await org()).alertSettings);
}

export async function saveAlertSettings(s: AlertSettings): Promise<AlertSettings> {
  await prisma.organization.update({ where: { id: currentTenant().organizationId }, data: { alertSettings: JSON.stringify(s) } });
  return getAlertSettings();
}

export async function alertSettingsResponse() {
  const o = await org();
  return { settings: readAlertSettings(o.alertSettings), emailReady: emailConfigured(), businessEmail: o.email, businessName: o.name };
}

// --- Templates -----------------------------------------------------------------------------

export async function listTemplates(): Promise<EmailTemplateDTO[]> {
  const rows = await prisma.emailTemplate.findMany();
  return (Object.keys(EMAIL_EVENT_INFO) as EmailEvent[]).map((event) => {
    const row = rows.find((r) => r.event === event);
    return { event, subject: row?.subject ?? EMAIL_EVENT_INFO[event].subject, body: row?.body ?? EMAIL_EVENT_INFO[event].body, customised: !!row };
  });
}

export async function getTemplate(event: EmailEvent): Promise<EmailTemplateDTO> {
  return (await listTemplates()).find((t) => t.event === event)!;
}

export async function saveTemplate(event: EmailEvent, subject: string, body: string): Promise<EmailTemplateDTO> {
  const organizationId = currentTenant().organizationId;
  await prisma.emailTemplate.upsert({
    where: { organizationId_event: { organizationId, event } },
    create: { event, subject, body },
    update: { subject, body },
  });
  return getTemplate(event);
}

export async function resetTemplate(event: EmailEvent): Promise<EmailTemplateDTO> {
  await prisma.emailTemplate.deleteMany({ where: { event } });
  return getTemplate(event);
}

// --- Values for one order -------------------------------------------------------------------

export async function orderValues(rentoutId: string, extra: Partial<Record<EmailPlaceholder, string>> = {}) {
  const r = await prisma.rentout.findUnique({
    where: { id: rentoutId },
    include: { customer: true, pricing: true, payments: true, lineItems: { include: { asset: true }, orderBy: { id: "asc" } } },
  });
  if (!r) throw new HttpError(404, "Order not found");
  const o = await org();
  let paid = 0;
  let deposit = 0;
  for (const p of r.payments) {
    if (p.paymentPurpose === "payment") paid += p.amountCents;
    if (p.paymentPurpose === "refund") paid -= p.amountCents;
    if (p.paymentPurpose === "deposit") deposit += p.amountCents;
    if (p.paymentPurpose === "deposit_refund") deposit -= p.amountCents;
  }
  const total = r.pricing?.grandTotalCents ?? 0;
  const values: Record<EmailPlaceholder, string> = {
    customer_name: r.customer.name,
    order_id: r.id,
    rent_from: formatDDMMYYYY(r.rentFrom),
    rent_to: formatDDMMYYYY(r.rentTo),
    items: r.lineItems.map((li) => `${li.asset.name} × ${li.qty}`).join("\n") || "—",
    grand_total: formatCentsINR(total),
    paid: formatCentsINR(paid),
    balance: formatCentsINR(Math.max(0, total - paid)),
    deposit: formatCentsINR(deposit),
    amount: "",
    days_overdue: String(Math.max(0, daysBetween(todayInKolkata(), r.rentTo))),
    business_name: o.name,
    business_phone: o.phone ?? "",
    business_email: o.email ?? "",
    ...extra,
  };
  return { rentout: r, values, balanceCents: total - paid };
}

// --- Sending --------------------------------------------------------------------------------

async function sentToday(): Promise<number> {
  return prisma.emailLog.count({ where: { status: "sent", createdAt: { gte: new Date(Date.now() - 864e5) } } });
}

async function deliver(o: { event: EmailLogDTO["event"]; to: string; subject: string; body: string; rentoutId?: string | null; key?: string | null }): Promise<EmailLogDTO> {
  const { organizationId } = currentTenant();
  if (o.key && (await prisma.emailLog.findUnique({ where: { organizationId_key: { organizationId, key: o.key } } }))) {
    throw new HttpError(409, "This email was already sent");
  }
  const settings = await getAlertSettings();
  const business = await org();
  let status: EmailLogDTO["status"] = "sent";
  let detail: string | null = null;
  if ((await sentToday()) >= DAILY_CAP) {
    status = "skipped";
    detail = `Daily limit of ${DAILY_CAP} emails reached`;
  } else {
    const r = await sendBusinessEmail({
      to: o.to,
      subject: o.subject,
      body: o.body,
      businessName: settings.senderName || business.name,
      replyTo: settings.replyTo || business.email,
    });
    if (!r.ok) {
      status = r.detail?.startsWith("Email sending isn't set up") ? "skipped" : "failed";
      detail = r.detail;
    }
  }
  try {
    const row = await prisma.emailLog.create({ data: { event: o.event, to: o.to, subject: o.subject.slice(0, 200), status, detail, rentoutId: o.rentoutId ?? null, key: o.key ?? null } });
    return toLogDTO(row);
  } catch {
    // Another run logged the same key at the same moment; the email itself has already gone once.
    throw new HttpError(409, "This email was already sent");
  }
}

function toLogDTO(r: { id: number; event: string; to: string; subject: string; status: string; detail: string | null; rentoutId: string | null; createdAt: Date }): EmailLogDTO {
  return { id: r.id, event: r.event as EmailLogDTO["event"], to: r.to, subject: r.subject, status: r.status as EmailLogDTO["status"], detail: r.detail, rentoutId: r.rentoutId, createdAt: r.createdAt.toISOString() };
}

/**
 * An automatic customer email for an order: only when switched on in Notify & remind, only once per key,
 * only when the customer has an email. Never throws — a failed email must not break the action that caused it.
 */
export async function autoEmail(event: Exclude<EmailEvent, "quotation" | "invoice">, rentoutId: string, key: string, extra: Partial<Record<EmailPlaceholder, string>> = {}): Promise<void> {
  try {
    const settings = await getAlertSettings();
    if (!settings.email[event]) return;
    const { rentout, values } = await orderValues(rentoutId, extra);
    if (rentout.type !== "rentout") return;
    const { organizationId } = currentTenant();
    if (await prisma.emailLog.findUnique({ where: { organizationId_key: { organizationId, key } } })) return;
    if (!isEmail(rentout.customer.email)) {
      await prisma.emailLog.create({ data: { event, to: "—", subject: EMAIL_EVENT_INFO[event].label, status: "skipped", detail: "The customer has no email address", rentoutId, key } }).catch(() => {});
      return;
    }
    const t = await getTemplate(event);
    await deliver({ event, to: rentout.customer.email, subject: fillTemplate(t.subject, values), body: fillTemplate(t.body, values), rentoutId, key });
  } catch (err) {
    if (!(err instanceof HttpError && err.status === 409)) console.error(`[alerts] ${event} email for ${rentoutId} failed:`, (err as Error).message);
  }
}

/** What the order's Email button would send, ready to edit. */
export async function previewOrderEmail(rentoutId: string, event: EmailEvent) {
  const { rentout, values } = await orderValues(rentoutId);
  const t = await getTemplate(event);
  return { to: rentout.customer.email ?? "", subject: fillTemplate(t.subject, values), body: fillTemplate(t.body, values) };
}

export async function sendOrderEmail(rentoutId: string, input: { event: EmailEvent; to: string; subject: string; body: string }): Promise<EmailLogDTO> {
  await orderValues(rentoutId); // 404 for orders of other businesses
  if (!isEmail(input.to)) throw new HttpError(400, "Enter one valid email address");
  const today = await prisma.emailLog.count({ where: { rentoutId, key: null, createdAt: { gte: new Date(Date.now() - 864e5) } } });
  if (today >= MANUAL_PER_ORDER) throw new HttpError(429, `At most ${MANUAL_PER_ORDER} emails a day for one order`);
  const log = await deliver({ event: input.event, to: input.to, subject: input.subject, body: input.body, rentoutId });
  if (log.status !== "sent") throw new HttpError(502, log.detail ?? "The email could not be sent");
  return log;
}

export async function sendTestEmail(event: EmailEvent, to: string, subject: string, body: string): Promise<EmailLogDTO> {
  const recent = await prisma.emailLog.count({ where: { event: "test", createdAt: { gte: new Date(Date.now() - 3600e3) } } });
  if (recent >= 10) throw new HttpError(429, "Too many test emails — try again in an hour");
  const log = await deliver({ event: "test", to, subject: `[Test] ${fillTemplate(subject, SAMPLE_VALUES)}`, body: fillTemplate(body, SAMPLE_VALUES) });
  if (log.status !== "sent") throw new HttpError(502, log.detail ?? "The email could not be sent");
  return log;
}

export async function listEmailLog(rentoutId?: string): Promise<EmailLogDTO[]> {
  const rows = await prisma.emailLog.findMany({ where: rentoutId ? { rentoutId } : {}, orderBy: { id: "desc" }, take: rentoutId ? 50 : 200 });
  return rows.map(toLogDTO);
}

// --- Every morning --------------------------------------------------------------------------

/** How many days since the last email of this kind for this order (Infinity if never). */
async function daysSinceLast(event: string, rentoutId: string): Promise<number> {
  const last = await prisma.emailLog.findFirst({ where: { event, rentoutId }, orderBy: { createdAt: "desc" } });
  return last ? daysBetween(todayInKolkata(), new Date(`${dayOf(new Date(last.createdAt.getTime() + 5.5 * 3600e3))}T00:00:00Z`)) : Infinity;
}

/** Return, overdue and payment reminders, plus the business's morning summary. Runs inside one business's context. */
export async function runEmailReminders(): Promise<void> {
  // A business in read-only mode (unpaid) gets no automatic emails until it renews.
  if (!(await accessFor(currentTenant().organizationId)).canWrite) return;
  const s = await getAlertSettings();
  const today = todayInKolkata();
  const todayKey = todayISO();

  if (s.email.return_reminder) {
    const target = new Date(today.getTime() + s.returnReminderDays * 864e5);
    const due = await prisma.rentout.findMany({ where: { type: "rentout", status: { in: OUT_STATUSES }, rentTo: { gte: target, lt: new Date(target.getTime() + 864e5) } }, select: { id: true, rentTo: true } });
    for (const r of due) await autoEmail("return_reminder", r.id, `return_reminder:${r.id}:${dayOf(r.rentTo)}`);
  }

  if (s.email.overdue_reminder) {
    const late = await prisma.rentout.findMany({ where: { type: "rentout", status: { in: OUT_STATUSES }, rentTo: { lt: today } }, select: { id: true } });
    for (const r of late) if ((await daysSinceLast("overdue_reminder", r.id)) >= Math.max(1, s.overdueEveryDays)) await autoEmail("overdue_reminder", r.id, `overdue_reminder:${r.id}:${todayKey}`);
  }

  if (s.email.payment_reminder) {
    const ended = await prisma.rentout.findMany({
      where: { type: "rentout", rentTo: { lt: today }, status: { notIn: ["Draft", "Cancelled", "Pending Cancel"] } },
      include: { pricing: true, payments: true },
    });
    for (const r of ended) {
      const paid = r.payments.reduce((n, p) => n + (p.paymentPurpose === "payment" ? p.amountCents : p.paymentPurpose === "refund" ? -p.amountCents : 0), 0);
      if ((r.pricing?.grandTotalCents ?? 0) - paid <= 0) continue;
      if ((await daysSinceLast("payment_reminder", r.id)) >= Math.max(1, s.paymentEveryDays)) await autoEmail("payment_reminder", r.id, `payment_reminder:${r.id}:${todayKey}`);
    }
  }

  // The summary goes after 7 am India time, once a day.
  const istHour = (new Date().getUTCHours() + 5.5) % 24;
  if (s.dailySummary && istHour >= 7) await sendDailySummary(s, todayKey).catch((e) => console.error("[alerts] summary failed:", (e as Error).message));
}

async function sendDailySummary(s: AlertSettings, todayKey: string) {
  const { organizationId } = currentTenant();
  const key = `summary:${todayKey}`;
  if (await prisma.emailLog.findUnique({ where: { organizationId_key: { organizationId, key } } })) return;
  const business = await org();
  const to = s.replyTo || business.email;
  if (!isEmail(to)) return;
  const today = todayInKolkata();
  const tomorrow = new Date(today.getTime() + 864e5);
  const include = { customer: { select: { name: true } } } as const;
  const [going, coming, late] = await Promise.all([
    prisma.rentout.findMany({ where: { type: "rentout", status: { in: ["Upcoming", "Partially delivered"] }, rentFrom: { lt: tomorrow } }, include, orderBy: { rentFrom: "asc" }, take: 30 }),
    prisma.rentout.findMany({ where: { type: "rentout", status: { in: OUT_STATUSES }, rentTo: { gte: today, lt: tomorrow } }, include, take: 30 }),
    prisma.rentout.findMany({ where: { type: "rentout", status: { in: OUT_STATUSES }, rentTo: { lt: today } }, include, orderBy: { rentTo: "asc" }, take: 30 }),
  ]);
  const line = (r: { id: string; customer: { name: string }; rentTo: Date }) => `• ${r.id} — ${r.customer.name} (due back ${formatDDMMYYYY(r.rentTo)})`;
  const section = (title: string, rows: string[]) => `${title} (${rows.length})\n${rows.length ? rows.join("\n") : "None"}`;
  const body = [
    `Good morning! Here is ${business.name}'s day, ${formatDDMMYYYY(today)}.`,
    section("To deliver", going.map((r) => `• ${r.id} — ${r.customer.name} (from ${formatDDMMYYYY(r.rentFrom)})`)),
    section("Due back today", coming.map(line)),
    section("Overdue", late.map(line)),
  ].join("\n\n");
  await deliver({ event: "summary", to, subject: `Today at ${business.name}: ${going.length} to deliver, ${coming.length} due back, ${late.length} overdue`, body, key });
}
