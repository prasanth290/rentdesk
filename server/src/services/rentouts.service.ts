import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { currentTenant } from "../lib/tenant.js";
import { getAvailableQty } from "./availability.service.js";
import { nextRentoutId } from "./numbering.service.js";
import { recomputePricing } from "./pricing.service.js";
import { notifyAssetsDelivered, notifyAssetsReceived, notifyBookingConfirmed } from "./notifications.service.js";
import type {
  BookingStatus,
  DurationUnit,
  PricingDiscountType,
  RecordType,
  RentoutDTO,
  RentoutListRowDTO,
  RentoutMethod,
  RentoutPricingDTO,
  RoundOffMode,
} from "@aeoncare/shared";
import type { Prisma } from "@prisma/client";

const TERMINAL_STATUSES: BookingStatus[] = ["Completed", "Cancelled"];

/** Minimal guard: once a record reaches a terminal status it cannot be moved again (§4.4 exception branches are terminal). */
function assertTransitionAllowed(current: BookingStatus, next: BookingStatus) {
  if (current === next) return;
  if (TERMINAL_STATUSES.includes(current)) {
    throw new HttpError(409, `Cannot change status from terminal state "${current}"`);
  }
}

const detailInclude = {
  customer: true,
  assignedTo: true,
  driver: true,
  createdBy: true,
  branch: true,
  lineItems: { include: { asset: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } }, movements: { select: { kind: true, qty: true } } }, orderBy: { id: "asc" } },
  pricing: true,
  payments: true,
  convertedTo: { select: { id: true } },
} satisfies Prisma.RentoutInclude;

type RentoutWithRelations = Prisma.RentoutGetPayload<{ include: typeof detailInclude }>;

function computeDerived(payments: { amountCents: number; paymentPurpose: string }[], grandTotalCents: number) {
  let depositedCents = 0;
  let paidCents = 0;
  for (const p of payments) {
    if (p.paymentPurpose === "deposit") depositedCents += p.amountCents;
    if (p.paymentPurpose === "deposit_refund") depositedCents -= p.amountCents;
    if (p.paymentPurpose === "payment") paidCents += p.amountCents;
    if (p.paymentPurpose === "refund") paidCents -= p.amountCents;
  }
  return { depositedCents, paidCents, rentBalanceOrRefundCents: grandTotalCents - paidCents };
}

function toPricingDTO(pricing: RentoutWithRelations["pricing"]): RentoutPricingDTO | null {
  if (!pricing) return null;
  return {
    rentAmountCents: pricing.rentAmountCents,
    discountType: (pricing.discountType as PricingDiscountType | null) ?? null,
    discountValue: pricing.discountValue,
    shippingAmountCents: pricing.shippingAmountCents,
    labourChargesCents: pricing.labourChargesCents,
    gstEnabled: pricing.gstEnabled,
    gstPercentBasisPoints: pricing.gstPercentBasisPoints,
    cgstAmountCents: pricing.cgstAmountCents,
    sgstAmountCents: pricing.sgstAmountCents,
    roundOffEnabled: pricing.roundOffEnabled,
    roundOffMode: (pricing.roundOffMode as RoundOffMode | null) ?? null,
    totalAmountCents: pricing.totalAmountCents,
    grandTotalCents: pricing.grandTotalCents,
    depositTotalCents: pricing.depositTotalCents,
  };
}

