import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AssetDTO,
  BookingStatus,
  ExpenseDTO,
  PaymentDTO,
  PaymentMode,
  PricingDiscountType,
  RecordType,
  RentoutDTO,
  RentoutListRowDTO,
  RentoutMethod,
  RentoutPricingDTO,
  RoundOffMode,
  DurationUnit,
} from "@aeoncare/shared";
import { api, buildQuery } from "../lib/api.js";

export interface RentoutListFilters {
  type?: RecordType;
  status?: BookingStatus[];
  branchId?: number;
  customerId?: number;
  q?: string;
  searchOnAssets?: boolean;
}

export function useRentouts(filters: RentoutListFilters) {
  return useQuery({
    queryKey: ["rentouts", filters],
    queryFn: () => api.get<RentoutListRowDTO[]>(`/rentouts${buildQuery(filters)}`),
  });
}

export function useRentout(id: string | undefined) {
  return useQuery({
    queryKey: ["rentout", id],
    queryFn: () => api.get<RentoutDTO>(`/rentouts/${id}`),
    enabled: !!id,
  });
}

function useInvalidateRentout(id?: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ["rentouts"] });
    if (id) queryClient.invalidateQueries({ queryKey: ["rentout", id] });
    queryClient.invalidateQueries({ queryKey: ["available-assets"] });
    queryClient.invalidateQueries({ queryKey: ["driver"] });
  };
}

export interface RentoutDetailsInput {
  customerId: number;
  assignedToId?: number | null;
  driverId?: number | null;
  rentoutMethod: RentoutMethod;
  transportDate?: string | null;
  transportTime?: string | null;
  rentFromTime?: string | null;
  rentToTime?: string | null;
  transportType?: string | null;
  bookingDate: string;
  rentFrom: string;
  rentTo: string;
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

export function useCreateRentout() {
  const invalidate = useInvalidateRentout();
  return useMutation({
    mutationFn: (payload: RentoutDetailsInput & { type: RecordType }) => api.post<RentoutDTO>("/rentouts", payload),
    onSuccess: invalidate,
  });
}

export function useUpdateRentout(id: string) {
  const invalidate = useInvalidateRentout(id);
  return useMutation({
    mutationFn: (payload: Partial<RentoutDetailsInput> & { status?: BookingStatus }) =>
      api.patch<RentoutDTO>(`/rentouts/${id}`, payload),
    onSuccess: invalidate,
  });
}

export function useDeleteRentout() {
  const invalidate = useInvalidateRentout();
  return useMutation({
    mutationFn: (id: string) => api.delete<void>(`/rentouts/${id}`),
    onSuccess: invalidate,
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

export function useAddLineItem(rentoutId: string) {
  const invalidate = useInvalidateRentout(rentoutId);
  return useMutation({
    mutationFn: (payload: LineItemInput) => api.post<RentoutDTO>(`/rentouts/${rentoutId}/line-items`, payload),
    onSuccess: invalidate,
  });
}

export function useUpdateLineItem(rentoutId: string) {
  const invalidate = useInvalidateRentout(rentoutId);
  return useMutation({
    mutationFn: ({ lineId, payload }: { lineId: number; payload: LineItemInput }) =>
      api.patch<RentoutDTO>(`/rentouts/${rentoutId}/line-items/${lineId}`, payload),
    onSuccess: invalidate,
  });
}

export function useDeleteLineItem(rentoutId: string) {
  const invalidate = useInvalidateRentout(rentoutId);
  return useMutation({
    mutationFn: (lineId: number) => api.delete<RentoutDTO>(`/rentouts/${rentoutId}/line-items/${lineId}`),
    onSuccess: invalidate,
  });
}

export interface PricingPatch {
  discountType?: PricingDiscountType | null;
  discountValue?: number;
  shippingAmountCents?: number;
  labourChargesCents?: number;
  gstEnabled?: boolean;
  gstPercentBasisPoints?: number;
  roundOffEnabled?: boolean;
  roundOffMode?: RoundOffMode | null;
}

export function useUpdatePricing(rentoutId: string) {
  const invalidate = useInvalidateRentout(rentoutId);
  return useMutation({
    mutationFn: (payload: PricingPatch) => api.patch<RentoutPricingDTO>(`/rentouts/${rentoutId}/pricing`, payload),
    onSuccess: invalidate,
  });
}

export function useCreateRent(rentoutId: string) {
  const invalidate = useInvalidateRentout(rentoutId);
  return useMutation({
    mutationFn: () => api.post<RentoutDTO>(`/rentouts/${rentoutId}/create-rent`),
    onSuccess: invalidate,
  });
}

export function useCreateQuotation(rentoutId: string) {
  const invalidate = useInvalidateRentout(rentoutId);
  return useMutation({
    mutationFn: () => api.post<RentoutDTO>(`/rentouts/${rentoutId}/create-quotation`),
    onSuccess: invalidate,
  });
}

export function useConvertToRentout(quotationId: string) {
  const invalidate = useInvalidateRentout(quotationId);
  return useMutation({
    mutationFn: () => api.post<RentoutDTO>(`/rentouts/${quotationId}/convert`),
    onSuccess: invalidate,
  });
}

/** Cancel an order or quotation (refused while units are still with the customer). */
export function useCancelOrder(rentoutId: string) {
  const invalidate = useInvalidateRentout(rentoutId);
  return useMutation({
    mutationFn: () => api.post<void>(`/rentouts/${rentoutId}/confirm-cancel`),
    onSuccess: invalidate,
  });
}

export interface AvailableAssetRow {
  asset: AssetDTO;
  /** Units free at the order's branch. */
  availableQty: number;
  /** Units free at the business's other branches; a line can be taken from there. */
  elsewhere?: { branchId: number; branchName: string; availableQty: number }[];
  /** False when no branch has any units at all. */
  inStock?: boolean;
}

export function useAvailableAssets(params: {
  branchId?: number;
  rentFrom?: string;
  rentTo?: string;
  categoryId?: number;
}) {
  const enabled = !!params.branchId && !!params.rentFrom && !!params.rentTo;
  return useQuery({
    queryKey: ["available-assets", params],
    queryFn: () => api.get<AvailableAssetRow[]>(`/assets/available${buildQuery(params)}`),
    enabled,
  });
}

export interface PaymentListFilters {
  rentoutId?: string;
  purpose?: string;
  mode?: string;
  q?: string;
}

export function usePayments(filters: PaymentListFilters) {
  return useQuery({
    queryKey: ["payments", filters],
    queryFn: () => api.get<PaymentDTO[]>(`/payments${buildQuery(filters)}`),
  });
}

export interface PaymentInput {
  purpose?: "deposit" | "payment";
  amountCents: number;
  paymentDate: string;
  paidBy?: string | null;
  paymentMode: PaymentMode;
  referenceNumber?: string | null;
  notes?: string | null;
  receiptFileUrl?: string | null;
}

export function useRecordPayment(rentoutId: string) {
  const invalidate = useInvalidateRentout(rentoutId);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: PaymentInput) => api.post<PaymentDTO>(`/rentouts/${rentoutId}/payments`, payload),
    onSuccess: () => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["payments"] });
    },
  });
}

