import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdjustmentOrderDTO,
  InventorySummaryDTO,
  PurchaseOrderDTO,
  ReturnOrderDTO,
  SerialNumberRowDTO,
  StockOverviewRowDTO,
  SupplierDTO,
  TransferOrderDTO,
} from "@aeoncare/shared";
import { api, buildQuery } from "../lib/api.js";

// --- Suppliers ---------------------------------------------------------

export function useSuppliers(q?: string) {
  return useQuery({
    queryKey: ["suppliers", q],
    queryFn: () => api.get<SupplierDTO[]>(`/suppliers${buildQuery({ q })}`),
  });
}

export function useCreateSupplier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { name: string; contactInfo?: string | null }) => api.post<SupplierDTO>("/suppliers", payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["suppliers"] }),
  });
}

// --- Stock overview / summary / serials --------------------------------

export interface StockOverviewFilters {
  branchId?: number;
  categoryId?: number;
  q?: string;
  lowStock?: boolean;
}

export function useStockOverview(filters: StockOverviewFilters) {
  return useQuery({
    queryKey: ["inventory-stock", filters],
    queryFn: () => api.get<StockOverviewRowDTO[]>(`/inventory/stock${buildQuery(filters)}`),
  });
}

export function useInventorySummary(branchId?: number) {
  return useQuery({
    queryKey: ["inventory-summary", branchId],
    queryFn: () => api.get<InventorySummaryDTO>(`/inventory/summary${buildQuery({ branchId })}`),
  });
}

export function useSerialNumbers(filters: { assetId?: number; branchId?: number; status?: "available" | "out" }) {
  return useQuery({
    queryKey: ["inventory-serials", filters],
    queryFn: () => api.get<SerialNumberRowDTO[]>(`/inventory/serial-numbers${buildQuery(filters)}`),
  });
}

function invalidateStockQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["inventory-stock"] });
  queryClient.invalidateQueries({ queryKey: ["inventory-summary"] });
  queryClient.invalidateQueries({ queryKey: ["inventory-serials"] });
  queryClient.invalidateQueries({ queryKey: ["assets"] });
}

// --- Adjustment orders ---------------------------------------------------

export interface AdjustmentOrderFilters {
  branchId?: number;
  source?: string;
  status?: string;
  q?: string;
}

export function useAdjustmentOrders(filters: AdjustmentOrderFilters) {
  return useQuery({
    queryKey: ["adjustment-orders", filters],
    queryFn: () => api.get<AdjustmentOrderDTO[]>(`/adjustment-orders${buildQuery(filters)}`),
  });
}

export interface AdjustmentOrderInput {
  adjustmentDate: string;
  branchId: number;
  reason?: string | null;
  notes?: string | null;
  createdById?: number | null;
  items: { assetId: number; quantity: number }[];
}

export function useCreateAdjustmentOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AdjustmentOrderInput) => api.post<AdjustmentOrderDTO>("/adjustment-orders", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["adjustment-orders"] });
      invalidateStockQueries(queryClient);
    },
  });
}

export function useDeleteAdjustmentOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete<void>(`/adjustment-orders/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["adjustment-orders"] }),
  });
}

// --- Transfer orders ------------------------------------------------------

export interface TransferOrderFilters {
  fromBranchId?: number;
  toBranchId?: number;
  status?: string;
  q?: string;
}

export function useTransferOrders(filters: TransferOrderFilters) {
  return useQuery({
    queryKey: ["transfer-orders", filters],
    queryFn: () => api.get<TransferOrderDTO[]>(`/transfer-orders${buildQuery(filters)}`),
  });
}

export interface TransferOrderInput {
  orderDate: string;
  deliveryDate?: string | null;
  receiveDate?: string | null;
  fromBranchId: number;
  fromBranchResponsibleId?: number | null;
  toBranchId: number;
  toBranchResponsibleId?: number | null;
  notes?: string | null;
  items: { assetId: number; transferQty: number }[];
}

export function useCreateTransferOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: TransferOrderInput) => api.post<TransferOrderDTO>("/transfer-orders", payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["transfer-orders"] }),
  });
}

export function useUpdateTransferOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { items: { id: number; deliveredQty?: number; receivedQty?: number }[] } }) =>
      api.patch<TransferOrderDTO>(`/transfer-orders/${id}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transfer-orders"] });
      queryClient.invalidateQueries({ queryKey: ["adjustment-orders"] });
      invalidateStockQueries(queryClient);
    },
  });
}

// --- Purchase orders --------------------------------------------------------

export interface PurchaseOrderFilters {
  supplierId?: number;
  status?: string;
  paymentStatus?: string;
  q?: string;
}

export function usePurchaseOrders(filters: PurchaseOrderFilters) {
  return useQuery({
    queryKey: ["purchase-orders", filters],
    queryFn: () => api.get<PurchaseOrderDTO[]>(`/purchase-orders${buildQuery(filters)}`),
  });
}

export interface PurchaseOrderInput {
  supplierId: number;
  orderDate: string;
  expectedDelivery?: string | null;
  branchId: number;
  responsibleId?: number | null;
  gstPercentBasisPoints?: number;
  shippingAmountCents?: number;
  notes?: string | null;
  termsAndConditions?: string | null;
  items: { assetId: number; qty: number; unitPriceCents: number; discountCents?: number }[];
}

export function useCreatePurchaseOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: PurchaseOrderInput) => api.post<PurchaseOrderDTO>("/purchase-orders", payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchase-orders"] }),
  });
}

export function useReceivePurchaseOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, items }: { id: string; items: { id: number; receivedQty: number }[] }) =>
      api.patch<PurchaseOrderDTO>(`/purchase-orders/${id}`, { items }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-orders"] });
      queryClient.invalidateQueries({ queryKey: ["adjustment-orders"] });
      invalidateStockQueries(queryClient);
    },
  });
}

export function useRecordPurchaseOrderPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { amountCents: number; paymentDate: string; paymentMode: string; referenceNumber?: string | null; notes?: string | null };
    }) => api.post<PurchaseOrderDTO>(`/purchase-orders/${id}/payments`, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchase-orders"] }),
  });
}

// --- Return orders -----------------------------------------------------------

export interface ReturnOrderFilters {
  supplierId?: number;
  purchaseOrderId?: string;
  status?: string;
  q?: string;
}

export function useReturnOrders(filters: ReturnOrderFilters) {
  return useQuery({
    queryKey: ["return-orders", filters],
    queryFn: () => api.get<ReturnOrderDTO[]>(`/return-orders${buildQuery(filters)}`),
  });
}

export interface ReturnOrderInput {
  returnDate: string;
  supplierId: number;
  branchId: number;
  purchaseOrderId?: string | null;
  reason: string;
  gstPercentBasisPoints?: number;
  shippingAmountCents?: number;
  notes?: string | null;
  items: { assetId: number; returnQty: number; serialNumber?: string | null; unitPriceCents: number }[];
}

export function useCreateReturnOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ReturnOrderInput) => api.post<ReturnOrderDTO>("/return-orders", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["return-orders"] });
      queryClient.invalidateQueries({ queryKey: ["adjustment-orders"] });
      invalidateStockQueries(queryClient);
    },
  });
}
