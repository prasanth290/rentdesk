import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import type { RentoutLineItemDTO } from "@aeoncare/shared";
import { diffInDays, formatCentsINR, splitSerials } from "@aeoncare/shared";
import { useBranches, useCategories } from "../../hooks/useAssets.js";
import { useAddLineItem, useAvailableAssets, useDeleteLineItem, useUpdateLineItem, type AvailableAssetRow } from "../../hooks/useRentouts.js";
import { useAuth } from "../../state/authStore.js";
import { SerialPicker } from "../Rentouts/detail/SerialPicker.js";

type Line = RentoutLineItemDTO & { id: number };

function durationDays(rentFrom: string, rentTo: string): number {
  return Math.max(1, diffInDays(new Date(rentTo), new Date(rentFrom)));
}

const LOW_STOCK = 2;
const RECENT_MAX = 6;

/** Assets picked lately on this device, per business, newest first. */
function useRecent(orgId: number | undefined) {
  const key = `rentdesk.recentAssets.${orgId ?? 0}`;
  const [ids, setIds] = useState<number[]>(() => {
    try {
      return (JSON.parse(localStorage.getItem(key) ?? "[]") as number[]).slice(0, RECENT_MAX);
    } catch {
      return [];
    }
  });
  function push(id: number) {
    const next = [id, ...ids.filter((x) => x !== id)].slice(0, RECENT_MAX);
    setIds(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* storage full or blocked: the list just isn't remembered */
    }
  }
  return { ids, push };
}

