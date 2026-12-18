import { TableCard, usePagination } from "../../components/table/TableCard.js";
import { useState } from "react";
import type { CustomerAddressDTO, CustomerDTO, CustomerType } from "@aeoncare/shared";
import { CUSTOMER_TYPES } from "@aeoncare/shared";
import { Header } from "../../components/layout/Header.js";
import { Modal } from "../../components/Modal.js";
import { ConfirmDialog } from "../../components/ConfirmDialog.js";
import { useBranches } from "../../hooks/useAssets.js";
import {
  useCustomers,
  useCustomerCategories,
  useCreateCustomerCategory,
  useCreateCustomer,
  useUpdateCustomer,
  useDeleteCustomer,
  type CustomerInput,
} from "../../hooks/useCustomers.js";

const emptyAddress = (): CustomerAddressDTO => ({
  addressLine1: "",
  addressLine2: null,
  landmark: null,
  city: null,
  state: null,
  country: "India",
  zipCode: null,
  addressType: "Home",
  isBillingAddress: false,
  isShippingAddress: false,
});

function toDraft(c?: CustomerDTO): CustomerInput & { addresses: CustomerAddressDTO[] } {
  if (!c) {
    return {
      customerType: "individual",
      name: "",
      mobile: "",
      email: "",
      isActive: true,
      verified: false,
      addresses: [{ ...emptyAddress(), isBillingAddress: true, isShippingAddress: true }],
    };
  }
  return {
    customerType: c.customerType,
    name: c.name,
    mobile: c.mobile ?? "",
    alternateMobile1: c.alternateMobile1 ?? "",
    alternateMobile2: c.alternateMobile2 ?? "",
    email: c.email ?? "",
    dateOfBirth: c.dateOfBirth ? c.dateOfBirth.slice(0, 10) : "",
    customerCategoryId: c.customerCategoryId,
    gstNumber: c.gstNumber ?? "",
    aadhaarNumber: c.aadhaarNumber ?? "",
    isActive: c.isActive,
    verified: c.verified,
    homeBranchId: c.homeBranchId,
    addresses: c.addresses.length ? c.addresses : [emptyAddress()],
  };
}

