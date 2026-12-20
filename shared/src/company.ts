/**
 * Who runs the product: shown on the public website and policy pages.
 * Change these in one place. Replace `legalName` with the registered business name
 * (as on PAN / GST / bank account) before applying for live Razorpay payments.
 */
export const COMPANY = {
  legalName: "RentDesk",
  city: "Chennai",
  state: "Tamil Nadu",
  country: "India",
  supportEmail: "prasanthofficial08@gmail.com",
  /** Courts for disputes under the Terms. */
  jurisdiction: "Chennai, Tamil Nadu",
  /** Date shown on the policy pages; update it whenever their text changes. */
  policiesUpdated: "20 December 2026",
} as const;
