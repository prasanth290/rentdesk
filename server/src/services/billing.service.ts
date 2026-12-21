import { computeAccess, planLimits, PLAN_LABEL, type AccessState, type BillingCycle, type BillingDTO, type PaidPlan, type PlanId } from "@aeoncare/shared";
import { prisma } from "../lib/prisma.js";
import { runAsSystem } from "../lib/tenant.js";
import { HttpError } from "../lib/httpError.js";
import { razorpayEnabled } from "../lib/razorpay.js";
import { sendBillingEmail } from "../lib/mailer.js";
import { listInvoices, toInvoiceSummary } from "./invoice.service.js";

// ---------------------------------------------------------------------------
// Access (trial / paid / grace / read-only), cached briefly so every request
// doesn't need an extra database round trip.

const CACHE_MS = 30_000;
const cache = new Map<number, { at: number; access: AccessState }>();

export function forgetAccess(organizationId: number) {
  cache.delete(organizationId);
}

export async function accessFor(organizationId: number): Promise<AccessState> {
  const hit = cache.get(organizationId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.access;
  const org = await runAsSystem(() =>
    prisma.organization.findUnique({ where: { id: organizationId }, select: { plan: true, trialEndsAt: true, paidUntil: true } }),
  );
  const access = computeAccess(org ?? { plan: "trial", trialEndsAt: null, paidUntil: null });
  cache.set(organizationId, { at: Date.now(), access });
  return access;
}

// ---------------------------------------------------------------------------
// Plan limits

/** Members who use a seat: active, with a login or a pending invite (an email). */
export async function seatCount(organizationId: number, excludeUserId?: number) {
  return runAsSystem(() =>
    prisma.user.count({ where: { organizationId, active: true, email: { not: null }, ...(excludeUserId ? { id: { not: excludeUserId } } : {}) } }),
  );
}

export async function branchCount(organizationId: number) {
  return runAsSystem(() => prisma.branch.count({ where: { organizationId } }));
}

/** Throws a friendly 402 when adding one more branch / team login would go over the plan. */
export async function assertWithinLimit(organizationId: number, kind: "branch" | "user", opts: { excludeUserId?: number } = {}) {
  const access = await accessFor(organizationId);
  const limits = planLimits(access.plan);
  const max = kind === "branch" ? limits.maxBranches : limits.maxUsers;
  if (max === null) return;
  const used = kind === "branch" ? await branchCount(organizationId) : await seatCount(organizationId, opts.excludeUserId);
  if (used + 1 > max) {
    const what = kind === "branch" ? (max === 1 ? "1 branch" : `${max} branches`) : max === 1 ? "1 team login" : `${max} team logins`;
    throw new HttpError(402, `Your ${PLAN_LABEL[access.plan]} plan allows ${what}. Upgrade in Settings → Billing to add more.`, "plan_limit");
  }
}

// ---------------------------------------------------------------------------
// Billing summary for the Billing page

export async function billingSummary(organizationId: number): Promise<BillingDTO> {
  const [org, events, branches, users, taxInvoices] = await Promise.all([
    runAsSystem(() => prisma.organization.findUniqueOrThrow({ where: { id: organizationId } })),
    runAsSystem(() => prisma.billingEvent.findMany({ where: { organizationId }, orderBy: { createdAt: "desc" }, take: 24 })),
    branchCount(organizationId),
    seatCount(organizationId),
    listInvoices({ organizationId, take: 36 }),
  ]);
  forgetAccess(organizationId);
  const access = await accessFor(organizationId);
  return {
    access,
    cycle: (org.billingCycle as BillingCycle | null) ?? null,
    subscriptionStatus: org.subscriptionStatus,
    cancelAtPeriodEnd: org.cancelAtPeriodEnd,
    nextPlan: (org.nextPlan as PaidPlan | null) ?? null,
    nextCycle: (org.nextCycle as BillingCycle | null) ?? null,
    usage: { branches, users },
    limits: planLimits(access.plan),
    invoices: events
      .filter((e) => e.type === "charged" || e.type === "payment_failed" || e.type === "refunded")
      .map((e) => ({
        id: e.id,
        date: e.createdAt.toISOString(),
        amountPaise: e.amountPaise,
        description: e.description,
        status: e.type === "charged" ? "Paid" : e.type === "refunded" ? "Refunded" : "Failed",
        invoiceUrl: e.invoiceUrl,
      })),
    taxInvoices: taxInvoices.map(toInvoiceSummary),
    paymentsEnabled: razorpayEnabled(),
  };
}

export type { PlanId };

// ---------------------------------------------------------------------------
// Reminder emails (run from the scheduler). Each notice is sent once per trial / paid period.

export async function sendBillingNotices(now = new Date()) {
  const orgs = await runAsSystem(() => prisma.organization.findMany({ where: { plan: { not: "free" } } }));
  for (const org of orgs) {
    const access = computeAccess(org, now);
    if (!access.periodEndsAt) continue;
    const end = new Date(access.periodEndsAt);
    const stamp = access.periodEndsAt.slice(0, 10);
    const hoursLeft = (end.getTime() - now.getTime()) / 36e5;
    let notice: string | null = null;
    if (access.status === "trialing" && !org.nextPlan) {
      if (hoursLeft <= 24) notice = `trial-0@${stamp}`;
      else if (hoursLeft <= 72) notice = `trial-3@${stamp}`;
    } else if (access.status === "grace" && !org.nextPlan) notice = `grace@${stamp}`;
    else if (access.status === "read_only") notice = `readonly@${stamp}`;
    if (!notice) continue;
    const sent = org.billingNotices.split(",").filter(Boolean);
    if (sent.includes(notice)) continue;

    const ownersList = await runAsSystem(() =>
      prisma.user.findMany({ where: { organizationId: org.id, role: "owner", active: true, email: { not: null } }, select: { email: true, name: true } }),
    );
    for (const o of ownersList) {
      if (notice.startsWith("trial-")) void sendBillingEmail(o.email!, { kind: "trial_ending", name: o.name, businessName: org.name, days: notice.startsWith("trial-0") ? 0 : Math.max(1, Math.ceil(hoursLeft / 24)) });
      else if (notice.startsWith("grace")) void sendBillingEmail(o.email!, { kind: "grace_started", name: o.name, businessName: org.name, readOnlyOn: new Date(access.readOnlyAt!) });
      else void sendBillingEmail(o.email!, { kind: "read_only", name: o.name, businessName: org.name });
    }
    await runAsSystem(() => prisma.organization.update({ where: { id: org.id }, data: { billingNotices: [...sent.slice(-20), notice].join(",") } }));
    forgetAccess(org.id);
  }
}
