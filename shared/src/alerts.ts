/** Alerts inside the app and emails to customers (Settings → Notify & remind, Email templates). */

export const EMAIL_EVENTS = [
  "booking_confirmed",
  "delivered",
  "returned",
  "payment_received",
  "return_reminder",
  "overdue_reminder",
  "payment_reminder",
  "quotation",
  "invoice",
] as const;
export type EmailEvent = (typeof EMAIL_EVENTS)[number];

/** auto = sent when it happens; scheduled = checked every morning; manual = only from the order's Email button. */
export type EmailTrigger = "auto" | "scheduled" | "manual";

export const EMAIL_PLACEHOLDERS = [
  { key: "customer_name", label: "Customer name", sample: "Priya Kumar" },
  { key: "order_id", label: "Order number", sample: "R100204" },
  { key: "rent_from", label: "Rent from", sample: "21.12.2026" },
  { key: "rent_to", label: "Rent to", sample: "24.12.2026" },
  { key: "items", label: "Items (one per line)", sample: "Wheelchair × 1\nAir mattress × 2" },
  { key: "grand_total", label: "Order total", sample: "₹3,540.00" },
  { key: "paid", label: "Paid so far", sample: "₹1,000.00" },
  { key: "balance", label: "Balance due", sample: "₹2,540.00" },
  { key: "deposit", label: "Deposit received", sample: "₹3,000.00" },
  { key: "amount", label: "Payment amount", sample: "₹1,000.00" },
  { key: "days_overdue", label: "Days overdue", sample: "2" },
  { key: "business_name", label: "Your business name", sample: "Sunrise Rentals" },
  { key: "business_phone", label: "Your phone", sample: "+91 98765 43210" },
  { key: "business_email", label: "Your email", sample: "hello@sunrise.example" },
] as const;
export type EmailPlaceholder = (typeof EMAIL_PLACEHOLDERS)[number]["key"];

export interface EmailEventInfo {
  label: string;
  about: string;
  trigger: EmailTrigger;
  subject: string;
  body: string;
}

const SIGN = "\n\nThank you,\n{{business_name}}\n{{business_phone}}";

export const EMAIL_EVENT_INFO: Record<EmailEvent, EmailEventInfo> = {
  booking_confirmed: {
    label: "Booking confirmed",
    about: "When a rentout is created.",
    trigger: "auto",
    subject: "Your booking {{order_id}} is confirmed",
    body: "Hello {{customer_name}},\n\nYour booking {{order_id}} is confirmed for {{rent_from}} to {{rent_to}}.\n\nItems:\n{{items}}\n\nOrder total: {{grand_total}}" + SIGN,
  },
  delivered: {
    label: "Delivered",
    about: "When the first items of an order are handed over.",
    trigger: "auto",
    subject: "Items for {{order_id}} delivered",
    body: "Hello {{customer_name}},\n\nThe items for {{order_id}} have been delivered. Please return them by {{rent_to}}.\n\nItems:\n{{items}}" + SIGN,
  },
  returned: {
    label: "Returned",
    about: "When everything on an order is back.",
    trigger: "auto",
    subject: "We've received everything for {{order_id}}",
    body: "Hello {{customer_name}},\n\nAll items for {{order_id}} are back with us. Thank you for renting with {{business_name}}.\n\nBalance due: {{balance}}" + SIGN,
  },
  payment_received: {
    label: "Payment received",
    about: "When a rent payment is recorded.",
    trigger: "auto",
    subject: "Payment received for {{order_id}}",
    body: "Hello {{customer_name}},\n\nWe received {{amount}} for {{order_id}}. Paid so far: {{paid}}. Balance due: {{balance}}." + SIGN,
  },
  return_reminder: {
    label: "Return reminder",
    about: "Before the rent ends, while items are still with the customer.",
    trigger: "scheduled",
    subject: "Reminder: {{order_id}} is due back on {{rent_to}}",
    body: "Hello {{customer_name}},\n\nA friendly reminder that the items for {{order_id}} are due back on {{rent_to}}. If you'd like to extend, just reply to this email or call us.\n\nItems:\n{{items}}" + SIGN,
  },
  overdue_reminder: {
    label: "Overdue reminder",
    about: "After the rent has ended and items are still out.",
    trigger: "scheduled",
    subject: "{{order_id}} is {{days_overdue}} day(s) overdue",
    body: "Hello {{customer_name}},\n\nThe items for {{order_id}} were due back on {{rent_to}} and are now {{days_overdue}} day(s) overdue. Please return them or contact us to extend." + SIGN,
  },
  payment_reminder: {
    label: "Payment reminder",
    about: "After the rent has ended while a balance is unpaid.",
    trigger: "scheduled",
    subject: "Payment due for {{order_id}}",
    body: "Hello {{customer_name}},\n\nThis is a reminder that {{balance}} is due for {{order_id}} (total {{grand_total}}, paid {{paid}})." + SIGN,
  },
  quotation: {
    label: "Quotation",
    about: "Sent from a quotation's Email button.",
    trigger: "manual",
    subject: "Quotation {{order_id}} from {{business_name}}",
    body: "Hello {{customer_name}},\n\nHere is our quotation {{order_id}} for {{rent_from}} to {{rent_to}}.\n\nItems:\n{{items}}\n\nTotal: {{grand_total}}\n\nReply to this email to confirm the booking." + SIGN,
  },
  invoice: {
    label: "Invoice / statement",
    about: "Sent from a rentout's Email button.",
    trigger: "manual",
    subject: "Invoice for {{order_id}}",
    body: "Hello {{customer_name}},\n\nHere is the summary of {{order_id}} ({{rent_from}} to {{rent_to}}).\n\nItems:\n{{items}}\n\nTotal: {{grand_total}}\nPaid: {{paid}}\nBalance due: {{balance}}" + SIGN,
  },
};

