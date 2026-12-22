import { Router, type Request } from "express";
import { z } from "zod";
import { INDUSTRIES, LIST_DEFAULTS, PASSWORD_MIN, type MeDTO, type Role } from "@aeoncare/shared";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { hashPassword, hashToken, newToken, verifyPassword } from "../lib/password.js";
import { runAsSystem, runAsTenant } from "../lib/tenant.js";
import { endSession, isPlatformAdmin, loadAuth, permissionsOf, startSession } from "../middleware/auth.js";
import { accessFor } from "../services/billing.service.js";
import { sendPasswordResetEmail, sendWelcomeEmail } from "../lib/mailer.js";

const router = Router();

const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(200);
const password = z.string().min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters`).max(200);
const name = z.string().trim().min(1, "Enter your name").max(100);

// ---------------------------------------------------------------------------
// Brute-force protection: a few attempts per IP+email, then a cool-down.
// Counted in the database (RateLimit) so it works across several server copies.
// ---------------------------------------------------------------------------
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

async function checkRate(key: string) {
  const a = await runAsSystem(() => prisma.rateLimit.findUnique({ where: { key } }));
  if (a && a.resetAt.getTime() > Date.now() && a.count >= MAX_ATTEMPTS) {
    throw new HttpError(429, "Too many attempts. Wait 15 minutes and try again.");
  }
}
async function failRate(key: string) {
  const resetAt = new Date(Date.now() + WINDOW_MS);
  // One atomic statement: start a new window if the old one ran out, else count up.
  await runAsSystem(
    () => prisma.$executeRaw`
      INSERT INTO "RateLimit" ("key", "count", "resetAt") VALUES (${key}, 1, ${resetAt})
      ON CONFLICT ("key") DO UPDATE SET
        "count"   = CASE WHEN "RateLimit"."resetAt" < now() THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" < now() THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END`,
  );
}
const clearRate = (key: string) => runAsSystem(() => prisma.rateLimit.deleteMany({ where: { key } }));
const rateKey = (req: Request, who: string) => `${req.ip}|${who}`;

export { appUrl } from "../lib/appUrl.js";
import { appUrl } from "../lib/appUrl.js";


export async function issueToken(userId: number, type: "invite" | "reset" | "setup", days: number) {
  const token = newToken();
  await runAsSystem(async () => {
    // Only the newest link of each kind works.
    await prisma.authToken.deleteMany({ where: { userId, type, usedAt: null } });
    await prisma.authToken.create({ data: { id: hashToken(token), userId, type, expiresAt: new Date(Date.now() + days * 864e5) } });
  });
  return token;
}

async function useToken(token: string, type: "invite" | "reset" | "setup", consume: boolean) {
  return runAsSystem(async () => {
    const t = await prisma.authToken.findUnique({ where: { id: hashToken(token) }, include: { user: true } });
    if (!t || t.type !== type || t.usedAt || t.expiresAt < new Date() || !t.user.active) {
      throw new HttpError(400, "This link is invalid or has expired. Ask for a new one.");
    }
    if (consume) await prisma.authToken.update({ where: { id: t.id }, data: { usedAt: new Date() } });
    return t;
  });
}

async function me(userId: number): Promise<MeDTO> {
  return runAsSystem(async () => {
    const u = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { customRole: true } });
    const org = await prisma.organization.findUniqueOrThrow({ where: { id: u.organizationId } });
    const role = u.role as Role;
    const custom = u.customRole && u.customRole.base === role ? u.customRole : null;
    return {
      user: { id: u.id, name: u.name, email: u.email ?? "", role, isPlatformAdmin: isPlatformAdmin(u.email), customRole: custom ? { id: custom.id, name: custom.name } : null },
      access: await accessFor(org.id),
      organization: {
        id: org.id,
        name: org.name,
        slug: org.slug,
        industry: org.industry,
        logoUrl: org.logoUrl,
        address: org.address,
        phone: org.phone,
        email: org.email,
        gstNumber: org.gstNumber,
        numberPrefix: org.numberPrefix,
        state: org.state,
        nextPlan: org.nextPlan,
        plan: org.plan,
        trialEndsAt: org.trialEndsAt ? org.trialEndsAt.toISOString() : null,
      },
      permissions: permissionsOf(role, custom),
    };
  });
}

async function emailTaken(address: string, exceptUserId?: number) {
  const u = await runAsSystem(() => prisma.user.findUnique({ where: { email: address } }));
  return !!u && u.id !== exceptUserId;
}

