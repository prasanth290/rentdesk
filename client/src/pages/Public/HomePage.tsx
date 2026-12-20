import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { INDUSTRIES, PRODUCT, TRIAL_DAYS } from "@aeoncare/shared";
import { PublicLayout, usePageTitle } from "./PublicLayout.js";

const icon = (d: string) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const FEATURES = [
  { title: "Rental orders & calendar", text: "Quotes, bookings, extensions and returns. See every order on a calendar with clear statuses, and never double-book an item.", icon: icon("M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z") },
  { title: "Assets & stock", text: "Every item with its photos, rates and stock per branch. Purchases, transfers and adjustments keep counts right.", icon: icon("M21 8 12 3 3 8v8l9 5 9-5V8ZM3 8l9 5 9-5M12 13v8") },
  { title: "Customers & documents", text: "Customer details, ID documents and signatures in one place, with their full rental and payment history.", icon: icon("M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM19 8v6M22 11h-6") },
  { title: "Payments & receipts", text: "Rent, deposits and balances on every order. Record cash, UPI or card and print a branded receipt in one click.", icon: icon("M2 7h20v12H2zM2 11h20M6 15h4") },
  { title: "Driver app for deliveries", text: "Drivers see today's jobs on their phone, collect the customer's signature and photos, and take payment at the door.", icon: icon("M1 3h15v13H1zM16 8h4l3 3v5h-7M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z") },
  { title: "Reports that matter", text: "Rent collected, profit & loss and which assets earn the most, updated as you work. Expenses included.", icon: icon("M3 3v18h18M7 15l4-4 3 3 5-6") },
  { title: "Branches, team & roles", text: "Owners, managers, staff and drivers each see what they need. Run several branches from one account.", icon: icon("M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6") },
  { title: "Reminders & tasks", text: "Automatic reminders for rentals starting and payments due, plus a simple task list for the team.", icon: icon("M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0") },
];

const STEPS = [
  { n: "1", title: "Sign up in a minute", text: `Create your business account. Your ${TRIAL_DAYS}-day free trial includes every feature, with no card needed.` },
  { n: "2", title: "Add your items", text: "Add assets with photos and daily, weekly or monthly rates. Invite your team and drivers." },
  { n: "3", title: "Take your first order", text: "Book, deliver, collect payment and print the receipt, all from the same screen." },
];

/** Public home page, shown at / to visitors who aren't signed in. */
export function HomePage() {
  usePageTitle("", `${PRODUCT.name}: rental management software for equipment rental businesses in India. Orders, deliveries, payments and stock in one place.`);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth" });
  }, [hash]);

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="relative overflow-hidden bg-[#13305A] text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-[28rem] w-[28rem] rounded-full bg-[#7DD3A8]/10" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 md:py-24 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#7DD3A8]">Rental management software</p>
            <h1 className="mt-3 text-4xl font-bold leading-tight md:text-5xl">Run your rental business from one place.</h1>
            <p className="mt-5 max-w-xl text-lg text-white/80">
              {PRODUCT.name} keeps your orders, deliveries, payments and stock together, so you know what's out, what's due and who owes what.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/signup" className="rounded-lg bg-white px-5 py-3 text-sm font-semibold text-primary hover:bg-white/90">
                Start {TRIAL_DAYS}-day free trial
              </Link>
              <Link to="/pricing" className="rounded-lg border border-white/30 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10">
                See pricing
              </Link>
            </div>
            <p className="mt-4 text-sm text-white/60">No card needed. Every feature included during the trial.</p>
          </div>

          {/* Illustration of the order list */}
          <div aria-hidden="true" className="hidden rounded-2xl bg-white p-4 text-ink shadow-2xl lg:block">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <span className="text-sm font-bold">Today's rentals</span>
              <span className="rounded-md bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">Main branch</span>
            </div>
            {[
              { item: "Wheelchair ×2", who: "Delivery · 10:30 AM", s: "Upcoming", c: "bg-[#2F55D4]" },
              { item: "Hospital bed", who: "Pickup · 12:00 PM", s: "Ongoing", c: "bg-amber" },
              { item: "Oxygen concentrator", who: "Return due today", s: "Overdue", c: "bg-coral" },
              { item: "Event chairs ×50", who: "Delivered · signed", s: "Delivered", c: "bg-[#3D72C4]" },
              { item: "Camera kit", who: "Paid in full", s: "Completed", c: "bg-sage" },
            ].map((r) => (
              <div key={r.item} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${r.c}`} />
                <span className="flex-1">
                  <span className="block text-sm font-semibold">{r.item}</span>
                  <span className="block text-xs text-muted">{r.who}</span>
                </span>
                <span className="text-xs font-medium text-muted">{r.s}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Who it's for */}
      <section className="border-b border-line bg-background">
        <div className="mx-auto max-w-6xl px-5 py-8">
          <p className="text-center text-sm font-semibold text-muted">Built for equipment rental businesses of every kind</p>
          <ul className="mt-4 flex flex-wrap justify-center gap-2">
            {INDUSTRIES.filter((i) => i.id !== "general").map((i) => (
              <li key={i.id} className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm text-ink">
                {i.label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-5 py-16 md:py-20">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold text-ink">Everything a rental counter needs</h2>
            <p className="mt-3 text-lg text-muted">From the first quote to the final return, without spreadsheets, notebooks or WhatsApp threads.</p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-xl border border-line p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary">{f.icon}</span>
                <h3 className="mt-4 text-base font-bold text-ink">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-background">
        <div className="mx-auto max-w-6xl px-5 py-16 md:py-20">
          <h2 className="text-3xl font-bold text-ink">Up and running the same day</h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="rounded-xl bg-surface p-6 shadow-sm">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">{s.n}</span>
                <h3 className="mt-4 text-base font-bold text-ink">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Call to action */}
      <section>
        <div className="mx-auto max-w-6xl px-5 py-16">
          <div className="flex flex-col items-start gap-6 rounded-2xl bg-primary px-8 py-10 text-white md:flex-row md:items-center">
            <div className="flex-1">
              <h2 className="text-2xl font-bold">Try {PRODUCT.name} free for {TRIAL_DAYS} days</h2>
              <p className="mt-2 text-white/80">Plans from ₹999 a month after that, GST included. Cancel any time.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/signup" className="rounded-lg bg-white px-5 py-3 text-sm font-semibold text-primary hover:bg-white/90">
                Start free trial
              </Link>
              <Link to="/contact" className="rounded-lg border border-white/30 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10">
                Talk to us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