function CustomerFormModal({ customer, onClose }: { customer: CustomerDTO | null; onClose: () => void }) {
  const { data: branches = [] } = useBranches();
  const { data: categories = [] } = useCustomerCategories();
  const createCategory = useCreateCustomerCategory();
  const createCustomer = useCreateCustomer();
  const updateCustomer = useUpdateCustomer(customer?.id ?? -1);

  const [draft, setDraft] = useState(toDraft(customer ?? undefined));
  const [newCategoryName, setNewCategoryName] = useState("");
  const [error, setError] = useState<string | null>(null);

  function patch(fields: Partial<typeof draft>) {
    setDraft((prev) => ({ ...prev, ...fields }));
  }

  function patchAddress(index: number, fields: Partial<CustomerAddressDTO>) {
    setDraft((prev) => ({ ...prev, addresses: prev.addresses.map((a, i) => (i === index ? { ...a, ...fields } : a)) }));
  }

  async function handleSubmit() {
    setError(null);
    if (!draft.name.trim()) {
      setError("Name is required");
      return;
    }
    const payload: CustomerInput = {
      ...draft,
      mobile: draft.mobile || null,
      alternateMobile1: draft.alternateMobile1 || null,
      alternateMobile2: draft.alternateMobile2 || null,
      email: draft.email || null,
      dateOfBirth: draft.dateOfBirth || null,
      gstNumber: draft.gstNumber || null,
      aadhaarNumber: draft.aadhaarNumber || null,
      addresses: draft.addresses.filter((a) => a.addressLine1.trim()),
    };
    try {
      if (customer) await updateCustomer.mutateAsync(payload);
      else await createCustomer.mutateAsync(payload);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save customer");
    }
  }

  const saving = createCustomer.isPending || updateCustomer.isPending;

  return (
    <Modal title={customer ? `Edit ${customer.name}` : "New Customer"} onClose={onClose} wide>
      <div className="grid grid-cols-2 gap-4">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Customer type</span>
          <select
            value={draft.customerType}
            onChange={(e) => patch({ customerType: e.target.value as CustomerType })}
            className="w-full rounded-lg border border-black/10 bg-background px-3 py-2"
          >
            {CUSTOMER_TYPES.map((t) => (
              <option key={t} value={t}>
                {t === "individual" ? "Individual" : "Business"}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Name*</span>
          <input value={draft.name} onChange={(e) => patch({ name: e.target.value })} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Mobile number</span>
          <input value={draft.mobile ?? ""} onChange={(e) => patch({ mobile: e.target.value })} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Date of birth</span>
          <input type="date" value={draft.dateOfBirth ?? ""} onChange={(e) => patch({ dateOfBirth: e.target.value })} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Alternate mobile 1</span>
          <input value={draft.alternateMobile1 ?? ""} onChange={(e) => patch({ alternateMobile1: e.target.value })} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Alternate mobile 2</span>
          <input value={draft.alternateMobile2 ?? ""} onChange={(e) => patch({ alternateMobile2: e.target.value })} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Email</span>
          <input type="email" value={draft.email ?? ""} onChange={(e) => patch({ email: e.target.value })} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Home branch</span>
          <select
            value={draft.homeBranchId ?? ""}
            onChange={(e) => patch({ homeBranchId: e.target.value ? Number(e.target.value) : null })}
            className="w-full rounded-lg border border-black/10 bg-background px-3 py-2"
          >
            <option value="">—</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <div className="text-sm">
          <span className="mb-1 block font-medium text-ink">Customer category</span>
          <div className="flex items-center gap-2">
            <select
              value={draft.customerCategoryId ?? ""}
              onChange={(e) => patch({ customerCategoryId: e.target.value ? Number(e.target.value) : null })}
              className="flex-1 rounded-lg border border-black/10 bg-background px-3 py-2"
            >
              <option value="">—</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">GST number</span>
          <input value={draft.gstNumber ?? ""} onChange={(e) => patch({ gstNumber: e.target.value })} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink">Aadhaar number</span>
          <input value={draft.aadhaarNumber ?? ""} onChange={(e) => patch({ aadhaarNumber: e.target.value })} className="w-full rounded-lg border border-black/10 bg-background px-3 py-2" />
        </label>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <input value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} placeholder="New category name" className="flex-1 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
        <button
          type="button"
          onClick={async () => {
            if (!newCategoryName.trim()) return;
            const created = await createCategory.mutateAsync(newCategoryName.trim());
            patch({ customerCategoryId: created.id });
            setNewCategoryName("");
          }}
          className="whitespace-nowrap text-sm font-medium text-primary hover:underline"
        >
          + Add category
        </button>
      </div>

      <div className="mt-4 flex gap-6">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={draft.isActive ?? true} onChange={(e) => patch({ isActive: e.target.checked })} />
          Active
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={draft.verified ?? false} onChange={(e) => patch({ verified: e.target.checked })} />
          Verified
        </label>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-sm font-medium text-ink">Addresses</p>
        <div className="space-y-3">
          {draft.addresses.map((a, index) => (
            <div key={index} className="rounded-lg border border-black/10 p-3">
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="Address line 1" value={a.addressLine1} onChange={(e) => patchAddress(index, { addressLine1: e.target.value })} className="col-span-2 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
                <input placeholder="Address line 2" value={a.addressLine2 ?? ""} onChange={(e) => patchAddress(index, { addressLine2: e.target.value })} className="col-span-2 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
                <input placeholder="Landmark" value={a.landmark ?? ""} onChange={(e) => patchAddress(index, { landmark: e.target.value })} className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
                <input placeholder="Address type (e.g. Home)" value={a.addressType ?? ""} onChange={(e) => patchAddress(index, { addressType: e.target.value })} className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
                <input placeholder="City" value={a.city ?? ""} onChange={(e) => patchAddress(index, { city: e.target.value })} className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
                <input placeholder="State" value={a.state ?? ""} onChange={(e) => patchAddress(index, { state: e.target.value })} className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
                <input placeholder="Country" value={a.country ?? ""} onChange={(e) => patchAddress(index, { country: e.target.value })} className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
                <input placeholder="ZIP code" value={a.zipCode ?? ""} onChange={(e) => patchAddress(index, { zipCode: e.target.value })} className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
              </div>
              <div className="mt-2 flex items-center gap-4">
                <label className="flex items-center gap-1.5 text-xs text-ink">
                  <input type="checkbox" checked={a.isBillingAddress} onChange={(e) => patchAddress(index, { isBillingAddress: e.target.checked })} />
                  Billing address
                </label>
                <label className="flex items-center gap-1.5 text-xs text-ink">
                  <input type="checkbox" checked={a.isShippingAddress} onChange={(e) => patchAddress(index, { isShippingAddress: e.target.checked })} />
                  Shipping address
                </label>
                <button
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, addresses: prev.addresses.filter((_, i) => i !== index) }))}
                  className="ml-auto text-xs font-medium text-coral hover:underline"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setDraft((prev) => ({ ...prev, addresses: [...prev.addresses, emptyAddress()] }))} className="mt-2 text-sm font-medium text-primary hover:underline">
          + Add address
        </button>
      </div>

      {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}

      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-ink hover:bg-background">
          Cancel
        </button>
        <button type="button" onClick={handleSubmit} disabled={saving} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-60">
          {saving ? "Saving…" : customer ? "Save changes" : "Create customer"}
        </button>
      </div>
    </Modal>
  );
}

