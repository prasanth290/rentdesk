import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GST_NOTE, PAID_PLANS, PLAN_LABEL, PLANS, PRODUCT, type BillingCycle, type BillingDTO, type PaidPlan } from "@aeoncare/shared";
import { api } from "../../lib/api.js";
import { ME_KEY, useAuth } from "../../state/authStore.js";

const BILLING_KEY = ["billing"];
const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

// ---------------------------------------------------------------------------
// Razorpay Checkout (loaded on demand from Razorpay's own site)

type CheckoutResult = { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string };
declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (ev: string, cb: (r: { error?: { description?: string } }) => void) => void };
  }
}
let checkoutScript: Promise<void> | null = null;
function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  checkoutScript ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      checkoutScript = null;
      reject(new Error("Couldn't load the payment window. Check your internet connection and try again."));
    };
    document.head.appendChild(s);
  });
  return checkoutScript;
}

function openCheckout(o: { keyId: string; subscriptionId: string; description: string; name: string; email: string }): Promise<CheckoutResult | null> {
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay!({
      key: o.keyId,
      subscription_id: o.subscriptionId,
      name: PRODUCT.name,
      description: o.description,
      prefill: { name: o.name, email: o.email },
      theme: { color: "#1E4882" },
      handler: (r: CheckoutResult) => resolve(r),
      modal: { ondismiss: () => resolve(null) },
    });
    rzp.on("payment.failed", (r) => reject(new Error(r.error?.description ?? "The payment failed. No money was taken.")));
    rzp.open();
  });
}

// ---------------------------------------------------------------------------

function StatusLine({ b }: { b: BillingDTO }) {
  const a = b.access;
  if (a.status === "free") return <p className="text-sm text-ink">Complimentary access. Nothing to pay.</p>;
  const lines: string[] = [];
  if (a.status === "trialing") lines.push(`Free trial with every feature until ${longDate(a.periodEndsAt!)} (${a.daysLeftInPeriod} day${a.daysLeftInPeriod === 1 ? "" : "s"} left).`);
  if (a.status === "active") lines.push(b.cancelAtPeriodEnd ? `Cancelled. Paid until ${longDate(a.periodEndsAt!)}, then it ends.` : `Renews on ${longDate(a.periodEndsAt!)}.`);
  if (a.status === "grace") lines.push(`Your ${a.plan === "trial" ? "trial" : "plan"} ended on ${longDate(a.periodEndsAt!)}. Everything keeps working until ${longDate(a.readOnlyAt!)}, then the account becomes read-only.`);
  if (a.status === "read_only") lines.push("Read-only: you can view and print everything. Choose a plan to make changes again. Nothing has been deleted.");
  if (b.nextPlan) lines.push(`${PLANS[b.nextPlan].name} (${b.nextCycle}) is set up and starts ${a.periodEndsAt && (a.status === "trialing" || a.status === "active") ? `on ${longDate(a.periodEndsAt)}` : "with the next payment"}.`);
  if (b.subscriptionStatus === "pending" || b.subscriptionStatus === "halted") lines.push("The last payment failed. Razorpay will retry; check your UPI AutoPay or card.");
  return (
    <div className="flex flex-col gap-1 text-sm text-ink">
      {lines.map((l) => (
        <p key={l}>{l}</p>
      ))}
    </div>
  );
}

function Meter({ label, used, max }: { label: string; used: number; max: number | null }) {
  const pct = max ? Math.min(100, Math.round((used / max) * 100)) : 0;
  return (
    <div className="min-w-[180px] flex-1">
      <div className="flex justify-between text-xs">
        <span className="font-medium text-ink">{label}</span>
        <span className="text-muted">{max === null ? `${used} · unlimited` : `${used} of ${max}`}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-background">
        <div className={`h-full rounded-full ${max !== null && used >= max ? "bg-amber" : "bg-primary"}`} style={{ width: max === null ? "8%" : `${pct}%` }} />
      </div>
    </div>
  );
}

