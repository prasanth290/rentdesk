import express, { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { PAID_PLANS, PLAN_LABEL, PLANS, type BillingCycle, type PaidPlan } from "@aeoncare/shared";
import { prisma } from "../lib/prisma.js";
import { runAsSystem } from "../lib/tenant.js";
import { HttpError } from "../lib/httpError.js";
import {
  cancelSubscription,
  createSubscription,
  fetchSubscription,
  razorpayKeyId,
  razorpayPlanId,
  verifyCheckoutSignature,
  verifyWebhookSignature,
  type RzpSubscription,
} from "../lib/razorpay.js";
import { accessFor, billingSummary, forgetAccess } from "../services/billing.service.js";
import { sendBillingEmail } from "../lib/mailer.js";
import { findInvoice, issueInvoice, toInvoiceDTO } from "../services/invoice.service.js";

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

const LIVE = new Set(["authenticated", "active", "pending", "halted"]);
const ENDED = new Set(["cancelled", "completed", "expired"]);
const toDate = (unix: number | null | undefined) => (unix ? new Date(unix * 1000) : null);
const planName = (plan: string, cycle: string) => `${PLAN_LABEL[plan as PaidPlan] ?? plan} plan (${cycle})`;

/**
 * Bring an organisation in line with a Razorpay subscription. Used by the checkout callback and the
 * webhook, so it's safe to run more than once with the same data.
 */
export async function applySubscription(sub: RzpSubscription): Promise<number | null> {
  const orgId = Number(sub.notes?.organizationId);
  const plan = sub.notes?.plan as PaidPlan | undefined;
  const cycle = sub.notes?.cycle as BillingCycle | undefined;
  if (!orgId || !plan || !PAID_PLANS.includes(plan) || (cycle !== "monthly" && cycle !== "yearly")) return null;

  const found = await runAsSystem(async () => {
    const org = await prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) return false;
    const isCurrent = org.subscriptionId === sub.id;

    // A new subscription has been set up (mandate approved): it replaces the old one, which runs to the end of its paid period.
    if (!isCurrent && LIVE.has(sub.status)) {
      if (org.subscriptionId && org.subscriptionStatus && !ENDED.has(org.subscriptionStatus)) {
        const old = org.subscriptionId;
        const charged = org.subscriptionStatus === "active" || org.subscriptionStatus === "pending" || org.subscriptionStatus === "halted";
        await cancelSubscription(old, charged).catch((e) => console.error(`[billing] could not cancel old subscription ${old}:`, e.message));
      }
      await prisma.organization.update({ where: { id: orgId }, data: { subscriptionId: sub.id, cancelAtPeriodEnd: false } });
    } else if (!isCurrent) {
      return true; // events for an old or abandoned subscription change nothing
    }

    const data: Record<string, unknown> = { subscriptionStatus: sub.status };
    if (sub.status === "authenticated") {
      // Approved, first charge later (end of trial / current period).
      Object.assign(data, { nextPlan: plan, nextCycle: cycle });
    } else if (sub.status === "active") {
      Object.assign(data, { plan, billingCycle: cycle, nextPlan: null, nextCycle: null });
      const end = toDate(sub.current_end);
      if (end && (!org.paidUntil || end > org.paidUntil)) data.paidUntil = end;
    } else if (ENDED.has(sub.status)) {
      Object.assign(data, { nextPlan: null, nextCycle: null, cancelAtPeriodEnd: false });
    }
    await prisma.organization.update({ where: { id: orgId }, data });
    return true;
  });
  if (!found) return null;
  forgetAccess(orgId);
  return orgId;
}

async function owners(orgId: number) {
  return runAsSystem(() => prisma.user.findMany({ where: { organizationId: orgId, role: "owner", active: true, email: { not: null } }, select: { email: true, name: true } }));
}

