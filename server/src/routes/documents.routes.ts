import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { GST_RATE_CHOICES, type DocumentSettingsDTO, type OnboardingDTO } from "@aeoncare/shared";
import { prisma } from "../lib/prisma.js";
import { runAsSystem } from "../lib/tenant.js";

/**
 * /api/settings/documents: tax defaults and terms printed on documents.
 * /api/settings/onboarding: the getting-started checklist.
 * Reads: any office user (documents print the terms). Writes: settings.manage (see RULES).
 */
export const documentsRouter = Router();

const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => fn(req, res).catch(next);

const pick = (o: {
  taxEnabledDefault: boolean;
  taxRateBpDefault: number;
  termsQuotation: string | null;
  termsInvoice: string | null;
  termsReceipt: string | null;
}): DocumentSettingsDTO => ({
  taxEnabledDefault: o.taxEnabledDefault,
  taxRateBpDefault: o.taxRateBpDefault,
  termsQuotation: o.termsQuotation,
  termsInvoice: o.termsInvoice,
  termsReceipt: o.termsReceipt,
});

documentsRouter.get(
  "/documents",
  wrap(async (req, res) => {
    const org = await runAsSystem(() =>
      prisma.organization.findUniqueOrThrow({
        where: { id: req.auth!.organizationId },
      }),
    );
    res.json(pick(org));
  }),
);

const terms = z
  .string()
  .max(5000, "Keep terms under 5,000 characters")
  .nullable()
  .transform((v) => (v && v.trim() ? v.replace(/\r\n/g, "\n").trim() : null));

documentsRouter.put(
  "/documents",
  wrap(async (req, res) => {
    const input = z
      .object({
        taxEnabledDefault: z.boolean(),
        taxRateBpDefault: z
          .number()
          .int()
          .refine((v) => (GST_RATE_CHOICES as readonly number[]).includes(v / 100), "Choose a GST rate from the list"),
        termsQuotation: terms,
        termsInvoice: terms,
        termsReceipt: terms,
      })
      .parse(req.body);
    const org = await runAsSystem(async () => {
      const id = req.auth!.organizationId;
      const before = await prisma.organization.findUniqueOrThrow({
        where: { id },
        select: { documentsSetupAt: true },
      });
      return prisma.organization.update({
        where: { id },
        data: {
          ...input,
          documentsSetupAt: before.documentsSetupAt ?? new Date(),
        },
      });
    });
    res.json(pick(org));
  }),
);

documentsRouter.get(
  "/onboarding",
  wrap(async (req, res) => {
    const id = req.auth!.organizationId;
    // Counts go through the tenant-scoped client, so they only see this business.
    const [org, assets, customers, rentouts, logins] = await Promise.all([
      runAsSystem(() => prisma.organization.findUniqueOrThrow({ where: { id } })),
      prisma.asset.count(),
      prisma.customer.count(),
      prisma.rentout.count({ where: { type: "rentout" } }),
      prisma.user.count({ where: { active: true, email: { not: null } } }),
    ]);
    const steps: OnboardingDTO["steps"] = [
      { id: "business", done: !!(org.address && org.phone) },
      { id: "documents", done: !!org.documentsSetupAt },
      { id: "asset", done: assets > 0 },
      { id: "customer", done: customers > 0 },
      { id: "rentout", done: rentouts > 0 },
      { id: "team", done: logins > 1 },
    ];
    res.json({
      steps,
      hidden: !!org.onboardingDismissedAt || steps.every((s) => s.done),
    } satisfies OnboardingDTO);
  }),
);

documentsRouter.post(
  "/onboarding/dismiss",
  wrap(async (req, res) => {
    await runAsSystem(() =>
      prisma.organization.update({
        where: { id: req.auth!.organizationId },
        data: { onboardingDismissedAt: new Date() },
      }),
    );
    res.json({ ok: true });
  }),
);
