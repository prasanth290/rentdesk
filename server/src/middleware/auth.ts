import { accessFor } from "../services/billing.service.js";
import type { NextFunction, Request, Response } from "express";
import { ROLE_PERMISSIONS, customRolePermissions, parsePermissions, type CustomRoleBase, type Permission, type Role } from "@aeoncare/shared";
import { prisma } from "../lib/prisma.js";
import { hashToken, newToken } from "../lib/password.js";
import { enterTenant, runAsSystem } from "../lib/tenant.js";
import { isProduction } from "../lib/runtime.js";

export const SESSION_COOKIE = "rd_session";
const SESSION_DAYS = 30;
const TOUCH_EVERY_MS = 60 * 60 * 1000;

export interface AuthInfo {
  sessionId: string;
  userId: number;
  organizationId: number;
  role: Role;
  /** Effective permissions: the custom role's when the user has one, else the built-in role's. */
  permissions: Permission[];
  customRoleName: string | null;
  name: string;
  email: string;
}

/** A user's effective permissions. A custom role only counts while it matches the user's app (staff or driver). */
export function permissionsOf(role: Role, custom: { base: string; permissions: string; name: string } | null): Permission[] {
  if (custom && custom.base === role && (role === "staff" || role === "driver")) return customRolePermissions(role as CustomRoleBase, parsePermissions(custom.permissions));
  return [...(ROLE_PERMISSIONS[role] ?? [])];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthInfo;
    }
  }
}

export function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

function cookieAttrs(maxAgeSeconds: number) {
  const secure = isProduction ? "; Secure" : "";
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

/** Create a session for a user and set the cookie. Call inside runAsSystem or a tenant context. */
export async function startSession(req: Request, res: Response, userId: number) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5);
  await runAsSystem(async () => {
    await prisma.session.create({
      data: { id: hashToken(token), userId, expiresAt, userAgent: req.headers["user-agent"]?.slice(0, 200) ?? null },
    });
    await prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  });
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=${token}; ${cookieAttrs(SESSION_DAYS * 86400)}`);
}

export async function endSession(req: Request, res: Response) {
  const token = readCookie(req, SESSION_COOKIE);
  if (token) await runAsSystem(() => prisma.session.deleteMany({ where: { id: hashToken(token) } }));
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; ${cookieAttrs(0)}`);
}

/** Look up the session cookie. Returns null when missing, expired or the user is deactivated. */
export async function loadAuth(req: Request): Promise<AuthInfo | null> {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return null;
  const id = hashToken(token);
  return runAsSystem(async () => {
    const s = await prisma.session.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            organizationId: true,
            role: true,
            name: true,
            email: true,
            active: true,
            passwordHash: true,
            customRole: { select: { base: true, permissions: true, name: true } },
          },
        },
      },
    });
    if (!s || s.expiresAt < new Date() || !s.user.active || !s.user.passwordHash || !s.user.email) {
      if (s) await prisma.session.delete({ where: { id } }).catch(() => undefined);
      return null;
    }
    if (Date.now() - s.lastSeenAt.getTime() > TOUCH_EVERY_MS) {
      // Sliding expiry: an active user stays signed in.
      await prisma.session.update({ where: { id }, data: { lastSeenAt: new Date(), expiresAt: new Date(Date.now() + SESSION_DAYS * 864e5) } });
    }
    const role = s.user.role as Role;
    const custom = s.user.customRole && s.user.customRole.base === role ? s.user.customRole : null;
    return {
      sessionId: id,
      userId: s.user.id,
      organizationId: s.user.organizationId,
      role,
      permissions: permissionsOf(role, custom),
      customRoleName: custom?.name ?? null,
      name: s.user.name,
      email: s.user.email,
    };
  });
}

/** Rejects requests without a valid session; runs the rest of the request as the user's organisation. */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  loadAuth(req)
    .then((auth) => {
      if (!auth) return res.status(401).json({ error: "Please sign in" });
      req.auth = auth;
      enterTenant({ organizationId: auth.organizationId, userId: auth.userId, role: auth.role, permissions: auth.permissions }, next);
    })
    .catch(next);
}

/**
 * Which permission each write needs. First match wins; any other write needs `rentals.edit`.
 * Reads need office.view (everyone but drivers), apart from the few listed with method GET.
 */
