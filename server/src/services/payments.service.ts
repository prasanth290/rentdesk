import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { notifyRentPaymentReceived, notifyRefundMade } from "./notifications.service.js";
import type { PaymentDTO, PaymentMode, PaymentPurpose } from "@aeoncare/shared";
import type { Prisma } from "@prisma/client";

const paymentWithCreatedBy = { include: { createdBy: true, rentout: { select: { status: true } } } } satisfies Prisma.PaymentDefaultArgs;
type PaymentWithCreatedBy = Prisma.PaymentGetPayload<typeof paymentWithCreatedBy>;

function toPaymentDTO(p: PaymentWithCreatedBy): PaymentDTO {
  return {
    id: p.id,
    rentoutId: p.rentoutId,
    amountCents: p.amountCents,
    paymentDate: p.paymentDate.toISOString(),
    paidBy: p.paidBy,
    paymentPurpose: p.paymentPurpose as PaymentPurpose,
    paymentMode: p.paymentMode as PaymentMode,
    referenceNumber: p.referenceNumber,
    notes: p.notes,
    receiptFileUrl: p.receiptFileUrl,
    createdById: p.createdById,
    createdByName: p.createdBy?.name ?? null,
    createdAt: p.createdAt.toISOString(),
    rentoutStatus: p.rentout.status as PaymentDTO["rentoutStatus"],
  };
}

export interface PaymentListFilters {
  rentoutId?: string;
  purpose?: string;
  mode?: string;
  q?: string;
}