function toRentoutDTO(r: RentoutWithRelations): RentoutDTO {
  const grandTotalCents = r.pricing?.grandTotalCents ?? 0;
  const derived = computeDerived(r.payments, grandTotalCents);
  return {
    id: r.id,
    type: r.type as RecordType,
    customerId: r.customerId,
    customerName: r.customer.name,
    customerMobile: r.customer.mobile,
    assignedToId: r.assignedToId,
    assignedToName: r.assignedTo?.name ?? null,
    driverId: r.driverId,
    driverName: r.driver?.name ?? null,
    createdById: r.createdById,
    createdByName: r.createdBy?.name ?? null,
    status: r.status as BookingStatus,
    rentoutMethod: r.rentoutMethod as RentoutMethod,
    transportDate: r.transportDate ? r.transportDate.toISOString() : null,
    transportTime: r.transportTime,
    rentFromTime: r.rentFromTime,
    rentToTime: r.rentToTime,
    transportType: r.transportType,
    bookingDate: r.bookingDate.toISOString(),
    rentFrom: r.rentFrom.toISOString(),
    rentTo: r.rentTo.toISOString(),
    rentalDurationValue: r.rentalDurationValue,
    rentalDurationUnit: (r.rentalDurationUnit as DurationUnit | null) ?? null,
    referralPerson: r.referralPerson,
    sourceCode: r.sourceCode,
    branchId: r.branchId,
    branchName: r.branch.name,
    billingAddress: r.billingAddress,
    shippingAddress: r.shippingAddress,
    rentalPurpose: r.rentalPurpose,
    notes: r.notes,
    termsTemplate: r.termsTemplate,
    orderSource: r.orderSource,
    convertedFromId: r.convertedFromId,
    convertedToId: r.convertedTo?.id ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    lineItems: r.lineItems.map((li) => ({
      id: li.id,
      assetId: li.assetId,
      assetName: li.asset.name,
      unit: li.unit,
      transportDate: li.transportDate ? li.transportDate.toISOString() : null,
      rentFrom: li.rentFrom.toISOString(),
      rentTo: li.rentTo.toISOString(),
      qty: li.qty,
      branchId: li.branchId,
      serialNo: li.serialNo,
      assetPriceCents: li.assetPriceCents,
      totalPriceCents: li.totalPriceCents,
      depositCents: li.depositCents,
      totalDepositCents: li.totalDepositCents,
      comment: li.comment,
      deliveredQty: li.movements.filter((m) => m.kind === "deliver").reduce((n, m) => n + m.qty, 0),
      returnedQty: li.movements.filter((m) => m.kind === "return").reduce((n, m) => n + m.qty, 0),
      serialTracked: li.asset.enableSerialNumber,
      assetImageUrl: li.asset.images[0]?.url ?? null,
    })),
    pricing: toPricingDTO(r.pricing),
    deposited: derived.depositedCents,
    paid: derived.paidCents,
    rentBalanceOrRefund: derived.rentBalanceOrRefundCents,
  };
}

export interface RentoutListFilters {
  type?: RecordType;
  status?: BookingStatus[];
  branchId?: number;
  customerId?: number;
  q?: string;
  searchOnAssets?: boolean;
}

export async function listRentouts(filters: RentoutListFilters): Promise<RentoutListRowDTO[]> {
  const rentouts = await prisma.rentout.findMany({
    where: {
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.status?.length ? { status: { in: filters.status } } : {}),
      ...(filters.branchId ? { branchId: filters.branchId } : {}),
      ...(filters.customerId ? { customerId: filters.customerId } : {}),
      ...(filters.q
        ? {
            OR: [
              { id: { contains: filters.q, mode: "insensitive" as const } },
              { customer: { name: { contains: filters.q, mode: "insensitive" as const } } },
              { customer: { mobile: { contains: filters.q, mode: "insensitive" as const } } },
              ...(filters.searchOnAssets ? [{ lineItems: { some: { asset: { name: { contains: filters.q, mode: "insensitive" as const } } } } }] : []),
            ],
          }
        : {}),
    },
    include: { customer: true, assignedTo: true, pricing: true, payments: true },
    orderBy: { createdAt: "desc" },
  });

  return rentouts.map((r) => {
    const grandTotalCents = r.pricing?.grandTotalCents ?? 0;
    const derived = computeDerived(r.payments, grandTotalCents);
    return {
      id: r.id,
      type: r.type as RecordType,
      rentalPurpose: r.rentalPurpose,
      rentFrom: r.rentFrom.toISOString(),
      rentTo: r.rentTo.toISOString(),
      rentFromTime: r.rentFromTime,
      rentToTime: r.rentToTime,
      transportType: r.transportType,
      customerName: r.customer.name,
      customerMobile: r.customer.mobile,
      assignedToName: r.assignedTo?.name ?? null,
      grandTotalCents,
      paidCents: derived.paidCents,
      rentBalanceOrRefundCents: derived.rentBalanceOrRefundCents,
      status: r.status as BookingStatus,
      orderSource: r.orderSource,
      referralPerson: r.referralPerson,
      notes: r.notes,
      bookingDate: r.bookingDate.toISOString(),
      shippingAmountCents: r.pricing?.shippingAmountCents ?? 0,
      labourChargesCents: r.pricing?.labourChargesCents ?? 0,
      depositTotalCents: r.pricing?.depositTotalCents ?? 0,
      branchId: r.branchId,
    };
  });
}

