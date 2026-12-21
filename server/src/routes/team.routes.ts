import { Router } from "express";
import { storeFile, uploader } from "../lib/storage.js";
import { z } from "zod";
import { assignableRoles, gstinState, INDUSTRIES, stateName, ROLE_LABEL, ROLES, type Role, type TeamMemberDTO } from "@aeoncare/shared";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { runAsSystem } from "../lib/tenant.js";
import { appUrl, issueToken } from "./auth.routes.js";
import { emailConfigured, sendInviteEmail } from "../lib/mailer.js";
import { assertWithinLimit } from "../services/billing.service.js";


// ---------------------------------------------------------------------------
// /api/team — members of the signed-in user's organisation (team.manage)
// ---------------------------------------------------------------------------
export const teamRouter = Router();

async function toDTO(userIds: number[] | null, meId: number): Promise<TeamMemberDTO[]> {
  const users = await prisma.user.findMany({
    where: userIds ? { id: { in: userIds } } : {},
    orderBy: [{ active: "desc" }, { name: "asc" }],
    include: { authTokens: { where: { type: "invite", usedAt: null, expiresAt: { gt: new Date() } }, select: { id: true } } },
  });
  return users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role as Role,
    active: u.active,
    hasLogin: !!u.passwordHash,
    invitePending: !u.passwordHash && u.authTokens.length > 0,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    isYou: u.id === meId,
  }));
}

const role = z.enum(ROLES);
const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(200);

function assertCanAssign(actor: Role, ...roles: Role[]) {
  const ok = assignableRoles(actor);
  for (const r of roles) {
    if (!ok.includes(r)) throw new HttpError(403, `Only an owner can manage ${r === "owner" ? "owners" : "admins"}`);
  }
}

async function emailTaken(address: string, exceptUserId?: number) {
  const u = await runAsSystem(() => prisma.user.findUnique({ where: { email: address } }));
  return !!u && u.id !== exceptUserId;
}

/** New invite link for a member, also emailed to them when email is set up. */
async function inviteLink(userId: number, invitedBy: { name: string; organizationId: number }) {
  const token = await issueToken(userId, "invite", 7);
  const link = `${appUrl()}/invite/${token}`;
  const [user, org] = await runAsSystem(() =>
    Promise.all([prisma.user.findUnique({ where: { id: userId } }), prisma.organization.findUnique({ where: { id: invitedBy.organizationId } })]),
  );
  if (user?.email && org) {
    void sendInviteEmail(user.email, { name: user.name, businessName: org.name, invitedBy: invitedBy.name, role: ROLE_LABEL[user.role as Role] ?? user.role, link });
  }
  return link;
}

teamRouter.get("/", async (req, res, next) => {
  try {
    res.json(await toDTO(null, req.auth!.userId));
  } catch (err) {
    next(err);
  }
});

/** Add a member. With an email they get an invite link; without one they're a profile only (e.g. a driver with no phone login). */
teamRouter.post("/", async (req, res, next) => {
  try {
    const input = z.object({ name: z.string().trim().min(1, "Enter a name").max(100), role, email: email.optional().or(z.literal("")) }).parse(req.body);
    assertCanAssign(req.auth!.role, input.role);
    const address = input.email || null;
    if (address && (await emailTaken(address))) throw new HttpError(409, "This email already has an account");
    if (address) await assertWithinLimit(req.auth!.organizationId, "user");
    const user = await prisma.user.create({ data: { name: input.name, role: input.role, email: address } });
    const link = address ? await inviteLink(user.id, req.auth!) : null;
    res.status(201).json({ member: (await toDTO([user.id], req.auth!.userId))[0], inviteLink: link, emailSent: !!link && emailConfigured() });
  } catch (err) {
    next(err);
  }
});

