import { useQuery } from "@tanstack/react-query";
import { api, buildQuery } from "../lib/api.js";
import type {
  DashboardOverviewDTO,
  ExpenseSummaryDTO,
  RentoutBreakdownDTO,
  RentoutGroupBy,
  RentRevenueReportDTO,
  RevenuePeriod,
  TransferReportDTO,
} from "@aeoncare/shared";

export interface CreditReportRow {
  user: string;
  credit: number;
  expense: number;
  balance: number;
}

/* ---------- Dashboard v2 ---------- */


export interface DayRange {
  from?: string;
  to?: string;
}

export function useDashboardOverview(branchId: number | undefined, revenuePeriod: RevenuePeriod) {
  return useQuery({
    queryKey: ["dashboard-overview", branchId, revenuePeriod],
    queryFn: () => api.get<DashboardOverviewDTO>(`/dashboard/overview${buildQuery({ branchId, revenuePeriod })}`),
  });
}

export function useRentRevenue(f: DayRange & { branchId?: number; status?: string }) {
  return useQuery({
    queryKey: ["dashboard-rent-revenue", f],
    queryFn: () => api.get<RentRevenueReportDTO>(`/dashboard/rent-revenue${buildQuery(f)}`),
  });
}

export function useRentoutBreakdown(f: DayRange & { branchId?: number; customerId?: number; groupBy: RentoutGroupBy }) {
  return useQuery({
    queryKey: ["dashboard-rentout-breakdown", f],
    queryFn: () => api.get<RentoutBreakdownDTO>(`/dashboard/rentout-breakdown${buildQuery(f)}`),
  });
}

export function useTransferReport(f: DayRange & { branchId?: number }) {
  return useQuery({
    queryKey: ["dashboard-transfers", f],
    queryFn: () => api.get<TransferReportDTO>(`/dashboard/transfers${buildQuery(f)}`),
  });
}

export function useExpenseSummary(f: DayRange & { categoryIds?: string }) {
  return useQuery({
    queryKey: ["dashboard-expenses", f],
    queryFn: () => api.get<ExpenseSummaryDTO>(`/dashboard/expenses${buildQuery(f)}`),
  });
}

export function useCreditReportFor(userId?: number) {
  return useQuery({
    queryKey: ["credit-report", userId],
    queryFn: () => api.get<CreditReportRow[]>(`/reports/credit${buildQuery({ userId })}`),
  });
}