export async function getRentoutById(id: string): Promise<RentoutDTO | null> {
  const r = await prisma.rentout.findUnique({ where: { id }, include: detailInclude });
  if (!r) return null;
  return toRentoutDTO(r);
}

export interface RentoutDetailsInput {
  customerId: number;
  assignedToId?: number | null;
  driverId?: number | null;
  rentoutMethod: RentoutMethod;
  transportDate?: string | null;
  transportType?: string | null;
  bookingDate: string;
  rentFrom: string;
  rentTo: string;
  transportTime?: string | null;
  rentFromTime?: string | null;
  rentToTime?: string | null;
  rentalDurationValue?: number | null;
  rentalDurationUnit?: DurationUnit | null;
  referralPerson?: string | null;
  sourceCode?: string | null;
  branchId: number;
  billingAddress?: string | null;
  shippingAddress?: string | null;
  rentalPurpose?: string | null;
  notes?: string | null;
  termsTemplate?: string | null;
  orderSource?: string | null;
}

export async function createRentoutDetails(type: RecordType, input: RentoutDetailsInput): Promise<RentoutDTO> {
  const id = await nextRentoutId(type);
  // The business's tax defaults (Settings → Tax & terms) apply to every new rentout and quotation.
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: currentTenant().organizationId }, select: { taxEnabledDefault: true, taxRateBpDefault: true } });
  await prisma.rentout.create({
    data: {
      id,
      type,
      status: "Draft",
      customerId: input.customerId,
      assignedToId: input.assignedToId ?? null,
      rentoutMethod: input.rentoutMethod,
      transportDate: input.transportDate ? new Date(input.transportDate) : null,
      transportType: input.transportType ?? null,
      bookingDate: new Date(input.bookingDate),
      rentFrom: new Date(input.rentFrom),
      rentTo: new Date(input.rentTo),
      transportTime: input.transportTime ?? null,
      rentFromTime: input.rentFromTime ?? null,
      rentToTime: input.rentToTime ?? null,
      rentalDurationValue: input.rentalDurationValue ?? null,
      rentalDurationUnit: input.rentalDurationUnit ?? null,
      referralPerson: input.referralPerson ?? null,
      sourceCode: input.sourceCode ?? null,
      branchId: input.branchId,
      billingAddress: input.billingAddress ?? null,
      shippingAddress: input.shippingAddress ?? null,
      rentalPurpose: input.rentalPurpose ?? null,
      notes: input.notes ?? null,
      termsTemplate: input.termsTemplate ?? null,
      orderSource: input.orderSource ?? null,
      pricing: { create: { gstEnabled: org.taxEnabledDefault, gstPercentBasisPoints: org.taxRateBpDefault } },
    },
  });
  return (await getRentoutById(id))!;
}

