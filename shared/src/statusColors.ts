import type {
  AdjustmentStatus,
  BookingStatus,
  PoPaymentStatus,
  PurchaseOrderStatus,
  ReturnOrderStatus,
  TransferStatus,
} from "./types.js";

export const STATUS_COLORS: Record<BookingStatus, string> = {
  Draft: "#8C8577",
  Upcoming: "#2F55D4",
  Ongoing: "#E2A33D",
  Delivered: "#3D72C4",
  "Partially delivered": "#2E8B8B",
  Postponed: "#8258C9",
  Completed: "#4C9A73",
  Cancelled: "#516B78",
  "Pending Cancel": "#C24C86",
  Overdue: "#D6584A",
};

export const FLEET_COLORS = {
  available: "#4C9A73",
  rentedOut: "#D6584A",
  underMaintenance: "#E2A33D",
};

export const ADJUSTMENT_STATUS_COLORS: Record<AdjustmentStatus, string> = {
  draft: "#8C8577",
  approved: "#4C9A73",
};

export const TRANSFER_STATUS_COLORS: Record<TransferStatus, string> = {
  draft: "#8C8577",
  in_transit: "#8258C9",
  partially_delivered: "#E2A33D",
  delivered: "#3D72C4",
  received: "#4C9A73",
};

export const PURCHASE_ORDER_STATUS_COLORS: Record<PurchaseOrderStatus, string> = {
  draft: "#8C8577",
  ordered: "#3D72C4",
  partially_received: "#E2A33D",
  received: "#4C9A73",
  cancelled: "#D6584A",
};

export const PO_PAYMENT_STATUS_COLORS: Record<PoPaymentStatus, string> = {
  unpaid: "#D6584A",
  partial: "#E2A33D",
  paid: "#4C9A73",
};

export const RETURN_ORDER_STATUS_COLORS: Record<ReturnOrderStatus, string> = {
  draft: "#8C8577",
  submitted: "#E2A33D",
  completed: "#4C9A73",
};
