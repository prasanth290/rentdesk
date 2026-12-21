import { useCallback, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import clsx from "clsx";
import { CUSTOMER_TYPES, type CustomerAddressDTO, type CustomerDTO, type CustomerType } from "@aeoncare/shared";
import { FloatInput, FloatSelect, FormFooter, FormSection, btn } from "../../components/form/Float.js";
import { SignaturePad, type SignaturePadHandle } from "../../components/form/SignaturePad.js";
import { useUnsavedGuard } from "../../components/form/UnsavedGuard.js";
import { api } from "../../lib/api.js";
import { useBranches } from "../../hooks/useAssets.js";
import { useListNames } from "../../hooks/useSettings.js";
import {
  useCreateCustomer,
  useCreateCustomerCategory,
  useCustomer,
  useCustomerCategories,
  useDeleteCustomerDocument,
  useUpdateCustomer,
  type CustomerInput,
} from "../../hooks/useCustomers.js";


const emptyAddress = (first = false): CustomerAddressDTO => ({
  addressLine1: "",
  addressLine2: null,
  landmark: null,
  city: null,
  state: null,
  country: "India",
  zipCode: null,
  addressType: "Home",
  isBillingAddress: first,
  isShippingAddress: first,
});

type Draft = Required<Omit<CustomerInput, "addresses" | "customerCategoryId" | "homeBranchId">> & {
  customerCategoryId: number | null;
  homeBranchId: number | null;
  addresses: CustomerAddressDTO[];
};

function toDraft(c?: CustomerDTO): Draft {
  return {
    customerType: c?.customerType ?? "individual",
    name: c?.name ?? "",
    mobile: c?.mobile ?? "",
    alternateMobile1: c?.alternateMobile1 ?? "",
    alternateMobile2: c?.alternateMobile2 ?? "",
    email: c?.email ?? "",
    dateOfBirth: c?.dateOfBirth ? c.dateOfBirth.slice(0, 10) : "",
    customerCategoryId: c?.customerCategoryId ?? null,
    gstNumber: c?.gstNumber ?? "",
    aadhaarNumber: c?.aadhaarNumber ?? "",
    isActive: c?.isActive ?? true,
    verified: c?.verified ?? false,
    homeBranchId: c?.homeBranchId ?? null,
    addresses: c?.addresses.length ? c.addresses.map((a) => ({ ...a })) : [emptyAddress(true)],
  };
}

const orNull = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex h-10 cursor-pointer items-center gap-2 text-sm text-ink">
      <input type="checkbox" className="h-4 w-4 accent-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function CategorySelect({ value, onChange }: { value: number | null; onChange: (id: number | null) => void }) {
  const { data: categories = [] } = useCustomerCategories();
  const create = useCreateCustomerCategory();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  async function add() {
    if (name.trim()) onChange((await create.mutateAsync(name.trim())).id);
    setName("");
    setAdding(false);
  }
  if (adding) {
    return (
      <div className="flex gap-1.5">
        <FloatInput
          label="New category"
          className="flex-1"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.preventDefault(), add());
            if (e.key === "Escape") setAdding(false);
          }}
        />
        <button type="button" onClick={add} className="rounded-lg bg-primary px-3 text-sm font-semibold text-white">
          Add
        </button>
      </div>
    );
  }
  return (
    <div className="relative">
      <FloatSelect label="Customer category" className="[&_select]:pr-14" value={value ?? ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
        <option value="" />
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </FloatSelect>
      <button
        type="button"
        onClick={() => setAdding(true)}
        title="Add category"
        aria-label="Add customer category"
        className="absolute right-7 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border border-slate-400 text-xs leading-none text-slate-600 hover:border-primary hover:text-primary"
      >
        +
      </button>
    </div>
  );
}