export async function updateRentoutDetails(
  id: string,
  input: Partial<RentoutDetailsInput> & { status?: BookingStatus },
): Promise<RentoutDTO> {
  const existing = await prisma.rentout.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, "Rentout not found");
  if (input.status) assertTransitionAllowed(existing.status as BookingStatus, input.status);

  await prisma.rentout.update({
    where: { id },
    data: {
      ...(input.customerId !== undefined ? { customerId: input.customerId } : {}),
      ...(input.assignedToId !== undefined ? { assignedToId: input.assignedToId } : {}),
      ...(input.driverId !== undefined ? { driverId: input.driverId } : {}),
      ...(input.rentoutMethod !== undefined ? { rentoutMethod: input.rentoutMethod } : {}),
      ...(input.transportDate !== undefined ? { transportDate: input.transportDate ? new Date(input.transportDate) : null } : {}),
      ...(input.transportType !== undefined ? { transportType: input.transportType } : {}),
      ...(input.bookingDate !== undefined ? { bookingDate: new Date(input.bookingDate) } : {}),
      ...(input.rentFrom !== undefined ? { rentFrom: new Date(input.rentFrom) } : {}),
      ...(input.rentTo !== undefined ? { rentTo: new Date(input.rentTo) } : {}),
      ...(input.transportTime !== undefined ? { transportTime: input.transportTime } : {}),
      ...(input.rentFromTime !== undefined ? { rentFromTime: input.rentFromTime } : {}),
      ...(input.rentToTime !== undefined ? { rentToTime: input.rentToTime } : {}),
      ...(input.rentalDurationValue !== undefined ? { rentalDurationValue: input.rentalDurationValue } : {}),
      ...(input.rentalDurationUnit !== undefined ? { rentalDurationUnit: input.rentalDurationUnit } : {}),
      ...(input.referralPerson !== undefined ? { referralPerson: input.referralPerson } : {}),
      ...(input.sourceCode !== undefined ? { sourceCode: input.sourceCode } : {}),
      ...(input.branchId !== undefined ? { branchId: input.branchId } : {}),
      ...(input.billingAddress !== undefined ? { billingAddress: input.billingAddress } : {}),
      ...(input.shippingAddress !== undefined ? { shippingAddress: input.shippingAddress } : {}),
      ...(input.rentalPurpose !== undefined ? { rentalPurpose: input.rentalPurpose } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.termsTemplate !== undefined ? { termsTemplate: input.termsTemplate } : {}),
      ...(input.orderSource !== undefined ? { orderSource: input.orderSource } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
  });

  if (input.status && input.status !== existing.status) {
    const isDeliveredTransition = input.status === "Delivered" || input.status === "Partially delivered";
    const isReceivedTransition = input.status === "Completed";
    if (isDeliveredTransition || isReceivedTransition) {
      const customer = await prisma.customer.findUnique({ where: { id: existing.customerId } });
      if (customer) {
        if (isDeliveredTransition) await notifyAssetsDelivered({ rentoutId: id, customerId: customer.id, customerName: customer.name });
        else await notifyAssetsReceived({ rentoutId: id, customerId: customer.id, customerName: customer.name });
      }
    }
  }

  return (await getRentoutById(id))!;
}

/**
 * Removes a cancelled order or quotation for good. Money and expense records are kept for the
 * accounts, so an order that has any is refused; the audit log keeps a line saying who removed it.
 */
export async function deleteRentout(id: string, userId?: number): Promise<void> {
  const r = await prisma.rentout.findUnique({
    where: { id },
    select: { id: true, type: true, status: true, customer: { select: { name: true } }, convertedTo: { select: { id: true } }, _count: { select: { payments: true, expenses: true } } },
  });
  if (!r) throw new HttpError(404, "Order not found");
  const what = r.type === "quotation" ? "quotation" : "order";
  if (r.status !== "Cancelled") throw new HttpError(409, `Cancel this ${what} first; only cancelled ${what}s can be deleted.`);
  if (r.convertedTo) throw new HttpError(409, `This quotation became order ${r.convertedTo.id}, so it can't be deleted.`);
  if (r._count.payments > 0) throw new HttpError(409, `This ${what} has payments recorded, so it stays for your accounts.`);
  if (r._count.expenses > 0) throw new HttpError(409, `This ${what} has expenses recorded, so it stays for your accounts.`);
  await prisma.$transaction(async (tx) => {
    await tx.notification.deleteMany({ where: { relatedRentoutId: id } });
    await tx.rentout.delete({ where: { id } });
    await tx.auditLog.create({
      data: { action: "delete", rentoutId: id, userId: userId ?? null, beforeJson: JSON.stringify({ type: r.type, status: r.status, customer: r.customer?.name }), afterJson: "{}" },
    });
  });
}

export interface LineItemInput {
  assetId: number;
  unit?: string | null;
  transportDate?: string | null;
  rentFrom: string;
  rentTo: string;
  qty: number;
  branchId: number;
  serialNo?: string | null;
  assetPriceCents: number;
  totalPriceCents: number;
  depositCents?: number;
  totalDepositCents?: number;
  comment?: string | null;
}

async function assertAvailable(input: LineItemInput, excludeLineItemId?: number) {
  const from = new Date(input.rentFrom);
  const to = new Date(input.rentTo);
  const availableQty = await getAvailableQty(input.assetId, input.branchId, from, to, excludeLineItemId);
  if (availableQty < input.qty) {
    throw new HttpError(409, `Only ${availableQty} unit(s) of this asset are available for the selected dates`);
  }
}

export async function addLineItem(rentoutId: string, input: LineItemInput): Promise<RentoutDTO> {
  const asset = await prisma.asset.findUnique({ where: { id: input.assetId } });
  if (!asset) throw new HttpError(404, "Asset not found");
  if (!asset.noInventoryTracking) await assertAvailable(input);

  await prisma.rentoutLineItem.create({
    data: {
      rentoutId,
      assetId: input.assetId,
      unit: input.unit ?? null,
      transportDate: input.transportDate ? new Date(input.transportDate) : null,
      rentFrom: new Date(input.rentFrom),
      rentTo: new Date(input.rentTo),
      qty: input.qty,
      branchId: input.branchId,
      serialNo: input.serialNo ?? null,
      assetPriceCents: input.assetPriceCents,
      totalPriceCents: input.totalPriceCents,
      depositCents: input.depositCents ?? 0,
      totalDepositCents: input.totalDepositCents ?? 0,
      comment: input.comment ?? null,
    },
  });
  await recomputePricing(rentoutId);
  return (await getRentoutById(rentoutId))!;
}

/** Units already handed over can't be taken off the order. */
async function assertNotBelowDelivered(lineId: number, qty: number) {
  const agg = await prisma.rentoutMovement.aggregate({ where: { lineItemId: lineId, kind: "deliver" }, _sum: { qty: true } });
  const delivered = agg._sum.qty ?? 0;
  if (qty < delivered) throw new HttpError(409, delivered && !qty ? "Some units are already delivered — undo the delivery first" : `${delivered} unit(s) are already delivered, so the quantity can't go below that`);
}

export async function updateLineItem(rentoutId: string, lineId: number, input: LineItemInput): Promise<RentoutDTO> {
  await assertNotBelowDelivered(lineId, input.qty);
  const asset = await prisma.asset.findUnique({ where: { id: input.assetId } });
  if (!asset) throw new HttpError(404, "Asset not found");
  if (!asset.noInventoryTracking) await assertAvailable(input, lineId);

  await prisma.rentoutLineItem.update({
    where: { id: lineId },
    data: {
      assetId: input.assetId,
      unit: input.unit ?? null,
      transportDate: input.transportDate ? new Date(input.transportDate) : null,
      rentFrom: new Date(input.rentFrom),
      rentTo: new Date(input.rentTo),
      qty: input.qty,
      branchId: input.branchId,
      ...(input.serialNo !== undefined ? { serialNo: input.serialNo } : {}),
      assetPriceCents: input.assetPriceCents,
      totalPriceCents: input.totalPriceCents,
      depositCents: input.depositCents ?? 0,
      totalDepositCents: input.totalDepositCents ?? 0,
      comment: input.comment ?? null,
    },
  });
  await recomputePricing(rentoutId);
  return (await getRentoutById(rentoutId))!;
}

export async function deleteLineItem(rentoutId: string, lineId: number): Promise<RentoutDTO> {
  await assertNotBelowDelivered(lineId, 0);
  await prisma.rentoutLineItem.delete({ where: { id: lineId } });
  await recomputePricing(rentoutId);
  return (await getRentoutById(rentoutId))!;
}

export async function finalize(rentoutId: string, expectedType: RecordType): Promise<RentoutDTO> {
  const existing = await prisma.rentout.findUnique({ where: { id: rentoutId } });
  if (!existing) throw new HttpError(404, "Rentout not found");
  if (existing.type !== expectedType) throw new HttpError(400, `Record is not a ${expectedType}`);
  assertTransitionAllowed(existing.status as BookingStatus, "Upcoming");
  await prisma.rentout.update({ where: { id: rentoutId }, data: { status: "Upcoming" } });
  if (expectedType === "rentout" && existing.status === "Draft") await notifyBookingConfirmed(rentoutId);
  return (await getRentoutById(rentoutId))!;
}

/** §4.6: conversion creates a fresh Rentout record and keeps a back-reference to the source quotation. */
export async function convertToRentout(quotationId: string): Promise<RentoutDTO> {
  const source = await prisma.rentout.findUnique({ where: { id: quotationId }, include: { lineItems: { include: { asset: true } }, pricing: true, convertedTo: { select: { id: true } } } });
  if (!source) throw new HttpError(404, "Quotation not found");
  if (source.type !== "quotation") throw new HttpError(400, "Record is not a quotation");
  if (source.convertedTo) throw new HttpError(409, `This quotation is already rentout ${source.convertedTo.id}`);
  if (source.status === "Cancelled") throw new HttpError(409, "This quotation is cancelled");
  if (!source.lineItems.length) throw new HttpError(400, "Add items to the quotation first");
  // A quotation doesn't hold stock, so check it's still free now that it becomes an order.
  for (const li of source.lineItems) {
    if (li.asset.noInventoryTracking) continue;
    const free = await getAvailableQty(li.assetId, li.branchId, li.rentFrom, li.rentTo);
    if (free < li.qty) throw new HttpError(409, `Only ${free} of ${li.qty} × ${li.asset.name} are free for these dates now. Change the quotation's dates or quantity first.`);
  }

  const newId = await nextRentoutId("rentout");
  await prisma.rentout.create({
    data: {
      id: newId,
      type: "rentout",
      status: "Upcoming",
      customerId: source.customerId,
      assignedToId: source.assignedToId,
      createdById: source.createdById,
      rentoutMethod: source.rentoutMethod,
      transportDate: source.transportDate,
      transportTime: source.transportTime,
      rentFromTime: source.rentFromTime,
      rentToTime: source.rentToTime,
      transportType: source.transportType,
      bookingDate: source.bookingDate,
      rentFrom: source.rentFrom,
      rentTo: source.rentTo,
      rentalDurationValue: source.rentalDurationValue,
      rentalDurationUnit: source.rentalDurationUnit,
      referralPerson: source.referralPerson,
      sourceCode: source.sourceCode,
      branchId: source.branchId,
      billingAddress: source.billingAddress,
      shippingAddress: source.shippingAddress,
      rentalPurpose: source.rentalPurpose,
      notes: source.notes,
      termsTemplate: source.termsTemplate,
      orderSource: source.orderSource,
      convertedFromId: source.id,
      lineItems: {
        create: source.lineItems.map((li) => ({
          assetId: li.assetId,
          unit: li.unit,
          transportDate: li.transportDate,
          rentFrom: li.rentFrom,
          rentTo: li.rentTo,
          qty: li.qty,
          branchId: li.branchId,
          serialNo: li.serialNo,
          assetPriceCents: li.assetPriceCents,
          totalPriceCents: li.totalPriceCents,
          depositCents: li.depositCents,
          totalDepositCents: li.totalDepositCents,
          comment: li.comment,
        })),
      },
      pricing: source.pricing
        ? {
            create: {
              rentAmountCents: source.pricing.rentAmountCents,
              discountType: source.pricing.discountType,
              discountValue: source.pricing.discountValue,
              shippingAmountCents: source.pricing.shippingAmountCents,
              labourChargesCents: source.pricing.labourChargesCents,
              gstEnabled: source.pricing.gstEnabled,
              gstPercentBasisPoints: source.pricing.gstPercentBasisPoints,
              cgstAmountCents: source.pricing.cgstAmountCents,
              sgstAmountCents: source.pricing.sgstAmountCents,
              roundOffEnabled: source.pricing.roundOffEnabled,
              roundOffMode: source.pricing.roundOffMode,
              totalAmountCents: source.pricing.totalAmountCents,
              grandTotalCents: source.pricing.grandTotalCents,
              depositTotalCents: source.pricing.depositTotalCents,
            },
          }
        : { create: {} },
    },
  });
  // The quotation is done: it stays as a record, linked to its rentout.
  await prisma.rentout.update({ where: { id: source.id }, data: { status: "Completed" } });
  await notifyBookingConfirmed(newId);
  return (await getRentoutById(newId))!;
}

export async function getPricing(rentoutId: string): Promise<RentoutPricingDTO> {
  const pricing = await prisma.rentoutPricing.findUnique({ where: { rentoutId } });
  if (!pricing) throw new HttpError(404, "Pricing not found");
  return toPricingDTO(pricing)!;
}