async function recordEvent(orgId: number, e: { externalId?: string; type: string; amountPaise?: number; description: string; invoiceUrl?: string | null }) {
  return runAsSystem(() =>
    prisma.billingEvent
      .create({ data: { organizationId: orgId, externalId: e.externalId ?? null, type: e.type, amountPaise: e.amountPaise ?? 0, description: e.description, invoiceUrl: e.invoiceUrl ?? null } })
      .then(() => true)
      .catch((err: { code?: string }) => {
        if (err.code === "P2002") return false; // already recorded (webhook retried)
        throw err;
      }),
  );
}

// ---------------------------------------------------------------------------
// Signed-in routes: /api/billing (owner only for changes; see RULES in middleware/auth.ts)

export const billingRouter = Router();

billingRouter.get("/", wrap(async (req, res) => res.json(await billingSummary(req.auth!.organizationId))));

/** One GST invoice of this business, for the printable invoice page. */
billingRouter.get(
  "/invoices/:id",
  wrap(async (req, res) => {
    const inv = await findInvoice(Number(req.params.id) || 0, req.auth!.organizationId);
    if (!inv) throw new HttpError(404, "Invoice not found");
    res.json(toInvoiceDTO(inv));
  }),
);

billingRouter.post(
  "/subscribe",
  wrap(async (req, res) => {
    const { plan, cycle } = z.object({ plan: z.enum(PAID_PLANS), cycle: z.enum(["monthly", "yearly"]) }).parse(req.body);
    const orgId = req.auth!.organizationId;
    const org = await runAsSystem(() => prisma.organization.findUniqueOrThrow({ where: { id: orgId } }));
    if (org.plan === "free") throw new HttpError(409, "This business has complimentary access; there's nothing to pay.");
    const access = await accessFor(orgId);
    const live = org.subscriptionStatus && LIVE.has(org.subscriptionStatus);
    if (live && !org.cancelAtPeriodEnd && ((org.plan === plan && org.billingCycle === cycle && org.subscriptionStatus === "active") || (org.nextPlan === plan && org.nextCycle === cycle))) {
      throw new HttpError(409, `You're already on the ${PLANS[plan].name} plan (${cycle}).`);
    }
    // Start when the current trial or paid period ends, so nothing already paid for is lost.
    const startAt = access.status === "trialing" || access.status === "active" ? new Date(access.periodEndsAt ?? Date.now()) : undefined;
    const sub = await createSubscription({
      planId: await razorpayPlanId(plan, cycle),
      cycle,
      startAt,
      notes: { organizationId: String(orgId), plan, cycle, business: org.name.slice(0, 200) },
    });
    res.status(201).json({
      keyId: razorpayKeyId(),
      subscriptionId: sub.id,
      startsAt: startAt?.toISOString() ?? null,
      businessName: org.name,
      email: req.auth!.email,
      name: req.auth!.name,
      description: `${planName(plan, cycle)}`,
    });
  }),
);

/** Called by the app right after Razorpay Checkout succeeds. */
billingRouter.post(
  "/verify",
  wrap(async (req, res) => {
    const input = z
      .object({ razorpay_payment_id: z.string().min(5).max(64), razorpay_subscription_id: z.string().min(5).max(64), razorpay_signature: z.string().min(10).max(256) })
      .parse(req.body);
    if (!verifyCheckoutSignature(input.razorpay_payment_id, input.razorpay_subscription_id, input.razorpay_signature)) {
      throw new HttpError(400, "We couldn't confirm that payment. If money was taken, it will be refunded automatically or contact support.");
    }
    const sub = await fetchSubscription(input.razorpay_subscription_id);
    if (Number(sub.notes?.organizationId) !== req.auth!.organizationId) throw new HttpError(404, "Subscription not found");
    await applySubscription(sub);
    await recordEvent(req.auth!.organizationId, {
      externalId: `checkout:${input.razorpay_payment_id}`,
      type: "plan_scheduled",
      description: `${planName(sub.notes.plan, sub.notes.cycle)} set up`,
    });
    res.json(await billingSummary(req.auth!.organizationId));
  }),
);

