import { useState } from "react";
import { Link } from "react-router-dom";
import { COMPANY, GRACE_DAYS, GST_NOTE, PAID_PLANS, PLANS, TRIAL_DAYS, type BillingCycle } from "@aeoncare/shared";
import { PublicLayout, usePageTitle } from "./PublicLayout.js";

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const INCLUDED = [
  "Rental orders, quotations and calendar",
  "Assets, stock and inventory orders",
  "Customers with documents and signatures",
  "Payments, deposits and printed receipts",
  "Driver app with signatures and photos",
  "Reports: rent, profit & loss, asset performance",
  "Expenses, tasks and reminders",
  "Your logo and details on receipts",
];

const FAQ = [
  { q: "Do I need a card for the free trial?", a: `No. The ${TRIAL_DAYS}-day trial includes every feature and needs no card. Choose a plan any time during or after the trial.` },
  { q: "Are prices inclusive of GST?", a: "Yes. All prices include 18% GST. You receive a receipt for every payment." },
  { q: "How do I pay?", a: "Through Razorpay, by UPI AutoPay, debit or credit card, or netbanking. The plan renews automatically each month or year until you cancel." },
  { q: "If I choose a plan during the trial, when am I charged?", a: "Only when the trial ends. You keep the rest of your free trial." },
  { q: "Can I change or cancel my plan?", a: "Yes, from Settings → Billing. A change applies from your next renewal. If you cancel, you keep access until the end of the period you've paid for. See our Refund & Cancellation policy." },
  { q: "What happens if a payment fails or I don't renew?", a: `Everything keeps working for ${GRACE_DAYS} more days. After that the account becomes read-only: you can still view, print and export your data, and nothing is deleted. Choose a plan to make changes again.` },
  { q: "What counts as a team login?", a: "Anyone who signs in with their own email: owners, managers, staff and drivers. Team members without a login (for example, a driver you assign jobs to by name) don't count." },
];

export function PricingPage() {
  usePageTitle("Pricing", `Simple plans for rental businesses from ₹999 a month, GST included. ${TRIAL_DAYS}-day free trial.`);
  const [cycle, setCycle] = useState<BillingCycle>("monthly");

  return (
    <PublicLayout>
      <section className="bg-background">
        <div className="mx-auto max-w-6xl px-5 py-14 text-center">
          <h1 className="text-4xl font-bold text-ink">Simple pricing</h1>
          <p className="mx-auto mt-3 max-w-xl text-lg text-muted">
            Start with a {TRIAL_DAYS}-day free trial with every feature. Pick a plan by the number of branches and team logins you need.
          </p>
          <div className="mt-8 inline-flex rounded-lg bg-surface p-1 text-sm shadow-sm" role="radiogroup" aria-label="Billing cycle">
            {(["monthly", "yearly"] as const).map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={cycle === c}
                onClick={() => setCycle(c)}
                className={`rounded-md px-4 py-2 font-medium ${cycle === c ? "bg-primary text-white" : "text-muted hover:text-ink"}`}
              >
                {c === "monthly" ? "Monthly" : "Yearly"}
                {c === "yearly" ? <span className={`ml-1.5 text-xs ${cycle === c ? "text-white/80" : "text-sage"}`}>2 months free</span> : null}
              </button>
            ))}
          </div>

          <div className="mt-10 grid gap-5 text-left md:grid-cols-3">
            {PAID_PLANS.map((id) => {
              const p = PLANS[id];
              const price = cycle === "yearly" ? p.yearlyPaise : p.monthlyPaise;
              const featured = id === "growth";
              return (
                <article key={id} className={`flex flex-col rounded-2xl bg-surface p-6 ${featured ? "ring-2 ring-primary" : "border border-line"}`}>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-ink">{p.name}</h2>
                    {featured ? <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">Popular</span> : null}
                  </div>
                  <p className="mt-1 text-sm text-muted">{p.blurb}</p>
                  <p className="mt-5 text-4xl font-bold text-ink">
                    {rupees(price)}
                    <span className="text-base font-medium text-muted">/{cycle === "yearly" ? "year" : "month"}</span>
                  </p>
                  <p className="mt-1 text-xs text-muted">{cycle === "yearly" ? `${rupees(Math.round(price / 12))}/month, billed yearly · GST included` : "GST included"}</p>
                  <ul className="mt-5 space-y-2 text-sm text-ink">
                    <li className="font-semibold">✓ {p.maxBranches === null ? "Unlimited branches" : p.maxBranches === 1 ? "1 branch" : `${p.maxBranches} branches`}</li>
                    <li className="font-semibold">✓ {p.maxUsers === null ? "Unlimited team logins" : `${p.maxUsers} team logins`}</li>
                    <li>✓ Every feature included</li>
                  </ul>
                  <Link
                    to="/signup"
                    className={`mt-6 rounded-lg px-4 py-2.5 text-center text-sm font-semibold ${featured ? "bg-primary text-white hover:bg-primary-dark" : "border border-line text-ink hover:bg-background"}`}
                  >
                    Start free trial
                  </Link>
                </article>
              );
            })}
          </div>
          <p className="mt-5 text-sm text-muted">{GST_NOTE}. Payments are processed securely by Razorpay.</p>
        </div>
      </section>

      <section>
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-14 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold text-ink">Every plan includes</h2>
            <ul className="mt-5 grid gap-2.5 text-sm text-ink sm:grid-cols-2 lg:grid-cols-1">
              {INCLUDED.map((x) => (
                <li key={x} className="flex gap-2">
                  <span className="text-sage">✓</span>
                  {x}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm text-muted">
              Need more than the Business plan, or have a question?{" "}
              <a href={`mailto:${COMPANY.supportEmail}`} className="font-semibold text-primary hover:underline">
                Email us
              </a>
              .
            </p>
          </div>
          <div>
            <h2 className="text-2xl font-bold text-ink">Questions</h2>
            <dl className="mt-5 divide-y divide-line">
              {FAQ.map((f) => (
                <div key={f.q} className="py-4">
                  <dt className="font-semibold text-ink">{f.q}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-muted">{f.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
