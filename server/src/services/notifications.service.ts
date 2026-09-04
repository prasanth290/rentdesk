import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { formatCentsINR, formatDDMMYYYY, todayInKolkata, TERMINAL_STATUSES } from "@aeoncare/shared";
import type { NotificationCategory, NotificationDTO, NotificationType } from "@aeoncare/shared";

const notificationWithRelations = {
  include: { triggeredBy: true },
} satisfies Prisma.NotificationDefaultArgs;

type NotificationWithRelations = Prisma.NotificationGetPayload<typeof notificationWithRelations>;

function toNotificationDTO(n: NotificationWithRelations): NotificationDTO {
  return {
    id: n.id,
    type: n.type as NotificationType,
    category: n.category as NotificationCategory,
    title: n.title,
    description: n.description,
    relatedRentoutId: n.relatedRentoutId,
    relatedCustomerId: n.relatedCustomerId,
    relatedPaymentId: n.relatedPaymentId,
    triggeredById: n.triggeredById,
    triggeredByName: n.triggeredBy?.name ?? null,
    read: n.read,
    readAt: n.readAt ? n.readAt.toISOString() : null,
    createdAt: n.createdAt.toISOString(),
  };
}

export interface NotificationListFilters {
  read?: boolean;
  category?: string;
}