// ---------------------------------------------------------------------------
// Starter data so a new business can create its first rental straight away.
// ---------------------------------------------------------------------------
const STARTER_CATEGORIES: Record<string, string[]> = {
  medical: ["Hospital beds", "Wheelchairs", "Oxygen equipment", "Patient monitors", "Mobility aids"],
  event: ["Furniture", "Lighting", "Sound", "Tents & canopies", "Decor"],
  camera: ["Cameras", "Lenses", "Lighting", "Audio", "Accessories"],
  construction: ["Power tools", "Scaffolding", "Generators", "Heavy equipment", "Safety gear"],
  furniture: ["Furniture", "Appliances", "Electronics", "Beds & mattresses"],
  general: ["Equipment", "Accessories"],
};

function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "business";
}

const signupSchema = z.object({
  businessName: z.string().trim().min(2, "Enter your business name").max(100),
  industry: z.enum(INDUSTRIES.map((i) => i.id) as [string, ...string[]]).default("general"),
  name,
  email,
  password,
});

router.post("/signup", async (req, res, next) => {
  try {
    const input = signupSchema.parse(req.body);
    await checkRate(rateKey(req, "signup"));
    await failRate(rateKey(req, "signup")); // counts every signup from one IP, not just failures
    if (await emailTaken(input.email)) throw new HttpError(409, "An account with this email already exists. Sign in instead.");

    const org = await runAsSystem(async () => {
      let slug = slugify(input.businessName);
      for (let i = 2; await prisma.organization.findUnique({ where: { slug } }); i++) slug = `${slugify(input.businessName)}-${i}`;
      return prisma.organization.create({
        data: { name: input.businessName, slug, industry: input.industry, plan: "trial", trialEndsAt: new Date(Date.now() + 14 * 864e5) },
      });
    });

    const passwordHash = await hashPassword(input.password);
    const user = await runAsTenant({ organizationId: org.id, userId: null, role: "owner" }, async () => {
      const owner = await prisma.user.create({ data: { name: input.name, email: input.email, passwordHash, role: "owner" } });
      await prisma.branch.create({ data: { name: "Main branch" } });
      await prisma.category.createMany({ data: (STARTER_CATEGORIES[input.industry] ?? STARTER_CATEGORIES.general).map((n) => ({ name: n })) });
      await prisma.customerCategory.createMany({ data: ["Regular", "Business", "Hospital / Clinic"].map((n) => ({ name: n })) });
      await prisma.expenseCategory.createMany({ data: ["Transport", "Repairs & maintenance", "Salaries", "Rent & utilities", "Other"].map((n) => ({ name: n })) });
      await prisma.listItem.createMany({ data: Object.entries(LIST_DEFAULTS).flatMap(([kind, names]) => names.map((name) => ({ kind, name }))) });
      return owner;
    });

    await startSession(req, res, user.id);
    void sendWelcomeEmail(input.email, { name: input.name, businessName: input.businessName, trialDays: 14, link: appUrl() });
    res.status(201).json(await me(user.id));
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const input = z.object({ email, password: z.string().min(1, "Enter your password").max(200) }).parse(req.body);
    const key = rateKey(req, input.email);
    await checkRate(key);
    const user = await runAsSystem(() => prisma.user.findUnique({ where: { email: input.email } }));
    const ok = await verifyPassword(input.password, user?.passwordHash);
    if (!user || !ok || !user.active) {
      await failRate(key);
      throw new HttpError(401, user && ok && !user.active ? "This account has been deactivated. Ask your business owner." : "Wrong email or password");
    }
    await clearRate(key);
    await startSession(req, res, user.id);
    res.json(await me(user.id));
  } catch (err) {
    next(err);
  }
});

