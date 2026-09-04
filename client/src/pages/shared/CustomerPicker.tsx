import { useState } from "react";
import { useCreateCustomer, useCustomers } from "../../hooks/useCustomers.js";

const inputClass =
  "rounded-lg border border-black/10 bg-surface px-3 py-2 text-sm text-ink shadow-sm focus-visible:ring-2 focus-visible:ring-primary";

export function CustomerPicker({
  customerId,
  customerName,
  onSelect,
}: {
  customerId: number | "";
  customerName: string;
  onSelect: (id: number, name: string, billingAddress: string | null, shippingAddress: string | null) => void;
}) {
  const [query, setQuery] = useState(customerName);
  const [open, setOpen] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newMobile, setNewMobile] = useState("");

  const { data: matches = [] } = useCustomers({ q: query.length >= 2 ? query : undefined });
  const createCustomer = useCreateCustomer();

  async function handleCreate() {
    const created = await createCustomer.mutateAsync({ name: query, mobile: newMobile || null });
    onSelect(created.id, created.name, created.billingAddress, created.shippingAddress);
    setQuery(created.name);
    setShowCreate(false);
    setOpen(false);
  }

  return (
    <div className="relative flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">Customer *</span>
      <input
        type="text"
        className={inputClass}
        value={query}
        placeholder="Search by name or mobile..."
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
      />
      {customerId !== "" && query === customerName && (
        <span className="text-xs text-sage">Selected: {customerName}</span>
      )}
      {open && query.length >= 2 && (
        <div className="absolute top-full z-10 mt-1 w-full rounded-lg border border-black/10 bg-surface shadow-lg">
          {matches.map((c) => (
            <button
              key={c.id}
              type="button"
              className="block w-full px-3 py-2 text-left text-sm hover:bg-background"
              onClick={() => {
                onSelect(c.id, c.name, c.billingAddress, c.shippingAddress);
                setQuery(c.name);
                setOpen(false);
              }}
            >
              <span className="font-medium text-ink">{c.name}</span>
              {c.mobile && <span className="ml-2 text-xs text-muted">{c.mobile}</span>}
            </button>
          ))}
          <div className="border-t border-black/5 p-2">
            {!showCreate ? (
              <button
                type="button"
                className="w-full rounded-md px-2 py-1.5 text-left text-xs font-medium text-primary hover:bg-primary/5"
                onClick={() => setShowCreate(true)}
              >
                + Create new customer "{query}"
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                <input
                  type="text"
                  className={`${inputClass} text-xs`}
                  placeholder="Mobile number"
                  value={newMobile}
                  onChange={(e) => setNewMobile(e.target.value)}
                />
                <button
                  type="button"
                  disabled={createCustomer.isPending}
                  onClick={handleCreate}
                  className="rounded-md bg-primary px-2 py-1.5 text-xs font-medium text-white hover:bg-primary/90"
                >
                  Create & select
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