export async function listNotifications(filters: NotificationListFilters): Promise<NotificationDTO[]> {
  const notifications = await prisma.notification.findMany({
    where: {
      ...(filters.read !== undefined ? { read: filters.read } : {}),
      ...(filters.category ? { category: filters.category } : {}),
    },
    ...notificationWithRelations,
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return notifications.map(toNotificationDTO);
}

export async function getUnreadCount(): Promise<number> {
  return prisma.notification.count({ where: { read: false } });
}

export async function markRead(id: number): Promise<void> {
  const existing = await prisma.notification.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, "Notification not found");
  await prisma.notification.update({ where: { id }, data: { read: true, readAt: new Date() } });
}

export async function markAllRead(): Promise<void> {
  await prisma.notification.updateMany({ where: { read: false }, data: { read: true, readAt: new Date() } });
}

export interface CreateNotificationInput {
  type: NotificationType;
  category: NotificationCategory;
  title: string;
  description: string;
  relatedRentoutId?: string | null;
  relatedCustomerId?: number | null;
  relatedPaymentId?: number | null;
  triggeredById?: number | null;
}

/** §3.1: the only way a Notification row gets created — always from an event elsewhere in the system, never authored directly. */
export async function createNotification(input: CreateNotificationInput): Promise<void> {
  await prisma.notification.create({
    data: {
      type: input.type,
      category: input.category,
      title: input.title,
      description: input.description,
      relatedRentoutId: input.relatedRentoutId ?? null,
      relatedCustomerId: input.relatedCustomerId ?? null,
      relatedPaymentId: input.relatedPaymentId ?? null,
      triggeredById: input.triggeredById ?? null,
    },
  });
}

// --- Event-triggered helpers (§3.1 table) -----------------------------------

export async function notifyRentPaymentReceived(params: {
  rentoutId: string;
  customerId: number;
  customerName: string;
  amountCents: number;
  paymentId: number;
  paidBy?: string | null;
  triggeredById?: number | null;
}): Promise<void> {
  await createNotification({
    type: "rent_payment_received",
    category: "payment",
    title: "Rent payment received",
    description: `Payment of ${formatCentsINR(params.amountCents)} received from ${params.customerName} for ${params.rentoutId} on ${formatDDMMYYYY(todayInKolkata())}${params.paidBy ? ` by ${params.paidBy}` : ""}.`,
    relatedRentoutId: params.rentoutId,
    relatedCustomerId: params.customerId,
    relatedPaymentId: params.paymentId,
    triggeredById: params.triggeredById ?? null,
  });
}

export async function notifyRefundMade(params: {
  rentoutId: string;
  customerId: number;
  customerName: string;
  amountCents: number;
  paymentId: number;
  triggeredById?: number | null;
}): Promise<void> {
  await createNotification({
    type: "refund_made",
    category: "payment",
    title: "Refund made",
    description: `Refund of ${formatCentsINR(params.amountCents)} issued to ${params.customerName} for ${params.rentoutId} on ${formatDDMMYYYY(todayInKolkata())}.`,
    relatedRentoutId: params.rentoutId,
    relatedCustomerId: params.customerId,
    relatedPaymentId: params.paymentId,
    triggeredById: params.triggeredById ?? null,
  });
}

export async function notifyAssetsDelivered(params: { rentoutId: string; customerId: number; customerName: string }): Promise<void> {
  await createNotification({
    type: "assets_delivered",
    category: "rent",
    title: "Assets delivered",
    description: `Assets for ${params.rentoutId} were delivered to ${params.customerName} on ${formatDDMMYYYY(todayInKolkata())}.`,
    relatedRentoutId: params.rentoutId,
    relatedCustomerId: params.customerId,
  });
}

export async function notifyAssetsReceived(params: { rentoutId: string; customerId: number; customerName: string }): Promise<void> {
  await createNotification({
    type: "assets_received",
    category: "rent",
    title: "Assets received",
    description: `Assets for ${params.rentoutId} were received back from ${params.customerName} on ${formatDDMMYYYY(todayInKolkata())}.`,
    relatedRentoutId: params.rentoutId,
    relatedCustomerId: params.customerId,
  });
}

/** §3.1 scheduled check: one "Rent Starting" notification per rentout, the first time rent_from is reached. */
export async function generateRentStartingNotifications(): Promise<number> {
  const today = todayInKolkata();
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

  const due = await prisma.rentout.findMany({
    where: { type: "rentout", rentFrom: { gte: today, lt: tomorrow }, status: { notIn: TERMINAL_STATUSES } },
    include: { customer: true },
  });

  let created = 0;
  for (const rentout of due) {
    const already = await prisma.notification.findFirst({
      where: { type: "rent_starting", relatedRentoutId: rentout.id },
    });
    if (already) continue;
    await createNotification({
      type: "rent_starting",
      category: "rent",
      title: "Rent starting today",
      description: `Rent ${rentout.id} for ${rentout.customer.name} starts today (${formatDDMMYYYY(rentout.rentFrom)}).`,
      relatedRentoutId: rentout.id,
      relatedCustomerId: rentout.customerId,
    });
    created++;
  }
  return created;
}

/** §3.1 scheduled check: one "Payment Reminder" per rentout per day while overdue with an outstanding balance. */
export async function generatePaymentReminderNotifications(): Promise<number> {
  const today = todayInKolkata();
  const startOfToday = today;

  const candidates = await prisma.rentout.findMany({
    where: { type: "rentout", rentTo: { lt: today }, status: { notIn: TERMINAL_STATUSES } },
    include: { customer: true, pricing: true, payments: true },
  });

  let created = 0;
  for (const rentout of candidates) {
    if (!rentout.pricing) continue;
    const paidCents = rentout.payments.reduce((sum, p) => {
      if (p.paymentPurpose === "payment") return sum + p.amountCents;
      if (p.paymentPurpose === "refund") return sum - p.amountCents;
      return sum;
    }, 0);
    const balanceCents = rentout.pricing.grandTotalCents - paidCents;
    if (balanceCents <= 0) continue;

    const already = await prisma.notification.findFirst({
      where: { type: "payment_reminder", relatedRentoutId: rentout.id, createdAt: { gte: startOfToday } },
    });
    if (already) continue;

    await createNotification({
      type: "payment_reminder",
      category: "payment",
      title: "Payment reminder",
      description: `${rentout.customer.name} has an outstanding balance of ${formatCentsINR(balanceCents)} on ${rentout.id} (due ${formatDDMMYYYY(rentout.rentTo)}).`,
      relatedRentoutId: rentout.id,
      relatedCustomerId: rentout.customerId,
    });
    created++;
  }
  return created;
}

export async function runScheduledNotificationChecks(): Promise<void> {
  try {
    await generateRentStartingNotifications();
    await generatePaymentReminderNotifications();
  } catch (err) {
    console.error("Scheduled notification check failed:", err);
  }
}