const toRupees = (c: number) => String(c / 100);
const toCents = (s: string) => Math.max(0, Math.round((Number(s) || 0) * 100));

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
  const { me } = useAuth();
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState<Line | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const { data: categories = [] } = useCategories();
  const { data: branches = [] } = useBranches();
  const branchName = (id: number) => branches.find((b) => b.id === id)?.name ?? "another branch";
  const { data: available = [], isLoading } = useAvailableAssets({ branchId, rentFrom, rentTo, categoryId });
  const addLineItem = useAddLineItem(rentoutId);
  const updateLineItem = useUpdateLineItem(rentoutId);
  const deleteLineItem = useDeleteLineItem(rentoutId);
  const recent = useRecent(me?.organization.id);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const days = durationDays(rentFrom, rentTo);
  const lines = lineItems.filter((li) => li.id != null) as Line[];
  const q = search.trim().toLowerCase();
  const filtered = useMemo(
    () => available.filter((row) => !q || row.asset.name.toLowerCase().includes(q) || (row.asset.barcode ?? "").toLowerCase().includes(q)).slice(0, 40),
    [available, q],
  );
  const recentRows = recent.ids.map((id) => available.find((r) => r.asset.id === id)).filter((r): r is AvailableAssetRow => !!r);

  function linePayload(li: Line, p: Partial<{ qty: number; assetPriceCents: number; depositCents: number; comment: string | null }>) {
    const qty = p.qty ?? li.qty;
    const price = p.assetPriceCents ?? li.assetPriceCents;
    const deposit = p.depositCents ?? li.depositCents;
    return {
      assetId: li.assetId,
      unit: li.unit,
      transportDate: li.transportDate,
      rentFrom: li.rentFrom.slice(0, 10),
      rentTo: li.rentTo.slice(0, 10),
      qty,
      branchId: li.branchId,
      assetPriceCents: price,
      totalPriceCents: price * qty * days,
      depositCents: deposit,
      totalDepositCents: deposit * qty,
      comment: p.comment !== undefined ? p.comment : li.comment,
    };
  }

  async function saveLine(li: Line, p: Parameters<typeof linePayload>[1]) {
    setError(null);
    try {
      await updateLineItem.mutateAsync({ lineId: li.id, payload: linePayload(li, p) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the item.");
    }
  }

  async function addAsset(row: AvailableAssetRow, fromBranchId: number = branchId) {
    setError(null);
    recent.push(row.asset.id);
    const existing = lines.find((l) => l.assetId === row.asset.id && l.branchId === fromBranchId);
    if (existing) {
      setSearch("");
      return saveLine(existing, { qty: existing.qty + 1 });
    }
    const method = row.asset.calculationMethods.find((m) => m.method === "Day") ?? row.asset.calculationMethods[0];
    if (!method) {
      setError(`${row.asset.name} has no rental price yet. Add one on the asset first.`);
      return;
    }
    const assetPriceCents = method.priceWithGstCents;
    const depositCents = row.asset.depositCents ?? 0;
    try {
      await addLineItem.mutateAsync({
        assetId: row.asset.id,
        unit: method.method,
        rentFrom,
        rentTo,
        qty: 1,
        branchId: fromBranchId,
        assetPriceCents,
        totalPriceCents: assetPriceCents * days,
        depositCents,
        totalDepositCents: depositCents,
      });
      setSearch("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add asset.");
    }
  }

  /** A scanner types the barcode and presses Enter: add that asset straight away. */
  function onEnter() {
    const exact = available.find((r) => r.asset.barcode && r.asset.barcode.toLowerCase() === q);
    const pick = exact ?? (filtered.length === 1 ? filtered[0] : undefined);
    if (pick && pick.availableQty > 0) void addAsset(pick);
    else if (pick?.elsewhere?.length) void addAsset(pick, pick.elsewhere[0].branchId);
    else if (exact) setError(`${exact.asset.name} has no units free for these dates.`);
  }

  const totalQty = lines.reduce((s, li) => s + li.qty, 0);
  const totalPrice = lines.reduce((s, li) => s + li.totalPriceCents, 0);
  const totalDeposit = lines.reduce((s, li) => s + li.totalDepositCents, 0);
  const missingSerials = lines.filter((li) => li.serialTracked && splitSerials(li.serialNo).length < li.qty);

  /** Units free here, or failing that the first other branch with free units. */
  const canAdd = (r: AvailableAssetRow) => r.asset.noInventoryTracking || r.availableQty > 0 || !!r.elsewhere?.length;
  const addBest = (r: AvailableAssetRow) => (r.availableQty > 0 || r.asset.noInventoryTracking ? addAsset(r) : r.elsewhere?.length ? addAsset(r, r.elsewhere[0].branchId) : undefined);

  function Result({ row }: { row: AvailableAssetRow }) {
    const dayPrice = row.asset.calculationMethods.find((m) => m.method === "Day")?.priceWithGstCents;
    const tracked = !row.asset.noInventoryTracking;
    const out = tracked && row.availableQty <= 0;
    const low = !out && tracked && row.availableQty <= LOW_STOCK;
    const elsewhere = out ? (row.elsewhere ?? []) : [];
    const blocked = out && !elsewhere.length;
    return (
      <div className={clsx("flex w-full items-center gap-3 px-3 py-2 text-sm", blocked ? "opacity-50" : "hover:bg-background")}>
        <button
          type="button"
          disabled={blocked || addLineItem.isPending}
          onClick={() => void addBest(row)}
          className={clsx("flex min-w-0 flex-1 items-center gap-3 text-left", blocked && "cursor-not-allowed")}
        >
          {row.asset.images[0]?.url ? (
            <img src={row.asset.images[0].url} alt="" className="h-10 w-10 shrink-0 rounded-md object-cover ring-1 ring-line" />
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-semibold text-slate-500">{row.asset.name.slice(0, 2).toUpperCase()}</span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-ink">{row.asset.name}</span>
            <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
              {dayPrice != null ? <span className="num rounded bg-primary-soft px-1.5 text-primary">{formatCentsINR(dayPrice)}/day</span> : <span>No day price</span>}
              {row.asset.barcode ? <span>{row.asset.barcode}</span> : null}
            </span>
          </span>
        </button>
        {!tracked ? (
          <span className="text-xs text-muted">Not tracked</span>
        ) : elsewhere.length ? (
          <span className="flex shrink-0 flex-col items-end gap-1">
            <span className="text-xs text-muted">None at this branch</span>
            {elsewhere.map((e) => (
              <button
                key={e.branchId}
                type="button"
                disabled={addLineItem.isPending}
                onClick={() => void addAsset(row, e.branchId)}
                className="num rounded-full bg-sage/15 px-2 py-0.5 text-xs font-medium text-sage hover:bg-sage/25"
              >
                Add from {e.branchName} · {e.availableQty} free
              </button>
            ))}
          </span>
        ) : out ? (
          <span className="text-xs font-medium text-coral">{row.inStock === false ? "No stock: add units on the asset" : "None free for these dates"}</span>
        ) : (
          <span className={clsx("num rounded-full px-2 py-0.5 text-xs font-medium", low ? "bg-amber/15 text-[#8A5A0B]" : "bg-sage/15 text-sage")}>
            {low ? "Low · " : ""}
            {row.availableQty} free
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div ref={boxRef} className="relative flex flex-wrap items-center gap-2">
        <input
          type="search"
          placeholder="Search assets or scan a barcode…"
          value={search}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setSearch(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onEnter();
            } else if (e.key === "Escape") setOpen(false);
          }}
          className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="Search assets"
        />
        <select
          value={categoryId ?? ""}
          onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : undefined)}
          className="rounded-lg border border-line bg-surface px-2 py-2 text-sm text-ink"
          aria-label="Category"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        {open ? (
          <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-96 overflow-y-auto rounded-xl border border-line bg-surface shadow-lg">
            {!q && recentRows.length ? (
              <div className="border-b border-line px-3 py-2">
                <p className="mb-1.5 text-xs font-semibold text-muted">Recently used</p>
                <div className="flex flex-wrap gap-1.5">
                  {recentRows.map((r) => (
                    <button
                      key={r.asset.id}
                      type="button"
                      disabled={!canAdd(r)}
                      onClick={() => void addBest(r)}
                      className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-primary-soft hover:text-primary disabled:opacity-50"
                    >
                      {r.asset.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {isLoading ? (
              <p className="p-3 text-sm text-muted">Checking availability…</p>
            ) : !filtered.length ? (
              <p className="p-3 text-sm text-muted">{q ? "No asset matches." : "No assets yet. Add them under Assets."}</p>
            ) : (
              filtered.map((row) => <Result key={row.asset.id} row={row} />)
            )}
          </div>
        ) : null}
      </div>

      {error && <p className="rounded-lg bg-coral/10 px-3 py-2 text-sm text-coral">{error}</p>}

      {lines.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line p-6 text-center text-sm text-muted">No items yet. Search above to add an asset to this order.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-600">
                <th className="border-b border-line bg-tablehead px-3 py-3">Asset</th>
                <th className="border-b border-line bg-tablehead px-3 py-3">Qty</th>
                <th className="border-b border-line bg-tablehead px-3 py-3">Price / day</th>
                <th className="border-b border-line bg-tablehead px-3 py-3">Deposit / unit</th>
                <th className="border-b border-line bg-tablehead px-3 py-3 text-right">Deposit</th>
                <th className="border-b border-line bg-tablehead px-3 py-3 text-right">Rent ({days}d)</th>
                <th className="border-b border-line bg-tablehead px-3 py-3">Comment</th>
                <th className="border-b border-line bg-tablehead px-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {lines.map((li) => {
                const delivered = li.deliveredQty ?? 0;
                const serials = splitSerials(li.serialNo);
                return (
                  <tr key={`${li.id}-${li.qty}-${li.assetPriceCents}-${li.depositCents}-${li.comment ?? ""}`}>
                    <td className="border-b border-line px-3 py-2">
                      <div className="flex items-center gap-2">
                        {li.assetImageUrl ? <img src={li.assetImageUrl} alt="" className="h-8 w-8 rounded object-cover ring-1 ring-line" /> : null}
                        <div className="min-w-0">
                          <p className="font-medium text-ink">{li.assetName}</p>
                          {li.branchId !== branchId ? <p className="text-xs text-muted">From {branchName(li.branchId)}</p> : null}
                          {li.serialTracked ? (
                            <button
                              type="button"
                              onClick={() => setPicking(li)}
                              className={clsx("text-xs font-medium hover:underline", serials.length < li.qty ? "text-[#8A5A0B]" : "text-primary")}
                            >
                              Serials {serials.length}/{li.qty}
                              {serials.length ? `: ${serials.join(", ")}` : ""}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="border-b border-line px-3 py-2">
                      <input
                        type="number"
                        min={Math.max(1, delivered)}
                        defaultValue={li.qty}
                        aria-label={`Quantity of ${li.assetName}`}
                        onBlur={(e) => {
                          const v = Math.max(1, Math.floor(Number(e.target.value) || 1));
                          if (v !== li.qty) void saveLine(li, { qty: v });
                        }}
                        className="num w-16 rounded-lg border border-line px-2 py-1.5"
                      />
                    </td>
                    <td className="border-b border-line px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        defaultValue={toRupees(li.assetPriceCents)}
                        aria-label={`Price per day of ${li.assetName}`}
                        onBlur={(e) => {
                          const v = toCents(e.target.value);
                          if (v !== li.assetPriceCents) void saveLine(li, { assetPriceCents: v });
                        }}
                        className="num w-24 rounded-lg border border-line px-2 py-1.5"
                      />
                    </td>
                    <td className="border-b border-line px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        defaultValue={toRupees(li.depositCents)}
                        aria-label={`Deposit per unit of ${li.assetName}`}
                        onBlur={(e) => {
                          const v = toCents(e.target.value);
                          if (v !== li.depositCents) void saveLine(li, { depositCents: v });
                        }}
                        className="num w-24 rounded-lg border border-line px-2 py-1.5"
                      />
                    </td>
                    <td className="num border-b border-line px-3 py-2 text-right">{formatCentsINR(li.totalDepositCents)}</td>
                    <td className="num border-b border-line px-3 py-2 text-right font-semibold text-ink">{formatCentsINR(li.totalPriceCents)}</td>
                    <td className="border-b border-line px-3 py-2">
                      <input
                        defaultValue={li.comment ?? ""}
                        maxLength={500}
                        placeholder="Optional"
                        aria-label={`Comment for ${li.assetName}`}
                        onBlur={(e) => {
                          const v = e.target.value.trim() || null;
                          if (v !== li.comment) void saveLine(li, { comment: v });
                        }}
                        className="w-36 rounded-lg border border-line px-2 py-1.5"
                      />
                    </td>
                    <td className="border-b border-line px-3 py-2 text-right">
                      {delivered ? (
                        <span className="text-xs text-muted" title="Units already delivered can't be removed">
                          {delivered} out
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => deleteLineItem.mutate(li.id, { onError: (e) => setError(e instanceof Error ? e.message : "Could not remove") })}
                          className="rounded-md px-2 py-1 text-xs font-medium text-coral hover:bg-coral/10"
                        >
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="text-sm font-semibold text-ink">
                <td className="border-t border-line px-3 py-2 text-right text-xs uppercase tracking-wide text-muted">Total</td>
                <td className="num border-t border-line px-3 py-2">{totalQty}</td>
                <td className="border-t border-line" colSpan={2} />
                <td className="num border-t border-line px-3 py-2 text-right">{formatCentsINR(totalDeposit)}</td>
                <td className="num border-t border-line px-3 py-2 text-right text-primary">{formatCentsINR(totalPrice)}</td>
                <td className="border-t border-line" colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {missingSerials.length ? (
        <p className="text-xs text-[#8A5A0B]">
          Serial numbers aren't picked yet for {missingSerials.map((l) => l.assetName).join(", ")}. You can pick them now or when delivering.
        </p>
      ) : null}

      {picking ? (
        <SerialPicker
          rentoutId={rentoutId}
          lineItemId={picking.id}
          assetName={picking.assetName ?? ""}
          qty={picking.qty}
          current={picking.serialNo}
          onClose={() => setPicking(null)}
        />
      ) : null}
    </div>
  );
}