function CustomerForm({ customer, onSavedNew }: { customer?: CustomerDTO; onSavedNew: () => void }) {
  const initial = useMemo(() => toDraft(customer), [customer]);
  const [draft, setDraft] = useState<Draft>(initial);
  const patch = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));
  const patchAddress = (i: number, p: Partial<CustomerAddressDTO>) =>
    setDraft((d) => ({
      ...d,
      addresses: d.addresses.map((a, j) => {
        if (j === i) return { ...a, ...p };
        // Only one billing and one shipping address.
        return { ...a, ...(p.isBillingAddress ? { isBillingAddress: false } : {}), ...(p.isShippingAddress ? { isShippingAddress: false } : {}) };
      }),
    }));

  const { data: branches = [] } = useBranches();
  const addressTypes = useListNames("address-types");
  const createCustomer = useCreateCustomer();
  const updateCustomer = useUpdateCustomer(customer?.id ?? -1);
  const deleteDoc = useDeleteCustomerDocument(customer?.id ?? -1);

  const [image, setImage] = useState<File | null>(null);
  const imagePreview = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);
  const [docs, setDocs] = useState<{ label: string; file: File }[]>([]);
  const [proofOpen, setProofOpen] = useState(!!customer?.documents.length);
  const [hasInk, setHasInk] = useState(false);
  const onInk = useCallback((v: boolean) => setHasInk(v), []);
  const sigRef = useRef<SignaturePadHandle>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const dirty = JSON.stringify(draft) !== JSON.stringify(initial) || !!image || docs.length > 0 || hasInk;
  const { leave, go, dialog } = useUnsavedGuard(dirty);
  const isEdit = !!customer;

  async function save(createAnother: boolean) {
    setError(null);
    if (!draft.name.trim()) return setError("Name is required.");
    if (draft.mobile && !/^[+\d][\d\s-]{6,}$/.test(draft.mobile.trim())) return setError("Mobile number looks wrong — use digits only.");
    if (draft.email && !/^\S+@\S+\.\S+$/.test(draft.email.trim())) return setError("Email address looks wrong.");
    const payload: CustomerInput = {
      ...draft,
      name: draft.name.trim(),
      mobile: orNull(draft.mobile),
      alternateMobile1: orNull(draft.alternateMobile1),
      alternateMobile2: orNull(draft.alternateMobile2),
      email: orNull(draft.email),
      dateOfBirth: orNull(draft.dateOfBirth),
      gstNumber: orNull(draft.gstNumber),
      aadhaarNumber: orNull(draft.aadhaarNumber),
      addresses: draft.addresses.filter((a) => a.addressLine1.trim()),
    };
    setBusy(true);
    try {
      const saved = isEdit ? await updateCustomer.mutateAsync(payload) : await createCustomer.mutateAsync(payload);
      const id = (saved as CustomerDTO).id;
      if (image) await api.upload(`/customers/${id}/image`, image, "image");
      const sig = await sigRef.current?.toFile();
      if (sig) await api.upload(`/customers/${id}/signature`, sig, "signature");
      for (const d of docs) await api.upload(`/customers/${id}/documents`, d.file, "document", d.label ? { label: d.label } : undefined);
      if (createAnother) onSavedNew();
      else go("/customers");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the customer.");
    } finally {
      setBusy(false);
    }
  }

  const mapQuery = (a: CustomerAddressDTO) => [a.addressLine1, a.addressLine2, a.landmark, a.city, a.state, a.zipCode, a.country].filter(Boolean).join(", ");

  return (
    <>
      <div className="mx-3 mt-3 flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <button type="button" onClick={() => leave("/customers")} aria-label="Back to customers" className="rounded-md p-1 text-ink hover:bg-background">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-lg font-bold text-ink">{isEdit ? `Edit customer · ${customer.name}` : "Create customer"}</h1>
      </div>

      <div className="mx-3 mt-3 rounded-xl border border-line bg-surface p-4 pt-5">
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 lg:grid-cols-6">
          <FloatSelect label="Customer type" value={draft.customerType} onChange={(e) => patch({ customerType: e.target.value as CustomerType })}>
            {CUSTOMER_TYPES.map((t) => (
              <option key={t} value={t}>
                {t === "individual" ? "Individual" : "Business"}
              </option>
            ))}
          </FloatSelect>
          <FloatInput label={draft.customerType === "business" ? "Business name" : "Name"} required value={draft.name} onChange={(e) => patch({ name: e.target.value })} />
          <FloatInput label="Mobile number" type="tel" inputMode="tel" value={draft.mobile ?? ""} onChange={(e) => patch({ mobile: e.target.value })} />
          <FloatInput label="Email" type="email" value={draft.email ?? ""} onChange={(e) => patch({ email: e.target.value })} />
          <FloatInput label="Date of birth" type="date" value={draft.dateOfBirth ?? ""} onChange={(e) => patch({ dateOfBirth: e.target.value })} />
          <FloatInput label="Alternate mobile number 1" type="tel" value={draft.alternateMobile1 ?? ""} onChange={(e) => patch({ alternateMobile1: e.target.value })} />
          <FloatInput label="Alternate mobile number 2" type="tel" value={draft.alternateMobile2 ?? ""} onChange={(e) => patch({ alternateMobile2: e.target.value })} />
          <FloatSelect label="Home branch" value={draft.homeBranchId ?? ""} onChange={(e) => patch({ homeBranchId: e.target.value ? Number(e.target.value) : null })}>
            <option value="" />
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </FloatSelect>
        </div>

        <FormSection title="Other details">
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 lg:grid-cols-6">
            <CategorySelect value={draft.customerCategoryId} onChange={(customerCategoryId) => patch({ customerCategoryId })} />
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => imageRef.current?.click()} className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-300 px-3 text-left text-sm text-muted hover:border-primary">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" className="shrink-0">
                  <path d="M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9Zm3 5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Z" />
                </svg>
                <span className="truncate">{image ? image.name : customer?.customerImageUrl ? "Change customer image" : "Customer image"}</span>
              </button>
              {image || customer?.customerImageUrl ? (
                <img src={imagePreview ?? customer!.customerImageUrl!} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-line object-cover" />
              ) : null}
              <input ref={imageRef} type="file" accept="image/*" hidden onChange={(e) => (setImage(e.target.files?.[0] ?? null), (e.target.value = ""))} />
            </div>
            <FloatInput label="GST number" value={draft.gstNumber ?? ""} onChange={(e) => patch({ gstNumber: e.target.value.toUpperCase() })} />
            <FloatInput label="Aadhaar number" inputMode="numeric" value={draft.aadhaarNumber ?? ""} onChange={(e) => patch({ aadhaarNumber: e.target.value })} />
            <Check label="Active" checked={draft.isActive} onChange={(isActive) => patch({ isActive })} />
            <Check label="Verified" checked={draft.verified} onChange={(verified) => patch({ verified })} />
          </div>
        </FormSection>

        <FormSection
          title="Address details"
          actions={
            <button type="button" onClick={() => patch({ addresses: [...draft.addresses, emptyAddress(draft.addresses.length === 0)] })} className="rounded-lg border border-primary px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary-soft">
              + Add address
            </button>
          }
        >
          <div className="flex flex-col gap-6">
            {draft.addresses.map((a, i) => (
              <div key={i} className={clsx("grid grid-cols-2 gap-x-3 gap-y-5 lg:grid-cols-6", i > 0 && "border-t border-dashed border-line pt-6")}>
                <FloatInput label="Address 1" value={a.addressLine1} onChange={(e) => patchAddress(i, { addressLine1: e.target.value })} />
                <FloatInput label="Address 2" value={a.addressLine2 ?? ""} onChange={(e) => patchAddress(i, { addressLine2: e.target.value || null })} />
                <FloatInput label="Landmark" value={a.landmark ?? ""} onChange={(e) => patchAddress(i, { landmark: e.target.value || null })} />
                <FloatInput label="City" value={a.city ?? ""} onChange={(e) => patchAddress(i, { city: e.target.value || null })} />
                <FloatInput label="State" value={a.state ?? ""} onChange={(e) => patchAddress(i, { state: e.target.value || null })} />
                <FloatInput label="Country" value={a.country ?? ""} onChange={(e) => patchAddress(i, { country: e.target.value || null })} />
                <FloatInput label="ZIP code" inputMode="numeric" value={a.zipCode ?? ""} onChange={(e) => patchAddress(i, { zipCode: e.target.value || null })} />
                <FloatInput label="Address type" list="address-types" value={a.addressType ?? ""} onChange={(e) => patchAddress(i, { addressType: e.target.value || null })} />
                <Check label="Is billing address" checked={a.isBillingAddress} onChange={(isBillingAddress) => patchAddress(i, { isBillingAddress })} />
                <Check label="Is shipping address" checked={a.isShippingAddress} onChange={(isShippingAddress) => patchAddress(i, { isShippingAddress })} />
                <div className="col-span-2 flex items-center justify-end gap-2">
                  <a
                    href={a.addressLine1.trim() ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery(a))}` : undefined}
                    target="_blank"
                    rel="noreferrer"
                    aria-disabled={!a.addressLine1.trim()}
                    title={a.addressLine1.trim() ? "Open this address in Google Maps" : "Enter an address first"}
                    className={clsx(
                      "inline-flex items-center gap-1.5 rounded-lg bg-[#8E44AD] px-3 py-2 text-xs font-semibold text-white",
                      a.addressLine1.trim() ? "hover:bg-[#7D3C98]" : "pointer-events-none opacity-40",
                    )}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" />
                    </svg>
                    View on map
                  </a>
                  {draft.addresses.length > 1 ? (
                    <button type="button" onClick={() => patch({ addresses: draft.addresses.filter((_, j) => j !== i) })} className="rounded-lg px-3 py-2 text-xs font-semibold text-coral hover:bg-coral/10">
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
          <datalist id="address-types">
            {addressTypes.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </FormSection>

        <section className="mt-6 overflow-hidden rounded-xl border border-line">
          <button type="button" onClick={() => setProofOpen((o) => !o)} aria-expanded={proofOpen} className="flex w-full items-center gap-2 bg-primary px-5 py-3 text-left text-sm font-semibold text-white">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm5 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm-3 8h6c0-1.7-1.3-3-3-3s-3 1.3-3 3Zm9-7v2h5v-2h-5Zm0 4v2h4v-2h-4Z" />
            </svg>
            Proof details
            <span className="ml-1 rounded-full bg-white/20 px-2 text-xs">{(customer?.documents.length ?? 0) + docs.length}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className={clsx("ml-auto transition-transform", proofOpen && "rotate-180")}>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {proofOpen ? (
            <div className="p-4">
              <ul className="flex flex-col gap-2">
                {customer?.documents.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2 text-sm">
                    <a href={d.url} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
                      {d.label || "Document"}
                    </a>
                    <span className="text-xs text-muted">uploaded {new Date(d.uploadedAt).toLocaleDateString("en-GB")}</span>
                    <button type="button" onClick={() => deleteDoc.mutate(d.id)} className="ml-auto text-xs font-semibold text-coral hover:underline">
                      Remove
                    </button>
                  </li>
                ))}
                {docs.map((d, i) => (
                  <li key={i} className="flex items-center gap-3 rounded-lg border border-dashed border-primary/50 px-3 py-2 text-sm">
                    <FloatInput label="Proof type (e.g. Aadhaar, PAN)" className="w-64" value={d.label} onChange={(e) => setDocs((ds) => ds.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                    <span className="truncate text-muted">{d.file.name}</span>
                    <span className="rounded bg-primary-soft px-1.5 text-[10px] font-semibold text-primary">new</span>
                    <button type="button" onClick={() => setDocs((ds) => ds.filter((_, j) => j !== i))} className="ml-auto text-xs font-semibold text-coral hover:underline">
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => docRef.current?.click()} className="mt-3 rounded-lg border border-dashed border-primary/50 px-3 py-2 text-sm font-semibold text-primary hover:bg-primary-soft">
                + Upload proof (image or PDF)
              </button>
              <input
                ref={docRef}
                type="file"
                accept="image/*,application/pdf"
                multiple
                hidden
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])];
                  setDocs((ds) => [...ds, ...files.map((file) => ({ file, label: "" }))]);
                  e.target.value = "";
                }}
              />
            </div>
          ) : null}
        </section>

        <div className="mt-6">
          <SignaturePad ref={sigRef} existingUrl={customer?.signatureUrl} onChange={onInk} />
        </div>
      </div>

      <FormFooter info={error ? <span className="font-medium text-coral">{error}</span> : dirty ? "You have unsaved changes" : "All changes saved"}>
        <button type="button" disabled={busy} onClick={() => save(false)} className={btn.green}>
          {busy ? "Saving…" : "Save"}
        </button>
        {!isEdit ? (
          <button type="button" disabled={busy} onClick={() => save(true)} className={btn.blue}>
            Save and create new
          </button>
        ) : null}
      </FormFooter>
      {dialog}
    </>
  );
}

/** /customers/new and /customers/:id/edit */
export function CustomerFormPage() {
  const { id } = useParams();
  const customerId = id ? Number(id) : undefined;
  const { data: customer, isLoading, error } = useCustomer(customerId);
  const [round, setRound] = useState(0);

  if (customerId != null) {
    if (isLoading) return <p className="p-8 text-center text-sm text-muted">Loading customer…</p>;
    if (error || !customer) return <p className="p-8 text-center text-sm text-coral">This customer could not be found.</p>;
    return <CustomerForm key={`edit-${customer.id}`} customer={customer} onSavedNew={() => undefined} />;
  }
  return <CustomerForm key={`new-${round}`} onSavedNew={() => setRound((r) => r + 1)} />;
}
