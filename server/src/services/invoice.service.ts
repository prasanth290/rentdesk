import {
  COMPANY,
  GST_RATE,
  PLAN_LABEL,
  PRODUCT,
  financialYear,
  gstinState,
  splitInclusive,
  stateName,
  type InvoiceSellerDTO,
  type PaidPlan,
  type SubscriptionInvoiceDTO,
  type SubscriptionInvoiceSummaryDTO,
} from "@aeoncare/shared";
import type { SubscriptionInvoice } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { runAsSystem } from "../lib/tenant.js";

// ---------------------------------------------------------------------------
// Seller details (who issues RentDesk's invoices). Kept in PlatformSetting so the product admin can
// add the GSTIN and registered address from the app, without a code change.

const SELLER_KEY = "invoice.seller";

export const DEFAULT_SELLER: InvoiceSellerDTO = {
  legalName: COMPANY.legalName,
  address: `${COMPANY.city}, ${COMPANY.state}, ${COMPANY.country}`,
  gstin: "",
  stateCode: "33",
  email: COMPANY.supportEmail,
  // 997331: licensing services for the right to use computer software. Confirm with your accountant.
  sac: "997331",
  prefix: "RD",
};

export async function getSeller(): Promise<InvoiceSellerDTO> {
  const row = await prisma.platformSetting.findUnique({ where: { key: SELLER_KEY } });
  if (!row) return { ...DEFAULT_SELLER };
  try {
    return { ...DEFAULT_SELLER, ...(JSON.parse(row.value) as Partial<InvoiceSellerDTO>) };
  } catch {
    return { ...DEFAULT_SELLER };
  }
}

export async function saveSeller(s: InvoiceSellerDTO): Promise<InvoiceSellerDTO> {
  const value = JSON.stringify(s);
  await prisma.platformSetting.upsert({ where: { key: SELLER_KEY }, create: { key: SELLER_KEY, value }, update: { value } });
  return getSeller();
}

// ---------------------------------------------------------------------------

const placeLabel = (code: string) => `${code}-${stateName(code) ?? "Unknown"}`;
const shortDate = (d: Date) => d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export interface IssueInput {
  organizationId: number;
  paymentId: string;
  totalPaise: number;
  plan: string;
  cycle: string;
  periodStart: Date | null;
  periodEnd: Date | null;
  issuedAt?: Date;
}

/**
 * Issue the GST invoice for one subscription payment. Safe to call more than once for the same
 * payment: the existing invoice is returned. The number comes from a per-financial-year counter that
 * is incremented in the same transaction, so numbers have no gaps and no duplicates.
 */
export async function issueInvoice(input: IssueInput): Promise<SubscriptionInvoice> {
  return runAsSystem(async () => {
    const existing = await prisma.subscriptionInvoice.findUnique({ where: { paymentId: input.paymentId } });
    if (existing) return existing;

    const [org, seller] = await Promise.all([prisma.organization.findUniqueOrThrow({ where: { id: input.organizationId } }), getSeller()]);
    const owner = await prisma.user.findFirst({ where: { organizationId: org.id, role: "owner", active: true, email: { not: null } }, orderBy: { id: "asc" }, select: { email: true } });

    const registered = !!seller.gstin;
    const buyerGstin = gstinState(org.gstNumber) ? org.gstNumber!.toUpperCase() : null;
    const placeCode = gstinState(buyerGstin) ?? (stateName(org.state) ? org.state! : seller.stateCode);
    const split = registered
      ? splitInclusive(input.totalPaise, placeCode === seller.stateCode)
      : { taxablePaise: input.totalPaise, cgstPaise: 0, sgstPaise: 0, igstPaise: 0 };

    const planLabel = PLAN_LABEL[input.plan as PaidPlan] ?? input.plan;
    const period = input.periodStart && input.periodEnd ? ` (${shortDate(input.periodStart)} to ${shortDate(input.periodEnd)})` : "";
    const description = `${PRODUCT.name} ${planLabel} plan, ${input.cycle} subscription${period}`;
    const issuedAt = input.issuedAt ?? new Date();
    const fy = financialYear(issuedAt);

    try {
      return await prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<{ value: string }[]>`
          INSERT INTO "PlatformSetting" ("key", "value", "updatedAt") VALUES (${`invoice.seq.${fy}`}, '1', NOW())
          ON CONFLICT ("key") DO UPDATE SET "value" = (CAST("PlatformSetting"."value" AS INTEGER) + 1)::text, "updatedAt" = NOW()
          RETURNING "value"`;
        const seq = Number(rows[0].value);
        const prefix = (seller.prefix || "RD").replace(/[^A-Za-z0-9-]/g, "").slice(0, 5) || "RD";
        return tx.subscriptionInvoice.create({
          data: {
            organizationId: org.id,
            number: `${prefix}/${fy}/${String(seq).padStart(4, "0")}`,
            issuedAt,
            paymentId: input.paymentId,
            plan: input.plan,
            cycle: input.cycle,
            description,
            periodStart: input.periodStart,
            periodEnd: input.periodEnd,
            sac: seller.sac,
            gstRate: registered ? GST_RATE : 0,
            totalPaise: input.totalPaise,
            ...split,
            placeOfSupply: placeLabel(placeCode),
            buyerName: org.name,
            buyerAddress: org.address,
            buyerGstin,
            buyerEmail: org.email ?? owner?.email ?? null,
            seller: seller as unknown as object,
          },
        });
      });
    } catch (err) {
      // Two deliveries of the same payment at once: the other one won.
      if ((err as { code?: string }).code === "P2002") {
        const again = await prisma.subscriptionInvoice.findUnique({ where: { paymentId: input.paymentId } });
        if (again) return again;
      }
      throw err;
    }
  });
}