/** Fill {{placeholders}}; unknown ones are left as they are so a typo is visible in the preview. */
export function fillTemplate(text: string, values: Partial<Record<EmailPlaceholder, string>>): string {
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (all, key: string) => (key in values ? (values as Record<string, string>)[key] ?? "" : all));
}

export const SAMPLE_VALUES = Object.fromEntries(EMAIL_PLACEHOLDERS.map((p) => [p.key, p.sample])) as Record<EmailPlaceholder, string>;

export interface AlertSettings {
  /** In-app alerts (the bell). */
  inApp: { rentStarting: boolean; returnDue: boolean; overdue: boolean; paymentDue: boolean };
  /** Which customer emails go out by themselves. Manual ones are always available. */
  email: Record<Exclude<EmailEvent, "quotation" | "invoice">, boolean>;
  /** Days before rent ends to send the return reminder (0 = on the last day). */
  returnReminderDays: number;
  /** Repeat overdue / payment reminders every N days. */
  overdueEveryDays: number;
  paymentEveryDays: number;
  /** Morning summary of the day's deliveries, returns and dues, to the business email. */
  dailySummary: boolean;
  /** Shown as the sender's name; replies go to replyTo. */
  senderName: string | null;
  replyTo: string | null;
}

export const DEFAULT_ALERT_SETTINGS: AlertSettings = {
  inApp: { rentStarting: true, returnDue: true, overdue: true, paymentDue: true },
  email: { booking_confirmed: false, delivered: false, returned: false, payment_received: false, return_reminder: false, overdue_reminder: false, payment_reminder: false },
  returnReminderDays: 1,
  overdueEveryDays: 2,
  paymentEveryDays: 3,
  dailySummary: false,
  senderName: null,
  replyTo: null,
};

/** Saved settings merged over the defaults, so settings added later get their default. */
export function readAlertSettings(json: string | null | undefined): AlertSettings {
  let saved: Partial<AlertSettings> = {};
  try {
    saved = json ? (JSON.parse(json) as Partial<AlertSettings>) : {};
  } catch {
    saved = {};
  }
  return {
    ...DEFAULT_ALERT_SETTINGS,
    ...saved,
    inApp: { ...DEFAULT_ALERT_SETTINGS.inApp, ...(saved.inApp ?? {}) },
    email: { ...DEFAULT_ALERT_SETTINGS.email, ...(saved.email ?? {}) },
  };
}