export async function listPayments(filters: PaymentListFilters): Promise<PaymentDTO[]> {
  const payments = await prisma.payment.findMany({
    where: {
      ...(filters.rentoutId ? { rentoutId: filters.rentoutId } : {}),
      ...(filters.purpose ? { paymentPurpose: filters.purpose } : {}),
      ...(filters.mode ? { paymentMode: filters.mode } : {}),
      ...(filters.q
        ? {
            OR: [
              { rentoutId: { contains: filters.q, mode: "insensitive" } },
              { referenceNumber: { contains: filters.q, mode: "insensitive" } },
              { notes: { contains: filters.q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    ...paymentWithCreatedBy,
    orderBy: { paymentDate: "desc" },
  });
  return payments.map(toPaymentDTO);
}

export interface PaymentInput {
  amountCents: number;
  paymentDate: string;
  paidBy?: string | null;
  paymentMode: PaymentMode;
  referenceNumber?: string | null;
  notes?: string | null;
  receiptFileUrl?: string | null;
}

export async function recordPayment(
  rentoutId: string,
  purpose: Extract<PaymentPurpose, "deposit" | "payment">,
  input: PaymentInput,
): Promise<PaymentDTO> {
  const rentout = await prisma.rentout.findUnique({ where: { id: rentoutId }, include: { customer: true } });
  if (!rentout) throw new HttpError(404, "Rentout not found");

  const payment = await prisma.payment.create({
    data: {
      rentoutId,
      amountCents: input.amountCents,
      paymentDate: new Date(input.paymentDate),
      paidBy: input.paidBy ?? null,
      paymentPurpose: purpose,
      paymentMode: input.paymentMode,
      referenceNumber: input.referenceNumber ?? null,
      notes: input.notes ?? null,
      receiptFileUrl: input.receiptFileUrl ?? null,
    },
    ...paymentWithCreatedBy,
  });

  if (purpose === "payment") {
    await notifyRentPaymentReceived({
      rentoutId,
      customerId: rentout.customerId,
      customerName: rentout.customer.name,
      amountCents: input.amountCents,
      paymentId: payment.id,
      paidBy: input.paidBy,
    });
  }

  return toPaymentDTO(payment);
}

/**
 * §4.5: recording a refund is one transaction — insert the Payment row, flip the rentout's
 * status to "Pending Cancel", and write an AuditLog entry, atomically. The UI is expected to
 * show the "this will cancel this order" warning *before* calling this (client-side confirm),
 * then offer UNDO (see undoRefund) after commit.
 */
export async function recordRefund(rentoutId: string, isDepositRefund: boolean, input: PaymentInput): Promise<PaymentDTO> {
  const rentout = await prisma.rentout.findUnique({ where: { id: rentoutId }, include: { customer: true } });
  if (!rentout) throw new HttpError(404, "Rentout not found");

  const purpose: PaymentPurpose = isDepositRefund ? "deposit_refund" : "refund";

  const payment = await prisma.$transaction(async (tx) => {
    const created = await tx.payment.create({
      data: {
        rentoutId,
        amountCents: input.amountCents,
        paymentDate: new Date(input.paymentDate),
        paidBy: input.paidBy ?? null,
        paymentPurpose: purpose,
        paymentMode: input.paymentMode,
        referenceNumber: input.referenceNumber ?? null,
        notes: input.notes ?? null,
        receiptFileUrl: input.receiptFileUrl ?? null,
      },
      ...paymentWithCreatedBy,
    });
    await tx.rentout.update({ where: { id: rentoutId }, data: { status: "Pending Cancel" } });
    await tx.auditLog.create({
      data: {
        action: "refund",
        rentoutId,
        beforeJson: JSON.stringify({ status: rentout.status }),
        afterJson: JSON.stringify({ status: "Pending Cancel", paymentId: created.id }),
      },
    });
    return created;
  });

  await notifyRefundMade({
    rentoutId,
    customerId: rentout.customerId,
    customerName: rentout.customer.name,
    amountCents: input.amountCents,
    paymentId: payment.id,
  });

  return toPaymentDTO(payment);
}

export async function confirmCancellation(rentoutId: string): Promise<void> {
  const rentout = await prisma.rentout.findUnique({ where: { id: rentoutId } });
  if (!rentout) throw new HttpError(404, "Rentout not found");

  await prisma.$transaction(async (tx) => {
    await tx.rentout.update({ where: { id: rentoutId }, data: { status: "Cancelled" } });
    await tx.auditLog.create({
      data: {
        action: "cancel",
        rentoutId,
        beforeJson: JSON.stringify({ status: rentout.status }),
        afterJson: JSON.stringify({ status: "Cancelled" }),
      },
    });
  });
}

/** Deletes the refund payment and reverts status to Upcoming (pre-refund state), atomically — the UNDO action. */
export async function undoRefund(paymentId: number): Promise<void> {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw new HttpError(404, "Payment not found");
  if (payment.paymentPurpose !== "refund" && payment.paymentPurpose !== "deposit_refund") {
    throw new HttpError(400, "Only a refund payment can be undone");
  }
  const rentout = await prisma.rentout.findUnique({ where: { id: payment.rentoutId } });
  if (!rentout) throw new HttpError(404, "Rentout not found");

  await prisma.$transaction(async (tx) => {
    await tx.payment.delete({ where: { id: paymentId } });
    await tx.rentout.update({ where: { id: payment.rentoutId }, data: { status: "Upcoming" } });
    await tx.auditLog.create({
      data: {
        action: "undo_refund",
        rentoutId: payment.rentoutId,
        beforeJson: JSON.stringify({ status: rentout.status, paymentId }),
        afterJson: JSON.stringify({ status: "Upcoming" }),
      },
    });
  });
}

/** Orders in these states are closed: their payments can no longer be changed here. */
const LOCKED_STATUSES = ["Completed", "Cancelled"];

async function editablePayment(paymentId: number) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { rentout: true } });
  if (!payment) throw new HttpError(404, "Payment not found");
  if (payment.paymentPurpose !== "payment" && payment.paymentPurpose !== "deposit") {
    throw new HttpError(400, "Refunds can't be edited here; use undo on the order instead");
  }
  if (LOCKED_STATUSES.includes(payment.rentout.status)) {
    throw new HttpError(409, `Order ${payment.rentoutId} is ${payment.rentout.status.toLowerCase()}; its payments are locked`);
  }
  return payment;
}

export type PaymentUpdate = Partial<Omit<PaymentInput, "receiptFileUrl">>;

export async function updatePayment(paymentId: number, input: PaymentUpdate): Promise<PaymentDTO> {
  const before = await editablePayment(paymentId);
  const updated = await prisma.$transaction(async (tx) => {
    const p = await tx.payment.update({
      where: { id: paymentId },
      data: {
        ...(input.amountCents !== undefined ? { amountCents: input.amountCents } : {}),
        ...(input.paymentDate !== undefined ? { paymentDate: new Date(input.paymentDate) } : {}),
        ...(input.paidBy !== undefined ? { paidBy: input.paidBy } : {}),
        ...(input.paymentMode !== undefined ? { paymentMode: input.paymentMode } : {}),
        ...(input.referenceNumber !== undefined ? { referenceNumber: input.referenceNumber } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
      ...paymentWithCreatedBy,
    });
    await tx.auditLog.create({
      data: {
        action: "payment_edit",
        rentoutId: before.rentoutId,
        beforeJson: JSON.stringify({ paymentId, amountCents: before.amountCents, paymentDate: before.paymentDate, paymentMode: before.paymentMode }),
        afterJson: JSON.stringify({ paymentId, amountCents: p.amountCents, paymentDate: p.paymentDate, paymentMode: p.paymentMode }),
      },
    });
    return p;
  });
  return toPaymentDTO(updated);
}

export async function deletePayment(paymentId: number): Promise<void> {
  const before = await editablePayment(paymentId);
  await prisma.$transaction(async (tx) => {
    // Notifications may point at this payment; detach them first.
    await tx.notification.updateMany({ where: { relatedPaymentId: paymentId }, data: { relatedPaymentId: null } });
    await tx.payment.delete({ where: { id: paymentId } });
    await tx.auditLog.create({
      data: {
        action: "payment_delete",
        rentoutId: before.rentoutId,
        beforeJson: JSON.stringify({ paymentId, amountCents: before.amountCents, purpose: before.paymentPurpose, paymentDate: before.paymentDate }),
        afterJson: JSON.stringify(null),
      },
    });
  });
}

export async function getPayment(paymentId: number): Promise<PaymentDTO> {
  const p = await prisma.payment.findUnique({ where: { id: paymentId }, ...paymentWithCreatedBy });
  if (!p) throw new HttpError(404, "Payment not found");
  return toPaymentDTO(p);
}
