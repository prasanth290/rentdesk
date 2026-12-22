import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { computeAccess, stateName, type PlanId, type PlatformOrgDTO } from "@aeoncare/shared";
import { prisma } from "../lib/prisma.js";
import { runAsSystem } from "../lib/tenant.js";
import { HttpError } from "../lib/httpError.js";
import { isPlatformAdmin } from "../middleware/auth.js";
import { ownerSetupLink } from "./auth.routes.js";
import { forgetAccess } from "../services/billing.service.js";
import { findInvoice, getSeller, invoicesCsv, listInvoices, saveSeller, toInvoiceDTO, toInvoiceSummary } from "../services/invoice.service.js";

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
      const [users, rentouts, owners, loginOwners] = await Promise.all([
        prisma.user.groupBy({ by: ["organizationId"], where: { active: true, email: { not: null } }, _count: { _all: true } }),
        prisma.rentout.groupBy({ by: ["organizationId"], _count: { _all: true } }),
        prisma.user.findMany({ where: { role: "owner", active: true, email: { not: null } }, select: { organizationId: true, email: true }, orderBy: { id: "asc" } }),
        prisma.user.findMany({ where: { role: "owner", active: true, passwordHash: { not: null } }, select: { organizationId: true } }),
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
        needsOwnerSetup: !loginOwners.some((w) => w.organizationId === o.id),
      }));
    });
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

/** A fresh one-time owner setup link for a business with no owner login (the older link stops working). */
platformRouter.post("/orgs/:id/setup-link", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const org = await runAsSystem(() => prisma.organization.findUnique({ where: { id } }));
    if (!org) throw new HttpError(404, "Business not found");
    res.json({ link: await ownerSetupLink(id), expiresInDays: 7 });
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

// ---------------------------------------------------------------------------
// RentDesk's own GST invoices (to the businesses that subscribe)

platformRouter.get("/invoice-settings", async (_req, res, next) => {
  try {
    res.json(await runAsSystem(getSeller));
  } catch (err) {
    next(err);
  }
});

platformRouter.put("/invoice-settings", async (req, res, next) => {
  try {
    const input = z
      .object({
        legalName: z.string().trim().min(2, "Enter the legal business name").max(150),
        address: z.string().trim().min(5, "Enter the registered address").max(400),
        gstin: z
          .string()
          .trim()
          .toUpperCase()
          .max(15)
          .refine((v) => !v || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v), "Enter a valid 15-character GSTIN, or leave it empty"),
        stateCode: z.string().refine((v) => !!stateName(v), "Choose a state"),
        email: z.string().trim().email("Enter a valid email address").max(200),
        sac: z.string().trim().regex(/^[0-9]{4,8}$/, "SAC is 4 to 8 digits"),
        prefix: z.string().trim().regex(/^[A-Za-z0-9-]{1,5}$/, "Use up to 5 letters or digits"),
      })
      .parse(req.body);
    if (input.gstin && input.gstin.slice(0, 2) !== input.stateCode) throw new HttpError(400, "The GSTIN's first two digits must match the state");
    res.json(await runAsSystem(() => saveSeller(input)));
  } catch (err) {
    next(err);
  }
});

/** ?from=YYYY-MM-DD&to=YYYY-MM-DD (India time, "to" inclusive). */
function range(q: Record<string, unknown>) {
  const day = (v: unknown, add = 0) => {
    if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return undefined;
    const d = new Date(`${v}T00:00:00+05:30`);
    return Number.isNaN(d.getTime()) ? undefined : new Date(d.getTime() + add * 864e5);
  };
  return { from: day(q.from), to: day(q.to, 1) };
}

platformRouter.get("/invoices", async (req, res, next) => {
  try {
    const rows = await listInvoices({ ...range(req.query), take: 500 });
    res.json(rows.map(toInvoiceSummary));
  } catch (err) {
    next(err);
  }
});

platformRouter.get("/invoices.csv", async (req, res, next) => {
  try {
    const r = range(req.query);
    const rows = await listInvoices(r);
    const name = `rentdesk-invoices${req.query.from ? `-${req.query.from}` : ""}${req.query.to ? `-to-${req.query.to}` : ""}.csv`.replace(/[^\w.-]/g, "");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
    res.send(invoicesCsv(rows));
  } catch (err) {
    next(err);
  }
});

platformRouter.get("/invoices/:id", async (req, res, next) => {
  try {
    const inv = await findInvoice(Number(req.params.id) || 0);
    if (!inv) throw new HttpError(404, "Invoice not found");
    res.json(toInvoiceDTO(inv));
  } catch (err) {
    next(err);
  }
});
