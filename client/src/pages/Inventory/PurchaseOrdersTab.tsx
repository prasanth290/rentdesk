import { TableCard, usePagination } from "../../components/table/TableCard.js";
import { useState } from "react";
import { formatCentsINR, formatDDMMYYYY, PURCHASE_ORDER_STATUS_COLORS, PO_PAYMENT_STATUS_COLORS, toCents } from "@aeoncare/shared";
import type { PurchaseOrderDTO, PurchaseOrderStatus, PoPaymentStatus } from "@aeoncare/shared";
import { GenericStatusPill } from "../../components/GenericStatusPill.js";
import { Modal } from "../../components/Modal.js";
import { useAssets, useBranches, useUsers } from "../../hooks/useAssets.js";
import { useSuppliers, useCreateSupplier } from "../../hooks/useInventory.js";
import {
  usePurchaseOrders,
  useCreatePurchaseOrder,
  useReceivePurchaseOrder,
  useRecordPurchaseOrderPayment,
} from "../../hooks/useInventory.js";

interface DraftItem {
  assetId: number | "";
  qty: string;
  unitPrice: string;
}

function SupplierPicker({ value, onChange }: { value: number | ""; onChange: (id: number) => void }) {
  const { data: suppliers = [] } = useSuppliers();
  const createSupplier = useCreateSupplier();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");

  if (adding) {
    return (
      <div className="flex items-center gap-2">
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New supplier name"
          className="flex-1 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={async () => {
            if (!name.trim()) return;
            const created = await createSupplier.mutateAsync({ name: name.trim() });
            onChange(created.id);
            setName("");
            setAdding(false);
          }}
          className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white"
        >
          Save
        </button>
        <button type="button" onClick={() => setAdding(false)} className="text-sm text-muted hover:text-ink">
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 rounded-lg border border-black/10 bg-background px-3 py-2"
      >
        <option value="">Select supplier…</option>
        {suppliers.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      <button type="button" onClick={() => setAdding(true)} className="whitespace-nowrap text-sm font-medium text-primary hover:underline">
        + New
      </button>
    </div>
  );
}

function CreatePurchaseOrderModal({ branchId, onClose }: { branchId: number | undefined; onClose: () => void }) {
  const { data: branches = [] } = useBranches();
  const { data: users = [] } = useUsers();
  const { data: assets = [] } = useAssets({});
  const createOrder = useCreatePurchaseOrder();

  const today = new Date().toISOString().slice(0, 10);
  const [supplierId, setSupplierId] = useState<number | "">("");
  const [orderDate, setOrderDate] = useState(today);
  const [expectedDelivery, setExpectedDelivery] = useState("");
  const [formBranchId, setFormBranchId] = useState<number | undefined>(branchId ?? branches[0]?.id);
  const [responsibleId, setResponsibleId] = useState<number | "">("");
  const [gstPercent, setGstPercent] = useState("18");
  const [shipping, setShipping] = useState("0");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>([{ assetId: "", qty: "1", unitPrice: "" }]);
  const [error, setError] = useState<string | null>(null);

  function updateItem(index: number, patch: Partial<DraftItem>) {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  }

  const subtotal = items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.unitPrice) || 0), 0);
  const gstAmount = (subtotal + (Number(shipping) || 0)) * ((Number(gstPercent) || 0) / 100);
  const grandTotal = subtotal + (Number(shipping) || 0) + gstAmount;

  async function handleSubmit() {
    setError(null);
    const branch = formBranchId ?? branches[0]?.id;
    if (!supplierId || !branch) {
      setError("Supplier and branch are required");
      return;
    }
    const parsedItems = items
      .filter((i) => i.assetId !== "" && i.qty !== "" && i.unitPrice !== "")
      .map((i) => ({ assetId: Number(i.assetId), qty: Number(i.qty), unitPriceCents: toCents(Number(i.unitPrice)) }));
    if (parsedItems.length === 0) {
      setError("Add at least one order item");
      return;
    }
    try {
      await createOrder.mutateAsync({
        supplierId: Number(supplierId),
        orderDate: new Date(orderDate).toISOString(),
        expectedDelivery: expectedDelivery ? new Date(expectedDelivery).toISOString() : null,
        branchId: branch,
        responsibleId: responsibleId === "" ? null : Number(responsibleId),
        gstPercentBasisPoints: Math.round(Number(gstPercent) * 100),
        shippingAmountCents: toCents(Number(shipping) || 0),
        notes: notes || null,
        items: parsedItems,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create purchase order");
    }
  }

  return (
    <Modal title="New Purchase Order" onClose={onClose} wide>
      <div className="grid grid-cols-2 gap-4">
        <label className="col-span-2 text-sm">
          <span className="mb-1 block font-medium text-ink">Supplier*</span>
          <SupplierPicker value={supplierId} onChange={setSupplierId} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Order date</span>
          <input type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Expected delivery</span>
          <input type="date" value={expectedDelivery} onChange={(e) => setExpectedDelivery(e.target.value)} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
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
          <span className="mb-1 block font-medium text-ink">Responsible</span>
          <select value={responsibleId} onChange={(e) => setResponsibleId(e.target.value ? Number(e.target.value) : "")} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2">
            <option value="">—</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">GST %</span>
          <input type="number" value={gstPercent} onChange={(e) => setGstPercent(e.target.value)} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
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
        <p className="mb-2 text-sm font-medium text-ink">Order items</p>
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
              <input type="number" min={1} placeholder="Qty" value={item.qty} onChange={(e) => updateItem(index, { qty: e.target.value })} className="w-20 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
              <input type="number" placeholder="Unit price (₹)" value={item.unitPrice} onChange={(e) => updateItem(index, { unitPrice: e.target.value })} className="w-32 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
              <button type="button" onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))} className="rounded-md p-2 text-muted hover:bg-background hover:text-coral" aria-label="Remove item">
                ✕
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setItems((prev) => [...prev, { assetId: "", qty: "1", unitPrice: "" }])} className="mt-2 text-sm font-medium text-primary hover:underline">
          + Add item
        </button>
      </div>

      <div className="mt-4 flex justify-end">
        <div className="w-64 space-y-1 text-sm">
          <div className="flex justify-between text-muted">
            <span>Subtotal</span>
            <span className="num">{formatCentsINR(toCents(subtotal))}</span>
          </div>
          <div className="flex justify-between text-muted">
            <span>GST</span>
            <span className="num">{formatCentsINR(toCents(gstAmount))}</span>
          </div>
          <div className="flex justify-between font-semibold text-ink">
            <span>Grand total</span>
            <span className="num">{formatCentsINR(toCents(grandTotal))}</span>
          </div>
        </div>
      </div>

      {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}

      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-ink hover:bg-background">
          Cancel
        </button>
        <button type="button" onClick={handleSubmit} disabled={createOrder.isPending} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-60">
          {createOrder.isPending ? "Creating…" : "Create purchase order"}
        </button>
      </div>
    </Modal>
  );
}

