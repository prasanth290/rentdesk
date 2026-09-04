import { CALC_METHODS } from "@aeoncare/shared";
import { computePriceWithGst } from "../../../lib/pricing.js";
import { useWizard } from "./wizardContext.js";

const inputClass =
  "rounded-lg border border-black/10 bg-surface px-3 py-2 text-sm text-ink shadow-sm focus-visible:ring-2 focus-visible:ring-primary";

export function StepPricing() {
  const { draft, patch } = useWizard();

  function updateMethodRow(index: number, field: "method" | "price", value: string) {
    const rows = [...draft.calculationMethods];
    const row = { ...rows[index] };
    if (field === "method") row.method = value as typeof row.method;
    if (field === "price") row.price = Number(value) || 0;
    row.priceWithGst = computePriceWithGst(row.price, draft.gstPercent);
    rows[index] = row;
    patch({ calculationMethods: rows });
  }

  function addRow() {
    const usedMethods = new Set(draft.calculationMethods.map((m) => m.method));
    const next = CALC_METHODS.find((m) => !usedMethods.has(m)) ?? CALC_METHODS[0];
    patch({
      calculationMethods: [
        ...draft.calculationMethods,
        { method: next, price: 0, priceWithGst: 0 },
      ],
    });
  }

  function removeRow(index: number) {
    patch({ calculationMethods: draft.calculationMethods.filter((_, i) => i !== index) });
  }

  function updateGst(value: number) {
    patch({
      gstPercent: value,
      calculationMethods: draft.calculationMethods.map((m) => ({
        ...m,
        priceWithGst: computePriceWithGst(m.price, value),
      })),
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="mb-2 text-sm font-semibold text-ink">Rental calculation methods</h3>
        <div className="flex flex-col gap-2">
          {draft.calculationMethods.map((row, i) => (
            <div key={i} className="flex items-center gap-2">
              <select
                className={`${inputClass} w-32`}
                value={row.method}
                onChange={(e) => updateMethodRow(i, "method", e.target.value)}
              >
                {CALC_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="number"
                className={`${inputClass} w-32`}
                value={row.price}
                onChange={(e) => updateMethodRow(i, "price", e.target.value)}
                placeholder="Price"
              />
              <span className="num text-sm text-muted">
                incl. GST: ₹{row.priceWithGst.toLocaleString("en-IN")}
              </span>
              <button
                type="button"
                onClick={() => removeRow(i)}
                className="ml-auto rounded-md px-2 py-1 text-xs font-medium text-coral hover:bg-coral/10"
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={addRow}
            className="w-fit rounded-lg border border-dashed border-primary/40 px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/5"
          >
            + Add method
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">GST %</span>
          <input
            type="number"
            className={`${inputClass} min-w-0`}
            value={draft.gstPercent}
            onChange={(e) => updateGst(Number(e.target.value) || 0)}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Deposit</span>
          <input
            type="number"
            className={`${inputClass} min-w-0`}
            value={draft.deposit}
            onChange={(e) => patch({ deposit: e.target.value })}
          />
        </label>
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Discount</span>
          <div className="flex min-w-0 gap-2">
            <select
              className={`${inputClass} w-20 shrink-0`}
              value={draft.discountType}
              onChange={(e) => patch({ discountType: e.target.value as typeof draft.discountType })}
            >
              <option value="">None</option>
              <option value="PERCENT">%</option>
              <option value="FLAT">₹</option>
            </select>
            <input
              type="number"
              className={`${inputClass} w-full min-w-0`}
              value={draft.discountValue}
              onChange={(e) => patch({ discountValue: e.target.value })}
              disabled={!draft.discountType}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
