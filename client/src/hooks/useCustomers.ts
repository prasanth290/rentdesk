import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CustomerAddressDTO, CustomerCategoryDTO, CustomerDTO, CustomerType } from "@aeoncare/shared";
import { api, buildQuery } from "../lib/api.js";

export interface CustomerListFilters {
  q?: string;
  isActive?: boolean;
  customerType?: string;
}

export function useCustomers(filters: CustomerListFilters) {
  return useQuery({
    queryKey: ["customers", filters],
    queryFn: () => api.get<CustomerDTO[]>(`/customers${buildQuery(filters)}`),
  });
}

export function useCustomer(id: number | undefined) {
  return useQuery({
    queryKey: ["customer", id],
    queryFn: () => api.get<CustomerDTO>(`/customers/${id}`),
    enabled: id !== undefined && !Number.isNaN(id),
    retry: (count, err) => !/not found/i.test((err as Error).message) && count < 2,
  });
}

export function useCustomerCategories() {
  return useQuery({
    queryKey: ["customer-categories"],
    queryFn: () => api.get<CustomerCategoryDTO[]>("/customer-categories"),
  });
}

export function useCreateCustomerCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.post<CustomerCategoryDTO>("/customer-categories", { name }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["customer-categories"] }),
  });
}

export interface CustomerInput {
  customerType?: CustomerType;
  name: string;
  mobile?: string | null;
  alternateMobile1?: string | null;
  alternateMobile2?: string | null;
  email?: string | null;
  dateOfBirth?: string | null;
  customerCategoryId?: number | null;
  gstNumber?: string | null;
  aadhaarNumber?: string | null;
  isActive?: boolean;
  verified?: boolean;
  homeBranchId?: number | null;
  addresses?: CustomerAddressDTO[];
}

function invalidateCustomers(queryClient: ReturnType<typeof useQueryClient>, id?: number) {
  queryClient.invalidateQueries({ queryKey: ["customers"] });
  if (id !== undefined) queryClient.invalidateQueries({ queryKey: ["customer", id] });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CustomerInput) => api.post<CustomerDTO>("/customers", payload),
    onSuccess: () => invalidateCustomers(queryClient),
  });
}

export function useUpdateCustomer(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<CustomerInput>) => api.patch<CustomerDTO>(`/customers/${id}`, payload),
    onSuccess: () => invalidateCustomers(queryClient, id),
  });
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/customers/${id}`),
    onSuccess: () => invalidateCustomers(queryClient),
  });
}

export function useUploadCustomerImage(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => api.upload<CustomerDTO>(`/customers/${id}/image`, file, "image"),
    onSuccess: () => invalidateCustomers(queryClient, id),
  });
}

export function useUploadCustomerSignature(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => api.upload<CustomerDTO>(`/customers/${id}/signature`, file, "signature"),
    onSuccess: () => invalidateCustomers(queryClient, id),
  });
}

export function useUploadCustomerDocument(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => api.upload<CustomerDTO>(`/customers/${id}/documents`, file, "document"),
    onSuccess: () => invalidateCustomers(queryClient, id),
  });
}

export function useDeleteCustomerDocument(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (documentId: number) => api.delete<CustomerDTO>(`/customers/${id}/documents/${documentId}`),
    onSuccess: () => invalidateCustomers(queryClient, id),
  });
}