router.post("/logout", async (req, res, next) => {
  try {
    await endSession(req, res);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

router.get("/me", async (req, res, next) => {
  try {
    const auth = await loadAuth(req);
    if (!auth) return res.status(401).json({ error: "Please sign in" });
    res.json(await me(auth.userId));
  } catch (err) {
    next(err);
  }
});

router.post("/change-password", async (req, res, next) => {
  try {
    const auth = await loadAuth(req);
    if (!auth) return res.status(401).json({ error: "Please sign in" });
    const input = z.object({ currentPassword: z.string().min(1).max(200), newPassword: password }).parse(req.body);
    const user = await runAsSystem(() => prisma.user.findUniqueOrThrow({ where: { id: auth.userId } }));
    if (!(await verifyPassword(input.currentPassword, user.passwordHash))) throw new HttpError(400, "Current password is wrong");
    await runAsSystem(async () => {
      await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(input.newPassword) } });
      // Sign out every other device.
      await prisma.session.deleteMany({ where: { userId: user.id, id: { not: auth.sessionId } } });
    });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

router.post("/forgot-password", async (req, res, next) => {
  try {
    const input = z.object({ email }).parse(req.body);
    const key = rateKey(req, `forgot|${input.email}`);
    await checkRate(key);
    await failRate(key);
    const user = await runAsSystem(() => prisma.user.findUnique({ where: { email: input.email } }));
    if (user?.active && user.passwordHash) {
      const token = await issueToken(user.id, "reset", 1);
      // Not awaited: the reply must take the same time whether or not the account exists.
      void sendPasswordResetEmail(input.email, { name: user.name, link: `${appUrl()}/reset-password/${token}` });
    }
    // Same answer either way, so this can't be used to discover which emails have accounts.
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post("/reset-password", async (req, res, next) => {
  try {
    const input = z.object({ token: z.string().min(10).max(200), password }).parse(req.body);
    const t = await useToken(input.token, "reset", true);
    await runAsSystem(async () => {
      await prisma.user.update({ where: { id: t.userId }, data: { passwordHash: await hashPassword(input.password) } });
      await prisma.session.deleteMany({ where: { userId: t.userId } });
    });
    await startSession(req, res, t.userId);
    res.json(await me(t.userId));
  } catch (err) {
    next(err);
  }
});

/** Details shown on the invite / setup page before the person sets a password. */
router.get("/link/:type/:token", async (req, res, next) => {
  try {
    const type = z.enum(["invite", "setup", "reset"]).parse(req.params.type);
    const t = await useToken(req.params.token, type, false);
    const [org, custom] = await runAsSystem(() =>
      Promise.all([
        prisma.organization.findUniqueOrThrow({ where: { id: t.user.organizationId } }),
        t.user.customRoleId ? prisma.customRole.findUnique({ where: { id: t.user.customRoleId } }) : null,
      ]),
    );
    res.json({ name: t.user.name, email: t.user.email, role: t.user.role, roleName: custom?.name ?? null, organizationName: org.name });
  } catch (err) {
    next(err);
  }
});

router.post("/accept-invite", async (req, res, next) => {
  try {
    const input = z.object({ token: z.string().min(10).max(200), name, password }).parse(req.body);
    const t = await useToken(input.token, "invite", true);
    await runAsSystem(async () =>
      prisma.user.update({ where: { id: t.userId }, data: { name: input.name, passwordHash: await hashPassword(input.password) } }),
    );
    await startSession(req, res, t.userId);
    res.json(await me(t.userId));
  } catch (err) {
    next(err);
  }
});

/** First owner of an organisation that existed before logins (created from the start-up link). */
router.post("/setup", async (req, res, next) => {
  try {
    const input = z.object({ token: z.string().min(10).max(200), name, email, password }).parse(req.body);
    const t = await useToken(input.token, "setup", false);
    if (await emailTaken(input.email, t.userId)) throw new HttpError(409, "This email is already used by another account");
    await useToken(input.token, "setup", true);
    await runAsSystem(async () =>
      prisma.user.update({
        where: { id: t.userId },
        data: { name: input.name, email: input.email, passwordHash: await hashPassword(input.password), role: "owner", active: true },
      }),
    );
    await startSession(req, res, t.userId);
    res.json(await me(t.userId));
  } catch (err) {
    next(err);
  }
});

/** Does this business have an owner who can sign in? */
async function hasOwnerLogin(organizationId: number) {
  return !!(await runAsSystem(() => prisma.user.findFirst({ where: { organizationId, role: "owner", active: true, passwordHash: { not: null } } })));
}

/**
 * A one-time link (valid 7 days) for a business with no owner login to create one. Only the newest link works.
 * Used from the product admin page, and printed at start-up when running locally.
 */
export async function ownerSetupLink(organizationId: number): Promise<string> {
  if (await hasOwnerLogin(organizationId)) throw new HttpError(409, "This business already has an owner login");
  const placeholder = await runAsTenant({ organizationId, userId: null, role: "owner" }, async () => {
    return (
      (await prisma.user.findFirst({ where: { role: "owner", passwordHash: null } })) ??
      (await prisma.user.create({ data: { name: "Owner", role: "owner" } }))
    );
  });
  const token = await issueToken(placeholder.id, "setup", 7);
  return `${appUrl()}/setup/${token}`;
}

/**
 * On start-up (local only): any organisation without an owner who can sign in gets a fresh setup link in the log.
 * Skipped on Vercel, where every cold start would replace the link; use the product admin page there.
 */
export async function printSetupLinks() {
  if (process.env.VERCEL) return;
  const orgs = await runAsSystem(() => prisma.organization.findMany());
  for (const org of orgs) {
    if (await hasOwnerLogin(org.id)) continue;
    console.log(`[auth] "${org.name}" has no owner login yet. Create it here (valid 7 days): ${await ownerSetupLink(org.id)}`);
  }
}

export default router;
