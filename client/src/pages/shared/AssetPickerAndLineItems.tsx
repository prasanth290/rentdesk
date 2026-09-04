import { useState } from "react";
import type { RentoutLineItemDTO } from "@aeoncare/shared";
import { diffInDays, formatCentsINR } from "@aeoncare/shared";
import { useCategories } from "../../hooks/useAssets.js";
import { useAddLineItem, useAvailableAssets, useDeleteLineItem } from "../../hooks/useRentouts.js";

function durationDays(rentFrom: string, rentTo: string): number {
  return Math.max(1, diffInDays(new Date(rentTo), new Date(rentFrom)));
}

export function AssetPickerAndLineItems({
  rentoutId,
  branchId,
  rentFrom,
  rentTo,
  lineItems,
}: {
  rentoutId: string;
  branchId: number;
  rentFrom: string;
  rentTo: string;
  lineItems: RentoutLineItemDTO[];
}) {
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { data: categories = [] } = useCategories();
  const { data: available = [], isLoading } = useAvailableAssets({ branchId, rentFrom, rentTo, categoryId });
  const addLineItem = useAddLineItem(rentoutId);
  const deleteLineItem = useDeleteLineItem(rentoutId);

  const days = durationDays(rentFrom, rentTo);
  const filtered = available.filter(
    (row) =>
      !search ||
      row.asset.name.toLowerCase().includes(search.toLowerCase()) ||
      (row.asset.barcode ?? "").toLowerCase().includes(search.toLowerCase()),
  );

  async function addAsset(assetId: number) {
    setError(null);
    const row = available.find((r) => r.asset.id === assetId);
    if (!row) return;
    const method = row.asset.calculationMethods.find((m) => m.method === "Day") ?? row.asset.calculationMethods[0];
    if (!method) {
      setError("This asset has no rental pricing configured.");
      return;
    }
    const assetPriceCents = method.priceWithGstCents;
    const depositCents = row.asset.depositCents ?? 0;
    try {
      await addLineItem.mutateAsync({
        assetId,
        unit: method.method,
        rentFrom,
        rentTo,
        qty: 1,
        branchId,
        assetPriceCents,
        totalPriceCents: assetPriceCents * days,
        depositCents,
        totalDepositCents: depositCents,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add asset.");
    }
  }

  const totalPrice = lineItems.reduce((s, li) => s + li.totalPriceCents, 0);
  const totalDeposit = lineItems.reduce((s, li) => s + li.totalDepositCents, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          placeholder="Scan barcode or search assets..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-64 rounded-lg border border-black/10 bg-surface px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-primary"
        />
        <button
          type="button"
          onClick={() => setCategoryId(undefined)}
          className={`rounded-full px-3 py-1 text-xs font-medium ${categoryId === undefined ? "bg-primary text-white" : "bg-background text-muted"}`}
        >
          All categories
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategoryId(categoryId === c.id ? undefined : c.id)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${categoryId === c.id ? "bg-primary text-white" : "bg-background text-muted"}`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-coral">{error}</p>}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {isLoading ? (
          <p className="col-span-full text-sm text-muted">Checking availability…</p>
        ) : filtered.length === 0 ? (
          <p className="col-span-full text-sm text-muted">No assets available for this branch and date range.</p>
        ) : (
          filtered.map((row) => {
            const dayPrice = row.asset.calculationMethods.find((m) => m.method === "Day")?.priceWithGstCents;
            const isOut = row.availableQty <= 0;
            return (
              <button
                key={row.asset.id}
                type="button"
                disabled={isOut || addLineItem.isPending}
                onClick={() => addAsset(row.asset.id)}
                className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left text-sm ${
                  isOut ? "cursor-not-allowed border-black/5 bg-background/60 opacity-50" : "border-black/10 bg-surface hover:border-primary"
                }`}
              >
                <span className="font-medium text-ink">{row.asset.name}</span>
                <span className="text-xs text-muted">
                  {dayPrice != null ? `${formatCentsINR(dayPrice)} / day` : "No day rate"}
                </span>
                <span className={`num text-xs ${isOut ? "text-coral" : "text-sage"}`}>
                  {isOut ? "Out of stock" : `${row.availableQty} available`}
                </span>
              </button>
            );
          })
        )}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-ink">Line items</h3>
        {lineItems.length === 0 ? (
          <p className="text-sm text-muted">No assets added yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-black/5">
            <table className="w-full min-w-[700px] text-sm">
              <thead>
                <tr className="text-left text-xs font-medium uppercase tracking-wide text-muted">
                  <th className="border-b border-black/5 bg-background px-3 py-2">Asset</th>
                  <th className="border-b border-black/5 bg-background px-3 py-2">Unit</th>
                  <th className="border-b border-black/5 bg-background px-3 py-2">Qty</th>
                  <th className="border-b border-black/5 bg-background px-3 py-2">Price</th>
                  <th className="border-b border-black/5 bg-background px-3 py-2">Total price</th>
                  <th className="border-b border-black/5 bg-background px-3 py-2">Deposit</th>
                  <th className="border-b border-black/5 bg-background px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {lineItems.map((li) => (
                  <tr key={li.id}>
                    <td className="border-b border-black/5 px-3 py-2 font-medium text-ink">{li.assetName}</td>
                    <td className="border-b border-black/5 px-3 py-2 text-muted">{li.unit ?? "—"}</td>
                    <td className="num border-b border-black/5 px-3 py-2">{li.qty}</td>
                    <td className="num border-b border-black/5 px-3 py-2">{formatCentsINR(li.assetPriceCents)}</td>
                    <td className="num border-b border-black/5 px-3 py-2 font-medium">{formatCentsINR(li.totalPriceCents)}</td>
                    <td className="num border-b border-black/5 px-3 py-2">{formatCentsINR(li.totalDepositCents)}</td>
                    <td className="border-b border-black/5 px-3 py-2">
                      <button
                        type="button"
                        onClick={() => li.id && deleteLineItem.mutate(li.id)}
                        className="rounded-md px-2 py-1 text-xs font-medium text-coral hover:bg-coral/10"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="text-sm font-semibold text-ink">
                  <td colSpan={4} className="border-t border-black/10 px-3 py-2 text-right text-xs uppercase tracking-wide text-muted">
                    Totals
                  </td>
                  <td className="num border-t border-black/10 px-3 py-2">{formatCentsINR(totalPrice)}</td>
                  <td className="num border-t border-black/10 px-3 py-2">{formatCentsINR(totalDeposit)}</td>
                  <td className="border-t border-black/10 px-3 py-2" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
