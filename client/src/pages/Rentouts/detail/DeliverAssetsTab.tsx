import { useState } from "react";
import { Link } from "react-router-dom";
import type { BookingStatus, RentoutDTO } from "@aeoncare/shared";
import { formatCentsINR } from "@aeoncare/shared";
import { useUpdateRentout } from "../../../hooks/useRentouts.js";
import { useAssignees, useDriverJob } from "../../../hooks/useDriver.js";
import { useAuth } from "../../../state/authStore.js";
import { HandoverHistory } from "../../Driver/DriverPages.js";

export function DeliverAssetsTab({ rentout }: { rentout: RentoutDTO }) {
  const { can } = useAuth();
  const updateRentout = useUpdateRentout(rentout.id);
  const [error, setError] = useState<string | null>(null);
  const isRentout = rentout.type === "rentout";
  const people = useAssignees(isRentout && can("rentals.edit"));
  const job = useDriverJob(isRentout ? rentout.id : undefined);
  const handovers = job.data?.handovers ?? [];

  async function save(payload: { status?: BookingStatus; driverId?: number | null }) {
    setError(null);
    try {
      await updateRentout.mutateAsync(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update.");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <p className="text-muted">
          Current status: <span className="font-medium text-ink">{rentout.status}</span>
        </p>
        {isRentout ? (
          <label className="flex items-center gap-2 text-muted">
            Driver
            {can("rentals.edit") ? (
              <select
                value={rentout.driverId ?? ""}
                disabled={updateRentout.isPending}
                onChange={(e) => void save({ driverId: e.target.value ? Number(e.target.value) : null })}
                className="rounded-lg border border-line bg-surface px-2 py-1.5 text-sm text-ink"
              >
                <option value="">No driver</option>
                {(people.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.role === "driver" ? "" : ` (${p.role})`}
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-medium text-ink">{rentout.driverName ?? "None"}</span>
            )}
          </label>
        ) : null}
        {isRentout && can("deliveries.handle") ? (
          <Link to={`/driver/${rentout.id}`} className="ml-auto text-sm font-medium text-primary hover:underline">
            Open delivery screen →
          </Link>
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-lg border border-black/5">
        <table className="w-full min-w-[600px] text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-slate-600">
              <th className="border-b border-line bg-tablehead px-3 py-3">Asset</th>
              <th className="border-b border-line bg-tablehead px-3 py-3">Serial no</th>
              <th className="border-b border-line bg-tablehead px-3 py-3">Qty</th>
              <th className="border-b border-line bg-tablehead px-3 py-3">Deposit</th>
            </tr>
          </thead>
          <tbody>
            {rentout.lineItems.map((li) => (
              <tr key={li.id}>
                <td className="border-b border-line px-3 py-2.5 font-medium text-ink">{li.assetName}</td>
                <td className="border-b border-line px-3 py-2.5 text-muted">{li.serialNo ?? "—"}</td>
                <td className="num border-b border-line px-3 py-2.5">{li.qty}</td>
                <td className="num border-b border-line px-3 py-2.5">{formatCentsINR(li.totalDepositCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {error && <p className="text-sm text-coral">{error}</p>}

      {can("rentals.edit") ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={updateRentout.isPending}
            onClick={() => void save({ status: "Delivered" })}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
          >
            Mark as Delivered
          </button>
          <button
            type="button"
            disabled={updateRentout.isPending}
            onClick={() => void save({ status: "Partially delivered" })}
            className="rounded-lg border border-black/10 px-4 py-2 text-sm font-medium text-ink hover:bg-background disabled:opacity-50"
          >
            Mark as Partially Delivered
          </button>
          <button
            type="button"
            disabled={updateRentout.isPending}
            onClick={() => void save({ status: "Completed" })}
            className="rounded-lg border border-black/10 px-4 py-2 text-sm font-medium text-ink hover:bg-background disabled:opacity-50"
          >
            Mark as Completed
          </button>
        </div>
      ) : null}

      {handovers.length ? (
        <section className="rounded-lg border border-line p-4">
          <h3 className="text-sm font-semibold text-ink">Delivery &amp; pickup proof</h3>
          <HandoverHistory handovers={handovers} />
        </section>
      ) : null}
    </div>
  );
}
