import { useQuery } from "@tanstack/react-query";
import type { BookingStatus, DashboardSummaryDTO, FleetHealthDTO, RevenueTrendPointDTO } from "@aeoncare/shared";
import { api, buildQuery } from "../lib/api.js";

export function useDashboardSummary(branchId?: number) {
  return useQuery({
    queryKey: ["dashboard-summary", branchId],
    queryFn: () => api.get<DashboardSummaryDTO>(`/dashboard/summary${buildQuery({ branchId })}`),
  });
}

export interface RevenueTrendFilters {
  branchId?: number;
  from?: string;
  to?: string;
  view?: "day" | "week" | "month";
  status?: BookingStatus;
}

export function useRevenueTrend(filters: RevenueTrendFilters) {
  return useQuery({
    queryKey: ["revenue-trend", filters],
    queryFn: () => api.get<{ points: RevenueTrendPointDTO[]; totalRevenue: number }>(`/reports/revenue${buildQuery(filters)}`),
  });
}

export function useFleetHealth(branchId?: number) {
  return useQuery({
    queryKey: ["fleet-health", branchId],
    queryFn: () => api.get<FleetHealthDTO>(`/dashboard/fleet-health${buildQuery({ branchId })}`),
  });
}

export function useRentoutStatusBreakdown(branchId?: number) {
  return useQuery({
    queryKey: ["rentout-status-breakdown", branchId],
    queryFn: () =>
      api.get<{ status: BookingStatus; count: number }[]>(`/reports/rentouts-by-status${buildQuery({ branchId })}`),
  });
}

export interface ExpenseReportResult {
  total: number;
  byCategory: { category: string; amount: number }[];
  byUser: { user: string; amount: number }[];
}

export function useExpenseReport(branchId?: number) {
  return useQuery({
    queryKey: ["expense-report", branchId],
    queryFn: () => api.get<ExpenseReportResult>(`/reports/expenses${buildQuery({ branchId })}`),
  });
}

export interface CreditReportRow {
  user: string;
  credit: number;
  expense: number;
  balance: number;
}

export function useCreditReport() {
  return useQuery({
    queryKey: ["credit-report"],
    queryFn: () => api.get<CreditReportRow[]>("/reports/credit"),
  });
}
