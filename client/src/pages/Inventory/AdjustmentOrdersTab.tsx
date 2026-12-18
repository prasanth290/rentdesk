import { TableCard, usePagination } from "../../components/table/TableCard.js";
import { useState } from "react";
import { formatDDMMYYYY, ADJUSTMENT_STATUS_COLORS } from "@aeoncare/shared";
import type { AdjustmentSource, AdjustmentStatus } from "@aeoncare/shared";
import { GenericStatusPill } from "../../components/GenericStatusPill.js";
import { Modal } from "../../components/Modal.js";
import { useAssets, useBranches } from "../../hooks/useAssets.js";
import { useAdjustmentOrders, useCreateAdjustmentOrder, useDeleteAdjustmentOrder } from "../../hooks/useInventory.js";

const SOURCE_LABEL: Record<AdjustmentSource, string> = {
  asset_creation: "Asset creation",
  manual_correction: "Correction",
  purchase_order: "Purchase order",
  transfer_order: "Transfer order",
  return_order: "Return order",
};

interface DraftItem {
  assetId: number | "";
  quantity: string;
}

function CreateAdjustmentModal({ branchId, onClose }: { branchId: number | undefined; onClose: () => void }) {
  const { data: branches = [] } = useBranches();
  const { data: assets = [] } = useAssets({});
  const createOrder = useCreateAdjustmentOrder();

  const [adjustmentDate, setAdjustmentDate] = useState(new Date().toISOString().slice(0, 10));
  const [formBranchId, setFormBranchId] = useState<number | undefined>(branchId ?? branches[0]?.id);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>([{ assetId: "", quantity: "" }]);
  const [error, setError] = useState<string | null>(null);

  const effectiveBranchId = formBranchId ?? branches[0]?.id;

  function updateItem(index: number, patch: Partial<DraftItem>) {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  }

  async function handleSubmit() {
    setError(null);
    if (!effectiveBranchId) {
      setError("Branch is required");
      return;
    }
    const parsedItems = items
      .filter((i) => i.assetId !== "" && i.quantity !== "")
      .map((i) => ({ assetId: Number(i.assetId), quantity: Number(i.quantity) }));
    if (parsedItems.length === 0) {
      setError("Add at least one adjustment item");
      return;
    }
    try {
      await createOrder.mutateAsync({
        adjustmentDate: new Date(adjustmentDate).toISOString(),
        branchId: effectiveBranchId,
        reason: reason || null,
        notes: notes || null,
        items: parsedItems,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create adjustment order");
    }
  }

  return (
    <Modal title="New Adjustment Order" onClose={onClose} wide>
      <div className="grid grid-cols-2 gap-4">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Adjustment date</span>
          <input
            type="date"
            value={adjustmentDate}
            onChange={(e) => setAdjustmentDate(e.target.value)}
            className="w-full rounded-lg border border-black/10 bg-background px-3 py-2"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Branch*</span>
          <select
            value={effectiveBranchId ?? ""}
            onChange={(e) => setFormBranchId(Number(e.target.value))}
            className="w-full rounded-lg border border-black/10 bg-background px-3 py-2"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="col-span-2 text-sm">
          <span className="mb-1 block font-medium text-ink">Reason</span>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. correction, stocktake recount"
            className="w-full rounded-lg border border-black/10 bg-background px-3 py-2"
          />
        </label>
        <label className="col-span-2 text-sm">
          <span className="mb-1 block font-medium text-ink">Notes</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-black/10 bg-background px-3 py-2"
          />
        </label>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-sm font-medium text-ink">Adjustment items</p>
        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={index} className="flex items-center gap-2">
              <select
                value={item.assetId}
                onChange={(e) => updateItem(index, { assetId: e.target.value ? Number(e.target.value) : "" })}
                className="flex-1 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm"
              >
                <option value="">Select asset…</option>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="± qty"
                value={item.quantity}
                onChange={(e) => updateItem(index, { quantity: e.target.value })}
                className="w-28 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                className="rounded-md p-2 text-muted hover:bg-background hover:text-coral"
                aria-label="Remove item"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setItems((prev) => [...prev, { assetId: "", quantity: "" }])}
          className="mt-2 text-sm font-medium text-primary hover:underline"
        >
          + Add item
        </button>
      </div>

      {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}

      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-ink hover:bg-background">
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={createOrder.isPending}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-60"
        >
          {createOrder.isPending ? "Creating…" : "Create adjustment order"}
        </button>
      </div>
    </Modal>
  );
}

export function AdjustmentOrdersTab({ branchId }: { branchId: number | undefined }) {
  const [source, setSource] = useState<string | undefined>(undefined);
  const [q, setQ] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const { data: orders = [], isLoading } = useAdjustmentOrders({ branchId, source, q: q || undefined });
  const pg = usePagination(orders);
  const deleteOrder = useDeleteAdjustmentOrder();

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mx-3 mt-3 rounded-xl border border-line bg-surface px-4 py-3">
        <input
          type="search"
          placeholder="Search by number or reason..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-64 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm"
        />
        <select
          className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm"
          value={source ?? ""}
          onChange={(e) => setSource(e.target.value || undefined)}
        >
          <option value="">All sources</option>
          {Object.entries(SOURCE_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="ml-auto rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
        >
          + Adjustment Order
        </button>
      </div>

      {isLoading ? (
        <p className="p-8 text-center text-sm text-muted">Loading adjustment orders…</p>
      ) : orders.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted">No adjustment orders match the current filters.</p>
      ) : (
        <TableCard pagination={pg}>
          <table className="w-full min-w-[900px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-600">
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Number</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Source</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Date</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Branch</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Reason</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Items</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Status</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pg.pageItems.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="border-b border-line px-3 py-2.5 font-medium text-ink">{o.id}</td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{SOURCE_LABEL[o.source]}</td>
                  <td className="num border-b border-line px-3 py-2.5">{formatDDMMYYYY(o.adjustmentDate)}</td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{o.branchName}</td>
                  <td className="max-w-[220px] whitespace-normal border-b border-line px-3 py-2.5 text-muted">{o.reason ?? "—"}</td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">
                    {o.items.map((i) => `${i.assetName} (${i.quantity > 0 ? "+" : ""}${i.quantity})`).join(", ")}
                  </td>
                  <td className="border-b border-line px-3 py-2.5">
                    <GenericStatusPill label={o.status} color={ADJUSTMENT_STATUS_COLORS[o.status as AdjustmentStatus]} />
                  </td>
                  <td className="border-b border-line px-3 py-2.5">
                    {o.status === "draft" ? (
                      <button
                        type="button"
                        onClick={() => deleteOrder.mutate(o.id)}
                        className="text-xs font-medium text-coral hover:underline"
                      >
                        Delete
                      </button>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}

      {showCreate ? <CreateAdjustmentModal branchId={branchId} onClose={() => setShowCreate(false)} /> : null}
    </>
  );
}
