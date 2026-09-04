import React, { createContext, useCallback, useContext, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import type { BookingStatus } from "@aeoncare/shared";

interface RentoutsFilterState {
  statuses: BookingStatus[];
  q: string | undefined;
  searchOnAssets: boolean;
  setStatuses: (statuses: BookingStatus[]) => void;
  toggleStatus: (status: BookingStatus) => void;
  setQ: (q: string | undefined) => void;
  setSearchOnAssets: (on: boolean) => void;
}

const NONE_SENTINEL = "__none__";

const RentoutsFilterContext = createContext<RentoutsFilterState | undefined>(undefined);

export function RentoutsFilterProvider({ children }: { children: React.ReactNode }) {
  const [params, setParams] = useSearchParams();

  const statusParams = params.getAll("status");
  const statuses: BookingStatus[] = statusParams.includes(NONE_SENTINEL) ? [] : (statusParams as BookingStatus[]);
  const q = params.get("q") ?? undefined;
  const searchOnAssets = params.get("searchOnAssets") === "1";

  const update = useCallback(
    (patch: Record<string, string | string[] | undefined>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            next.delete(key);
            if (value === undefined) continue;
            if (Array.isArray(value)) {
              for (const v of value) next.append(key, v);
            } else {
              next.set(key, value);
            }
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const value: RentoutsFilterState = useMemo(
    () => ({
      statuses,
      q,
      searchOnAssets,
      setStatuses: (s) => update({ status: s.length === 0 ? [NONE_SENTINEL] : s }),
      toggleStatus: (status) => {
        const active = new Set(statuses);
        if (active.has(status)) active.delete(status);
        else active.add(status);
        update({ status: active.size === 0 ? [NONE_SENTINEL] : Array.from(active) });
      },
      setQ: (next) => update({ q: next || undefined }),
      setSearchOnAssets: (on) => update({ searchOnAssets: on ? "1" : undefined }),
    }),
    [statuses, q, searchOnAssets, update],
  );

  return <RentoutsFilterContext.Provider value={value}>{children}</RentoutsFilterContext.Provider>;
}

export function useRentoutsFilter(): RentoutsFilterState {
  const ctx = useContext(RentoutsFilterContext);
  if (!ctx) throw new Error("useRentoutsFilter must be used within RentoutsFilterProvider");
  return ctx;
}
