import { Router } from "express";
import { storeFile, uploader } from "../lib/storage.js";
import { z } from "zod";
import {
  assignableRoles,
  customRolePermissions,
  CUSTOM_ROLE_BASES,
  gstinState,
  INDUSTRIES,
  parsePermissions,
  PERMISSIONS,
  stateName,
  ROLE_LABEL,
  ROLES,
  type CustomRoleBase,
  type CustomRoleDTO,
  type Role,
  type TeamMemberDTO,
  NUMBER_PREFIX_RE,
} from "@aeoncare/shared";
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
    include: {
      authTokens: { where: { type: "invite", usedAt: null, expiresAt: { gt: new Date() } }, select: { id: true } },
      customRole: { select: { id: true, name: true, base: true } },
    },
  });
  return users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role as Role,
    customRoleId: u.customRole && u.customRole.base === u.role ? u.customRole.id : null,
    customRoleName: u.customRole && u.customRole.base === u.role ? u.customRole.name : null,
    active: u.active,
    hasLogin: !!u.passwordHash,
    invitePending: !u.passwordHash && u.authTokens.length > 0,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    isYou: u.id === meId,
  }));
}

const role = z.enum(ROLES);
const customRoleId = z.number().int().positive();

/** A custom role of this business (404 otherwise); members with it are stored with its app as their role. */
async function findCustomRole(id: number) {
  const r = await prisma.customRole.findUnique({ where: { id } });
  if (!r) throw new HttpError(404, "That role doesn't exist any more");
  return r;
}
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
    Promise.all([prisma.user.findUnique({ where: { id: userId }, include: { customRole: true } }), prisma.organization.findUnique({ where: { id: invitedBy.organizationId } })]),
  );
  if (user?.email && org) {
    const roleName = user.customRole?.name ?? ROLE_LABEL[user.role as Role] ?? user.role;
    void sendInviteEmail(user.email, { name: user.name, businessName: org.name, invitedBy: invitedBy.name, role: roleName, link });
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
    const input = z
      .object({ name: z.string().trim().min(1, "Enter a name").max(100), role: role.optional(), customRoleId: customRoleId.nullish(), email: email.optional().or(z.literal("")) })
      .refine((v) => v.role || v.customRoleId, "Choose a role")
      .parse(req.body);
    const custom = input.customRoleId ? await findCustomRole(input.customRoleId) : null;
    const newRole = (custom?.base as Role | undefined) ?? input.role!;
    assertCanAssign(req.auth!.role, newRole);
    const address = input.email || null;
    if (address && (await emailTaken(address))) throw new HttpError(409, "This email already has an account");
    if (address) await assertWithinLimit(req.auth!.organizationId, "user");
    const user = await prisma.user.create({ data: { name: input.name, role: newRole, customRoleId: custom?.id ?? null, email: address } });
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
    const body = z
      .object({ name: z.string().trim().min(1).max(100).optional(), role: role.optional(), customRoleId: customRoleId.nullish(), active: z.boolean().optional() })
      .parse(req.body);
    const actor = req.auth!;
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new HttpError(404, "Member not found");
    const current = user.role as Role;
    // A custom role sets the member's app (staff or driver); a built-in role clears any custom role.
    const custom = body.customRoleId ? await findCustomRole(body.customRoleId) : null;
    const input: { name?: string; role?: Role; active?: boolean; customRoleId?: number | null } = { name: body.name, active: body.active };
    if (custom) Object.assign(input, { role: custom.base as Role, customRoleId: custom.id });
    else if (body.role) Object.assign(input, { role: body.role, customRoleId: null });

    if (id === actor.userId && (input.role !== undefined || input.customRoleId !== undefined || input.active === false)) {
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
// /api/team/roles — the business's custom roles (team.manage)
// ---------------------------------------------------------------------------
const MAX_CUSTOM_ROLES = 20;

const roleInput = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Give the role a name")
    .max(40)
    .refine((v) => !Object.values(ROLE_LABEL).some((l) => l.toLowerCase() === v.toLowerCase()), "That name is already a built-in role"),
  description: z
    .string()
    .trim()
    .max(200)
    .nullish()
    .transform((v) => v || null),
  base: z.enum(CUSTOM_ROLE_BASES),
  permissions: z.array(z.enum(PERMISSIONS)).max(PERMISSIONS.length),
});

