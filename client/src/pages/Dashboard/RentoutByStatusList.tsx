import { STATUS_COLORS } from "@aeoncare/shared";
import { useRentoutStatusBreakdown } from "../../hooks/useDashboard.js";
import { useBranch } from "../../state/branchStore.js";

export function RentoutByStatusList() {
  const { selectedBranchId } = useBranch();
  const { data = [] } = useRentoutStatusBreakdown(selectedBranchId);
  const max = Math.max(1, ...data.map((d) => d.count));

  return (
    <div className="rounded-xl border border-black/5 bg-surface p-5 shadow-sm">
      <h3 className="mb-3 font-heading text-sm font-semibold text-ink">Rentouts by status</h3>
      <ul className="flex flex-col gap-2.5">
        {data.map((row) => (
          <li key={row.status} className="flex items-center gap-3 text-sm">
            <span className="w-32 shrink-0 text-ink">{row.status}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-background">
              <div
                className="h-full rounded-full"
                style={{ width: `${(row.count / max) * 100}%`, backgroundColor: STATUS_COLORS[row.status] }}
              />
            </div>
            <span className="num w-6 text-right text-muted">{row.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
