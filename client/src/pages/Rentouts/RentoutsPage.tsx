import { useState } from "react";
import clsx from "clsx";
import { BOOKING_STATUSES } from "@aeoncare/shared";
import { Header } from "../../components/layout/Header.js";
import { useBranch } from "../../state/branchStore.js";
import { RentoutsFilterProvider, useRentoutsFilter } from "../../state/rentoutsStore.js";
import { useRentouts } from "../../hooks/useRentouts.js";
import { RentoutTable } from "./RentoutTable.js";
import { RentoutWizard } from "./wizard/RentoutWizard.js";

function RentoutsPageInner() {
  const { selectedBranchId } = useBranch();
  const { statuses, q, searchOnAssets, setStatuses, toggleStatus, setQ, setSearchOnAssets } = useRentoutsFilter();
  const [wizardOpen, setWizardOpen] = useState(false);

  const { data: rows = [], isLoading } = useRentouts({
    type: "rentout",
    status: statuses,
    branchId: selectedBranchId,
    q: q || undefined,
    searchOnAssets,
  });

  return (
    <>
      <Header title="Rentouts" subtitle="Active and past equipment bookings" />

      <div className="flex flex-col gap-3 mx-3 mt-3 rounded-xl border border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            placeholder="Search rentouts..."
            value={q ?? ""}
            onChange={(e) => setQ(e.target.value)}
            className="w-64 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-primary"
          />
          <label className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <input type="checkbox" checked={searchOnAssets} onChange={(e) => setSearchOnAssets(e.target.checked)} />
            Search on assets also
          </label>

          <button
            type="button"
            onClick={() => setWizardOpen(true)}
            className="ml-auto rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
          >
            + Rentout
          </button>
          <button type="button" className="rounded-lg border border-black/10 px-3 py-2 text-sm font-medium text-ink">
            Export
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted">Status:</span>
          <button
            type="button"
            onClick={() => setStatuses([])}
            className={clsx(
              "rounded-full px-3 py-1 text-xs font-medium",
              statuses.length === 0 ? "bg-primary text-white" : "bg-background text-muted",
            )}
          >
            All
          </button>
          {BOOKING_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => toggleStatus(s)}
              className={clsx(
                "rounded-full px-3 py-1 text-xs font-medium",
                statuses.includes(s) ? "bg-primary text-white" : "bg-background text-muted",
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <p className="p-8 text-center text-sm text-muted">Loading rentouts…</p>
      ) : (
        <RentoutTable rows={rows} basePath="/rentouts" />
      )}

      {wizardOpen && <RentoutWizard type="rentout" onClose={() => setWizardOpen(false)} />}
    </>
  );
}

export function RentoutsPage() {
  return (
    <RentoutsFilterProvider>
      <RentoutsPageInner />
    </RentoutsFilterProvider>
  );
}
