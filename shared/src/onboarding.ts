// Phase 8: per-business tax defaults, document terms, and the getting-started checklist.

/** GST rates a business can pick as its default for new rentouts and quotations (percent). */
export const GST_RATE_CHOICES = [0, 5, 12, 18, 28] as const;

export interface DocumentSettingsDTO {
  taxEnabledDefault: boolean;
  /** Basis points, e.g. 1800 = 18%. */
  taxRateBpDefault: number;
  termsQuotation: string | null;
  termsInvoice: string | null;
  termsReceipt: string | null;
}

export type OnboardingStepId = "business" | "documents" | "asset" | "customer" | "rentout" | "team";

export interface OnboardingDTO {
  steps: { id: OnboardingStepId; done: boolean }[];
  /** True when every step is done or the owner hid the checklist. */
  hidden: boolean;
}

/** What each step says and where it leads. */
export const ONBOARDING_STEPS: Record<OnboardingStepId, { title: string; body: string; to: string; cta: string }> = {
  business: {
    title: "Add your business details",
    body: "Address and phone appear on quotations, invoices and receipts.",
    to: "/settings/business",
    cta: "Add details",
  },
  documents: {
    title: "Set GST and terms",
    body: "Choose your default GST rate and the terms printed on your documents.",
    to: "/settings/documents",
    cta: "Set up",
  },
  asset: {
    title: "Add your first asset",
    body: "The equipment you rent out, with its price and deposit.",
    to: "/assets/new",
    cta: "Add asset",
  },
  customer: {
    title: "Add a customer",
    body: "Save who you rent to, with their phone and address.",
    to: "/customers/new",
    cta: "Add customer",
  },
  rentout: {
    title: "Create your first rentout",
    body: "Book an asset for a customer and print the invoice.",
    to: "/rentouts/new",
    cta: "Create rentout",
  },
  team: {
    title: "Invite your team",
    body: "Give staff and drivers their own logins.",
    to: "/settings/team",
    cta: "Invite",
  },
};