export interface AlertSettingsResponse {
  settings: AlertSettings;
  /** The server can send email at all (SMTP set up by RentDesk). */
  emailReady: boolean;
  /** Where replies and the daily summary go when replyTo is empty. */
  businessEmail: string | null;
  businessName: string;
}

export interface EmailTemplateDTO {
  event: EmailEvent;
  subject: string;
  body: string;
  customised: boolean;
}

export interface EmailLogDTO {
  id: number;
  /** "wa:<event>" for a WhatsApp message opened from RentDesk. */
  event: EmailEvent | "summary" | "test" | `wa:${EmailEvent}`;
  to: string;
  subject: string;
  /** opened: a WhatsApp message was opened for sending (RentDesk can't see whether it was sent). */
  status: "sent" | "failed" | "skipped" | "opened";
  detail: string | null;
  rentoutId: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// WhatsApp (click-to-send): RentDesk writes the message, the user's own WhatsApp sends it.

/** Short default WhatsApp wording per message. *bold* is WhatsApp formatting. */
export const WHATSAPP_DEFAULTS: Record<EmailEvent, string> = {
  booking_confirmed: "Hello {{customer_name}}, your booking *{{order_id}}* is confirmed for {{rent_from}} to {{rent_to}}.\n\n{{items}}\n\nTotal: *{{grand_total}}*\n– {{business_name}}",
  delivered: "Hello {{customer_name}}, the items for *{{order_id}}* have been delivered. Please return them by *{{rent_to}}*.\n– {{business_name}}",
  returned: "Hello {{customer_name}}, we've received everything for *{{order_id}}*. Thank you!\nBalance due: {{balance}}\n– {{business_name}}",
  payment_received: "Hello {{customer_name}}, we received *{{amount}}* for {{order_id}}. Thank you!\nBalance due: {{balance}}\n– {{business_name}}",
  return_reminder: "Hello {{customer_name}}, a reminder that the items for *{{order_id}}* are due back on *{{rent_to}}*.\n– {{business_name}}, {{business_phone}}",
  overdue_reminder: "Hello {{customer_name}}, the items for *{{order_id}}* were due back on {{rent_to}} ({{days_overdue}} day(s) ago). Please return them or call us to extend.\n– {{business_name}}, {{business_phone}}",
  payment_reminder: "Hello {{customer_name}}, *{{balance}}* is due for {{order_id}} (total {{grand_total}}, paid {{paid}}).\n– {{business_name}}, {{business_phone}}",
  quotation: "Hello {{customer_name}}, here is our quotation *{{order_id}}* for {{rent_from}} to {{rent_to}}:\n\n{{items}}\n\nTotal: *{{grand_total}}*\n– {{business_name}}",
  invoice: "Hello {{customer_name}}, summary of *{{order_id}}* ({{rent_from}} to {{rent_to}}):\n\n{{items}}\n\nTotal: {{grand_total}}\nPaid: {{paid}}\nBalance due: *{{balance}}*\n– {{business_name}}",
};

/** The log/template key for a WhatsApp message, e.g. "wa:invoice". */
export const waKey = (event: EmailEvent) => `wa:${event}` as const;

/**
 * A phone number as WhatsApp wants it: country code + number, digits only.
 * Ten-digit numbers (and 0-prefixed ones) are taken as Indian mobiles. Returns null when it can't be a phone number.
 */
export function whatsappNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let d = raw.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (/^0\d{10}$/.test(d)) d = "91" + d.slice(1);
  else if (/^\d{10}$/.test(d)) d = "91" + d;
  d = d.replace(/\D/g, "");
  return /^[1-9]\d{9,14}$/.test(d) ? d : null;
}

/** A wa.me link that opens WhatsApp with the message typed in (to a chosen number, or "pick a chat" without one). */
export function whatsappLink(number: string | null, text: string): string {
  return `https://wa.me/${number ?? ""}?text=${encodeURIComponent(text)}`;
}
