import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { COMPANY, PRODUCT } from "@aeoncare/shared";
import { ProductMark } from "../Auth/AuthPages.js";
import { useAuth } from "../../state/authStore.js";

export function usePageTitle(title: string, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${PRODUCT.name}` : `${PRODUCT.name} · ${PRODUCT.tagline}`;
    if (description) document.querySelector('meta[name="description"]')?.setAttribute("content", description);
    window.scrollTo(0, 0);
  }, [title, description]);
}

const NAV = [
  { to: "/#features", label: "Features" },
  { to: "/pricing", label: "Pricing" },
  { to: "/contact", label: "Contact" },
];

export const POLICY_LINKS = [
  { to: "/terms", label: "Terms of Service" },
  { to: "/privacy", label: "Privacy Policy" },
  { to: "/refund-policy", label: "Refund & Cancellation" },
  { to: "/delivery-policy", label: "Service Delivery" },
];

/** Header and footer for the public website (home, pricing, contact, policies). */
export function PublicLayout({ children }: { children: ReactNode }) {
  const { me } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
          <Link to="/" className="flex items-center gap-2.5" aria-label={`${PRODUCT.name} home`}>
            <ProductMark size={30} />
            <span className="text-lg font-bold tracking-tight text-primary">{PRODUCT.name}</span>
          </Link>
          <nav className="ml-4 hidden items-center gap-6 text-sm font-medium text-muted md:flex">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} className={({ isActive }) => (isActive && !n.to.includes("#") ? "text-primary" : "hover:text-ink")}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto hidden items-center gap-3 md:flex">
            {me ? (
              <Link to="/" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark">
                Open {PRODUCT.name}
              </Link>
            ) : (
              <>
                <Link to="/login" className="px-2 py-2 text-sm font-semibold text-ink hover:text-primary">
                  Sign in
                </Link>
                <Link to="/signup" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark">
                  Start free trial
                </Link>
              </>
            )}
          </div>
          <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="ml-auto rounded-md p-2 text-ink md:hidden">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
        {open ? (
          <div className="border-t border-line px-5 py-3 md:hidden">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="block py-2 text-sm font-medium text-ink">
                {n.label}
              </Link>
            ))}
            <div className="mt-2 flex gap-3 border-t border-line pt-3">
              <Link to="/login" className="flex-1 rounded-lg border border-line py-2 text-center text-sm font-semibold text-ink">
                Sign in
              </Link>
              <Link to="/signup" className="flex-1 rounded-lg bg-primary py-2 text-center text-sm font-semibold text-white">
                Start free trial
              </Link>
            </div>
          </div>
        ) : null}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-line bg-[#13305A] text-white/80">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2.5">
              <ProductMark size={28} />
              <span className="text-lg font-bold text-white">{PRODUCT.name}</span>
            </div>
            <p className="mt-3 max-w-sm text-sm">{PRODUCT.tagline}. Orders, deliveries, payments and stock for rental businesses across India.</p>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Product</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/#features" className="hover:text-white">Features</Link></li>
              <li><Link to="/pricing" className="hover:text-white">Pricing</Link></li>
              <li><Link to="/signup" className="hover:text-white">Start free trial</Link></li>
              <li><Link to="/contact" className="hover:text-white">Contact us</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Policies</p>
            <ul className="mt-3 space-y-2 text-sm">
              {POLICY_LINKS.map((p) => (
                <li key={p.to}><Link to={p.to} className="hover:text-white">{p.label}</Link></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-5 py-4 text-xs text-white/60">
            <span>© {new Date().getFullYear()} {COMPANY.legalName}. {COMPANY.city}, {COMPANY.state}, {COMPANY.country}.</span>
            <a href={`mailto:${COMPANY.supportEmail}`} className="hover:text-white">{COMPANY.supportEmail}</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** Shared look for the long-form policy pages. */
export function PolicyPage({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  usePageTitle(title);
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl px-5 py-12">
        <h1 className="text-3xl font-bold text-ink">{title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated: {COMPANY.policiesUpdated}</p>
        {intro ? <div className="mt-6 text-base leading-relaxed text-ink">{intro}</div> : null}
        <div className="policy mt-6 space-y-6 text-[15px] leading-relaxed text-ink [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-1.5">
          {children}
        </div>
      </article>
    </PublicLayout>
  );
}