export function BillingPage() {
  const { me } = useAuth();
  const qc = useQueryClient();
  const billing = useQuery({ queryKey: BILLING_KEY, queryFn: () => api.get<BillingDTO>("/billing") });
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyPlan, setBusyPlan] = useState<PaidPlan | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const refresh = async (data?: BillingDTO) => {
    if (data) qc.setQueryData(BILLING_KEY, data);
    await Promise.all([qc.invalidateQueries({ queryKey: BILLING_KEY }), qc.invalidateQueries({ queryKey: ME_KEY })]);
  };

  async function choose(plan: PaidPlan) {
    setMsg(null);
    setBusyPlan(plan);
    try {
      await loadCheckout();
      const s = await api.post<{ keyId: string; subscriptionId: string; description: string; name: string; email: string; startsAt: string | null }>("/billing/subscribe", { plan, cycle });
      const result = await openCheckout(s);
      if (!result) return setMsg({ ok: false, text: "Payment window closed. Nothing was charged." });
      const updated = await api.post<BillingDTO>("/billing/verify", result);
      await refresh(updated);
      setMsg({ ok: true, text: s.startsAt ? `Done. ${PLANS[plan].name} starts on ${longDate(s.startsAt)}; you won't be charged before then.` : `Done. You're on the ${PLANS[plan].name} plan.` });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Something went wrong" });
    } finally {
      setBusyPlan(null);
    }
  }

  const cancel = useMutation({
    mutationFn: () => api.post<BillingDTO>("/billing/cancel"),
    onSuccess: (d) => {
      setConfirmCancel(false);
      void refresh(d);
      setMsg({ ok: true, text: "Subscription cancelled. You keep access until the end of the paid period." });
    },
    onError: (e) => setMsg({ ok: false, text: (e as Error).message }),
  });

  const b = billing.data;
  const currentPaid = b && b.access.plan !== "trial" && b.access.plan !== "free" ? b.access.plan : null;
  const canCancel = b && b.subscriptionStatus && ["authenticated", "active", "pending", "halted"].includes(b.subscriptionStatus) && !b.cancelAtPeriodEnd;

  return (
    <div className="mx-3 mt-3 flex max-w-5xl flex-col gap-3 pb-8">
      <div className="rounded-xl border border-line bg-surface px-4 py-3">
        <p className="text-xs text-muted">
          <Link to="/settings" className="font-semibold text-primary hover:underline">
            Settings
          </Link>{" "}
          › Billing
        </p>
        <h1 className="mt-0.5 text-lg font-bold text-ink">Billing &amp; plan</h1>
      </div>

      {billing.isLoading ? <p className="p-6 text-sm text-muted">Loading…</p> : null}
      {billing.isError ? <p className="p-6 text-sm text-coral">{(billing.error as Error).message}</p> : null}

      {b ? (
        <>
          <section className="rounded-xl border border-line bg-surface p-5">
            <div className="flex flex-wrap items-start gap-3">
              <div className="mr-auto">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Current plan</p>
                <p className="mt-0.5 text-xl font-bold text-ink">
                  {PLAN_LABEL[b.access.plan]}
                  {currentPaid && b.cycle ? <span className="ml-2 text-sm font-medium capitalize text-muted">{b.cycle}</span> : null}
                </p>
              </div>
              {canCancel && !confirmCancel ? (
                <button type="button" onClick={() => setConfirmCancel(true)} className="text-sm font-medium text-coral hover:underline">
                  Cancel subscription
                </button>
              ) : null}
              {canCancel && confirmCancel ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#FBE9E7] px-3 py-2 text-sm text-[#A8382C]">
                  <span>Cancel? You keep access until the end of the period you've paid for.</span>
                  <button type="button" disabled={cancel.isPending} onClick={() => cancel.mutate()} className="rounded-md bg-coral px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50">
                    Yes, cancel
                  </button>
                  <button type="button" onClick={() => setConfirmCancel(false)} className="text-xs font-semibold hover:underline">
                    Keep it
                  </button>
                </div>
              ) : null}
            </div>
            <div className="mt-3">
              <StatusLine b={b} />
            </div>
            <div className="mt-4 flex flex-wrap gap-6">
              <Meter label="Team logins" used={b.usage.users} max={b.limits.maxUsers} />
              <Meter label="Branches" used={b.usage.branches} max={b.limits.maxBranches} />
            </div>
          </section>

          {msg ? (
            <p role="status" className={`rounded-lg px-4 py-2.5 text-sm ${msg.ok ? "bg-[#E9F7EF] text-[#1F7A45]" : "bg-[#FBE9E7] text-[#A8382C]"}`}>
              {msg.text}
            </p>
          ) : null}

          {b.access.status !== "free" ? (
            <section className="rounded-xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="mr-auto text-sm font-bold text-ink">Plans</h2>
                <div className="flex rounded-lg bg-background p-1 text-sm" role="radiogroup" aria-label="Billing cycle">
                  {(["monthly", "yearly"] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={cycle === c}
                      onClick={() => setCycle(c)}
                      className={`rounded-md px-3 py-1.5 font-medium ${cycle === c ? "bg-surface text-ink shadow-sm" : "text-muted"}`}
                    >
                      {c === "monthly" ? "Monthly" : "Yearly"}
                      {c === "yearly" ? <span className="ml-1 text-xs text-sage">2 months free</span> : null}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {PAID_PLANS.map((id) => {
                  const p = PLANS[id];
                  const price = cycle === "yearly" ? p.yearlyPaise : p.monthlyPaise;
                  const isCurrent = currentPaid === id && b.cycle === cycle && !b.cancelAtPeriodEnd && b.subscriptionStatus === "active";
                  const isNext = b.nextPlan === id && b.nextCycle === cycle;
                  return (
                    <article key={id} className={`flex flex-col rounded-xl border p-4 ${id === "growth" ? "border-primary ring-1 ring-primary/30" : "border-line"}`}>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-ink">{p.name}</h3>
                        {id === "growth" ? <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">Popular</span> : null}
                      </div>
                      <p className="mt-0.5 text-xs text-muted">{p.blurb}</p>
                      <p className="mt-3 text-2xl font-bold text-ink">
                        {rupees(price)}
                        <span className="text-sm font-medium text-muted">/{cycle === "yearly" ? "year" : "month"}</span>
                      </p>
                      {cycle === "yearly" ? <p className="text-xs text-muted">{rupees(Math.round(price / 12))}/month, billed yearly</p> : null}
                      <ul className="mt-3 flex flex-col gap-1 text-sm text-ink">
                        <li>✓ {p.maxBranches === null ? "Unlimited branches" : p.maxBranches === 1 ? "1 branch" : `${p.maxBranches} branches`}</li>
                        <li>✓ {p.maxUsers === null ? "Unlimited team logins" : `${p.maxUsers} team logins`}</li>
                        <li>✓ Driver app, reports, receipts</li>
                      </ul>
                      <button
                        type="button"
                        disabled={!b.paymentsEnabled || isCurrent || isNext || busyPlan !== null}
                        onClick={() => void choose(id)}
                        className={`mt-4 rounded-lg px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${
                          id === "growth" ? "bg-primary text-white hover:bg-primary-dark" : "border border-line text-ink hover:bg-background"
                        }`}
                      >
                        {isCurrent ? "Current plan" : isNext ? "Starts next" : busyPlan === id ? "Opening…" : currentPaid ? `Switch to ${p.name}` : `Choose ${p.name}`}
                      </button>
                    </article>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-muted">
                {GST_NOTE}. Pay by UPI AutoPay, card or netbanking through Razorpay. Plan changes apply from your next renewal{me?.access.status === "trialing" ? "; during the trial you're only charged when it ends" : ""}.
                {!b.paymentsEnabled ? " Online payment isn't switched on for this server yet." : ""}
              </p>
            </section>
          ) : null}

          {b.access.status !== "free" || b.taxInvoices.length ? (
            <section className="rounded-xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="mr-auto text-sm font-bold text-ink">Invoices</h2>
                {b.taxInvoices.length ? <p className="text-xs text-muted">Open one to print or save it as PDF.</p> : null}
              </div>
              {b.taxInvoices.length ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead>
                      <tr className="text-left text-xs text-muted">
                        <th className="py-2 font-semibold">Invoice no.</th>
                        <th className="py-2 font-semibold">Date</th>
                        <th className="py-2 font-semibold">For</th>
                        <th className="py-2 text-right font-semibold">Amount</th>
                        <th className="py-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {b.taxInvoices.map((i) => (
                        <tr key={i.id} className="border-t border-line">
                          <td className="num py-2 font-medium">{i.number}</td>
                          <td className="py-2">{longDate(i.issuedAt)}</td>
                          <td className="py-2 text-muted">{i.description.replace(/ \(.*\)$/, "")}</td>
                          <td className="num py-2 text-right">{rupees(i.totalPaise)}</td>
                          <td className="py-2 text-right">
                            <Link to={`/settings/billing/invoices/${i.id}`} className="text-sm font-semibold text-primary hover:underline">
                              View
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted">
                  A GST invoice is issued automatically for every subscription payment. Add your GSTIN and state in{" "}
                  <Link to="/settings/business" className="font-medium text-primary hover:underline">
                    Business profile
                  </Link>{" "}
                  so they appear on your invoices.
                </p>
              )}
            </section>
          ) : null}

          {b.invoices.length ? (
            <section className="rounded-xl border border-line bg-surface p-5">
              <h2 className="text-sm font-bold text-ink">Payment history</h2>
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="py-2 font-semibold">Date</th>
                    <th className="py-2 font-semibold">Description</th>
                    <th className="py-2 text-right font-semibold">Amount</th>
                    <th className="py-2 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {b.invoices.map((i) => (
                    <tr key={i.id} className="border-t border-line">
                      <td className="py-2">{longDate(i.date)}</td>
                      <td className="py-2">{i.invoiceUrl?.startsWith("/") ? (
                          <Link to={i.invoiceUrl} className="text-primary hover:underline">
                            {i.description}
                          </Link>
                        ) : i.invoiceUrl ? (
                          <a href={i.invoiceUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                            {i.description}
                          </a>
                        ) : (
                          i.description
                        )}</td>
                      <td className="num py-2 text-right">{i.amountPaise ? rupees(i.amountPaise) : "—"}</td>
                      <td className={`py-2 text-right font-medium ${i.status === "Paid" ? "text-sage" : i.status === "Failed" ? "text-coral" : "text-muted"}`}>{i.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
