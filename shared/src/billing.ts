import type { SubscriptionInvoiceSummaryDTO } from "./gst.js";
// ---------------------------------------------------------------------------
// Subscription plans (Phase 7b). Prices are in paise and INCLUDE 18% GST.
// Change prices or limits here; Razorpay plans are created to match automatically.

export const PAID_PLANS = ["starter", "growth", "business"] as const;
export type PaidPlan = (typeof PAID_PLANS)[number];
/** What an organisation is entitled to right now. "free" = complimentary (e.g. the product owner's own business). */
export type PlanId = "trial" | "free" | PaidPlan;
export type BillingCycle = "monthly" | "yearly";

export interface PlanInfo {
  id: PaidPlan;
  name: string;
  monthlyPaise: number;
  yearlyPaise: number;
  /** null = unlimited */
  maxBranches: number | null;
  /** Team members who can sign in (or have a pending invite). null = unlimited. */
  maxUsers: number | null;
  blurb: string;
}

export const PLANS: Record<PaidPlan, PlanInfo> = {
  starter: { id: "starter", name: "Starter", monthlyPaise: 99_900, yearlyPaise: 999_000, maxBranches: 1, maxUsers: 3, blurb: "For a single shop getting started" },
  growth: { id: "growth", name: "Growth", monthlyPaise: 249_900, yearlyPaise: 2_499_000, maxBranches: 3, maxUsers: 10, blurb: "For growing teams with a few branches" },
  business: { id: "business", name: "Business", monthlyPaise: 499_900, yearlyPaise: 4_999_000, maxBranches: null, maxUsers: null, blurb: "Unlimited branches and team" },
};

export const TRIAL_DAYS = 14;
/** Full use continues this many days after a trial or paid period ends, with a warning banner. */
export const GRACE_DAYS = 7;
export const GST_NOTE = "Prices include 18% GST";

export const PLAN_LABEL: Record<PlanId, string> = { trial: "Free trial", free: "Complimentary", starter: "Starter", growth: "Growth", business: "Business" };

/** Limits that apply to a plan. A trial gets everything so people can try it all. */
export function planLimits(plan: PlanId): { maxBranches: number | null; maxUsers: number | null } {
  if (plan === "trial" || plan === "free") return { maxBranches: null, maxUsers: null };
  return { maxBranches: PLANS[plan].maxBranches, maxUsers: PLANS[plan].maxUsers };
}

export function priceOf(plan: PaidPlan, cycle: BillingCycle): number {
  return cycle === "yearly" ? PLANS[plan].yearlyPaise : PLANS[plan].monthlyPaise;
}

/**
 * - trialing / active: full use
 * - grace: the trial or paid period ended less than GRACE_DAYS ago; full use, with a warning
 * - read_only: view and print only until a plan is paid for
 * - free: complimentary, never expires
 */
export type AccessStatus = "trialing" | "active" | "grace" | "read_only" | "free";

export interface AccessState {
  status: AccessStatus;
  plan: PlanId;
  canWrite: boolean;
  /** When the current trial / paid period ends (ISO), if it does. */
  periodEndsAt: string | null;
  /** When read-only starts (ISO), if it does. */
  readOnlyAt: string | null;
  /** Whole days until read-only starts (0 = today). null when it never does. */
  daysUntilReadOnly: number | null;
  /** Whole days until the trial / paid period ends. */
  daysLeftInPeriod: number | null;
}

export function computeAccess(o: { plan: string; trialEndsAt: Date | string | null; paidUntil: Date | string | null }, now = new Date()): AccessState {
  const plan = (["trial", "free", ...PAID_PLANS] as string[]).includes(o.plan) ? (o.plan as PlanId) : "trial";
  if (plan === "free") return { status: "free", plan, canWrite: true, periodEndsAt: null, readOnlyAt: null, daysUntilReadOnly: null, daysLeftInPeriod: null };
  const endRaw = plan === "trial" ? o.trialEndsAt : o.paidUntil;
  if (!endRaw) return { status: plan === "trial" ? "trialing" : "active", plan, canWrite: true, periodEndsAt: null, readOnlyAt: null, daysUntilReadOnly: null, daysLeftInPeriod: null };
  const end = new Date(endRaw);
  const readOnlyAt = new Date(end.getTime() + GRACE_DAYS * 864e5);
  const days = (d: Date) => Math.max(0, Math.ceil((d.getTime() - now.getTime()) / 864e5));
  const base = { plan, periodEndsAt: end.toISOString(), readOnlyAt: readOnlyAt.toISOString(), daysUntilReadOnly: days(readOnlyAt), daysLeftInPeriod: days(end) };
  if (now < end) return { ...base, status: plan === "trial" ? "trialing" : "active", canWrite: true };
  if (now < readOnlyAt) return { ...base, status: "grace", canWrite: true };
  return { ...base, status: "read_only", canWrite: false };
}

export interface BillingInvoiceDTO {
  id: number;
  date: string;
  amountPaise: number;
  description: string;
  status: string;
  invoiceUrl: string | null;
}

export interface BillingDTO {
  access: AccessState;
  cycle: BillingCycle | null;
  subscriptionStatus: string | null;
  cancelAtPeriodEnd: boolean;
  /** A plan chosen to start at the next renewal (or when the trial ends). */
  nextPlan: PaidPlan | null;
  nextCycle: BillingCycle | null;
  usage: { branches: number; users: number };
  limits: { maxBranches: number | null; maxUsers: number | null };
  invoices: BillingInvoiceDTO[];
  /** GST invoices issued for this business's subscription payments, newest first. */
  taxInvoices: SubscriptionInvoiceSummaryDTO[];
  /** False until Razorpay keys are configured on the server. */
  paymentsEnabled: boolean;
}

export interface PlatformOrgDTO {
  id: number;
  name: string;
  slug: string;
  industry: string;
  plan: PlanId;
  status: AccessStatus;
  trialEndsAt: string | null;
  paidUntil: string | null;
  subscriptionStatus: string | null;
  users: number;
  rentouts: number;
  createdAt: string;
  ownerEmail: string | null;
  /** No owner can sign in yet (e.g. the business that existed before logins): it needs a setup link. */
  needsOwnerSetup: boolean;
}