export function CustomersPage() {
  const [q, setQ] = useState("");
  const [isActive, setIsActive] = useState<boolean | undefined>(undefined);
  const [editing, setEditing] = useState<CustomerDTO | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [deleting, setDeleting] = useState<CustomerDTO | null>(null);

  const { data: customers = [], isLoading } = useCustomers({ q: q || undefined, isActive });
  const pg = usePagination(customers);
  const deleteCustomer = useDeleteCustomer();

  return (
    <>
      <Header title="Customers" subtitle="Everyone the business rents to" />

      <div className="flex flex-wrap items-center gap-3 mx-3 mt-3 rounded-xl border border-line bg-surface px-4 py-3">
        <input type="search" placeholder="Search by name, mobile or email..." value={q} onChange={(e) => setQ(e.target.value)} className="w-72 rounded-lg border border-black/10 bg-background px-3 py-2 text-sm" />
        <select
          className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm"
          value={isActive === undefined ? "" : String(isActive)}
          onChange={(e) => setIsActive(e.target.value === "" ? undefined : e.target.value === "true")}
        >
          <option value="">All customers</option>
          <option value="true">Active only</option>
          <option value="false">Inactive only</option>
        </select>
        <button type="button" onClick={() => setShowCreate(true)} className="ml-auto rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90">
          + Customer
        </button>
      </div>

      {isLoading ? (
        <p className="p-8 text-center text-sm text-muted">Loading customers…</p>
      ) : customers.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted">No customers match the current filters.</p>
      ) : (
        <TableCard pagination={pg}>
          <table className="w-full min-w-[900px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-600">
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Name</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Mobile</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Email</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Type</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Category</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Total rentals</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Verified</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Active</th>
                <th className="whitespace-nowrap border-b border-line bg-tablehead px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pg.pageItems.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="border-b border-line px-3 py-2.5">
                    <button type="button" onClick={() => setEditing(c)} className="font-medium text-primary hover:underline">
                      {c.name}
                    </button>
                  </td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{c.mobile ?? "—"}</td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{c.email ?? "—"}</td>
                  <td className="border-b border-line px-3 py-2.5">
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">{c.customerType}</span>
                  </td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{c.customerCategoryName ?? "—"}</td>
                  <td className="num border-b border-line px-3 py-2.5">{c.totalRentals ?? 0}</td>
                  <td className="border-b border-line px-3 py-2.5">{c.verified ? <span className="text-sage">Yes</span> : <span className="text-muted">No</span>}</td>
                  <td className="border-b border-line px-3 py-2.5">{c.isActive ? <span className="text-sage">Yes</span> : <span className="text-coral">No</span>}</td>
                  <td className="border-b border-line px-3 py-2.5">
                    <div className="flex gap-3">
                      <button type="button" onClick={() => setEditing(c)} className="text-xs font-medium text-primary hover:underline">
                        Edit
                      </button>
                      <button type="button" onClick={() => setDeleting(c)} className="text-xs font-medium text-coral hover:underline">
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}

      {showCreate ? <CustomerFormModal customer={null} onClose={() => setShowCreate(false)} /> : null}
      {editing ? <CustomerFormModal customer={editing} onClose={() => setEditing(null)} /> : null}
      {deleting ? (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          message="This cannot be undone. Customers with existing rentouts or quotations cannot be deleted."
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteCustomer.mutateAsync(deleting.id);
            setDeleting(null);
          }}
        />
      ) : null}
    </>
  );
}
