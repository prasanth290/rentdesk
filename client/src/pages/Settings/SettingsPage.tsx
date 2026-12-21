import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import type { LookupKind, Permission } from "@aeoncare/shared";
import { useAuth } from "../../state/authStore.js";

interface Chip {
  label: string;
  /** settings list this chip opens; absent = not built yet */
  to?: LookupKind | string;
  /** permission needed to open it (default settings.manage) */
  needs?: Permission | null;
}

interface Card {
  title: string;
  description: string;
  tint: string;
  icon: ReactNode;
  chips: Chip[];
}

const i = (d: string) => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const CARDS: Card[] = [
  { title: "General settings", description: "Application preferences such as date format and defaults", tint: "#E6EDF6", icon: i("M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 12l2-1-2-4-2 1-2-2V4h-4v2L9 8 7 7l-2 4 2 1v2l-2 1 2 4 2-1 2 2v2h4v-2l2-2 2 1 2-4-2-1Z"), chips: [] },
  {
    title: "Business",
    description: "Business profile, branches, GST rates and terms",
    tint: "#E3F0FD",
    icon: i("M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"),
    chips: [{ label: "Profile", to: "business", needs: null }, { label: "Billing & plan", to: "billing", needs: "org.manage" }, { label: "Branches", to: "branches" }, { label: "GST rates", to: "documents", needs: null }, { label: "T&C", to: "documents", needs: null }],
  },
  {
    title: "Integrations",
    description: "Payment, email and WhatsApp connections",
    tint: "#E3F6EF",
    icon: i("M9 2v6M15 2v6M7 8h10v4a5 5 0 0 1-10 0V8ZM12 17v5"),
    chips: [{ label: "Payment configuration" }, { label: "Email configuration", to: "notifications", needs: null }, { label: "WhatsApp messages", to: "email-templates?channel=whatsapp", needs: null }],
  },
  {
    title: "User management",
    description: "Staff who create, deliver and collect rentals",
    tint: "#E3F6E8",
    icon: i("M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"),
    chips: [{ label: "Team & roles", to: "team", needs: "team.manage" }, { label: "Custom roles", to: "roles", needs: "team.manage" }],
  },
  {
    title: "Asset settings",
    description: "Asset categories, brands, models and units",
    tint: "#FEF3E2",
    icon: i("m21 8-9-5-9 5 9 5 9-5ZM3 8v8l9 5 9-5V8"),
    chips: [{ label: "Categories", to: "categories" }, { label: "Brands", to: "brands" }, { label: "Models", to: "models" }, { label: "Units", to: "units" }, { label: "Attributes", to: "attributes" }],
  },
  {
    title: "Customer settings",
    description: "Customer categories, address types and source codes",
    tint: "#F3E8FB",
    icon: i("M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"),
    chips: [{ label: "Categories", to: "customer-categories" }, { label: "Address types", to: "address-types" }, { label: "Sources", to: "sources" }],
  },
  { title: "Rent settings", description: "Rent-related settings and transport types", tint: "#E0F7FA", icon: i("M1 3h15v13H1zM16 8h4l3 3v5h-7M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"), chips: [{ label: "Transport types", to: "transport-types" }] },
  { title: "Expense settings", description: "Expense categories used on the Expenses page", tint: "#FDE8EA", icon: i("M6 3h12M6 8h12M6 13l8.5 8M6 13h3a5 5 0 0 0 0-10"), chips: [{ label: "Categories", to: "expense-categories" }] },
  { title: "Alerts & Templates", description: "Reminders, alerts and the emails and WhatsApp messages your customers get", tint: "#E6EDF6", icon: i("M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"), chips: [{ label: "Notify & remind", to: "notifications", needs: null }, { label: "Message templates", to: "email-templates", needs: null }] },
  { title: "Translation", description: "Application language settings", tint: "#E3F6EF", icon: i("M5 8h14M9 4v4M7 8c0 4 3 7 7 8M13 8c0 4-3 7-7 8M14 20l4-9 4 9M15.5 17h5"), chips: [] },
  { title: "Field customization", description: "Choose which fields show, and their order", tint: "#EEF0F3", icon: i("M4 4h16v16H4zM8 8h8M8 12h8M8 16h5"), chips: [] },
  { title: "PDF templates", description: "Invoice and document layouts", tint: "#FDE8EA", icon: i("M6 3h9l3 3v15H6ZM9 13h6M9 17h4"), chips: [] },
];

export function SettingsPage() {
  const { can } = useAuth();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const cards = needle
    ? CARDS.filter((c) => [c.title, c.description, ...c.chips.map((x) => x.label)].some((t) => t.toLowerCase().includes(needle)))
    : CARDS;

  return (
    <div className="mx-3 mt-3 pb-6">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-primary">{CARDS[0].icon}</span>
        <div>
          <h1 className="text-lg font-bold text-ink">Settings</h1>
          <p className="text-sm text-muted">Configure your application preferences</p>
        </div>
        <input
          type="search"
          placeholder="Search settings"
          aria-label="Search settings"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-9 w-full rounded-lg sm:ml-auto sm:w-72 border border-slate-300 px-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <section key={c.title} className="flex flex-col rounded-xl border border-line bg-surface p-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg text-primary" style={{ background: c.tint }}>
                {c.icon}
              </span>
              <h2 className="text-sm font-bold text-ink">{c.title}</h2>
            </div>
            <p className="mt-2 text-sm text-slate-600">{c.description}</p>
            {c.chips.length ? (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-dashed border-line pt-3">
                {c.chips.map((chip) =>
                  chip.to && (chip.needs === null || can(chip.needs ?? "settings.manage")) ? (
                    <Link key={chip.label} to={`/settings/${chip.to}`} className="rounded-md border border-primary/30 bg-primary-soft px-2 py-1 text-xs font-semibold text-primary hover:border-primary">
                      {chip.label}
                    </Link>
                  ) : (
                    <span key={chip.label} title={chip.to ? "Your role doesn't include this" : "Not available yet"} className={clsx("cursor-not-allowed rounded-md border border-line px-2 py-1 text-xs font-semibold text-slate-400")}>
                      {chip.label}
                    </span>
                  ),
                )}
              </div>
            ) : (
              <p className="mt-3 border-t border-dashed border-line pt-3 text-xs text-slate-400">Not available yet</p>
            )}
          </section>
        ))}
        {cards.length === 0 ? <p className="col-span-full p-8 text-center text-sm text-muted">No settings match "{q}".</p> : null}
      </div>
      <p className="mt-3 text-xs text-muted">Highlighted items are ready to use. Greyed-out items are planned and not built yet.</p>
    </div>
  );
}