export function useRecordRefund(rentoutId: string) {
  const invalidate = useInvalidateRentout(rentoutId);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: PaymentInput & { isDepositRefund: boolean }) =>
      api.post<PaymentDTO>(`/rentouts/${rentoutId}/payments/refund`, payload),
    onSuccess: () => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["payments"] });
    },
  });
}

export function useRentoutExpenses(rentoutId: string) {
  return useQuery({
    queryKey: ["rentout-expenses", rentoutId],
    queryFn: () => api.get<ExpenseDTO[]>(`/rentouts/${rentoutId}/expenses`),
  });
}

export function useAddExpense(rentoutId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { title?: string; expenseDate: string; categoryId?: number | null; userId?: number | null; amountCents: number }) =>
      api.post<ExpenseDTO>(`/rentouts/${rentoutId}/expenses`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rentout-expenses", rentoutId] });
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
    },
  });
}

export interface RentoutDocumentDTO {
  id: number;
  rentoutId: string;
  url: string;
  filename: string;
  uploadedAt: string;
}

export function useRentoutDocuments(rentoutId: string) {
  return useQuery({
    queryKey: ["rentout-documents", rentoutId],
    queryFn: () => api.get<RentoutDocumentDTO[]>(`/rentouts/${rentoutId}/documents`),
  });
}

export function useUploadDocument(rentoutId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => api.upload<RentoutDocumentDTO>(`/rentouts/${rentoutId}/documents`, file, "file"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["rentout-documents", rentoutId] }),
  });
}

export function useDeleteDocument(rentoutId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (docId: number) => api.delete<void>(`/rentouts/${rentoutId}/documents/${docId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["rentout-documents", rentoutId] }),
  });
}

export function useUndoRefund(rentoutId: string) {
  const invalidate = useInvalidateRentout(rentoutId);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (paymentId: number) => api.post<void>(`/payments/${paymentId}/undo`),
    onSuccess: () => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["payments"] });
    },
  });
}

export type PaymentUpdate = Partial<Pick<PaymentInput, "amountCents" | "paymentDate" | "paidBy" | "paymentMode" | "referenceNumber" | "notes">>;

/** Edit or delete a deposit/payment, then refresh everything that shows money. */
function useInvalidateMoney() {
  const queryClient = useQueryClient();
  return () => {
    for (const key of ["payments", "rentout", "rentouts", "dashboard-overview", "dashboard-rent-revenue", "credit-report"]) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };
}

export function useUpdatePayment() {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ id, ...patch }: PaymentUpdate & { id: number }) => api.patch<PaymentDTO>(`/payments/${id}`, patch),
    onSuccess: invalidate,
  });
}

export function useDeletePayment() {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/payments/${id}`),
    onSuccess: invalidate,
  });
}
