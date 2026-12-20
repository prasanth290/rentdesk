import { Link } from "react-router-dom";
import { COMPANY, PRODUCT } from "@aeoncare/shared";
import { PublicLayout, usePageTitle } from "./PublicLayout.js";

export function ContactPage() {
  usePageTitle("Contact us", `Contact ${PRODUCT.name}: sales, support and billing questions.`);
  return (
    <PublicLayout>
      <section className="mx-auto max-w-4xl px-5 py-14">
        <h1 className="text-4xl font-bold text-ink">Contact us</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted">Questions about {PRODUCT.name}, your account or billing? Write to us and we'll get back to you.</p>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-line p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Email</h2>
            <a href={`mailto:${COMPANY.supportEmail}`} className="mt-2 block break-all text-lg font-semibold text-primary hover:underline">
              {COMPANY.supportEmail}
            </a>
            <p className="mt-2 text-sm text-muted">For sales, support, billing, refunds and privacy requests. We reply within 1–2 working days (Monday to Saturday).</p>
          </div>
          <div className="rounded-2xl border border-line p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Business</h2>
            <p className="mt-2 text-lg font-semibold text-ink">{COMPANY.legalName}</p>
            <p className="mt-1 text-sm text-ink">
              {COMPANY.city}, {COMPANY.state}, {COMPANY.country}
            </p>
          </div>
        </div>

        <div className="mt-10 rounded-2xl bg-background p-6">
          <h2 className="text-base font-bold text-ink">Already a customer?</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink">
            <li>
              Forgot your password? <Link to="/forgot-password" className="font-semibold text-primary hover:underline">Reset it here</Link>.
            </li>
            <li>Plan, payments and invoices are in Settings → Billing &amp; plan (owners only).</li>
            <li>
              When you write about billing, include your business name and the email you sign in with. Never send us your password or card details.
            </li>
          </ul>
        </div>
      </section>
    </PublicLayout>
  );
}
