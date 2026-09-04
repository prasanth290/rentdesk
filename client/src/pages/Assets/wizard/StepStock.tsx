import { useBranches } from "../../../hooks/useAssets.js";
import { useWizard } from "./wizardContext.js";

const inputClass =
  "rounded-lg border border-black/10 bg-surface px-3 py-2 text-sm text-ink shadow-sm focus-visible:ring-2 focus-visible:ring-primary";

export function StepStock() {
  const { draft, patch } = useWizard();
  const { data: branches = [] } = useBranches();

  function quantityFor(branchId: number): number {
    return draft.stocks.find((s) => s.branchId === branchId)?.quantity ?? 0;
  }

  function setQuantity(branchId: number, quantity: number) {
    const existing = draft.stocks.some((s) => s.branchId === branchId);
    const stocks = existing
      ? draft.stocks.map((s) => (s.branchId === branchId ? { ...s, quantity } : s))
      : [...draft.stocks, { branchId, quantity, underMaintenance: 0 }];
    patch({ stocks });
  }

  const total = draft.stocks.reduce((sum, s) => sum + s.quantity, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={draft.noInventoryTracking}
            onChange={(e) => patch({ noInventoryTracking: e.target.checked })}
          />
          No Inventory Tracking
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={draft.enableSerialNumber}
            onChange={(e) => patch({ enableSerialNumber: e.target.checked })}
          />
          Enable serial number
        </label>
      </div>

      {!draft.noInventoryTracking && (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-ink">Stock configuration</h3>
          <div className="flex flex-col gap-2">
            {branches.map((branch) => (
              <div key={branch.id} className="flex items-center justify-between gap-3 rounded-lg border border-black/5 px-3 py-2">
                <span className="text-sm text-ink">{branch.name}</span>
                <input
                  type="number"
                  min={0}
                  className={`${inputClass} w-28`}
                  value={quantityFor(branch.id)}
                  onChange={(e) => setQuantity(branch.id, Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm font-medium text-ink">
            Total across branches: <span className="num">{total}</span>
          </p>
        </div>
      )}
    </div>
  );
}
