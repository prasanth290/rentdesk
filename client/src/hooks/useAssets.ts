import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AssetDTO, BranchDTO, BrandDTO, CategoryDTO, UserDTO } from "@aeoncare/shared";
import { api, buildQuery } from "../lib/api.js";

export interface AssetFilters {
  search?: string;
  categoryId?: number;
  branchId?: number;
  availability?: "available" | "full";
}

export function useAssets(filters: AssetFilters) {
  return useQuery({
    queryKey: ["assets", filters],
    queryFn: () => api.get<AssetDTO[]>(`/assets${buildQuery(filters)}`),
  });
}

export function useCategories() {
  return useQuery({ queryKey: ["categories"], queryFn: () => api.get<CategoryDTO[]>("/categories") });
}

export function useBrands() {
  return useQuery({ queryKey: ["brands"], queryFn: () => api.get<BrandDTO[]>("/brands") });
}

export function useBranches() {
  return useQuery({ queryKey: ["branches"], queryFn: () => api.get<BranchDTO[]>("/branches") });
}

export function useUsers() {
  return useQuery({ queryKey: ["users"], queryFn: () => api.get<UserDTO[]>("/users") });
}

export function useCreateAsset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: unknown) => api.post<AssetDTO>("/assets", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assets"] });
    },
  });
}

export function useUpdateAsset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: unknown }) => api.put<AssetDTO>(`/assets/${id}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assets"] });
    },
  });
}

export function useDeleteAsset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/assets/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assets"] });
    },
  });
}
