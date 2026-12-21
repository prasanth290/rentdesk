import { Link } from "react-router-dom";
import { useState } from "react";
import clsx from "clsx";
import { RETURN_CONDITIONS, RETURN_CONDITION_LABELS, todayISO, type RentoutDTO, type RentoutLineItemDTO, type ReturnCondition } from "@aeoncare/shared";
import { Modal } from "../../../components/Modal.js";
import { FloatInput, FloatTextarea, btn } from "../../../components/form/Float.js";
import { useAuth } from "../../../state/authStore.js";
import { useMovements, useReceive, useUndoMovement } from "../../../hooks/useRentoutFlow.js";
import { MovementHistory, PhotoInput, Progress, QtyStepper } from "./flowParts.js";

type Line = RentoutLineItemDTO & { id: number };
type Row = { qty: number; condition: ReturnCondition; note: string };

export function ReceiveAssetsTab({ rentout }: { rentout: RentoutDTO }) {
  const { can } = useAuth();
  const canAct = can("deliveries.handle") && !["Cancelled", "Pending Cancel", "Draft"].includes(rentout.status);
  const { data: movements = [] } = useMovements(rentout.id);
  const receive = useReceive(rentout.id);
  const undo = useUndoMovement(rentout.id);

  const lines = rentout.lineItems.filter((li) => li.id != null) as Line[];
  const withCustomer = (li: Line) => (li.deliveredQty ?? 0) - (li.returnedQty ?? 0);
  const total = lines.reduce((n, li) => n + li.qty, 0);
  const returned = lines.reduce((n, li) => n + Math.min(li.qty, li.returnedQty ?? 0), 0);
  const out = lines.filter((li) => withCustomer(li) > 0);

  const [rows, setRows] = useState<Record<number, Row>>({});
  const [confirm, setConfirm] = useState(false);
  const [at, setAt] = useState(todayISO());
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);

  const rowOf = (li: Line): Row => rows[li.id] ?? { qty: 0, condition: "good", note: "" };
  const patch = (li: Line, p: Partial<Row>) => setRows((r) => ({ ...r, [li.id]: { ...rowOf(li), ...p } }));
  const chosen = out.filter((li) => rowOf(li).qty > 0);
  const units = chosen.reduce((n, li) => n + rowOf(li).qty, 0);

  function receiveAll() {
    const next: Record<number, Row> = {};
    for (const li of out) next[li.id] = { ...rowOf(li), qty: withCustomer(li) };
    setRows(next);
    setError(null);
    setConfirm(true);
  }

  const [lastReceipt, setLastReceipt] = useState<string | null>(null);

  async function submit() {
    setError(null);
    try {
      const all = await receive.mutateAsync({
        payload: { items: chosen.map((li) => ({ lineItemId: li.id, qty: rowOf(li).qty, condition: rowOf(li).condition, note: rowOf(li).note || null })), at, note: note || null },
        photos,
      });
      const latest = all.filter((m) => m.kind === "return").sort((a, b) => b.id - a.id)[0];
      setLastReceipt(latest?.receiptNo ?? null);
      setConfirm(false);
      setRows({});
      setNote("");
      setPhotos([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not record the return.");
    }
  }

  const damaged = chosen.filter((li) => rowOf(li).condition !== "good");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <Progress done={returned} total={total} label="returned" />
        {!out.length ? <span className="text-sm text-muted">{returned >= total && total ? "Everything is back." : "Nothing is with the customer yet — deliver first."}</span> : null}
      </div>

      {out.length ? (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-600">
                <th className="border-b border-line bg-tablehead px-3 py-3">Asset</th>
                <th className="border-b border-line bg-tablehead px-3 py-3 text-center">With customer</th>
                {canAct ? (
                  <>
                    <th className="border-b border-line bg-tablehead px-3 py-3">Receive now</th>
                    <th className="border-b border-line bg-tablehead px-3 py-3">Condition</th>
                    <th className="border-b border-line bg-tablehead px-3 py-3">Comment</th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {out.map((li) => {
                const r = rowOf(li);
                return (
                  <tr key={li.id}>
                    <td className="border-b border-line px-3 py-2.5">
                      <p className="font-medium text-ink">{li.assetName}</p>
                      {li.serialNo ? <p className="text-xs text-muted">{li.serialNo}</p> : null}
                    </td>
                    <td className="num border-b border-line px-3 py-2.5 text-center font-semibold text-ink">{withCustomer(li)}</td>
                    {canAct ? (
                      <>
                        <td className="border-b border-line px-3 py-2.5">
                          <QtyStepper value={r.qty} max={withCustomer(li)} onChange={(v) => patch(li, { qty: v })} />
                        </td>
                        <td className="border-b border-line px-3 py-2.5">
                          <select
                            value={r.condition}
                            onChange={(e) => patch(li, { condition: e.target.value as ReturnCondition })}
                            className={clsx("rounded-lg border border-line bg-surface px-2 py-1.5 text-sm", r.condition === "good" ? "text-sage" : "text-coral")}
                          >
                            {RETURN_CONDITIONS.map((c) => (
                              <option key={c} value={c}>
                                {RETURN_CONDITION_LABELS[c]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="border-b border-line px-3 py-2.5">
                          <input
                            value={r.note}
                            maxLength={500}
                            onChange={(e) => patch(li, { note: e.target.value })}
                            placeholder="Optional"
                            className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-sm"
                          />
                        </td>
                      </>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {error && !confirm ? <p className="text-sm text-coral">{error}</p> : null}

      {canAct && out.length ? (
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={receiveAll} className={btn.outline}>
            Receive everything ({out.reduce((n, li) => n + withCustomer(li), 0)})
          </button>
          <button
            type="button"
            disabled={!units}
            onClick={() => {
              setError(null);
              setConfirm(true);
            }}
            className={btn.primary}
          >
            Receive {units} unit{units === 1 ? "" : "s"}
          </button>
        </div>
      ) : null}

      {lastReceipt ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-sage/40 bg-sage/10 px-4 py-3 text-sm">
          <span className="font-medium text-ink">Return recorded · receipt {lastReceipt}</span>
          <Link
            to={`/rentouts/${rentout.id}/return-receipt?no=${encodeURIComponent(lastReceipt)}`}
            target="_blank"
            className="ml-auto rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-primary-dark"
          >
            Print receipt
          </Link>
          <button type="button" onClick={() => setLastReceipt(null)} aria-label="Dismiss" className="text-muted hover:text-ink">
            ✕
          </button>
        </div>
      ) : null}
      {movements.some((m) => m.kind === "return") ? (
        <div className="flex justify-end">
          <Link
            to={`/rentouts/${rentout.id}/return-receipt`}
            target="_blank"
            className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-background"
          >
            Print all returns
          </Link>
        </div>
      ) : null}
      <MovementHistory
        rentoutId={rentout.id}
        title="Return history"
        movements={movements.filter((m) => m.kind === "return")}
        canUndo={can("deliveries.handle") && !["Cancelled", "Pending Cancel"].includes(rentout.status)}
        undoing={undo.isPending}
        onUndo={(id) => undo.mutateAsync(id)}
      />

      {confirm ? (
        <Modal title="Confirm return" onClose={() => setConfirm(false)}>
          <div className="flex flex-col gap-3">
            <ul className="divide-y divide-line rounded-lg border border-line text-sm">
              {chosen.map((li) => (
                <li key={li.id} className="flex items-center gap-3 px-3 py-2">
                  <span className="min-w-0 flex-1 font-medium text-ink">{li.assetName}</span>
                  <span className={clsx("text-xs font-medium", rowOf(li).condition === "good" ? "text-sage" : "text-coral")}>{RETURN_CONDITION_LABELS[rowOf(li).condition]}</span>
                  <span className="num rounded-md bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">× {rowOf(li).qty}</span>
                </li>
              ))}
            </ul>
            {damaged.length ? (
              <p className="rounded-lg bg-amber/10 px-3 py-2 text-xs text-[#8A5A0B]">
                Damaged units are moved to maintenance at their branch, so they aren't offered for rent until you clear them in the asset's stock settings. Missing units
                are only recorded.
              </p>
            ) : null}
            <FloatInput label="Returned on" type="date" value={at} max={todayISO()} onChange={(e) => setAt(e.target.value)} />
            <FloatTextarea label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <PhotoInput files={photos} onChange={setPhotos} />
            {error ? <p className="text-sm text-coral">{error}</p> : null}
            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <button type="button" onClick={() => setConfirm(false)} className={btn.ghost}>
                Cancel
              </button>
              <button type="button" disabled={receive.isPending || !units} onClick={submit} className={btn.green}>
                {receive.isPending ? "Saving…" : `Receive ${units} unit${units === 1 ? "" : "s"}`}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
