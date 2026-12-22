/**
 * Product branding and the role/permission model, shared by the server (enforcement) and
 * the client (what to show). The server is the source of truth: hiding a button in the UI
 * is a convenience, every write is also checked in server/src/middleware/auth.ts.
 */

/** The SaaS product's own brand. Each customer business shows its own name inside the app. */
export const PRODUCT = {
  /** Placeholder until the final product name is chosen — change it here only. */
  name: "RentDesk",
  tagline: "Rental management for equipment businesses",
} as const;

export const ROLES = ["owner", "admin", "manager", "staff", "driver"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  admin: "Admin",
  manager: "Manager",
  staff: "Staff",
  driver: "Driver",
};

export const ROLE_DESCRIPTION: Record<Role, string> = {
  owner: "Full access, including billing and the business profile",
  admin: "Full access to data, settings and team",
  manager: "Runs daily operations, inventory, expenses and reports",
  staff: "Creates rentals, customers and records payments",
  driver: "Sees deliveries and pickups, records collections",
};

export const PERMISSIONS = [
  "office.view", // read the office app's data (everyone except drivers, who only see their own jobs)
  "rentals.edit", // create/edit rentouts, quotations, tasks
  "rentals.cancel", // cancel / refund flows
  "payments.record",
  "payments.modify", // edit or delete a recorded payment
  "deliveries.handle", // mark deliveries and pickups done (drivers: only jobs assigned to them)
  "customers.edit",
  "assets.edit",
  "inventory.edit",
  "expenses.view",
  "expenses.edit",
  "reports.view",
  "settings.manage",
  "team.manage",
  "org.manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ALL = [...PERMISSIONS];
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: ALL,
  admin: ALL.filter((p) => p !== "org.manage"),
  manager: ["office.view", "deliveries.handle", "rentals.edit", "rentals.cancel", "payments.record", "customers.edit", "assets.edit", "inventory.edit", "expenses.view", "expenses.edit", "reports.view"],
  staff: ["office.view", "deliveries.handle", "rentals.edit", "payments.record", "customers.edit"],
  driver: ["deliveries.handle", "payments.record"],
};

export function can(role: Role | string | null | undefined, permission: Permission): boolean {
  return !!role && (ROLE_PERMISSIONS[role as Role] ?? []).includes(permission);
}

/** What each permission means, for the custom-role editor. Grouped by area. */
export const PERMISSION_INFO: Record<Permission, { group: string; label: string; about: string }> = {
  "office.view": { group: "Office", label: "Use the office app", about: "See rentals, customers, assets and the calendar" },
  "rentals.edit": { group: "Rentals", label: "Create and edit rentals", about: "Rentouts, quotations, items and tasks" },
  "rentals.cancel": { group: "Rentals", label: "Cancel and refund", about: "Cancel orders and give refunds" },
  "deliveries.handle": { group: "Rentals", label: "Deliver and receive", about: "Hand items over and take them back" },
  "payments.record": { group: "Payments", label: "Record payments", about: "Take payments and deposits" },
  "payments.modify": { group: "Payments", label: "Change payments", about: "Edit or delete recorded payments" },
  "customers.edit": { group: "Customers", label: "Add and edit customers", about: "Customer details and categories" },
  "assets.edit": { group: "Stock", label: "Add and edit assets", about: "Assets, categories and brands" },
  "inventory.edit": { group: "Stock", label: "Manage inventory", about: "Purchases, transfers, adjustments and suppliers" },
  "expenses.view": { group: "Money", label: "See expenses", about: "The Expenses page" },
  "expenses.edit": { group: "Money", label: "Add and edit expenses", about: "Record and change expenses" },
  "reports.view": { group: "Money", label: "See reports", about: "Sales, payments and stock reports" },
  "settings.manage": { group: "Admin", label: "Change settings", about: "Lists, tax, terms, alerts and email templates" },
  "team.manage": { group: "Admin", label: "Manage the team", about: "Owner and Admin only" },
  "org.manage": { group: "Admin", label: "Business profile and billing", about: "Owner only" },
};

/**
 * A custom role is a named set of permissions on top of one of two apps:
 * the office app (it is stored as a "staff" member) or the driver app ("driver").
 * Team, business-profile and billing access stay with the built-in Owner and Admin roles.
 */