const RULES: { methods: string; path: RegExp; permission: Permission | null }[] = [
  // Reads that are not for everyone
  { methods: "GET", path: /^\/api\/reports\//, permission: "reports.view" },
  { methods: "GET", path: /^\/api\/expenses(\/|$)/, permission: "expenses.view" },
  { methods: "GET", path: /^\/api\/team(\/|$)/, permission: "team.manage" },
  { methods: "GET", path: /^\/api\/settings\/users(\/|$)/, permission: "team.manage" },
  { methods: "*", path: /^\/api\/billing(\/|$)/, permission: "org.manage" }, // billing: owner only
  { methods: "*", path: /^\/api\/platform(\/|$)/, permission: null }, // product-owner admin; checked in the route
  { methods: "GET", path: /^\/api\/driver(\/|$)/, permission: "deliveries.handle" },
  { methods: "GET", path: /^\/api\/branches(\/|$)/, permission: null }, // names only; the shell needs them
  { methods: "GET", path: /./, permission: "office.view" }, // drivers can't read office data
  // Writes
  { methods: "POST", path: /^\/api\/notifications\//, permission: null },
  { methods: "PATCH", path: /^\/api\/notifications\//, permission: null },
  { methods: "PATCH", path: /^\/api\/tasks\/\d+$/, permission: null }, // anyone can tick off a task
  { methods: "*", path: /^\/api\/driver(\/|$)/, permission: "deliveries.handle" },
  { methods: "PATCH DELETE", path: /^\/api\/payments\//, permission: "payments.modify" },
  { methods: "POST", path: /^\/api\/payments\/\d+\/undo$/, permission: "payments.modify" },
  { methods: "POST", path: /^\/api\/rentouts\/[^/]+\/payments\/refund$/, permission: "rentals.cancel" },
  { methods: "POST", path: /^\/api\/rentouts\/[^/]+\/payments$/, permission: "payments.record" },
  { methods: "POST", path: /^\/api\/rentouts\/[^/]+\/collect$/, permission: "payments.record" },
  { methods: "POST", path: /^\/api\/rentouts\/[^/]+\/(deliver|receive|movements\/\d+\/undo)$/, permission: "deliveries.handle" },
  { methods: "POST", path: /^\/api\/rentouts\/[^/]+\/confirm-cancel$/, permission: "rentals.cancel" },
  { methods: "DELETE", path: /^\/api\/rentouts\/[^/]+$/, permission: "rentals.cancel" },
  { methods: "POST", path: /^\/api\/rentouts\/[^/]+\/expenses$/, permission: "expenses.edit" },
  { methods: "*", path: /^\/api\/(customers|customer-categories)(\/|$)/, permission: "customers.edit" },
  { methods: "*", path: /^\/api\/(assets|brands|categories)(\/|$)/, permission: "assets.edit" },
  { methods: "*", path: /^\/api\/(inventory|adjustment-orders|transfer-orders|purchase-orders|return-orders|suppliers)(\/|$)/, permission: "inventory.edit" },
  { methods: "*", path: /^\/api\/(expenses|expense-categories)(\/|$)/, permission: "expenses.edit" },
  { methods: "*", path: /^\/api\/settings\/users(\/|$)/, permission: "team.manage" },
  { methods: "*", path: /^\/api\/settings\//, permission: "settings.manage" },
  { methods: "*", path: /^\/api\/team(\/|$)/, permission: "team.manage" },
  { methods: "*", path: /^\/api\/org(\/|$)/, permission: "org.manage" },
];

export function permissionFor(method: string, path: string): Permission | null {
  for (const r of RULES) {
    if ((r.methods === "*" || r.methods.split(" ").includes(method)) && r.path.test(path)) return r.permission;
  }
  return "rentals.edit";
}

/** The request path as the rules see it: no query, no trailing slash, repeated slashes collapsed, lower case. */
export function normalisedPath(req: Request): string {
  let path = req.originalUrl.split("?")[0] ?? "";
  try {
    path = decodeURIComponent(path);
  } catch {
    /* keep it as sent */
  }
  return path.replace(/\/{2,}/g, "/").replace(/\/+$/, "").toLowerCase() || "/";
}

/** Enforces the RULES table. Mount after requireAuth. */
export function authorize(req: Request, res: Response, next: NextFunction) {
  const method = req.method === "HEAD" ? "GET" : req.method;
  // Express matches routes case-insensitively and decodes nothing here, so compare in lower case:
  // otherwise "/api/Payments/1" would reach the payments router while skipping the payments rule.
  const path = normalisedPath(req);
  const needed = permissionFor(method, path);
  if (needed && !req.auth?.permissions.includes(needed)) {
    return res.status(403).json({ error: "Your role doesn't allow this. Ask an owner or admin." });
  }
  next();
}

/** For routes that check one specific permission themselves. */
export function requirePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction) =>
    req.auth?.permissions.includes(permission) ? next() : res.status(403).json({ error: "Your role doesn't allow this. Ask an owner or admin." });
}

/**
 * When a business's trial or plan has ended (after the grace period) it is read-only: it can view and
 * print everything but not change anything, until a plan is chosen. Mount after authorize.
 */
const ALWAYS_ALLOWED = /^\/api\/(auth|billing|platform|notifications)(\/|$)/;
export async function enforceAccess(req: Request, res: Response, next: NextFunction) {
  try {
    if (req.method === "GET" || req.method === "HEAD" || !req.auth) return next();
    if (ALWAYS_ALLOWED.test(normalisedPath(req))) return next();
    const access = await accessFor(req.auth.organizationId);
    if (access.canWrite) return next();
    res.status(402).json({
      error: "Your plan has ended, so this account is read-only. Choose a plan in Settings → Billing to make changes again.",
      code: "read_only",
    });
  } catch (err) {
    next(err);
  }
}

/** The product owner(s), by email, from PLATFORM_ADMIN_EMAILS (comma-separated). */
export function isPlatformAdmin(email: string | null | undefined): boolean {
  if (!email) return false;
  const list = (process.env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return list.includes(email.toLowerCase());
}
