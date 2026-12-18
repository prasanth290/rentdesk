import { TableCard, usePagination } from "../../components/table/TableCard.js";
import { useState } from "react";
import { formatCentsINR, formatDDMMYYYY, RETURN_ORDER_STATUS_COLORS, toCents } from "@aeoncare/shared";
import type { ReturnOrderStatus } from "@aeoncare/shared";
import { GenericStatusPill } from "../../components/GenericStatusPill.js";
import { Modal } from "../../components/Modal.js";
import { useAssets, useBranches } from "../../hooks/useAssets.js";
import { useSuppliers, useCreateReturnOrder, useReturnOrders } from "../../hooks/useInventory.js";

interface DraftItem {
  assetId: number | "";
  returnQty: string;
  serialNumber: string;
  unitPrice: string;
}

function CreateReturnModal({ branchId, onClose }: { branchId: number | undefined; onClose: () => void }) {
  const { data: branches = [] } = useBranches();
  const { data: assets = [] } = useAssets({});
  const { data: suppliers = [] } = useSuppliers();
  const createOrder = useCreateReturnOrder();

  const today = new Date().toISOString().slice(0, 10);
  const [returnDate, setReturnDate] = useState(today);
  const [supplierId, setSupplierId] = useState<number | "">("");
  const [formBranchId, setFormBranchId] = useState<number | undefined>(branchId ?? branches[0]?.id);
  const [reason, setReason] = useState("");
  const [gstPercent, setGstPercent] = useState("18");
  const [shipping, setShipping] = useState("0");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>([{ assetId: "", returnQty: "1", serialNumber: "", unitPrice: "" }]);
  const [error, setError] = useState<string | null>(null);

  function updateItem(index: number, patch: Partial<DraftItem>) {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  }

  async function handleSubmit() {
    setError(null);
    const branch = formBranchId ?? branches[0]?.id;
    if (!supplierId || !branch) {
      setError("Supplier and branch are required");
      return;
    }
    if (!reason.trim()) {
      setError("Reason is required");
      return;
    }
    const parsedItems = items
      .filter((i) => i.assetId !== "" && i.returnQty !== "" && i.unitPrice !== "")
      .map((i) => ({
        assetId: Number(i.assetId),
        returnQty: Number(i.returnQty),
        serialNumber: i.serialNumber || null,
        unitPriceCents: toCents(Number(i.unitPrice)),
      }));
    if (parsedItems.length === 0) {
      setError("Add at least one return item");
      return;
    }
    try {
      await createOrder.mutateAsync({
        returnDate: new Date(returnDate).toISOString(),
        supplierId: Number(supplierId),
        branchId: branch,
        reason: reason.trim(),
        gstPercentBasisPoints: Math.round(Number(gstPercent) * 100),
        shippingAmountCents: toCents(Number(shipping) || 0),
        notes: notes || null,
        items: parsedItems,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create return order");
    }
  }

  return (
    <Modal title="New Return Order" onClose={onClose} wide>
      <div className="grid grid-cols-2 gap-4">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Return date</span>
          <input type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Supplier*</span>
          <select value={supplierId} onChange={(e) => setSupplierId(Number(e.target.value))} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2">
            <option value="">Select supplier…</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Branch*</span>
          <select value={formBranchId ?? ""} onChange={(e) => setFormBranchId(Number(e.target.value))} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2">
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">GST %</span>
          <input type="number" value={gstPercent} onChange={(e) => setGstPercent(e.target.value)} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="col-span-2 text-sm">
          <span className="mb-1 block font-medium text-ink">Reason*</span>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Defective unit — motor failure" className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Shipping amount (₹)</span>
          <input type="number" value={shipping} onChange={(e) => setShipping(e.target.value)} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="col-span-2 text-sm">
          <span className="mb-1 block font-medium text-ink">Notes</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-sm font-medium text-ink">Return items</p>
        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={index} className="flex items-center gap-2">
              <select value={item.assetId} onChange={(e) => updateItem(index, { assetId: e.target.value ? Number(e.target.value) : "" })} className="flex-1 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm">
                <option value="">Select asset…</option>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <input type="number" min={1} placeholder="Qty" value={item.returnQty} onChange={(e) => updateItem(index, { returnQty: e.target.value })} className="w-20 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
              <input placeholder="Serial #" value={item.serialNumber} onChange={(e) => updateItem(index, { serialNumber: e.target.value })} className="w-28 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
              <input type="number" placeholder="Unit price (₹)" value={item.unitPrice} onChange={(e) => updateItem(index, { unitPrice: e.target.value })} className="w-32 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
              <button type="button" onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))} className="rounded-md p-2 text-muted hover:bg-background hover:text-coral" aria-label="Remove item">
                ✕
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setItems((prev) => [...prev, { assetId: "", returnQty: "1", serialNumber: "", unitPrice: "" }])} className="mt-2 text-sm font-medium text-primary hover:underline">
          + Add item
        </button>
      </div>

      {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}

      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-ink hover:bg-background">
          Cancel
        </button>
        <button type="button" onClick={handleSubmit} disabled={createOrder.isPending} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-60">
          {createOrder.isPending ? "Creating…" : "Create return order"}
        </button>
      </div>
    </Modal>
  );
}

export function ReturnOrdersTab({ branchId }: { branchId: number | undefined }) {
  const [q, setQ] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const { data: orders = [], isLoading } = useReturnOrders({ q: q || undefined });
  const pg = usePagination(orders);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mx-3 mt-3 rounded-xl border border-line bg-surface px-4 py-3">
        <input type="search" placeholder="Search by number or reason..." value={q} onChange={(e) => setQ(e.target.value)} className="w-64 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
        <button type="button" onClick={() => setShowCreate(true)} className="ml-auto rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90">
          + Return Order
        </button>
      </div>

      {isLoading ? (
        <p className="p-8 text-center text-sm text-muted">Loading return orders…</p>
      ) : orders.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted">No return orders match the current filters.</p>
      ) : (
        <TableCard pagination={pg}>
          <table className="w-full min-w-[900px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-600">
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Number</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Return date</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Supplier</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Branch</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Reason</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Grand total</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {pg.pageItems.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="border-b border-line px-3 py-2.5 font-medium text-ink">{o.id}</td>
                  <td className="num border-b border-line px-3 py-2.5">{formatDDMMYYYY(o.returnDate)}</td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{o.supplierName}</td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{o.branchName}</td>
                  <td className="max-w-[240px] whitespace-normal border-b border-line px-3 py-2.5 text-muted">{o.reason}</td>
                  <td className="num border-b border-line px-3 py-2.5 font-medium">{formatCentsINR(o.grandTotalCents)}</td>
                  <td className="border-b border-line px-3 py-2.5">
                    <GenericStatusPill label={o.status} color={RETURN_ORDER_STATUS_COLORS[o.status as ReturnOrderStatus]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}

      {showCreate ? <CreateReturnModal branchId={branchId} onClose={() => setShowCreate(false)} /> : null}
    </>
  );
}
