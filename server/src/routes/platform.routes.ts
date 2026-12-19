import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { computeAccess, type PlanId, type PlatformOrgDTO } from "@aeoncare/shared";
import { prisma } from "../lib/prisma.js";
import { runAsSystem } from "../lib/tenant.js";
import { HttpError } from "../lib/httpError.js";
import { isPlatformAdmin } from "../middleware/auth.js";
import { forgetAccess } from "../services/billing.service.js";

/**
 * /api/platform: the product owner's view across all businesses.
 * Only emails listed in PLATFORM_ADMIN_EMAILS get in; everyone else gets a plain 404.
 */
export const platformRouter = Router();

platformRouter.use((req: Request, res: Response, next: NextFunction) => {
  if (!isPlatformAdmin(req.auth?.email)) return res.status(404).json({ error: "Not found" });
  next();
});

platformRouter.get("/orgs", async (_req, res, next) => {
  try {
    const rows = await runAsSystem(async () => {
      const orgs = await prisma.organization.findMany({ orderBy: { createdAt: "desc" } });
      const [users, rentouts, owners] = await Promise.all([
        prisma.user.groupBy({ by: ["organizationId"], where: { active: true, email: { not: null } }, _count: { _all: true } }),
        prisma.rentout.groupBy({ by: ["organizationId"], _count: { _all: true } }),
        prisma.user.findMany({ where: { role: "owner", active: true, email: { not: null } }, select: { organizationId: true, email: true }, orderBy: { id: "asc" } }),
      ]);
      const count = (list: { organizationId: number; _count: { _all: number } }[], id: number) => list.find((x) => x.organizationId === id)?._count._all ?? 0;
      return orgs.map<PlatformOrgDTO>((o) => ({
        id: o.id,
        name: o.name,
        slug: o.slug,
        industry: o.industry,
        plan: o.plan as PlanId,
        status: computeAccess(o).status,
        trialEndsAt: o.trialEndsAt?.toISOString() ?? null,
        paidUntil: o.paidUntil?.toISOString() ?? null,
        subscriptionStatus: o.subscriptionStatus,
        users: count(users, o.id),
        rentouts: count(rentouts, o.id),
        createdAt: o.createdAt.toISOString(),
        ownerEmail: owners.find((w) => w.organizationId === o.id)?.email ?? null,
      }));
    });
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

/** Give complimentary access, or extend a trial by some days (from today or from the current end, whichever is later). */
platformRouter.patch("/orgs/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const input = z
      .union([z.object({ action: z.literal("make_free") }), z.object({ action: z.literal("end_free") }), z.object({ action: z.literal("extend_trial"), days: z.number().int().min(1).max(365) })])
      .parse(req.body);
    await runAsSystem(async () => {
      const org = await prisma.organization.findUnique({ where: { id } });
      if (!org) throw new HttpError(404, "Business not found");
      if (input.action === "make_free") {
        await prisma.organization.update({ where: { id }, data: { plan: "free" } });
      } else if (input.action === "end_free") {
        if (org.plan !== "free") throw new HttpError(409, "This business isn't on complimentary access");
        // Back to a short trial so they have time to choose a plan.
        await prisma.organization.update({ where: { id }, data: { plan: "trial", trialEndsAt: new Date(Date.now() + 7 * 864e5) } });
      } else {
        if (org.plan !== "trial") throw new HttpError(409, "Only businesses on a trial can have it extended");
        const from = Math.max(Date.now(), org.trialEndsAt?.getTime() ?? 0);
        await prisma.organization.update({ where: { id }, data: { trialEndsAt: new Date(from + input.days * 864e5), billingNotices: "" } });
      }
    });
    forgetAccess(id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
