import React, { createContext, useContext, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { BranchDTO } from "@aeoncare/shared";
import { api } from "../lib/api.js";

interface BranchContextValue {
  branches: BranchDTO[];
  selectedBranchId: number | undefined;
  setSelectedBranchId: (id: number | undefined) => void;
}

const BranchContext = createContext<BranchContextValue | undefined>(undefined);

export function BranchProvider({ children }: { children: React.ReactNode }) {
  const [selectedBranchId, setSelectedBranchId] = useState<number | undefined>(undefined);
  const { data: branches = [] } = useQuery({
    queryKey: ["branches"],
    queryFn: () => api.get<BranchDTO[]>("/branches"),
  });

  const value = useMemo(
    () => ({ branches, selectedBranchId, setSelectedBranchId }),
    [branches, selectedBranchId],
  );

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}

export function useBranch(): BranchContextValue {
  const ctx = useContext(BranchContext);
  if (!ctx) throw new Error("useBranch must be used within BranchProvider");
  return ctx;
}