export const CUSTOM_ROLE_BASES = ["staff", "driver"] as const;
export type CustomRoleBase = (typeof CUSTOM_ROLE_BASES)[number];
export const CUSTOM_ROLE_BASE_LABEL: Record<CustomRoleBase, string> = { staff: "Office app", driver: "Driver app" };
export const CUSTOM_ROLE_CHOICES: Record<CustomRoleBase, readonly Permission[]> = {
  staff: PERMISSIONS.filter((p) => p !== "office.view" && p !== "team.manage" && p !== "org.manage"),
  driver: ["deliveries.handle", "payments.record"],
};

/** The permissions a custom role really grants: only what its app allows (office roles always see the office app). */
export function customRolePermissions(base: CustomRoleBase, chosen: readonly string[]): Permission[] {
  const allowed = CUSTOM_ROLE_CHOICES[base];
  const picked = PERMISSIONS.filter((p) => allowed.includes(p) && chosen.includes(p));
  return base === "staff" ? ["office.view", ...picked] : picked;
}

/** Read a stored permissions JSON safely. */
export function parsePermissions(json: string | null | undefined): string[] {
  try {
    const v = JSON.parse(json ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export interface CustomRoleDTO {
  id: number;
  name: string;
  description: string | null;
  base: CustomRoleBase;
  /** The effective permissions (office roles include office.view). */
  permissions: Permission[];
  memberCount: number;
}

/** Roles this role may give to (or take from) someone else. */
export function assignableRoles(role: Role): Role[] {
  if (role === "owner") return [...ROLES];
  if (role === "admin") return ["manager", "staff", "driver"];
  return [];
}

export const INDUSTRIES = [
  { id: "medical", label: "Medical & healthcare equipment" },
  { id: "event", label: "Party & event rentals" },
  { id: "camera", label: "Camera & AV equipment" },
  { id: "construction", label: "Construction & tools" },
  { id: "furniture", label: "Furniture & appliances" },
  { id: "general", label: "Other equipment" },
] as const;
export type Industry = (typeof INDUSTRIES)[number]["id"];

export const PASSWORD_MIN = 8;

export interface MeDTO {
  user: { id: number; name: string; email: string; role: Role; isPlatformAdmin: boolean; customRole: { id: number; name: string } | null };
  /** Subscription state: drives the trial/grace/read-only banner. */
  access: import("./billing.js").AccessState;
  organization: {
    id: number;
    name: string;
    slug: string;
    industry: string;
    logoUrl: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    gstNumber: string | null;
    /** GST state code (e.g. "33"), for the place of supply on RentDesk's invoices. */
    state: string | null;
    /** Code in front of order numbers (ZDR-R100001); "" = plain numbers; null = made on first order. */
    numberPrefix: string | null;
    /** A paid plan chosen to start at the end of the trial / current period. */
    nextPlan: string | null;
    plan: string;
    trialEndsAt: string | null;
  };
  permissions: Permission[];
}

export interface TeamMemberDTO {
  id: number;
  name: string;
  email: string | null;
  role: Role;
  /** Set when the member has a custom role; `role` is then its app (staff or driver). */
  customRoleId: number | null;
  customRoleName: string | null;
  active: boolean;
  hasLogin: boolean;
  invitePending: boolean;
  lastLoginAt: string | null;
  isYou: boolean;
}

// ---------------------------------------------------------------------------
// Driver app (Phase 6)

export type JobKind = "delivery" | "pickup";

export interface DriverJobDTO {
  rentoutId: string;
  kind: JobKind;
  /** Day the job is due (UTC-midnight Kolkata day, ISO). */
  dueDate: string;
  /** Time of day it's due, "HH:MM", when the order has one. */
  dueTime?: string | null;
  /** Due before the day being viewed and still not done. */
  late: boolean;
  status: string;
  customerName: string;
  customerMobile: string | null;
  address: string | null;
  transportType: string | null;
  itemCount: number;
  itemsSummary: string;
  balanceDueCents: number;
  driverId: number | null;
  driverName: string | null;
  branchName: string;
}

export interface HandoverDTO {
  id: number;
  kind: JobKind;
  resultStatus: string;
  receivedBy: string | null;
  note: string | null;
  signatureUrl: string | null;
  photoUrls: string[];
  collectedCents: number;
  createdByName: string | null;
  createdAt: string;
}

export interface DriverJobDetailDTO extends DriverJobDTO {
  notes: string | null;
  rentFrom: string;
  rentTo: string;
  rentFromTime?: string | null;
  rentToTime?: string | null;
  grandTotalCents: number;
  paidCents: number;
  depositDueCents: number;
  depositedCents: number;
  items: { id: number; assetName: string; qty: number; serialNo: string | null; comment: string | null }[];
  handovers: HandoverDTO[];
}
