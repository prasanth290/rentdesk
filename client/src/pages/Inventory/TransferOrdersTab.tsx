import { TableCard, usePagination } from "../../components/table/TableCard.js";
import { useState } from "react";
import { formatDDMMYYYY, TRANSFER_STATUS_COLORS } from "@aeoncare/shared";
import type { TransferOrderDTO, TransferStatus } from "@aeoncare/shared";
import { GenericStatusPill } from "../../components/GenericStatusPill.js";
import { Modal } from "../../components/Modal.js";
import { useAssets, useBranches, useUsers } from "../../hooks/useAssets.js";
import { useCreateTransferOrder, useTransferOrders, useUpdateTransferOrder } from "../../hooks/useInventory.js";

interface DraftItem {
  assetId: number | "";
  transferQty: string;
}

function CreateTransferModal({ branchId, onClose }: { branchId: number | undefined; onClose: () => void }) {
  const { data: branches = [] } = useBranches();
  const { data: users = [] } = useUsers();
  const { data: assets = [] } = useAssets({});
  const createOrder = useCreateTransferOrder();

  const today = new Date().toISOString().slice(0, 10);
  const [orderDate, setOrderDate] = useState(today);
  const [fromBranchId, setFromBranchId] = useState<number | undefined>(branchId ?? branches[0]?.id);
  const [fromResponsibleId, setFromResponsibleId] = useState<number | "">("");
  const [toBranchId, setToBranchId] = useState<number | undefined>(undefined);
  const [toResponsibleId, setToResponsibleId] = useState<number | "">("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>([{ assetId: "", transferQty: "" }]);
  const [error, setError] = useState<string | null>(null);

  function updateItem(index: number, patch: Partial<DraftItem>) {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  }

  async function handleSubmit() {
    setError(null);
    const from = fromBranchId ?? branches[0]?.id;
    if (!from || !toBranchId) {
      setError("From and To branch are required");
      return;
    }
    if (from === toBranchId) {
      setError("From and To branch must differ");
      return;
    }
    const parsedItems = items
      .filter((i) => i.assetId !== "" && i.transferQty !== "")
      .map((i) => ({ assetId: Number(i.assetId), transferQty: Number(i.transferQty) }));
    if (parsedItems.length === 0) {
      setError("Add at least one item to transfer");
      return;
    }
    try {
      await createOrder.mutateAsync({
        orderDate: new Date(orderDate).toISOString(),
        fromBranchId: from,
        fromBranchResponsibleId: fromResponsibleId === "" ? null : Number(fromResponsibleId),
        toBranchId,
        toBranchResponsibleId: toResponsibleId === "" ? null : Number(toResponsibleId),
        notes: notes || null,
        items: parsedItems,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create transfer order");
    }
  }

  return (
    <Modal title="New Transfer Order" onClose={onClose} wide>
      <div className="grid grid-cols-2 gap-4">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Order date</span>
          <input type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <div />
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">From branch*</span>
          <select
            value={fromBranchId ?? ""}
            onChange={(e) => setFromBranchId(Number(e.target.value))}
            className="w-full rounded-lg border border-black/10 bg-background px-3 py-2"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">From responsible</span>
          <select
            value={fromResponsibleId}
            onChange={(e) => setFromResponsibleId(e.target.value ? Number(e.target.value) : "")}
            className="w-full rounded-lg border border-black/10 bg-background px-3 py-2"
          >
            <option value="">—</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">To branch*</span>
          <select
            value={toBranchId ?? ""}
            onChange={(e) => setToBranchId(e.target.value ? Number(e.target.value) : undefined)}
            className="w-full rounded-lg border border-black/10 bg-background px-3 py-2"
          >
            <option value="">Select branch…</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">To responsible</span>
          <select
            value={toResponsibleId}
            onChange={(e) => setToResponsibleId(e.target.value ? Number(e.target.value) : "")}
            className="w-full rounded-lg border border-black/10 bg-background px-3 py-2"
          >
            <option value="">—</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label className="col-span-2 text-sm">
          <span className="mb-1 block font-medium text-ink">Notes</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-sm font-medium text-ink">Items</p>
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
                min={1}
                placeholder="Qty"
                value={item.transferQty}
                onChange={(e) => updateItem(index, { transferQty: e.target.value })}
                className="w-24 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm"
              />
              <button type="button" onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))} className="rounded-md p-2 text-muted hover:bg-background hover:text-coral" aria-label="Remove item">
                ✕
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setItems((prev) => [...prev, { assetId: "", transferQty: "" }])} className="mt-2 text-sm font-medium text-primary hover:underline">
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
          {createOrder.isPending ? "Creating…" : "Create transfer order"}
        </button>
      </div>
    </Modal>
  );
}