async function rolesDTO(): Promise<CustomRoleDTO[]> {
  const rows = await prisma.customRole.findMany({ orderBy: { name: "asc" }, include: { users: { select: { role: true, active: true } } } });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    base: r.base as CustomRoleBase,
    permissions: customRolePermissions(r.base as CustomRoleBase, parsePermissions(r.permissions)),
    memberCount: r.users.filter((u) => u.role === r.base).length,
  }));
}

async function assertNameFree(name: string, exceptId?: number) {
  const clash = await prisma.customRole.findFirst({ where: { name: { equals: name, mode: "insensitive" }, ...(exceptId ? { id: { not: exceptId } } : {}) } });
  if (clash) throw new HttpError(409, `There's already a role called "${clash.name}"`);
}

teamRouter.get("/roles", async (_req, res, next) => {
  try {
    res.json(await rolesDTO());
  } catch (err) {
    next(err);
  }
});

teamRouter.post("/roles", async (req, res, next) => {
  try {
    const input = roleInput.parse(req.body);
    if ((await prisma.customRole.count()) >= MAX_CUSTOM_ROLES) throw new HttpError(409, `A business can have up to ${MAX_CUSTOM_ROLES} custom roles`);
    await assertNameFree(input.name);
    const row = await prisma.customRole.create({
      data: { name: input.name, description: input.description, base: input.base, permissions: JSON.stringify(customRolePermissions(input.base, input.permissions)) },
    });
    res.status(201).json((await rolesDTO()).find((r) => r.id === row.id));
  } catch (err) {
    next(err);
  }
});

teamRouter.put("/roles/:roleId", async (req, res, next) => {
  try {
    const existing = await findCustomRole(Number(req.params.roleId));
    const input = roleInput.parse(req.body);
    await assertNameFree(input.name, existing.id);
    if (input.base !== existing.base && (await prisma.user.count({ where: { customRoleId: existing.id } })) > 0) {
      throw new HttpError(409, "People have this role, so its app can't change. Give them another role first, or make a new role.");
    }
    await prisma.customRole.update({
      where: { id: existing.id },
      data: { name: input.name, description: input.description, base: input.base, permissions: JSON.stringify(customRolePermissions(input.base, input.permissions)) },
    });
    // Signed-in members pick up the new permissions on their next request.
    res.json((await rolesDTO()).find((r) => r.id === existing.id));
  } catch (err) {
    next(err);
  }
});

teamRouter.delete("/roles/:roleId", async (req, res, next) => {
  try {
    const existing = await findCustomRole(Number(req.params.roleId));
    const members = await prisma.user.count({ where: { customRoleId: existing.id } });
    if (members > 0) throw new HttpError(409, `${members} ${members === 1 ? "person has" : "people have"} this role. Give them another role first.`);
    await prisma.customRole.delete({ where: { id: existing.id } });
    res.status(204).end();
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
        numberPrefix: z
          .string()
          .trim()
          .transform((v) => v.toUpperCase())
          .refine((v) => NUMBER_PREFIX_RE.test(v), "Use 2 to 4 letters or digits, starting with a letter (e.g. ABC)")
          .optional(),
      })
      .parse(req.body);
    if (input.numberPrefix) {
      const taken = await runAsSystem(() => prisma.organization.findFirst({ where: { numberPrefix: input.numberPrefix, id: { not: req.auth!.organizationId } } }));
      if (taken) throw new HttpError(409, `The code ${input.numberPrefix} is already used by another business. Try another.`);
    }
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