billingRouter.post(
  "/cancel",
  wrap(async (req, res) => {
    const orgId = req.auth!.organizationId;
    const org = await runAsSystem(() => prisma.organization.findUniqueOrThrow({ where: { id: orgId } }));
    if (!org.subscriptionId || !org.subscriptionStatus || ENDED.has(org.subscriptionStatus)) throw new HttpError(409, "There's no active subscription to cancel.");
    const charged = org.subscriptionStatus !== "authenticated" && org.subscriptionStatus !== "created";
    const sub = await cancelSubscription(org.subscriptionId, charged);
    await runAsSystem(() =>
      prisma.organization.update({
        where: { id: orgId },
        data: charged ? { cancelAtPeriodEnd: true } : { subscriptionStatus: sub.status, nextPlan: null, nextCycle: null, cancelAtPeriodEnd: false },
      }),
    );
    forgetAccess(orgId);
    await recordEvent(orgId, { type: "cancelled", description: charged ? "Subscription cancelled; access continues to the end of the paid period" : "Scheduled plan cancelled" });
    res.json(await billingSummary(orgId));
  }),
);

// ---------------------------------------------------------------------------
// Razorpay webhook (public; mounted before JSON parsing so the raw body can be verified)

interface RzpWebhook {
  event: string;
  payload: {
    subscription?: { entity: RzpSubscription };
    payment?: { entity: { id: string; amount: number; invoice_id?: string | null; error_description?: string | null } };
  };
}

export const billingWebhook = Router();
billingWebhook.post(
  "/",
  express.raw({ type: "application/json", limit: "1mb" }),
  wrap(async (req, res) => {
    const raw = req.body as Buffer;
    if (!Buffer.isBuffer(raw) || !verifyWebhookSignature(raw, req.header("x-razorpay-signature"))) {
      return res.status(400).json({ error: "Invalid signature" });
    }
    const body = JSON.parse(raw.toString("utf8")) as RzpWebhook;
    const sub = body.payload.subscription?.entity;
    if (!sub) return res.json({ ok: true, ignored: body.event });
    const eventId = req.header("x-razorpay-event-id") ?? `${body.event}:${sub.id}:${body.payload.payment?.entity.id ?? sub.current_end ?? ""}`;

    const orgId = await applySubscription(sub);
    if (!orgId) return res.json({ ok: true, ignored: "unknown subscription" });
    const name = planName(sub.notes.plan, sub.notes.cycle);
    const payment = body.payload.payment?.entity;

    if (body.event === "subscription.charged" && payment) {
      // Invoice first (idempotent per payment): if it fails, Razorpay retries the webhook.
      const invoice = await issueInvoice({
        organizationId: orgId,
        paymentId: payment.id,
        totalPaise: payment.amount,
        plan: sub.notes.plan,
        cycle: sub.notes.cycle,
        periodStart: toDate(sub.current_start),
        periodEnd: toDate(sub.current_end),
      });
      const fresh = await recordEvent(orgId, { externalId: eventId, type: "charged", amountPaise: payment.amount, description: name, invoiceUrl: `/settings/billing/invoices/${invoice.id}` });
      if (fresh) {
        for (const o of await owners(orgId)) {
          void sendBillingEmail(o.email!, { kind: "receipt", name: o.name, plan: name, amountPaise: payment.amount, until: toDate(sub.current_end), invoiceNumber: invoice.number, invoiceId: invoice.id });
        }
      }
    } else if (body.event === "subscription.pending" || body.event === "subscription.halted") {
      const fresh = await recordEvent(orgId, {
        externalId: eventId,
        type: "payment_failed",
        amountPaise: payment?.amount ?? 0,
        description: `${name}: payment failed${payment?.error_description ? ` (${payment.error_description})` : ""}`,
      });
      if (fresh) for (const o of await owners(orgId)) void sendBillingEmail(o.email!, { kind: "payment_failed", name: o.name, plan: name });
    } else if (body.event === "subscription.cancelled" || body.event === "subscription.completed") {
      await recordEvent(orgId, { externalId: eventId, type: "ended", description: `${name} ${body.event === "subscription.cancelled" ? "cancelled" : "completed"}` });
    }
    res.json({ ok: true });
  }),
);
