import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { formatDDMMYYYY, splitSerials, todayISO, type RentoutDTO, type RentoutLineItemDTO, formatDateTime } from "@aeoncare/shared";
import { Modal } from "../../../components/Modal.js";
import { FloatInput, FloatTextarea, btn } from "../../../components/form/Float.js";
import { useAuth } from "../../../state/authStore.js";
import { useAssignees, useDriverJob } from "../../../hooks/useDriver.js";
import { useDeliver, useMovements, useUndoMovement } from "../../../hooks/useRentoutFlow.js";
import { HandoverHistory } from "../../Driver/DriverPages.js";
import { SerialPicker } from "./SerialPicker.js";
import { MovementHistory, PhotoInput, Progress, QtyStepper } from "./flowParts.js";

const BLOCKED = ["Cancelled", "Pending Cancel", "Draft", "Completed"];

export function DeliverAssetsTab({ rentout }: { rentout: RentoutDTO }) {
  const { can } = useAuth();
  const isRentout = rentout.type === "rentout";
  const canAct = isRentout && can("deliveries.handle") && !BLOCKED.includes(rentout.status);
  const people = useAssignees(canAct);
  const job = useDriverJob(isRentout ? rentout.id : undefined);
  const { data: movements = [] } = useMovements(rentout.id);
  const deliver = useDeliver(rentout.id);
  const undo = useUndoMovement(rentout.id);

  const lines = rentout.lineItems.filter((li) => li.id != null) as (RentoutLineItemDTO & { id: number })[];
  const left = (li: RentoutLineItemDTO) => li.qty - (li.deliveredQty ?? 0);
  const total = lines.reduce((n, li) => n + li.qty, 0);
  const delivered = lines.reduce((n, li) => n + Math.min(li.qty, li.deliveredQty ?? 0), 0);

  // Serials already handed over per line, so the pre-filled pick only offers the rest.
  const deliveredSerials = useMemo(() => {
    const m = new Map<number, Set<string>>();
    for (const mv of movements) if (mv.kind === "deliver") mv.serials.forEach((s) => (m.get(mv.lineItemId) ?? m.set(mv.lineItemId, new Set()).get(mv.lineItemId)!).add(s));
    return m;
  }, [movements]);
  const suggested = (li: RentoutLineItemDTO & { id: number }) => splitSerials(li.serialNo).filter((s) => !deliveredSerials.get(li.id)?.has(s));

  const [qty, setQty] = useState<Record<number, number>>({});
  const [serials, setSerials] = useState<Record<number, string[]>>({});
  const [picking, setPicking] = useState<(RentoutLineItemDTO & { id: number }) | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [driverId, setDriverId] = useState<number | "">(rentout.driverId ?? "");
  const [at, setAt] = useState(todayISO());
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [movedNote, setMovedNote] = useState<string | null>(null);
  /** Handing over before the rent starts moves the start to the handover day. */
  const early = !!at && at < rentout.rentFrom.slice(0, 10);

  const qtyOf = (li: RentoutLineItemDTO & { id: number }) => qty[li.id] ?? left(li);
  const serialsOf = (li: RentoutLineItemDTO & { id: number }) => (serials[li.id] ?? suggested(li)).slice(0, qtyOf(li));
  const chosen = lines.filter((li) => left(li) > 0 && qtyOf(li) > 0);
  const units = chosen.reduce((n, li) => n + qtyOf(li), 0);
  const missingSerials = chosen.filter((li) => li.serialTracked && serialsOf(li).length !== qtyOf(li));

  function openConfirm() {
    setError(null);
    if (!units) return setError("Choose at least one unit to deliver.");
    if (missingSerials.length) return setError(`Pick serial numbers for: ${missingSerials.map((l) => l.assetName).join(", ")}`);
    setConfirm(true);
  }

  async function submit() {
    setError(null);
    const wasEarly = early;
    try {
      await deliver.mutateAsync({
        payload: {
          items: chosen.map((li) => ({ lineItemId: li.id, qty: qtyOf(li), ...(li.serialTracked ? { serials: serialsOf(li) } : {}) })),
          at,
          note: note || null,
          driverId: driverId === "" ? null : driverId,
        },
        photos,
      });
      setConfirm(false);
      setQty({});
      setSerials({});
      setNote("");
      setPhotos([]);
      setMovedNote(
        wasEarly
          ? `Handed over early, so the rent now starts ${formatDDMMYYYY(at)} (was ${formatDDMMYYYY(rentout.rentFrom)}). The price hasn't changed: update it on Rent items if you charge for the extra days.`
          : null,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not record the delivery.");
    }
  }

  if (!isRentout) return <p className="text-sm text-muted">Quotations aren't delivered. Convert it to a rentout first.</p>;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Progress done={delivered} total={total} label="delivered" />
        {rentout.status === "Draft" ? <span className="text-sm text-muted">Create the rentout first, then deliver.</span> : null}
        {canAct ? (
          <label className="flex items-center gap-2 text-sm text-muted">
            Delivery person
            <select
              value={driverId}
              onChange={(e) => setDriverId(e.target.value ? Number(e.target.value) : "")}
              className="rounded-lg border border-line bg-surface px-2 py-1.5 text-sm text-ink"
            >
              <option value="">Not set</option>
              {(people.data ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.role === "driver" ? "" : ` (${p.role})`}
                </option>
              ))}
            </select>
          </label>
        ) : rentout.driverName ? (
          <span className="text-sm text-muted">
            Delivery person: <b className="text-ink">{rentout.driverName}</b>
          </span>
        ) : null}
        {can("deliveries.handle") ? (
          <Link to={`/driver/${rentout.id}`} className="ml-auto text-sm font-medium text-primary hover:underline">
            Open driver screen →
          </Link>
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-slate-600">
              <th className="border-b border-line bg-tablehead px-3 py-3">Asset</th>
              <th className="border-b border-line bg-tablehead px-3 py-3 text-center">Delivered</th>
              <th className="border-b border-line bg-tablehead px-3 py-3">Serial numbers</th>
              {canAct ? <th className="border-b border-line bg-tablehead px-3 py-3">To deliver now</th> : null}
            </tr>
          </thead>
          <tbody>
            {lines.map((li) => {
              const rest = left(li);
              const picked = serialsOf(li);
              const need = li.serialTracked && rest > 0 && qtyOf(li) > 0 && picked.length !== qtyOf(li);
              return (
                <tr key={li.id} className={clsx(need && "bg-amber/10")}>
                  <td className="border-b border-line px-3 py-2.5">
                    <p className="font-medium text-ink">{li.assetName}</p>
                    <p className="text-xs text-muted">{li.unit ?? ""}</p>
                  </td>
                  <td className="num border-b border-line px-3 py-2.5 text-center">
                    <span className={clsx("font-semibold", rest === 0 ? "text-sage" : "text-ink")}>{li.deliveredQty ?? 0}</span>
                    <span className="text-muted"> / {li.qty}</span>
                  </td>
                  <td className="border-b border-line px-3 py-2.5">
                    {li.serialTracked ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[...(deliveredSerials.get(li.id) ?? [])].map((s) => (
                          <span key={s} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600" title="Delivered">
                            {s}
                          </span>
                        ))}
                        {rest > 0 && canAct ? (
                          <button
                            type="button"
                            onClick={() => setPicking(li)}
                            className={clsx("rounded-md border px-2 py-0.5 text-xs font-semibold", need ? "border-amber text-[#8A5A0B]" : "border-line text-primary")}
                          >
                            {picked.length ? picked.join(", ") : "Pick serials"} ({picked.length}/{qtyOf(li)})
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  {canAct ? (
                    <td className="border-b border-line px-3 py-2.5">
                      {rest > 0 ? <QtyStepper value={qtyOf(li)} max={rest} onChange={(v) => setQty((q) => ({ ...q, [li.id]: v }))} /> : <span className="text-xs font-medium text-sage">All delivered</span>}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {error && !confirm ? <p className="text-sm text-coral">{error}</p> : null}
      {movedNote ? (
        <div className="flex items-start gap-3 rounded-lg bg-amber/15 px-4 py-3 text-sm text-[#8A5A0B]">
          <span className="flex-1">{movedNote}</span>
          <button type="button" onClick={() => setMovedNote(null)} aria-label="Dismiss" className="hover:text-ink">
            ✕
          </button>
        </div>
      ) : null}

      {canAct && delivered < total ? (
        <div className="flex justify-end">
          <button type="button" onClick={openConfirm} disabled={!units} className={btn.primary}>
            Deliver {units} unit{units === 1 ? "" : "s"}
          </button>
        </div>
      ) : null}

      <MovementHistory
        rentoutId={rentout.id}
        title="Delivery history"
        movements={movements.filter((m) => m.kind === "deliver")}
        canUndo={can("deliveries.handle") && !["Cancelled", "Pending Cancel"].includes(rentout.status)}
        undoing={undo.isPending}
        onUndo={(id) => undo.mutateAsync(id)}
      />

      {job.data?.handovers.length ? (
        <section className="rounded-lg border border-line p-4">
          <h3 className="text-sm font-semibold text-ink">Signatures &amp; photos from the driver app</h3>
          <HandoverHistory handovers={job.data.handovers} />
        </section>
      ) : null}

      {picking ? (
        <SerialPicker
          rentoutId={rentout.id}
          lineItemId={picking.id}
          assetName={picking.assetName ?? ""}
          qty={qtyOf(picking)}
          current={serialsOf(picking).join(", ")}
          onPick={(list) => setSerials((s) => ({ ...s, [picking.id]: list }))}
          onClose={() => setPicking(null)}
        />
      ) : null}

      {confirm ? (
        <Modal title="Confirm delivery" onClose={() => setConfirm(false)}>
          <div className="flex flex-col gap-3">
            <ul className="divide-y divide-line rounded-lg border border-line text-sm">
              {chosen.map((li) => (
                <li key={li.id} className="flex items-start gap-3 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-ink">{li.assetName}</p>
                    {li.serialTracked ? <p className="text-xs text-muted">{serialsOf(li).join(", ")}</p> : null}
                  </div>
                  <span className="num rounded-md bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">× {qtyOf(li)}</span>
                </li>
              ))}
            </ul>
            <FloatInput label="Delivered on" type="date" value={at} max={todayISO()} onChange={(e) => setAt(e.target.value)} />
            {early ? (
              <p className="rounded-lg bg-amber/15 px-3 py-2 text-xs text-[#8A5A0B]">
                The rent starts {formatDDMMYYYY(rentout.rentFrom)}. Handing over now moves the rent start to {formatDDMMYYYY(at)}, so these items show as out from then. The price stays the same.
              </p>
            ) : null}
            <FloatTextarea label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <PhotoInput files={photos} onChange={setPhotos} />
            {error ? <p className="text-sm text-coral">{error}</p> : null}
            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <button type="button" onClick={() => setConfirm(false)} className={btn.ghost}>
                Cancel
              </button>
              <button type="button" disabled={deliver.isPending} onClick={submit} className={btn.green}>
                {deliver.isPending ? "Saving…" : `Deliver ${units} unit${units === 1 ? "" : "s"}`}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      <p className="text-xs text-muted">
        Delivering updates the status by itself: some units out → Partially delivered, all out → Delivered. Rent period {formatDateTime(rentout.rentFrom, rentout.rentFromTime)} –{" "}
        {formatDateTime(rentout.rentTo, rentout.rentToTime)}.
      </p>
    </div>
  );
}
