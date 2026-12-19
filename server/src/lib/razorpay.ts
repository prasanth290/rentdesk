import { createHmac, timingSafeEqual } from "node:crypto";
import { PLANS, priceOf, type BillingCycle, type PaidPlan } from "@aeoncare/shared";
import { prisma } from "./prisma.js";
import { HttpError } from "./httpError.js";

/**
 * Razorpay Subscriptions over its REST API.
 *
 * Settings (server/.env):
 *   RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET   Dashboard → Account & Settings → API keys (test keys start rzp_test_)
 *   RAZORPAY_WEBHOOK_SECRET                 Dashboard → Webhooks → the secret you type when adding the webhook
 */

const API = "https://api.razorpay.com/v1";

export function razorpayEnabled(): boolean {
  return !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function razorpayKeyId(): string {
  return process.env.RAZORPAY_KEY_ID ?? "";
}

async function rzp<T>(method: "GET" | "POST" | "PATCH", path: string, body?: unknown): Promise<T> {
  if (!razorpayEnabled()) throw new HttpError(503, "Online payments aren't set up yet. Please contact support.", "payments_disabled");
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as { error?: { description?: string } };
  if (!res.ok) {
    console.error(`[razorpay] ${method} ${path} failed (${res.status}): ${data.error?.description ?? "unknown error"}`);
    throw new HttpError(502, "The payment service didn't accept the request. Please try again in a minute.");
  }
  return data as T;
}

export interface RzpSubscription {
  id: string;
  plan_id: string;
  status: string; // created | authenticated | active | pending | halted | cancelled | completed | expired | paused
  current_start: number | null;
  current_end: number | null;
  charge_at: number | null;
  start_at: number | null;
  short_url?: string;
  notes: Record<string, string>;
}

/**
 * The Razorpay plan id for a plan + cycle at today's price. Created on first use and remembered,
 * keyed by price, so changing a price in shared/src/billing.ts makes a fresh Razorpay plan.
 */
export async function razorpayPlanId(plan: PaidPlan, cycle: BillingCycle): Promise<string> {
  const amount = priceOf(plan, cycle);
  const mode = razorpayKeyId().startsWith("rzp_live_") ? "live" : "test";
  const key = `razorpay:${mode}:plan:${plan}:${cycle}:${amount}`;
  const saved = await prisma.platformSetting.findUnique({ where: { key } });
  if (saved) return saved.value;
  const created = await rzp<{ id: string }>("POST", "/plans", {
    period: cycle,
    interval: 1,
    item: { name: `${PLANS[plan].name} (${cycle})`, amount, currency: "INR", description: "Price includes 18% GST" },
    notes: { plan, cycle },
  });
  await prisma.platformSetting.upsert({ where: { key }, create: { key, value: created.id }, update: { value: created.id } });
  return created.id;
}

export function createSubscription(o: { planId: string; cycle: BillingCycle; startAt?: Date; notes: Record<string, string> }) {
  return rzp<RzpSubscription>("POST", "/subscriptions", {
    plan_id: o.planId,
    total_count: o.cycle === "yearly" ? 10 : 120, // Razorpay needs an end; ~10 years
    customer_notify: 1,
    ...(o.startAt && o.startAt.getTime() > Date.now() + 60_000 ? { start_at: Math.floor(o.startAt.getTime() / 1000) } : {}),
    notes: o.notes,
  });
}

export const fetchSubscription = (id: string) => rzp<RzpSubscription>("GET", `/subscriptions/${encodeURIComponent(id)}`);

export const cancelSubscription = (id: string, atCycleEnd: boolean) =>
  rzp<RzpSubscription>("POST", `/subscriptions/${encodeURIComponent(id)}/cancel`, { cancel_at_cycle_end: atCycleEnd ? 1 : 0 });

function safeEqualHex(a: string, b: string) {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Checkout success callback: signature = HMAC_SHA256(payment_id + "|" + subscription_id, key_secret). */
export function verifyCheckoutSignature(paymentId: string, subscriptionId: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  const expected = createHmac("sha256", secret).update(`${paymentId}|${subscriptionId}`).digest("hex");
  return safeEqualHex(expected, signature);
}

/** Webhook: X-Razorpay-Signature = HMAC_SHA256(raw body, webhook secret). */
export function verifyWebhookSignature(rawBody: Buffer, signature: string | undefined): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}
