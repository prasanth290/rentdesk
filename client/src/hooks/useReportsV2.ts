import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { AssetPerformanceDTO, BookingStatus, PnlBasis, ProfitLossDTO, RentReportDTO, RentReportGroup } from "@aeoncare/shared";
import { api, buildQuery } from "../lib/api.js";

export interface RentReportFilters {
  from: string;
  to: string;
  groupBy: RentReportGroup;
  branchId?: number;
  customerId?: number;
  assignedToId?: number;
  status?: BookingStatus[];
  includeCancelled?: boolean;
}

export function useRentReport(f: RentReportFilters) {
  return useQuery({
    queryKey: ["report-rent", f],
    queryFn: () => api.get<RentReportDTO>(`/reports/rent${buildQuery({ ...f, includeCancelled: f.includeCancelled ? "true" : undefined })}`),
    placeholderData: keepPreviousData,
  });
}

export function useProfitLoss(f: { from: string; to: string; basis: PnlBasis; branchId?: number; months?: number }) {
  return useQuery({
    queryKey: ["report-pnl", f],
    queryFn: () => api.get<ProfitLossDTO>(`/reports/profit-loss${buildQuery(f)}`),
    placeholderData: keepPreviousData,
  });
}

export function useAssetPerformance(f: { from: string; to: string; branchId?: number }) {
  return useQuery({
    queryKey: ["report-assets", f],
    queryFn: () => api.get<AssetPerformanceDTO>(`/reports/asset-performance${buildQuery(f)}`),
    placeholderData: keepPreviousData,
  });
}
