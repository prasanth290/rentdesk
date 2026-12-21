import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PaymentDTO, PaymentMode, RentoutMovementDTO, ReturnCondition, SerialOptionDTO } from "@aeoncare/shared";
import { api } from "../lib/api.js";

function useRefresh(rentoutId: string) {
  const qc = useQueryClient();
  return () => {
    for (const key of [["rentout", rentoutId], ["rentouts"], ["movements", rentoutId], ["available-assets"], ["driver"], ["payments"], ["notifications"]]) {
      qc.invalidateQueries({ queryKey: key });
    }
  };
}

function formWith(data: unknown, files: { field: string; file: File }[]): FormData {
  const form = new FormData();
  form.append("data", JSON.stringify(data));
  for (const f of files) form.append(f.field, f.file);
  return form;
}

export function useMovements(rentoutId: string) {
  return useQuery({ queryKey: ["movements", rentoutId], queryFn: () => api.get<RentoutMovementDTO[]>(`/rentouts/${rentoutId}/movements`) });
}

export interface DeliverPayload {
  items: { lineItemId: number; qty: number; serials?: string[] }[];
  at?: string | null;
  note?: string | null;
  driverId?: number | null;
}

export function useDeliver(rentoutId: string) {
  const refresh = useRefresh(rentoutId);
  return useMutation({
    mutationFn: ({ payload, photos }: { payload: DeliverPayload; photos: File[] }) =>
      api.form<RentoutMovementDTO[]>(`/rentouts/${rentoutId}/deliver`, formWith(payload, photos.map((file) => ({ field: "photos", file })))),
    onSuccess: refresh,
  });
}

export interface ReceivePayload {
  items: { lineItemId: number; qty: number; condition: ReturnCondition; note?: string | null }[];
  at?: string | null;
  note?: string | null;
}

export function useReceive(rentoutId: string) {
  const refresh = useRefresh(rentoutId);
  return useMutation({
    mutationFn: ({ payload, photos }: { payload: ReceivePayload; photos: File[] }) =>
      api.form<RentoutMovementDTO[]>(`/rentouts/${rentoutId}/receive`, formWith(payload, photos.map((file) => ({ field: "photos", file })))),
    onSuccess: refresh,
  });
}

export function useUndoMovement(rentoutId: string) {
  const refresh = useRefresh(rentoutId);
  return useMutation({
    mutationFn: (movementId: number) => api.post<RentoutMovementDTO[]>(`/rentouts/${rentoutId}/movements/${movementId}/undo`),
    onSuccess: refresh,
  });
}

export function useSerialOptions(rentoutId: string, lineItemId: number | null) {
  return useQuery({
    queryKey: ["serials", rentoutId, lineItemId],
    queryFn: () => api.get<SerialOptionDTO[]>(`/rentouts/${rentoutId}/line-items/${lineItemId}/serials`),
    enabled: lineItemId != null,
  });
}

export function useSaveSerials(rentoutId: string) {
  const refresh = useRefresh(rentoutId);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ lineItemId, serials }: { lineItemId: number; serials: string[] }) =>
      api.put<SerialOptionDTO[]>(`/rentouts/${rentoutId}/line-items/${lineItemId}/serials`, { serials }),
    onSuccess: () => {
      refresh();
      qc.invalidateQueries({ queryKey: ["serials", rentoutId] });
    },
  });
}

export interface CollectPayload {
  paymentCents: number;
  depositCents: number;
  paymentMode: PaymentMode;
  paymentDate: string;
  referenceNumber?: string | null;
  notes?: string | null;
}

export function useCollect(rentoutId: string) {
  const refresh = useRefresh(rentoutId);
  return useMutation({
    mutationFn: ({ payload, receipt }: { payload: CollectPayload; receipt: File | null }) =>
      api.form<PaymentDTO[]>(`/rentouts/${rentoutId}/collect`, formWith(payload, receipt ? [{ field: "receipt", file: receipt }] : [])),
    onSuccess: refresh,
  });
}