function ReceiveModal({ order, onClose }: { order: PurchaseOrderDTO; onClose: () => void }) {
  const receive = useReceivePurchaseOrder();
  const [draft, setDraft] = useState(order.items.map((i) => ({ id: i.id!, receivedQty: i.receivedQty, qty: i.qty, assetName: i.assetName })));
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setError(null);
    try {
      await receive.mutateAsync({ id: order.id, items: draft.map((d) => ({ id: d.id, receivedQty: d.receivedQty })) });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update receipt");
    }
  }

  return (
    <Modal title={`Receive ${order.id}`} onClose={onClose}>
      <div className="space-y-3">
        {draft.map((item, index) => (
          <div key={item.id} className="rounded-lg border border-black/10 p-3">
            <p className="text-sm font-medium text-ink">
              {item.assetName} <span className="text-muted">· ordered {item.qty}</span>
            </p>
            <label className="mt-2 block text-xs text-muted">
              Received qty
              <input
                type="number"
                min={item.receivedQty}
                max={item.qty}
                value={item.receivedQty}
                onChange={(e) => setDraft((prev) => prev.map((d, i) => (i === index ? { ...d, receivedQty: Number(e.target.value) } : d)))}
                className="mt-1 w-full rounded-lg border border-black/10 bg-background px-3 py-2 text-sm text-ink"
              />
            </label>
          </div>
        ))}
      </div>
      {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-ink hover:bg-background">
          Cancel
        </button>
        <button type="button" onClick={handleSave} disabled={receive.isPending} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-60">
          {receive.isPending ? "Saving…" : "Save receipt"}
        </button>
      </div>
    </Modal>
  );
}