export function toInvoiceDTO(i: SubscriptionInvoice): SubscriptionInvoiceDTO {
  return {
    id: i.id,
    number: i.number,
    issuedAt: i.issuedAt.toISOString(),
    organizationId: i.organizationId,
    description: i.description,
    periodStart: i.periodStart?.toISOString() ?? null,
    periodEnd: i.periodEnd?.toISOString() ?? null,
    sac: i.sac,
    gstRate: i.gstRate,
    totalPaise: i.totalPaise,
    taxablePaise: i.taxablePaise,
    cgstPaise: i.cgstPaise,
    sgstPaise: i.sgstPaise,
    igstPaise: i.igstPaise,
    placeOfSupply: i.placeOfSupply,
    paymentId: i.paymentId,
    buyer: { name: i.buyerName, address: i.buyerAddress, gstin: i.buyerGstin, email: i.buyerEmail },
    seller: { ...DEFAULT_SELLER, ...(i.seller as Partial<InvoiceSellerDTO>) },
  };
}

export function toInvoiceSummary(i: SubscriptionInvoice): SubscriptionInvoiceSummaryDTO {
  return {
    id: i.id,
    number: i.number,
    issuedAt: i.issuedAt.toISOString(),
    description: i.description,
    totalPaise: i.totalPaise,
    periodStart: i.periodStart?.toISOString() ?? null,
    periodEnd: i.periodEnd?.toISOString() ?? null,
    organizationId: i.organizationId,
    buyerName: i.buyerName,
    buyerGstin: i.buyerGstin,
    placeOfSupply: i.placeOfSupply,
    taxablePaise: i.taxablePaise,
    cgstPaise: i.cgstPaise,
    sgstPaise: i.sgstPaise,
    igstPaise: i.igstPaise,
  };
}

/** One business's invoices (or every business's when organizationId is omitted), newest first. */
export async function listInvoices(opts: { organizationId?: number; from?: Date; to?: Date; take?: number }) {
  const rows = await runAsSystem(() =>
    prisma.subscriptionInvoice.findMany({
      where: {
        ...(opts.organizationId ? { organizationId: opts.organizationId } : {}),
        ...(opts.from || opts.to ? { issuedAt: { ...(opts.from ? { gte: opts.from } : {}), ...(opts.to ? { lt: opts.to } : {}) } } : {}),
      },
      orderBy: { id: "desc" },
      take: opts.take,
    }),
  );
  return rows;
}

export async function findInvoice(id: number, organizationId?: number) {
  return runAsSystem(() => prisma.subscriptionInvoice.findFirst({ where: { id, ...(organizationId ? { organizationId } : {}) } }));
}

const rupees = (paise: number) => (paise / 100).toFixed(2);
const csvCell = (v: string | number | null) => {
  const s = v == null ? "" : String(v);
  // Quote, and stop spreadsheet formula injection from business names.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** Invoice register for GST returns (GSTR-1): one row per invoice, amounts in rupees. */
export function invoicesCsv(rows: SubscriptionInvoice[]): string {
  const head = ["Invoice number", "Invoice date", "Customer", "Customer GSTIN", "Place of supply", "SAC", "Taxable value", "GST rate %", "CGST", "SGST", "IGST", "Invoice total", "Razorpay payment id"];
  const lines = [...rows]
    .sort((a, b) => a.id - b.id)
    .map((i) =>
      [
        i.number,
        i.issuedAt.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
        i.buyerName,
        i.buyerGstin,
        i.placeOfSupply,
        i.sac,
        rupees(i.taxablePaise),
        i.gstRate,
        rupees(i.cgstPaise),
        rupees(i.sgstPaise),
        rupees(i.igstPaise),
        rupees(i.totalPaise),
        i.paymentId,
      ]
        .map(csvCell)
        .join(","),
    );
  return "﻿" + [head.map(csvCell).join(","), ...lines].join("\r\n") + "\r\n";
}
