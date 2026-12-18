import { useState } from "react";
import type { BookingStatus, RentoutDTO } from "@aeoncare/shared";
import { formatCentsINR } from "@aeoncare/shared";
import { useUpdateRentout } from "../../../hooks/useRentouts.js";

export function DeliverAssetsTab({ rentout }: { rentout: RentoutDTO }) {
  const updateRentout = useUpdateRentout(rentout.id);
  const [error, setError] = useState<string | null>(null);

  async function setStatus(status: BookingStatus) {
    setError(null);
    try {
      await updateRentout.mutateAsync({ status });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update status.");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        Current status: <span className="font-medium text-ink">{rentout.status}</span>
      </p>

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

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={updateRentout.isPending}
          onClick={() => setStatus("Delivered")}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
        >
          Mark as Delivered
        </button>
        <button
          type="button"
          disabled={updateRentout.isPending}
          onClick={() => setStatus("Partially delivered")}
          className="rounded-lg border border-black/10 px-4 py-2 text-sm font-medium text-ink hover:bg-background disabled:opacity-50"
        >
          Mark as Partially Delivered
        </button>
        <button
          type="button"
          disabled={updateRentout.isPending}
          onClick={() => setStatus("Completed")}
          className="rounded-lg border border-black/10 px-4 py-2 text-sm font-medium text-ink hover:bg-background disabled:opacity-50"
        >
          Mark as Completed
        </button>
      </div>
    </div>
  );
}