function PayModal({ order, onClose }: { order: PurchaseOrderDTO; onClose: () => void }) {
  const pay = useRecordPurchaseOrderPayment();
  const balance = order.grandTotalCents - order.paidAmountCents;
  const [amount, setAmount] = useState(String(balance / 100));
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMode, setPaymentMode] = useState("bank_transfer");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setError(null);
    const amountCents = toCents(Number(amount));
    if (!amountCents || amountCents <= 0) {
      setError("Enter a valid amount");
      return;
    }
    try {
      await pay.mutateAsync({
        id: order.id,
        payload: { amountCents, paymentDate: new Date(paymentDate).toISOString(), paymentMode, referenceNumber: referenceNumber || null },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record payment");
    }
  }

  return (
    <Modal title={`Pay ${order.id}`} onClose={onClose}>
      <p className="mb-3 text-sm text-muted">
        Balance due: <span className="num font-medium text-ink">{formatCentsINR(balance)}</span>
      </p>
      <div className="space-y-3">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Amount (₹)</span>
          <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Payment date</span>
          <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Payment mode</span>
          <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2">
            <option value="bank_transfer">Bank transfer</option>
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="cheque">Cheque</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Reference number</span>
          <input value={referenceNumber} onChange={(e) => setReferenceNumber(e.target.value)} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
      </div>
      {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-ink hover:bg-background">
          Cancel
        </button>
        <button type="button" onClick={handleSave} disabled={pay.isPending} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-60">
          {pay.isPending ? "Saving…" : "Record payment"}
        </button>
      </div>
    </Modal>
  );
}

export function PurchaseOrdersTab({ branchId }: { branchId: number | undefined }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [showCreate, setShowCreate] = useState(false);
  const [receiving, setReceiving] = useState<PurchaseOrderDTO | null>(null);
  const [paying, setPaying] = useState<PurchaseOrderDTO | null>(null);

  const { data: orders = [], isLoading } = usePurchaseOrders({ q: q || undefined, status });
  const pg = usePagination(orders);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mx-3 mt-3 rounded-xl border border-line bg-surface px-4 py-3">
        <input type="search" placeholder="Search by PO number..." value={q} onChange={(e) => setQ(e.target.value)} className="w-64 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
        <select className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" value={status ?? ""} onChange={(e) => setStatus(e.target.value || undefined)}>
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="ordered">Ordered</option>
          <option value="partially_received">Partially received</option>
          <option value="received">Received</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <button type="button" onClick={() => setShowCreate(true)} className="ml-auto rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90">
          + Purchase Order
        </button>
      </div>

      {isLoading ? (
        <p className="p-8 text-center text-sm text-muted">Loading purchase orders…</p>
      ) : orders.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted">No purchase orders match the current filters.</p>
      ) : (
        <TableCard pagination={pg}>
          <table className="w-full min-w-[1000px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-600">
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">PO number</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Order date</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Supplier</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Grand total</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Paid</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Payment status</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Status</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Expected delivery</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pg.pageItems.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="border-b border-line px-3 py-2.5 font-medium text-ink">{o.id}</td>
                  <td className="num border-b border-line px-3 py-2.5">{formatDDMMYYYY(o.orderDate)}</td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{o.supplierName}</td>
                  <td className="num border-b border-line px-3 py-2.5 font-medium">{formatCentsINR(o.grandTotalCents)}</td>
                  <td className="num border-b border-line px-3 py-2.5 text-muted">{formatCentsINR(o.paidAmountCents)}</td>
                  <td className="border-b border-line px-3 py-2.5">
                    <GenericStatusPill label={o.paymentStatus} color={PO_PAYMENT_STATUS_COLORS[o.paymentStatus as PoPaymentStatus]} />
                  </td>
                  <td className="border-b border-line px-3 py-2.5">
                    <GenericStatusPill label={o.status.replace(/_/g, " ")} color={PURCHASE_ORDER_STATUS_COLORS[o.status as PurchaseOrderStatus]} />
                  </td>
                  <td className="num border-b border-line px-3 py-2.5">{o.expectedDelivery ? formatDDMMYYYY(o.expectedDelivery) : "—"}</td>
                  <td className="border-b border-line px-3 py-2.5">
                    <div className="flex gap-3">
                      {o.status !== "received" && o.status !== "cancelled" ? (
                        <button type="button" onClick={() => setReceiving(o)} className="text-xs font-medium text-primary hover:underline">
                          Receive
                        </button>
                      ) : null}
                      {o.paymentStatus !== "paid" ? (
                        <button type="button" onClick={() => setPaying(o)} className="text-xs font-medium text-sage hover:underline">
                          Pay
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}

      {showCreate ? <CreatePurchaseOrderModal branchId={branchId} onClose={() => setShowCreate(false)} /> : null}
      {receiving ? <ReceiveModal order={receiving} onClose={() => setReceiving(null)} /> : null}
      {paying ? <PayModal order={paying} onClose={() => setPaying(null)} /> : null}
    </>
  );
}