/** (Re)issue an invite link, optionally setting the email of a member who has none yet. */
teamRouter.post("/:id/invite", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const input = z.object({ email: email.optional() }).parse(req.body ?? {});
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new HttpError(404, "Member not found");
    if (user.passwordHash) throw new HttpError(409, "This member already has a login");
    if (!user.active) throw new HttpError(409, "Reactivate this member first");
    assertCanAssign(req.auth!.role, user.role as Role);
    const address = input.email ?? user.email;
    if (!address) throw new HttpError(400, "Enter an email address for the invite");
    if (await emailTaken(address, user.id)) throw new HttpError(409, "This email already has an account");
    if (!user.email) await assertWithinLimit(req.auth!.organizationId, "user", { excludeUserId: user.id });
    if (address !== user.email) await prisma.user.update({ where: { id }, data: { email: address } });
    res.json({ member: (await toDTO([id], req.auth!.userId))[0], inviteLink: await inviteLink(id, req.auth!), emailSent: emailConfigured() });
  } catch (err) {
    next(err);
  }
});

teamRouter.patch("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const input = z.object({ name: z.string().trim().min(1).max(100).optional(), role: role.optional(), active: z.boolean().optional() }).parse(req.body);
    const actor = req.auth!;
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new HttpError(404, "Member not found");
    const current = user.role as Role;

    if (id === actor.userId && (input.role !== undefined || input.active === false)) {
      throw new HttpError(400, "You can't change your own role or deactivate yourself");
    }
    if (input.role !== undefined || input.active !== undefined) assertCanAssign(actor.role, current, ...(input.role ? [input.role] : []));
    if (input.active === true && !user.active && user.email) await assertWithinLimit(actor.organizationId, "user", { excludeUserId: id });

    // Keep at least one active owner who can sign in.
    const losingOwner = current === "owner" && ((input.role && input.role !== "owner") || input.active === false);
    if (losingOwner) {
      const owners = await prisma.user.count({ where: { role: "owner", active: true, passwordHash: { not: null }, id: { not: id } } });
      if (owners === 0) throw new HttpError(400, "The business needs at least one active owner");
    }

    await prisma.user.update({ where: { id }, data: input });
    if (input.active === false || (input.role && input.role !== current)) {
      // Sign them out everywhere so the change applies immediately.
      await runAsSystem(() => prisma.session.deleteMany({ where: { userId: id } }));
    }
    res.json((await toDTO([id], actor.userId))[0]);
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// /api/org — the business profile (reads: any member, writes: org.manage)
// ---------------------------------------------------------------------------
export const orgRouter = Router();

/** Optional text: trimmed, and an empty box clears the value. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v ? v : null));

orgRouter.patch("/", async (req, res, next) => {
  try {
    const input = z
      .object({
        name: z.string().trim().min(2, "Enter the business name").max(100).optional(),
        industry: z.enum(INDUSTRIES.map((i) => i.id) as [string, ...string[]]).optional(),
        address: optionalText(300),
        phone: optionalText(30),
        email: optionalText(200).refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address"),
        gstNumber: optionalText(15)
          .transform((v) => (v ? v.toUpperCase() : v))
          .refine((v) => !v || /^[0-9]{2}[A-Z0-9]{10}[0-9A-Z]{3}$/.test(v), "GSTIN should be 15 characters, e.g. 33ABCDE1234F1Z5"),
        state: optionalText(2).refine((v) => !v || !!stateName(v), "Choose a state from the list"),
      })
      .parse(req.body);
    // A valid GSTIN says which state the business is in.
    const fromGstin = gstinState(input.gstNumber);
    if (fromGstin) input.state = fromGstin;
    const org = await runAsSystem(() => prisma.organization.update({ where: { id: req.auth!.organizationId }, data: input }));
    res.json(org);
  } catch (err) {
    next(err);
  }
});

const logoUpload = uploader({ kind: "image", maxMB: 2 });

/** Business logo, shown in the sidebar and on receipts. */
orgRouter.post("/logo", logoUpload.single("logo"), async (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, "Choose an image for the logo");
    const logoUrl = await storeFile(req.file, "branding");
    const org = await runAsSystem(() => prisma.organization.update({ where: { id: req.auth!.organizationId }, data: { logoUrl } }));
    res.status(201).json({ logoUrl: org.logoUrl });
  } catch (err) {
    next(err);
  }
});

orgRouter.delete("/logo", async (req, res, next) => {
  try {
    await runAsSystem(() => prisma.organization.update({ where: { id: req.auth!.organizationId }, data: { logoUrl: null } }));
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
