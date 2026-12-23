import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { CALC_METHODS, type CalcMethodType } from "@aeoncare/shared";
import { FloatInput, FloatSelect, FloatTextarea, FormFooter, btn } from "../../../components/form/Float.js";
import { useUnsavedGuard } from "../../../components/form/UnsavedGuard.js";
import { api } from "../../../lib/api.js";
import { computePriceWithGst } from "../../../lib/pricing.js";
import { useAsset, useBranches, useBrands, useCategories, useCreateAsset, useCreateLookup, useUpdateAsset } from "../../../hooks/useAssets.js";
import { EMPTY_DRAFT, draftFromAsset, toPayload, type AssetDraft } from "./assetDraft.js";
import { useListNames, useLookup } from "../../../hooks/useSettings.js";

/** Keep the current value selectable even if it was removed from the list. */
const withCurrent = (list: string[], current: string) => (!current || list.includes(current) ? list : [current, ...list]);

const GST_RATES = [0, 5, 12, 18, 28];
const round2 = (n: number) => Math.round(n * 100) / 100;

function Card({ icon, title, badge, children, className }: { icon: ReactNode; title: string; badge?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx("min-w-0 rounded-xl border border-line bg-surface", className)}>
      <header className="flex flex-wrap items-center gap-2.5 border-b border-line px-4 py-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary-soft text-primary">{icon}</span>
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {badge ? <span className="ml-auto">{badge}</span> : null}
      </header>
      <div className="overflow-x-auto p-4">{children}</div>
    </section>
  );
}

function AddCircle({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2FB344] text-lg leading-none text-white hover:bg-[#28A03C]">
      +
    </button>
  );
}

