import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { EMAIL_EVENTS, type EmailEvent } from "@aeoncare/shared";
import { prisma } from "../lib/prisma.js";
import { currentTenant } from "../lib/tenant.js";
import { HttpError } from "../lib/httpError.js";
import {
  alertSettingsResponse,
  isEmail,
  listEmailLog,
  listTemplates,
  resetTemplate,
  saveAlertSettings,
  saveTemplate,
  sendTestEmail,
} from "../services/alerts.service.js";

/**
 * /api/settings/alerts            Notify & remind
 * /api/settings/email-templates   customer email wording
 * /api/settings/email-log         what was sent
 * Reads: any office user. Writes: settings.manage (see RULES).
 */
export const alertsRouter = Router();

const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => fn(req, res).catch(next);

const optEmail = z
  .string()
  .trim()
  .max(200)
  .nullable()
  .transform((v) => v || null)
  .refine((v) => v === null || isEmail(v), "Enter a valid email address");

const settingsSchema = z.object({
  inApp: z.object({ rentStarting: z.boolean(), returnDue: z.boolean(), overdue: z.boolean(), paymentDue: z.boolean() }),
  email: z.object({
    booking_confirmed: z.boolean(),
    delivered: z.boolean(),
    returned: z.boolean(),
    payment_received: z.boolean(),
    return_reminder: z.boolean(),
    overdue_reminder: z.boolean(),
    payment_reminder: z.boolean(),
  }),
  returnReminderDays: z.number().int().min(0).max(14),
  overdueEveryDays: z.number().int().min(1).max(30),
  paymentEveryDays: z.number().int().min(1).max(30),
  dailySummary: z.boolean(),
  senderName: z
    .string()
    .trim()
    .max(80)
    .nullable()
    .transform((v) => v?.replace(/["<>\r\n]/g, "") || null),
  replyTo: optEmail,
});

const eventParam = (req: Request): EmailEvent => {
  const e = req.params.event as EmailEvent;
  if (!EMAIL_EVENTS.includes(e)) throw new HttpError(404, "Unknown email");
  return e;
};

const templateSchema = z.object({
  subject: z.string().trim().min(1, "Add a subject").max(200),
  body: z.string().trim().min(1, "Add the message").max(5000),
});

alertsRouter.get("/alerts", wrap(async (_req, res) => res.json(await alertSettingsResponse())));

alertsRouter.put(
  "/alerts",
  wrap(async (req, res) => {
    await saveAlertSettings(settingsSchema.parse(req.body));
    res.json(await alertSettingsResponse());
  }),
);

alertsRouter.get("/email-templates", wrap(async (_req, res) => res.json(await listTemplates())));

/** WhatsApp wording (click-to-send): same messages and placeholders, no subject. */
const waSchema = z.object({ body: z.string().trim().min(1, "Add the message").max(3000) });
alertsRouter.get("/whatsapp-templates", wrap(async (_req, res) => res.json(await listTemplates("whatsapp"))));
alertsRouter.put(
  "/whatsapp-templates/:event",
  wrap(async (req, res) => res.json(await saveTemplate(eventParam(req), "", waSchema.parse(req.body).body, "whatsapp"))),
);
alertsRouter.delete("/whatsapp-templates/:event", wrap(async (req, res) => res.json(await resetTemplate(eventParam(req), "whatsapp"))));

alertsRouter.put(
  "/email-templates/:event",
  wrap(async (req, res) => {
    const { subject, body } = templateSchema.parse(req.body);
    res.json(await saveTemplate(eventParam(req), subject, body));
  }),
);

alertsRouter.delete("/email-templates/:event", wrap(async (req, res) => res.json(await resetTemplate(eventParam(req)))));

/** Send the (unsaved) wording with sample values to the signed-in person. */
alertsRouter.post(
  "/email-templates/:event/test",
  wrap(async (req, res) => {
    const event = eventParam(req);
    const { subject, body } = templateSchema.parse(req.body);
    const me = await prisma.user.findUnique({ where: { id: currentTenant().userId ?? -1 }, select: { email: true } });
    if (!isEmail(me?.email)) throw new HttpError(400, "Your login has no email address to send the test to");
    res.json(await sendTestEmail(event, me.email, subject, body));
  }),
);

alertsRouter.get("/email-log", wrap(async (_req, res) => res.json(await listEmailLog())));