function UpdateQtyModal({ order, onClose }: { order: TransferOrderDTO; onClose: () => void }) {
  const updateOrder = useUpdateTransferOrder();
  const [draft, setDraft] = useState(order.items.map((i) => ({ id: i.id!, deliveredQty: i.deliveredQty, receivedQty: i.receivedQty, transferQty: i.transferQty, assetName: i.assetName })));
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setError(null);
    try {
      await updateOrder.mutateAsync({
        id: order.id,
        payload: { items: draft.map((d) => ({ id: d.id, deliveredQty: d.deliveredQty, receivedQty: d.receivedQty })) },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update transfer order");
    }
  }

  return (
    <Modal title={`Update ${order.id}`} onClose={onClose}>
      <p className="mb-3 text-xs text-muted">
        {order.fromBranchName} → {order.toBranchName}
      </p>
      <div className="space-y-3">
        {draft.map((item, index) => (
          <div key={item.id} className="rounded-lg border border-black/10 p-3">
            <p className="text-sm font-medium text-ink">
              {item.assetName} <span className="text-muted">· transfer qty {item.transferQty}</span>
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="text-xs text-muted">
                Delivered qty
                <input
                  type="number"
                  min={item.deliveredQty}
                  max={item.transferQty}
                  value={item.deliveredQty}
                  onChange={(e) =>
                    setDraft((prev) => prev.map((d, i) => (i === index ? { ...d, deliveredQty: Number(e.target.value) } : d)))
                  }
                  className="mt-1 w-full rounded-lg border border-black/10 bg-background px-3 py-2 text-sm text-ink"
                />
              </label>
              <label className="text-xs text-muted">
                Received qty
                <input
                  type="number"
                  min={item.receivedQty}
                  max={item.deliveredQty}
                  value={item.receivedQty}
                  onChange={(e) =>
                    setDraft((prev) => prev.map((d, i) => (i === index ? { ...d, receivedQty: Number(e.target.value) } : d)))
                  }
                  className="mt-1 w-full rounded-lg border border-black/10 bg-background px-3 py-2 text-sm text-ink"
                />
              </label>
            </div>
          </div>
        ))}
      </div>
      {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-ink hover:bg-background">
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={updateOrder.isPending}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-60"
        >
          {updateOrder.isPending ? "Saving…" : "Save"}
        </button>
      </div>
    </Modal>
  );
}

export function TransferOrdersTab({ branchId }: { branchId: number | undefined }) {
  const [q, setQ] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<TransferOrderDTO | null>(null);

  const { data: orders = [], isLoading } = useTransferOrders({ q: q || undefined });
  const pg = usePagination(orders);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mx-3 mt-3 rounded-xl border border-line bg-surface px-4 py-3">
        <input
          type="search"
          placeholder="Search by number or notes..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-64 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="ml-auto rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
        >
          + Transfer Order
        </button>
      </div>

      {isLoading ? (
        <p className="p-8 text-center text-sm text-muted">Loading transfer orders…</p>
      ) : orders.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted">No transfer orders match the current filters.</p>
      ) : (
        <TableCard pagination={pg}>
          <table className="w-full min-w-[900px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-600">
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Number</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">From</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">To</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Delivery date</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Receive date</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Items</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Status</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pg.pageItems.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="border-b border-line px-3 py-2.5 font-medium text-ink">{o.id}</td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{o.fromBranchName}</td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{o.toBranchName}</td>
                  <td className="num border-b border-line px-3 py-2.5">{o.deliveryDate ? formatDDMMYYYY(o.deliveryDate) : "—"}</td>
                  <td className="num border-b border-line px-3 py-2.5">{o.receiveDate ? formatDDMMYYYY(o.receiveDate) : "—"}</td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">
                    {o.items.map((i) => `${i.assetName} (${i.deliveredQty}/${i.receivedQty} of ${i.transferQty})`).join(", ")}
                  </td>
                  <td className="border-b border-line px-3 py-2.5">
                    <GenericStatusPill label={o.status.replace(/_/g, " ")} color={TRANSFER_STATUS_COLORS[o.status as TransferStatus]} />
                  </td>
                  <td className="border-b border-line px-3 py-2.5">
                    {o.status !== "received" ? (
                      <button type="button" onClick={() => setEditing(o)} className="text-xs font-medium text-primary hover:underline">
                        Update qty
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

      {showCreate ? <CreateTransferModal branchId={branchId} onClose={() => setShowCreate(false)} /> : null}
      {editing ? <UpdateQtyModal order={editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}