/** Select with an inline "+" that creates a new option by name (brand, category). */
function LookupSelect({ label, kind, value, onChange }: { label: string; kind: "brands" | "categories"; value: number | ""; onChange: (id: number | "") => void }) {
  const { data: brands = [] } = useBrands();
  const { data: categories = [] } = useCategories();
  const options = kind === "brands" ? brands : categories;
  const create = useCreateLookup(kind);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");

  async function add() {
    if (!name.trim()) return setAdding(false);
    const created = await create.mutateAsync(name.trim());
    onChange(created.id);
    setName("");
    setAdding(false);
  }

  if (adding) {
    return (
      <div className="flex gap-1.5">
        <FloatInput
          label={`New ${label.toLowerCase()}`}
          className="flex-1"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.preventDefault(), add());
            if (e.key === "Escape") setAdding(false);
          }}
        />
        <button type="button" onClick={add} disabled={create.isPending} className="rounded-lg bg-primary px-3 text-sm font-semibold text-white disabled:opacity-50">
          Add
        </button>
      </div>
    );
  }
  return (
    <div className="relative">
      <FloatSelect label={label} value={value} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : "")} className="[&_select]:pr-14">
        <option value="" />
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </FloatSelect>
      <button
        type="button"
        onClick={() => setAdding(true)}
        title={`Add ${label.toLowerCase()}`}
        aria-label={`Add ${label.toLowerCase()}`}
        className="absolute right-7 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border border-slate-400 text-xs leading-none text-slate-600 hover:border-primary hover:text-primary"
      >
        +
      </button>
    </div>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex h-10 cursor-pointer items-center gap-2 text-sm text-ink">
      <input type="checkbox" className="h-4 w-4 accent-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function AssetForm({ initial, onSaved }: { initial: AssetDraft; onSaved: (createAnother: boolean) => void }) {
  const [draft, setDraft] = useState<AssetDraft>(initial);
  const units = useListNames("units");
  const models = useListNames("models");
  const attributeDefs = useLookup("attributes").data ?? [];
  const patch = (p: Partial<AssetDraft>) => setDraft((d) => ({ ...d, ...p }));
  const { data: branches = [] } = useBranches();
  const createAsset = useCreateAsset();
  const updateAsset = useUpdateAsset();
  const [staged, setStaged] = useState<{ file: File; preview: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const isEdit = draft.id != null;

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(initial) || staged.length > 0, [draft, initial, staged]);
  const { leave, go, dialog } = useUnsavedGuard(dirty);

  useEffect(() => () => staged.forEach((s) => URL.revokeObjectURL(s.preview)), [staged]);

  const totalQty = draft.stocks.reduce((s, x) => s + x.quantity, 0);
  const qtyFor = (branchId: number) => draft.stocks.find((s) => s.branchId === branchId)?.quantity ?? 0;
  function setQty(branchId: number, quantity: number) {
    const has = draft.stocks.some((s) => s.branchId === branchId);
    patch({
      stocks: has
        ? draft.stocks.map((s) => (s.branchId === branchId ? { ...s, quantity, underMaintenance: Math.min(s.underMaintenance, quantity) } : s))
        : [...draft.stocks, { branchId, quantity, underMaintenance: 0 }],
    });
  }
  const repairFor = (branchId: number) => draft.stocks.find((s) => s.branchId === branchId)?.underMaintenance ?? 0;
  /** Units in repair (e.g. returned damaged) aren't offered for rent. */
  function setRepair(branchId: number, n: number) {
    patch({ stocks: draft.stocks.map((s) => (s.branchId === branchId ? { ...s, underMaintenance: Math.max(0, Math.min(n, s.quantity)) } : s)) });
  }

  function setGst(gstPercent: number) {
    patch({ gstPercent, calculationMethods: draft.calculationMethods.map((m) => ({ ...m, priceWithGst: computePriceWithGst(m.price, gstPercent) })) });
  }
  function setMethod(i: number, p: { method?: CalcMethodType; price?: number; priceWithGst?: number }) {
    const rows = draft.calculationMethods.map((m, j) => {
      if (j !== i) return m;
      if (p.price !== undefined) return { ...m, price: p.price, priceWithGst: computePriceWithGst(p.price, draft.gstPercent) };
      if (p.priceWithGst !== undefined) return { ...m, priceWithGst: p.priceWithGst, price: round2(p.priceWithGst / (1 + draft.gstPercent / 100)) };
      return { ...m, ...p };
    });
    patch({ calculationMethods: rows });
  }
  const unusedMethods = CALC_METHODS.filter((m) => !draft.calculationMethods.some((c) => c.method === m));

  function addFiles(files: FileList | null) {
    if (!files) return;
    const next = [...files].filter((f) => f.type.startsWith("image/")).map((file) => ({ file, preview: URL.createObjectURL(file) }));
    setStaged((s) => [...s, ...next]);
  }

  const queryClient = useQueryClient();

  async function save(createAnother: boolean) {
    setError(null);
    if (!draft.name.trim()) return setError("Name is required.");
    if (draft.calculationMethods.length === 0) return setError("Add at least one rental calculation method.");
    if (draft.calculationMethods.some((m) => !(m.price > 0))) return setError("Every calculation method needs a price above zero.");
    try {
      const payload = toPayload(draft);
      const saved = isEdit ? await updateAsset.mutateAsync({ id: draft.id!, payload }) : await createAsset.mutateAsync(payload);
      if (staged.length) {
        setUploading(true);
        for (const s of staged) await api.upload(`/assets/${saved.id}/images`, s.file);
        setUploading(false);
        // The lists refreshed when the details saved, before these photos existed: refresh again.
        for (const key of [["assets"], ["asset"], ["available-assets"]]) void queryClient.invalidateQueries({ queryKey: key });
      }
      setStaged([]);
      if (createAnother) onSaved(true);
      else go("/assets");
    } catch (err) {
      setUploading(false);
      setError(err instanceof Error ? err.message : "Could not save the asset.");
    }
  }
  const pending = createAsset.isPending || updateAsset.isPending || uploading;

  return (
    <>
      <div className="mx-3 mt-3 flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <button type="button" onClick={() => leave("/assets")} aria-label="Back to assets" className="rounded-md p-1 text-ink hover:bg-background">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-primary">
          <path d="m21 8-9-5-9 5 9 5 9-5ZM3 8v8l9 5 9-5V8M12 13v8" />
        </svg>
        <h1 className="text-lg font-bold text-ink">{isEdit ? `Edit asset · ${initial.name}` : "Create Asset"}</h1>
      </div>

      <div className="mx-3 mt-3 rounded-xl border border-line bg-surface p-4 pt-5">
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 lg:grid-cols-6">
          <FloatInput label="Name" required className="col-span-2" value={draft.name} onChange={(e) => patch({ name: e.target.value })} />
          <FloatInput label="Purchase date" type="date" value={draft.purchaseDate} onChange={(e) => patch({ purchaseDate: e.target.value })} />
          <FloatInput label="Barcode" value={draft.barcode} onChange={(e) => patch({ barcode: e.target.value })} />
          <FloatInput label="Purchase price" type="number" min={0} step="0.01" suffix="₹" value={draft.purchasePrice} onChange={(e) => patch({ purchasePrice: e.target.value })} />
          <FloatSelect label="Unit" value={draft.unit} onChange={(e) => patch({ unit: e.target.value })}>
            <option value="" />
            {withCurrent(units, draft.unit).map((u) => (
              <option key={u}>{u}</option>
            ))}
          </FloatSelect>

          <FloatTextarea label="Description" className="col-span-2 row-span-2 [&_textarea]:h-full" value={draft.description} onChange={(e) => patch({ description: e.target.value })} />
          <LookupSelect label="Brand" kind="brands" value={draft.brandId} onChange={(brandId) => patch({ brandId })} />
          <FloatInput label="Model" list="asset-models" value={draft.model} onChange={(e) => patch({ model: e.target.value })} />
          <datalist id="asset-models">
            {models.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          <LookupSelect label="Category" kind="categories" value={draft.categoryId} onChange={(categoryId) => patch({ categoryId })} />
          <FloatInput label="HSN Code" value={draft.hsnCode} onChange={(e) => patch({ hsnCode: e.target.value })} />

          <FloatInput label="Deposit" type="number" min={0} step="0.01" suffix="₹" value={draft.deposit} onChange={(e) => patch({ deposit: e.target.value })} />
          <FloatSelect label="GST percentage" value={draft.gstPercent} onChange={(e) => setGst(Number(e.target.value))}>
            {(GST_RATES.includes(draft.gstPercent) ? GST_RATES : [...GST_RATES, draft.gstPercent].sort((a, b) => a - b)).map((g) => (
              <option key={g} value={g}>
                {g}%
              </option>
            ))}
          </FloatSelect>
          <div className="relative">
            <FloatInput
              label="Discount"
              type="number"
              min={0}
              step="0.01"
              className="[&_input]:pr-20"
              value={draft.discountValue}
              onChange={(e) => patch({ discountValue: e.target.value, discountType: draft.discountType || "PERCENT" })}
            />
            <div className="absolute right-1.5 top-1.5 flex rounded-md bg-slate-100 p-0.5 text-xs font-semibold">
              {(["PERCENT", "FLAT"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => patch({ discountType: t })}
                  className={clsx("rounded px-2 py-1", (draft.discountType || "PERCENT") === t ? "bg-primary text-white" : "text-slate-600")}
                >
                  {t === "PERCENT" ? "%" : "₹"}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col justify-center gap-1.5 [&>label]:min-h-6">
            <Check label="No inventory tracking" checked={draft.noInventoryTracking} onChange={(v) => patch({ noInventoryTracking: v })} />
            <Check label="Enable serial number" checked={draft.enableSerialNumber} onChange={(v) => patch({ enableSerialNumber: v })} />
          </div>
          {attributeDefs.map((a) => (
            <FloatInput
              key={a.id}
              label={a.name}
              maxLength={200}
              value={draft.attributes[a.id] ?? ""}
              onChange={(e) => patch({ attributes: { ...draft.attributes, [a.id]: e.target.value } })}
            />
          ))}
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <Card
            title="Stock configuration"
            icon={
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m21 8-9-5-9 5 9 5 9-5ZM3 8v8l9 5 9-5V8" />
              </svg>
            }
            badge={<span className="rounded-md bg-[#E3F6E8] px-2.5 py-1 text-xs font-semibold text-[#1F8A3A]">Total quantity: {draft.noInventoryTracking ? "∞" : totalQty}</span>}
          >
            {draft.noInventoryTracking ? (
              <p className="text-sm text-muted">Stock isn't tracked for this asset, so it's always available to rent.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-tablehead text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <th className="px-3 py-2">Branch</th>
                    <th className="px-3 py-2">Quantity</th>
                    <th className="px-3 py-2" title="Units being repaired aren't offered for rent">In repair</th>
                    <th className="px-3 py-2 text-right">Rentable</th>
                  </tr>
                </thead>
                <tbody>
                  {branches.map((b) => (
                    <tr key={b.id} className="border-b border-line last:border-0">
                      <td className="px-3 py-2 font-medium text-ink">{b.name}</td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          aria-label={`Quantity at ${b.name}`}
                          value={qtyFor(b.id)}
                          onChange={(e) => setQty(b.id, Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                          className="num h-9 w-20 rounded-lg border border-slate-300 px-3 sm:w-28 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          max={qtyFor(b.id)}
                          disabled={!qtyFor(b.id)}
                          aria-label={`In repair at ${b.name}`}
                          value={repairFor(b.id)}
                          onChange={(e) => setRepair(b.id, Math.floor(Number(e.target.value) || 0))}
                          className="num h-9 w-16 rounded-lg border border-slate-300 px-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:bg-slate-50 sm:w-20"
                        />
                      </td>
                      <td className="num px-3 py-2 text-right font-semibold text-primary">{qtyFor(b.id) - repairFor(b.id)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <Card
            title="Asset images"
            icon={
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="m3 16 5-5 4 4 3-3 6 6" />
              </svg>
            }
          >
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => (e.preventDefault(), addFiles(e.dataTransfer.files))}
              className="flex w-full flex-col items-center gap-1 rounded-lg border-2 border-dashed border-primary/30 bg-primary-soft/40 px-4 py-5 text-center hover:border-primary/60"
            >
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-primary">
                <path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 9a4.5 4.5 0 0 1-1 9M12 12v8M9 15l3-3 3 3" />
              </svg>
              <span className="text-sm font-semibold text-primary">Click here or drag and drop to upload images</span>
              <span className="text-xs text-muted">PNG, JPG, WEBP or GIF. You can select several at once.</span>
            </button>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => (addFiles(e.target.files), (e.target.value = ""))} />
            {draft.images.length + staged.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {draft.images.map((img, i) => (
                  <li key={img.url} className="group relative h-16 w-16 overflow-hidden rounded-lg border border-line">
                    <img src={img.url} alt="" className="h-full w-full object-cover" />
                    <button type="button" aria-label="Remove image" onClick={() => patch({ images: draft.images.filter((_, j) => j !== i) })} className="absolute right-0.5 top-0.5 h-5 w-5 rounded-full bg-black/60 text-xs text-white sm:hidden sm:group-hover:block">
                      ×
                    </button>
                  </li>
                ))}
                {staged.map((s, i) => (
                  <li key={s.preview} className="group relative h-16 w-16 overflow-hidden rounded-lg border border-dashed border-primary">
                    <img src={s.preview} alt="" className="h-full w-full object-cover opacity-80" />
                    <span className="absolute inset-x-0 bottom-0 bg-primary/80 text-center text-[9px] font-semibold text-white">new</span>
                    <button type="button" aria-label="Remove image" onClick={() => setStaged((st) => st.filter((_, j) => j !== i))} className="absolute right-0.5 top-0.5 h-5 w-5 rounded-full bg-black/60 text-xs text-white sm:hidden sm:group-hover:block">
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>
        </div>

        <section className="mt-5 overflow-hidden rounded-xl border border-line">
          <header className="bg-primary px-5 py-3.5 text-sm font-semibold text-white">Rental calculation method</header>
          <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="bg-tablehead text-left text-xs font-semibold text-slate-600">
                <th className="w-48 px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5">
                  Price <span className="text-coral">*</span>
                </th>
                <th className="px-4 py-2.5">Price with GST ({draft.gstPercent}%)</th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody>
              {draft.calculationMethods.map((m, i) => (
                <tr key={i} className="border-b border-line">
                  <td className="px-4 py-2">
                    <select
                      aria-label="Method"
                      value={m.method}
                      onChange={(e) => setMethod(i, { method: e.target.value as CalcMethodType })}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-surface px-2 text-sm"
                    >
                      {[m.method, ...unusedMethods].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      aria-label={`${m.method} price`}
                      placeholder="Price"
                      value={m.price || ""}
                      onChange={(e) => setMethod(i, { price: Number(e.target.value) || 0 })}
                      className="num h-9 w-full max-w-[220px] rounded-lg border border-slate-300 px-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      aria-label={`${m.method} price with GST`}
                      placeholder={`Price with GST (${draft.gstPercent}%)`}
                      value={m.priceWithGst || ""}
                      onChange={(e) => setMethod(i, { priceWithGst: Number(e.target.value) || 0 })}
                      className="num h-9 w-full max-w-[220px] rounded-lg border border-slate-300 px-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </td>
                  <td className="px-2 py-2 text-center">
                    <button
                      type="button"
                      aria-label={`Remove ${m.method}`}
                      onClick={() => patch({ calculationMethods: draft.calculationMethods.filter((_, j) => j !== i) })}
                      className="rounded-md p-1.5 text-coral hover:bg-coral/10"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12ZM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4Z" />
                      </svg>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <div className="flex items-center gap-3 px-4 py-2.5">
            {unusedMethods.length ? (
              <AddCircle label="Add calculation method" onClick={() => patch({ calculationMethods: [...draft.calculationMethods, { method: unusedMethods[0], price: 0, priceWithGst: 0 }] })} />
            ) : null}
            {draft.calculationMethods.length === 0 ? <span className="text-sm text-muted">Add Day, Hour, Week, Month or Flat pricing.</span> : null}
          </div>
        </section>

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <Card
            title="Package items"
            icon={<span className="text-xs font-bold">#</span>}
            badge={<AddCircle label="Add package item" onClick={() => patch({ packageItems: [...draft.packageItems, { name: "", quantity: 1 }] })} />}
          >
            {draft.packageItems.length === 0 ? <p className="text-sm text-muted">Accessories that go out with this asset, e.g. a cushion or charger.</p> : null}
            <div className="flex flex-col gap-3">
              {draft.packageItems.map((p, i) => (
                <div key={i} className="flex gap-2">
                  <FloatInput label="Item" className="flex-1" value={p.name} onChange={(e) => patch({ packageItems: draft.packageItems.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                  <FloatInput label="Qty" type="number" min={1} className="w-20" value={p.quantity} onChange={(e) => patch({ packageItems: draft.packageItems.map((x, j) => (j === i ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x)) })} />
                  <button type="button" aria-label="Remove item" onClick={() => patch({ packageItems: draft.packageItems.filter((_, j) => j !== i) })} className="px-2 text-coral">
                    ×
                  </button>
                </div>
              ))}
            </div>
          </Card>
          <Card
            title="Asset links"
            icon={
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />
              </svg>
            }
            badge={<AddCircle label="Add link" onClick={() => patch({ assetLinks: [...draft.assetLinks, { label: "", url: "" }] })} />}
          >
            {draft.assetLinks.length === 0 ? <p className="text-sm text-muted">Manuals, product pages or demo videos.</p> : null}
            <div className="flex flex-col gap-3">
              {draft.assetLinks.map((l, i) => (
                <div key={i} className="flex gap-2">
                  <FloatInput label="Label" className="w-36" value={l.label} onChange={(e) => patch({ assetLinks: draft.assetLinks.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                  <FloatInput label="URL" type="url" className="flex-1" value={l.url} onChange={(e) => patch({ assetLinks: draft.assetLinks.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} />
                  <button type="button" aria-label="Remove link" onClick={() => patch({ assetLinks: draft.assetLinks.filter((_, j) => j !== i) })} className="px-2 text-coral">
                    ×
                  </button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <FormFooter info={error ? <span className="font-medium text-coral">{error}</span> : dirty ? "You have unsaved changes" : "All changes saved"}>
        {!isEdit ? (
          <button type="button" disabled={pending} onClick={() => save(true)} className={btn.blue}>
            Save and create new
          </button>
        ) : null}
        <button type="button" disabled={pending} onClick={() => save(false)} className={btn.green}>
          {uploading ? "Uploading images…" : pending ? "Saving…" : "Save"}
        </button>
      </FormFooter>
      {dialog}
    </>
  );
}

/** /assets/new and /assets/:id/edit */
export function AssetFormPage() {
  const { id } = useParams();
  const assetId = id ? Number(id) : undefined;
  const { data: asset, isLoading, error } = useAsset(assetId);
  const [round, setRound] = useState(0);

  if (assetId != null) {
    if (isLoading) return <p className="p-8 text-center text-sm text-muted">Loading asset…</p>;
    if (error || !asset) return <p className="p-8 text-center text-sm text-coral">This asset could not be found.</p>;
    return <AssetForm key={`edit-${asset.id}`} initial={draftFromAsset(asset)} onSaved={() => undefined} />;
  }
  return <AssetForm key={`new-${round}`} initial={EMPTY_DRAFT} onSaved={() => setRound((r) => r + 1)} />;
}
