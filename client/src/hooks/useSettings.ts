import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { LookupItemDTO, LookupKind } from "@aeoncare/shared";
import { api } from "../lib/api.js";

/** Other query keys that show these lists elsewhere in the app. */
const RELATED: Record<LookupKind, string[]> = {
  branches: ["branches"],
  categories: ["categories", "assets"],
  brands: ["brands", "assets"],
  "customer-categories": ["customer-categories", "customers"],
  "expense-categories": ["expense-categories", "expenses"],
  users: ["users"],
  units: ["assets"],
  models: ["assets"],
  attributes: ["assets", "asset"],
  "address-types": ["customers", "customer"],
  sources: ["rentouts", "rentout"],
  "transport-types": ["rentouts", "rentout"],
};

export function useLookup(kind: LookupKind) {
  return useQuery({ queryKey: ["settings", kind], queryFn: () => api.get<LookupItemDTO[]>(`/settings/${kind}`) });
}

function useInvalidate(kind: LookupKind) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["settings", kind] });
    for (const k of RELATED[kind]) qc.invalidateQueries({ queryKey: [k] });
  };
}

export function useSaveLookup(kind: LookupKind) {
  const invalidate = useInvalidate(kind);
  return useMutation({
    mutationFn: ({ id, name, role }: { id?: number; name: string; role?: string }) =>
      id ? api.patch<LookupItemDTO>(`/settings/${kind}/${id}`, { name, role }) : api.post<LookupItemDTO>(`/settings/${kind}`, { name, role }),
    onSuccess: invalidate,
  });
}

export function useDeleteLookup(kind: LookupKind) {
  const invalidate = useInvalidate(kind);
  return useMutation({ mutationFn: (id: number) => api.delete<void>(`/settings/${kind}/${id}`), onSuccess: invalidate });
}

/** Just the names of a pick-list, for form dropdowns and suggestions. */
export function useListNames(kind: LookupKind): string[] {
  return (useLookup(kind).data ?? []).map((i) => i.name);
}
