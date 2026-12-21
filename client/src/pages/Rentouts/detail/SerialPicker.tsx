import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { formatDDMMYYYY, splitSerials, type SerialOptionDTO } from "@aeoncare/shared";
import { Modal } from "../../../components/Modal.js";
import { btn } from "../../../components/form/Float.js";
import { useSaveSerials, useSerialOptions } from "../../../hooks/useRentoutFlow.js";

const STATE_TEXT: Record<SerialOptionDTO["state"], string> = {
  available: "Available",
  selected: "On this order",
  reserved: "Booked",
  out: "With customer",
  overdue: "Overdue",
};

function stateLabel(o: SerialOptionDTO) {
  if (o.state === "available" || o.state === "selected") return STATE_TEXT[o.state];
  return `${STATE_TEXT[o.state]} · ${o.rentoutId}${o.backOn ? ` · back ${formatDDMMYYYY(o.backOn)}` : ""}`;
}

/**
 * Pick the serial numbers for one line. Serials on record come from stock adjustments; a serial
 * that isn't on record can still be typed in. Serials held by another order can't be picked.
 * With `onPick` the choice is returned instead of saved (used while delivering).
 */
export function SerialPicker({
  rentoutId,
  lineItemId,
  assetName,
  qty,
  current,
  onClose,
  onPick,
}: {
  rentoutId: string;
  lineItemId: number;
  assetName: string;
  qty: number;
  current: string | null;
  onClose: () => void;
  onPick?: (serials: string[]) => void;
}) {
  const { data: options = [], isLoading } = useSerialOptions(rentoutId, lineItemId);
  const save = useSaveSerials(rentoutId);
  const [picked, setPicked] = useState<string[]>(() => splitSerials(current));
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setError(null), [picked]);

  const shown = useMemo(() => options.filter((o) => o.serial.toLowerCase().includes(query.trim().toLowerCase())), [options, query]);
  const free = options.filter((o) => o.state === "available" || o.state === "selected").length;
  const blocked = options.length - free;

  function toggle(serial: string) {
    setPicked((p) => (p.includes(serial) ? p.filter((s) => s !== serial) : p.length >= qty ? p : [...p, serial]));
  }

  /** Enter in the search box: pick the exact match, or add a serial that isn't on record. */
  function addTyped() {
    const s = query.trim();
    if (!s) return;
    if (s.includes(",")) return setError("Serial numbers can't contain commas");
    const known = options.find((o) => o.serial.toLowerCase() === s.toLowerCase());
    if (known && known.state !== "available" && known.state !== "selected") return setError(`${known.serial} is ${stateLabel(known).toLowerCase()}`);
    const name = known?.serial ?? s;
    if (!picked.includes(name)) {
      if (picked.length >= qty) return setError(`Only ${qty} serial number(s) needed`);
      setPicked((p) => [...p, name]);
    }
    setQuery("");
  }

  async function done() {
    if (onPick) {
      onPick(picked);
      return onClose();
    }
    try {
      await save.mutateAsync({ lineItemId, serials: picked });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
    }
  }

  return (
    <Modal title="Serial numbers" onClose={onClose} wide>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-md bg-primary-soft px-2 py-1 font-medium text-primary">{assetName}</span>
          <span className={clsx("ml-auto rounded-md px-2 py-1 text-xs font-semibold", picked.length === qty ? "bg-sage/15 text-sage" : "bg-amber/15 text-[#8A5A0B]")}>
            {picked.length} of {qty} picked
          </span>
        </div>

        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addTyped();
            }
          }}
          placeholder="Search or scan a serial number, then press Enter"
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-primary"
        />
        <div className="flex gap-2 text-xs">
          <span className="rounded-full bg-sage/15 px-2 py-0.5 font-medium text-sage">Free ({free})</span>
          <span className="rounded-full bg-amber/15 px-2 py-0.5 font-medium text-[#8A5A0B]">On other orders ({blocked})</span>
        </div>

        <div className="max-h-72 overflow-y-auto rounded-lg border border-line">
          {isLoading ? (
            <p className="p-4 text-sm text-muted">Loading…</p>
          ) : !shown.length ? (
            <p className="p-4 text-sm text-muted">
              {options.length ? "No match." : "No serial numbers are on record for this asset at this branch. Type one above and press Enter to add it."}
            </p>
          ) : (
            shown.map((o) => {
              const usable = o.state === "available" || o.state === "selected";
              const on = picked.includes(o.serial);
              return (
                <label
                  key={o.serial}
                  className={clsx("flex items-center gap-3 border-b border-line px-3 py-2 text-sm last:border-0", usable ? "cursor-pointer hover:bg-background" : "opacity-60")}
                >
                  <input type="checkbox" disabled={!usable || (!on && picked.length >= qty)} checked={on} onChange={() => toggle(o.serial)} className="h-4 w-4 accent-primary" />
                  <span className="font-medium text-ink">{o.serial}</span>
                  <span
                    className={clsx(
                      "ml-auto rounded-full px-2 py-0.5 text-xs font-medium",
                      usable ? "bg-sage/15 text-sage" : o.state === "overdue" ? "bg-coral/10 text-coral" : "bg-violet-100 text-violet-700",
                    )}
                  >
                    {stateLabel(o)}
                  </span>
                </label>
              );
            })
          )}
        </div>

        {picked.length ? (
          <div className="flex flex-wrap gap-2">
            {picked.map((s) => (
              <button key={s} type="button" onClick={() => toggle(s)} className="rounded-full bg-sage/15 px-2.5 py-1 text-xs font-semibold text-sage hover:bg-coral/10 hover:text-coral" title="Remove">
                {s} ✕
              </button>
            ))}
          </div>
        ) : null}

        {error ? <p className="text-sm text-coral">{error}</p> : null}
        <div className="flex justify-end gap-2 border-t border-line pt-3">
          <button type="button" onClick={onClose} className={btn.ghost}>
            Cancel
          </button>
          <button type="button" disabled={save.isPending} onClick={done} className={btn.primary}>
            {save.isPending ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
