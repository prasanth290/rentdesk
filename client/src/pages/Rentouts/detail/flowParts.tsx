import { Link } from "react-router-dom";
import { useState } from "react";
import { RETURN_CONDITION_LABELS, type RentoutMovementDTO } from "@aeoncare/shared";
import { ConfirmDialog } from "../../../components/ConfirmDialog.js";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });

export function Progress({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="flex items-center gap-2 text-sm">
      <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-200">
        <div className={done >= total && total ? "h-full bg-sage" : "h-full bg-primary"} style={{ width: `${pct}%` }} />
      </div>
      <span className="num font-semibold text-ink">
        {done}/{total}
      </span>
      <span className="text-muted">{label}</span>
    </div>
  );
}

export function QtyStepper({ value, max, onChange }: { value: number; max: number; onChange: (v: number) => void }) {
  const set = (v: number) => onChange(Math.max(0, Math.min(max, Number.isFinite(v) ? v : 0)));
  return (
    <div className="inline-flex items-center rounded-lg border border-line bg-surface">
      <button type="button" aria-label="Less" onClick={() => set(value - 1)} disabled={value <= 0} className="px-2.5 py-1 text-muted hover:text-ink disabled:opacity-40">
        −
      </button>
      <input
        type="number"
        min={0}
        max={max}
        value={value}
        onChange={(e) => set(Math.floor(Number(e.target.value)))}
        className="num w-12 border-x border-line py-1 text-center text-sm"
        aria-label="Quantity"
      />
      <button type="button" aria-label="More" onClick={() => set(value + 1)} disabled={value >= max} className="px-2.5 py-1 text-muted hover:text-ink disabled:opacity-40">
        +
      </button>
      <span className="pr-2 text-xs text-muted">/{max}</span>
    </div>
  );
}

export function PhotoInput({ files, onChange }: { files: File[]; onChange: (f: File[]) => void }) {
  return (
    <div className="rounded-lg border border-line p-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-ink">Photos</span>
        <span className="text-xs text-muted">optional, up to 6</span>
        <label className="ml-auto cursor-pointer rounded-md border border-line px-2.5 py-1 text-xs font-semibold text-primary hover:bg-background">
          Add photos
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              onChange([...files, ...Array.from(e.target.files ?? [])].slice(0, 6));
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {files.length ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {files.map((f, i) => (
            <button key={i} type="button" title="Remove" onClick={() => onChange(files.filter((_, j) => j !== i))} className="relative">
              <img src={URL.createObjectURL(f)} alt="" className="h-14 w-14 rounded-md object-cover ring-1 ring-line" />
              <span className="absolute -right-1 -top-1 rounded-full bg-coral px-1 text-[10px] text-white">✕</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function MovementHistory({
  rentoutId,
  title,
  movements,
  canUndo,
  undoing,
  onUndo,
}: {
  rentoutId: string;
  title: string;
  movements: RentoutMovementDTO[];
  canUndo: boolean;
  undoing: boolean;
  onUndo: (id: number) => Promise<unknown>;
}) {
  const [asking, setAsking] = useState<RentoutMovementDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!movements.length) return null;
  return (
    <section className="rounded-lg border border-line">
      <h3 className="border-b border-line px-4 py-2.5 text-sm font-semibold text-ink">{title}</h3>
      <ul className="divide-y divide-line text-sm">
        {movements.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
            <span className="w-full shrink-0 text-xs text-muted sm:w-40">{when(m.at)}</span>
            <span className="min-w-[10rem] flex-1">
              <span className="font-medium text-ink">{m.assetName}</span> <span className="num text-muted">× {m.qty}</span>
              {m.serials.length ? <span className="ml-2 text-xs text-muted">{m.serials.join(", ")}</span> : null}
              {m.note ? <span className="block text-xs text-muted">{m.note}</span> : null}
            </span>
            {m.condition ? (
              <span
                className={
                  m.condition === "good"
                    ? "rounded-full bg-sage/15 px-2 py-0.5 text-xs font-medium text-sage"
                    : "rounded-full bg-coral/10 px-2 py-0.5 text-xs font-medium text-coral"
                }
              >
                {RETURN_CONDITION_LABELS[m.condition]}
              </span>
            ) : null}
            {m.receiptNo ? (
              <Link
                to={`/rentouts/${rentoutId}/return-receipt?no=${encodeURIComponent(m.receiptNo)}`}
                target="_blank"
                title="Print this return receipt"
                className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 hover:bg-primary-soft hover:text-primary"
              >
                🖨 {m.receiptNo}
              </Link>
            ) : null}
            {m.photoUrls.map((u) => (
              <a key={u} href={u} target="_blank" rel="noreferrer">
                <img src={u} alt="Photo" className="h-8 w-8 rounded object-cover ring-1 ring-line" />
              </a>
            ))}
            {m.byName ? <span className="text-xs text-muted">by {m.byName}</span> : null}
            {canUndo ? (
              <button type="button" onClick={() => setAsking(m)} className="rounded-md px-2 py-1 text-xs font-medium text-coral hover:bg-coral/10">
                Undo
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {error ? <p className="px-4 pb-3 text-sm text-coral">{error}</p> : null}
      {asking ? (
        <ConfirmDialog
          title="Undo this entry?"
          message={`${asking.assetName} × ${asking.qty} will be taken off the ${asking.kind === "deliver" ? "delivered" : "returned"} count, and the order status will update.`}
          confirmLabel={undoing ? "Undoing…" : "Undo"}
          onCancel={() => setAsking(null)}
          onConfirm={async () => {
            setError(null);
            try {
              await onUndo(asking.id);
            } catch (e) {
              setError(e instanceof Error ? e.message : "Could not undo");
            }
            setAsking(null);
          }}
        />
      ) : null}
    </section>
  );
}
