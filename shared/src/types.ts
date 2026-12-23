export const BOOKING_STATUSES = [
  "Draft",
  "Upcoming",
  "Ongoing",
  "Delivered",
  "Partially delivered",
  "Postponed",
  "Completed",
  "Cancelled",
  "Pending Cancel",
  "Overdue",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const CALC_METHODS = ["Day", "Week", "Month", "Hour", "Flat"] as const;
export type CalcMethodType = (typeof CALC_METHODS)[number];

export const DISCOUNT_TYPES = ["PERCENT", "FLAT"] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export const RECORD_TYPES = ["rentout", "quotation"] as const;
export type RecordType = (typeof RECORD_TYPES)[number];

export const RENTOUT_METHODS = ["day_hour", "month"] as const;
export type RentoutMethod = (typeof RENTOUT_METHODS)[number];

export const DURATION_UNITS = ["hour", "day", "week", "month"] as const;
export type DurationUnit = (typeof DURATION_UNITS)[number];

export const PAYMENT_PURPOSES = ["deposit", "payment", "deposit_refund", "refund"] as const;
export type PaymentPurpose = (typeof PAYMENT_PURPOSES)[number];

export const PAYMENT_MODES = ["cash", "card", "upi", "bank_transfer", "cheque", "other"] as const;
export const PAYMENT_MODE_LABELS: Record<(typeof PAYMENT_MODES)[number], string> = {
  cash: "Cash",
  card: "Card",
  upi: "UPI",
  bank_transfer: "Bank transfer",
  cheque: "Cheque",
  other: "Other",
};
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const PRICING_DISCOUNT_TYPES = ["percent", "amount"] as const;
export type PricingDiscountType = (typeof PRICING_DISCOUNT_TYPES)[number];

export const ROUND_OFF_MODES = ["nearest_ten", "nearest_one"] as const;
export type RoundOffMode = (typeof ROUND_OFF_MODES)[number];

export const CALENDAR_VIEWS = ["month", "week", "day", "timeline", "agenda"] as const;
export type CalendarViewMode = (typeof CALENDAR_VIEWS)[number];

export interface BranchDTO {
  id: number;
  name: string;
}

export interface CategoryDTO {
  id: number;
  name: string;
}

export interface BrandDTO {
  id: number;
  name: string;
}

export interface UserDTO {
  id: number;
  name: string;
}

export interface CalculationMethodDTO {
  id?: number;
  method: CalcMethodType;
  priceCents: number;
  priceWithGstCents: number;
}

export interface AssetImageDTO {
  id?: number;
  url: string;
  sortOrder: number;
}

export interface PackageItemDTO {
  id?: number;
  name: string;
  quantity: number;
}

export interface AssetLinkDTO {
  id?: number;
  label: string;
  url: string;
}

export interface StockDTO {
  branchId: number;
  branchName?: string;
  quantity: number;
  underMaintenance: number;
}

export interface AssetDTO {
  id: number;
  name: string;
  barcode: string | null;
  purchasePriceCents: number | null;
  purchaseDate: string | null;
  unit: string | null;
  description: string | null;
  brandId: number | null;
  brandName?: string | null;
  model: string | null;
  categoryId: number | null;
  categoryName?: string | null;
  hsnCode: string | null;
  depositCents: number | null;
  gstPercentBasisPoints: number;
  discountType: DiscountType | null;
  discountValue: number | null;
  noInventoryTracking: boolean;
  enableSerialNumber: boolean;
  images: AssetImageDTO[];
  calculationMethods: CalculationMethodDTO[];
  packageItems: PackageItemDTO[];
  /** Custom attributes (Settings → Attributes) that have a value on this asset. */
  attributes: AssetAttributeDTO[];
  assetLinks: AssetLinkDTO[];
  stocks: StockDTO[];
  totalQuantity: number;
  availableQuantity: number;
  underMaintenanceQuantity: number;
  totalRentals?: number;
}

export const CUSTOMER_TYPES = ["individual", "business"] as const;
export type CustomerType = (typeof CUSTOMER_TYPES)[number];

export interface CustomerCategoryDTO {
  id: number;
  name: string;
}

export interface CustomerAddressDTO {
  id?: number;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  zipCode: string | null;
  addressType: string | null;
  isBillingAddress: boolean;
  isShippingAddress: boolean;
}

export interface CustomerDocumentDTO {
  id: number;
  label: string | null;
  url: string;
  uploadedAt: string;
}

export interface CustomerDTO {
  id: number;
  customerType: CustomerType;
  name: string;
  mobile: string | null;
  alternateMobile1: string | null;
  alternateMobile2: string | null;
  email: string | null;
  dateOfBirth: string | null;
  customerCategoryId: number | null;
  customerCategoryName?: string | null;
  customerImageUrl: string | null;
  gstNumber: string | null;
  aadhaarNumber: string | null;
  isActive: boolean;
  verified: boolean;
  signatureUrl: string | null;
  homeBranchId: number | null;
  /** Derived from `addresses` — the row flagged isBillingAddress, formatted as one line. Kept for the Rentout/Quotation auto-fill flow. */
  billingAddress: string | null;
  /** Derived from `addresses` — the row flagged isShippingAddress, formatted as one line. Kept for the Rentout/Quotation auto-fill flow. */
  shippingAddress: string | null;
  addresses: CustomerAddressDTO[];
  documents: CustomerDocumentDTO[];
  totalRentals?: number;
  createdAt: string;
}

export interface RentoutLineItemDTO {
  id?: number;
  assetId: number;
  assetName?: string;
  unit: string | null;
  transportDate: string | null;
  rentFrom: string;
  rentTo: string;
  qty: number;
  branchId: number;
  serialNo: string | null;
  assetPriceCents: number;
  totalPriceCents: number;
  depositCents: number;
  totalDepositCents: number;
  comment: string | null;
  /** Units handed over / taken back so far (detail responses only). */
  deliveredQty?: number;
  returnedQty?: number;
  /** The asset tracks serial numbers, so each delivered unit needs one. */
  serialTracked?: boolean;
  assetImageUrl?: string | null;
}

export interface RentoutPricingDTO {
  rentAmountCents: number;
  discountType: PricingDiscountType | null;
  discountValue: number;
  shippingAmountCents: number;
  labourChargesCents: number;
  gstEnabled: boolean;
  gstPercentBasisPoints: number;
  cgstAmountCents: number;
  sgstAmountCents: number;
  roundOffEnabled: boolean;
  roundOffMode: RoundOffMode | null;
  totalAmountCents: number;
  grandTotalCents: number;
  depositTotalCents: number;
}

export interface PaymentDTO {
  id: number;
  rentoutId: string;
  amountCents: number;
  paymentDate: string;
  paidBy: string | null;
  paymentPurpose: PaymentPurpose;
  paymentMode: PaymentMode;
  referenceNumber: string | null;
  notes: string | null;
  receiptFileUrl: string | null;
  createdById: number | null;
  createdByName?: string | null;
  createdAt: string;
  /** status of the order the payment belongs to (list endpoint only) */
  rentoutStatus?: BookingStatus;
}

export interface RentoutDTO {
  id: string;
  type: RecordType;
  customerId: number;
  customerName: string;
  customerMobile?: string | null;
  assignedToId: number | null;
  assignedToName?: string | null;
  driverId: number | null;
  driverName?: string | null;
  createdById: number | null;
  createdByName?: string | null;
  status: BookingStatus;
  rentoutMethod: RentoutMethod;
  transportDate: string | null;
  /** Optional times of day, "HH:MM" India time. */
  transportTime?: string | null;
  rentFromTime?: string | null;
  rentToTime?: string | null;
  transportType: string | null;
  bookingDate: string;
  rentFrom: string;
  rentTo: string;
  rentalDurationValue: number | null;
  rentalDurationUnit: DurationUnit | null;
  referralPerson: string | null;
  sourceCode: string | null;
  branchId: number;
  branchName?: string;
  billingAddress: string | null;
  shippingAddress: string | null;
  rentalPurpose: string | null;
  notes: string | null;
  termsTemplate: string | null;
  orderSource: string | null;
  convertedFromId: string | null;
  /** For a quotation that became an order: that rentout's id. */
  convertedToId?: string | null;
  createdAt: string;
  updatedAt: string;
  lineItems: RentoutLineItemDTO[];
  pricing: RentoutPricingDTO | null;
  deposited: number;
  paid: number;
  rentBalanceOrRefund: number;
}

export interface RentoutListRowDTO {
  id: string;
  type: RecordType;
  rentalPurpose: string | null;
  rentFrom: string;
  rentTo: string;
  rentFromTime?: string | null;
  rentToTime?: string | null;
  transportType: string | null;
  customerName: string;
  customerMobile: string | null;
  assignedToName: string | null;
  grandTotalCents: number;
  paidCents: number;
  rentBalanceOrRefundCents: number;
  status: BookingStatus;
  orderSource: string | null;
  referralPerson: string | null;
  notes: string | null;
  bookingDate: string;
  shippingAmountCents: number;
  labourChargesCents: number;
  depositTotalCents: number;
  branchId: number;
}

export interface CalendarBookingDTO {
  bookingId: string;
  recordType: RecordType;
  assetId: number;
  assetName: string;
  customerName: string;
  rentFrom: string;
  rentTo: string;
  rentFromTime?: string | null;
  rentToTime?: string | null;
  status: BookingStatus;
  branchId: number;
}

export interface FleetHealthDTO {
  available: number;
  rentedOut: number;
  underMaintenance: number;
}

export interface AttentionStripDTO {
  dueOutToday: number;
  dueBackToday: number;
  overdue: number;
}

export interface KpiTrendDTO {
  value: number;
  previousValue: number;
  direction: "up" | "flat" | "down";
}

export interface DashboardSummaryDTO {
  attentionStrip: AttentionStripDTO;
  customers: KpiTrendDTO;
  activeRentouts: KpiTrendDTO;
  openQuotations: KpiTrendDTO;
  revenueMtd: KpiTrendDTO;
}

export interface RevenueTrendPointDTO {
  date: string;
  amount: number;
}

// ---------------------------------------------------------------------------
// Inventory module
// ---------------------------------------------------------------------------

export const ADJUSTMENT_SOURCES = [
  "asset_creation",
  "manual_correction",
  "purchase_order",
  "transfer_order",
  "return_order",
] as const;
export type AdjustmentSource = (typeof ADJUSTMENT_SOURCES)[number];

export const ADJUSTMENT_STATUSES = ["draft", "approved"] as const;
export type AdjustmentStatus = (typeof ADJUSTMENT_STATUSES)[number];

export const TRANSFER_STATUSES = ["draft", "in_transit", "partially_delivered", "delivered", "received"] as const;
export type TransferStatus = (typeof TRANSFER_STATUSES)[number];

export const PURCHASE_ORDER_STATUSES = ["draft", "ordered", "partially_received", "received", "cancelled"] as const;
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

export const PO_PAYMENT_STATUSES = ["unpaid", "partial", "paid"] as const;
export type PoPaymentStatus = (typeof PO_PAYMENT_STATUSES)[number];

export const RETURN_ORDER_STATUSES = ["draft", "submitted", "completed"] as const;
export type ReturnOrderStatus = (typeof RETURN_ORDER_STATUSES)[number];

export interface SupplierDTO {
  id: number;
  name: string;
  contactInfo: string | null;
}

export interface AdjustmentOrderItemDTO {
  id?: number;
  assetId: number;
  assetName?: string;
  quantity: number;
  serials: string[];
}

export interface AdjustmentOrderDTO {
  id: string;
  adjustmentDate: string;
  branchId: number;
  branchName?: string;
  source: AdjustmentSource;
  sourceRefId: string | null;
  reason: string | null;
  notes: string | null;
  createdById: number | null;
  createdByName?: string | null;
  status: AdjustmentStatus;
  createdAt: string;
  items: AdjustmentOrderItemDTO[];
}

export interface TransferOrderItemDTO {
  id?: number;
  assetId: number;
  assetName?: string;
  transferQty: number;
  deliveredQty: number;
  receivedQty: number;
}

export interface TransferOrderDTO {
  id: string;
  orderDate: string;
  deliveryDate: string | null;
  receiveDate: string | null;
  fromBranchId: number;
  fromBranchName?: string;
  fromBranchResponsibleId: number | null;
  fromBranchResponsibleName?: string | null;
  toBranchId: number;
  toBranchName?: string;
  toBranchResponsibleId: number | null;
  toBranchResponsibleName?: string | null;
  notes: string | null;
  status: TransferStatus;
  createdAt: string;
  items: TransferOrderItemDTO[];
}

export interface PurchaseOrderItemDTO {
  id?: number;
  assetId: number;
  assetName?: string;
  qty: number;
  receivedQty: number;
  unitPriceCents: number;
  discountCents: number;
  totalCents: number;
}

export interface PurchaseOrderPaymentDTO {
  id: number;
  amountCents: number;
  paymentDate: string;
  paymentMode: string;
  referenceNumber: string | null;
  notes: string | null;
  createdAt: string;
}

export interface PurchaseOrderDTO {
  id: string;
  supplierId: number;
  supplierName?: string;
  orderDate: string;
  expectedDelivery: string | null;
  branchId: number;
  branchName?: string;
  responsibleId: number | null;
  responsibleName?: string | null;
  gstPercentBasisPoints: number;
  shippingAmountCents: number;
  notes: string | null;
  termsAndConditions: string | null;
  subtotalCents: number;
  grandTotalCents: number;
  paidAmountCents: number;
  paymentStatus: PoPaymentStatus;
  status: PurchaseOrderStatus;
  createdAt: string;
  items: PurchaseOrderItemDTO[];
  payments: PurchaseOrderPaymentDTO[];
}

export interface ReturnOrderItemDTO {
  id?: number;
  assetId: number;
  assetName?: string;
  returnQty: number;
  serialNumber: string | null;
  unitPriceCents: number;
  totalCents: number;
}

export interface ReturnOrderDTO {
  id: string;
  returnDate: string;
  supplierId: number;
  supplierName?: string;
  branchId: number;
  branchName?: string;
  purchaseOrderId: string | null;
  reason: string;
  gstPercentBasisPoints: number;
  shippingAmountCents: number;
  notes: string | null;
  subtotalCents: number;
  grandTotalCents: number;
  status: ReturnOrderStatus;
  createdAt: string;
  items: ReturnOrderItemDTO[];
}

export interface StockOverviewRowDTO {
  assetId: number;
  assetName: string;
  branchId: number;
  branchName: string;
  categoryId: number | null;
  categoryName: string | null;
  totalQty: number;
  availableQty: number;
  outOnRentQty: number;
  upcomingQty: number;
  inRepairQty: number;
  lowStockThreshold: number;
  isLowStock: boolean;
  waitlist: number;
}

export interface InventorySummaryDTO {
  totalStockValueCents: number;
  lowStockItems: number;
  outOfStock: number;
  damagedRepair: number;
  inTransit: number;
  pendingReturns: number;
}

export interface SerialNumberRowDTO {
  assetId: number;
  assetName: string;
  branchId: number;
  branchName: string;
  serial: string;
  status: "available" | "out";
}

// ---------------------------------------------------------------------------
// Notifications module
// ---------------------------------------------------------------------------

export const NOTIFICATION_TYPES = [
  "payment_reminder",
  "refund_made",
  "assets_received",
  "assets_delivered",
  "rent_starting",
  "rent_payment_received",
  "return_due",
  "overdue",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_CATEGORIES = ["rent", "payment"] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export interface NotificationDTO {
  id: number;
  type: NotificationType;
  category: NotificationCategory;
  title: string;
  description: string;
  relatedRentoutId: string | null;
  relatedCustomerId: number | null;
  relatedPaymentId: number | null;
  triggeredById: number | null;
  triggeredByName?: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Expenses module
// ---------------------------------------------------------------------------

export const EXPENSE_TYPES = ["global", "rentout"] as const;
export type ExpenseType = (typeof EXPENSE_TYPES)[number];

export interface ExpenseCategoryDTO {
  id: number;
  name: string;
}

export interface ExpenseBillDTO {
  id: number;
  url: string;
  filename: string;
  uploadedAt: string;
}

export interface ExpenseDTO {
  id: number;
  number: string;
  title: string;
  expenseDate: string;
  expenseType: ExpenseType;
  categoryId: number | null;
  categoryName?: string | null;
  userId: number | null;
  userName?: string | null;
  amountCents: number;
  notes: string | null;
  rentoutId: string | null;
  bills: ExpenseBillDTO[];
}

// ---------------------------------------------------------------------------
// Dashboard (v2) — amounts are rupees, dates are YYYY-MM-DD
// ---------------------------------------------------------------------------

export const REVENUE_PERIODS = ["today", "week", "month", "year", "all"] as const;
export type RevenuePeriod = (typeof REVENUE_PERIODS)[number];

export interface DashboardOverviewDTO {
  rentouts: { total: number; deliveryToday: number; receiveToday: number };
  quotations: number;
  customers: number;
  /** previous: the same stretch of the period before (e.g. 1–23 Nov against 1–23 Dec); absent for "all". */
  revenue: { period: RevenuePeriod; amount: number; previous?: number };
  stock: { available: number; total: number };
  assets: number;
}

/** One order on the dashboard's Today panel. */
export interface TodayOrderDTO {
  id: string;
  customerName: string;
  /** The day that matters for this list (hand-over day, due-back day). YYYY-MM-DD. */
  day: string;
  time: string | null;
  status: BookingStatus;
  /** Balance still to collect, for the balances list. */
  balanceCents?: number;
  /** Hand-over day already passed. */
  late?: boolean;
}

export interface TodayListDTO {
  count: number;
  items: TodayOrderDTO[];
}

/** Dashboard "Today": what needs doing now. */
export interface DashboardTodayDTO {
  handover: TodayListDTO;
  returns: TodayListDTO;
  overdue: TodayListDTO;
  balances: TodayListDTO & { totalCents: number };
}

export interface RentRevenuePointDTO {
  date: string;
  revenue: number;
  balance: number;
}

export interface RentRevenueReportDTO {
  points: RentRevenuePointDTO[];
  totalRevenue: number;
  totalBalance: number;
  totalBilled: number;
}

export const RENTOUT_GROUP_BY = ["status", "createdBy", "assignedTo"] as const;
export type RentoutGroupBy = (typeof RENTOUT_GROUP_BY)[number];

export interface CountSliceDTO {
  label: string;
  count: number;
}

export interface RentoutBreakdownDTO {
  groupBy: RentoutGroupBy;
  total: number;
  slices: CountSliceDTO[];
}

export const TRANSFER_STAND_BY = ["status", "route", "sender", "receiver"] as const;
export type TransferStandBy = (typeof TRANSFER_STAND_BY)[number];

export interface TransferReportDTO {
  open: number;
  inTransit: number;
  awaitingDelivery: number;
  completed: number;
  total: number;
  overTime: { date: string; count: number }[];
  standings: Record<TransferStandBy, CountSliceDTO[]>;
}

export interface AmountSliceDTO {
  label: string;
  amount: number;
}

export interface ExpenseSummaryDTO {
  totalSpent: number;
  previousTotal: number;
  entries: number;
  averagePerEntry: number;
  overTime: { date: string; amount: number }[];
  byCategory: AmountSliceDTO[];
  byPerson: AmountSliceDTO[];
}

/* ---------------- Phase 4: tasks, reports, settings ---------------- */

export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const TASK_PRIORITIES = ["low", "medium", "high"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export interface TaskDTO {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  /** YYYY-MM-DD or null */
  dueDate: string | null;
  assignedToId: number | null;
  assignedToName: string | null;
  rentoutId: string | null;
  rentoutType: RecordType | null;
  customerName: string | null;
  branchId: number | null;
  completedAt: string | null;
  createdAt: string;
  /** due date has passed and the task isn't done */
  overdue: boolean;
}

export const RENT_REPORT_GROUPS = ["order", "customer", "assignee", "asset", "status", "branch"] as const;
export type RentReportGroup = (typeof RENT_REPORT_GROUPS)[number];

/** One line of the rent report; for groupBy=order each row is a single order. All money in cents. */
export interface RentReportRowDTO {
  key: string;
  label: string;
  orders: number;
  /** order-only details */
  rentoutId?: string;
  customerName?: string;
  mobile?: string | null;
  assignedTo?: string | null;
  branchName?: string;
  status?: BookingStatus;
  rentFrom?: string;
  rentTo?: string;
  days: number;
  grandTotalCents: number;
  paidCents: number;
  balanceCents: number;
  depositCents: number;
  discountCents: number;
}

export interface RentReportDTO {
  groupBy: RentReportGroup;
  rows: RentReportRowDTO[];
  totals: Omit<RentReportRowDTO, "key" | "label">;
}

export type PnlBasis = "received" | "billed";

export interface PnlLineDTO {
  label: string;
  amountCents: number;
}

export interface PnlTransactionDTO {
  date: string;
  kind: "income" | "refund" | "expense";
  reference: string;
  description: string;
  amountCents: number;
}

export interface ProfitLossDTO {
  from: string;
  to: string;
  basis: PnlBasis;
  moneyInCents: number;
  moneyOutCents: number;
  profitCents: number;
  previous: { from: string; to: string; moneyInCents: number; moneyOutCents: number; profitCents: number };
  income: PnlLineDTO[];
  costs: PnlLineDTO[];
  transactions: PnlTransactionDTO[];
  toCollectCents: number;
  toCollectOrders: number;
  depositsHeldCents: number;
  months: { month: string; moneyInCents: number; moneyOutCents: number; profitCents: number }[];
}

export type AssetHealth = "Over-used" | "Healthy" | "Low use" | "Idle";

export interface AssetPerformanceRowDTO {
  assetId: number;
  name: string;
  categoryName: string | null;
  units: number;
  rentals: number;
  bookedUnitDays: number;
  /** 0..1 */
  utilisation: number;
  revenueCents: number;
  revenuePerUnitCents: number;
  status: AssetHealth;
  lastRented: string | null;
  /** utilisation per bucket across the period, 0..1 */
  trend: number[];
}

export interface AssetPerformanceDTO {
  from: string;
  to: string;
  days: number;
  rows: AssetPerformanceRowDTO[];
  totals: { units: number; revenueCents: number; utilisation: number };
}

export const LOOKUP_KINDS = [
  "branches", "categories", "brands", "customer-categories", "expense-categories", "users",
  "units", "models", "attributes", "address-types", "sources", "transport-types",
] as const;
export type LookupKind = (typeof LOOKUP_KINDS)[number];

/** Pick-lists stored as ListItem rows (the rest have their own tables). */
export const TEXT_LIST_KINDS = ["units", "models", "attributes", "address-types", "sources", "transport-types"] as const;
export type TextListKind = (typeof TEXT_LIST_KINDS)[number];

/** What a new business starts with. */
export const LIST_DEFAULTS: Record<TextListKind, string[]> = {
  units: ["Piece", "Set", "Pair", "Box", "Unit", "Kg", "Litre"],
  models: [],
  attributes: [],
  "address-types": ["Home", "Office", "Site", "Other"],
  sources: ["Walk-in", "Phone call", "Website", "Referral", "Social media"],
  "transport-types": ["Delivery", "Customer Pickup"],
};

/** A custom attribute's value on an asset, e.g. { attributeId: 3, name: "Colour", value: "Red" }. */
export interface AssetAttributeDTO {
  attributeId: number;
  name: string;
  value: string;
}

export interface LookupItemDTO {
  id: number;
  name: string;
  role?: string;
  /** how many records use this entry (blocks deletion when > 0) */
  usage: number;
}
