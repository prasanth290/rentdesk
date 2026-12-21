import { useEffect } from "react";
import { DURATION_UNITS } from "@aeoncare/shared";
import { useBranches, useUsers } from "../../hooks/useAssets.js";
import { FloatInput, FloatSelect, FloatTextarea } from "../../components/form/Float.js";
import { CustomerPicker } from "./CustomerPicker.js";
import { useListNames } from "../../hooks/useSettings.js";
import { useCustomer } from "../../hooks/useCustomers.js";
import { Link } from "react-router-dom";
import type { DetailsDraft } from "../Rentouts/wizard/types.js";

const DAYS_PER_UNIT = { hour: 0, day: 1, week: 7, month: 30 } as const;

/** Whole days between two YYYY-MM-DD dates (at least 1). */
export function daysBetween(from: string, to: string): number {
  if (!from || !to) return 0;
  return Math.max(1, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000));
}

export function RentoutDetailsForm({
  draft,
  patch,
  showTransportFields = true,
}: {
  draft: DetailsDraft;
  patch: (patch: Partial<DetailsDraft>) => void;
  showTransportFields?: boolean;
}) {
  const { data: branches = [] } = useBranches();
  const { data: users = [] } = useUsers();
  const transportTypes = useListNames("transport-types");
  const sources = useListNames("sources");
  const { data: customer } = useCustomer(draft.customerId === "" ? undefined : draft.customerId);
  // Every saved address of the chosen customer, offered in both address boxes.
  const addresses = (customer?.addresses ?? [])
    .map((a) => [a.addressLine1, a.addressLine2, a.landmark, a.city, a.state, a.zipCode].filter(Boolean).join(", "))
    .filter(Boolean);

  const unit = draft.rentalDurationUnit || "day";

  // With "All branches" selected globally, start new orders on the first branch.
  useEffect(() => {
    if (draft.branchId === "" && branches.length) patch({ branchId: branches[0].id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branches.length]);

  function rentToFor(from: string, value: string, u: keyof typeof DAYS_PER_UNIT) {
    const n = Number(value);
    if (!n || !from || !DAYS_PER_UNIT[u]) return undefined;
    const to = new Date(from);
    to.setUTCDate(to.getUTCDate() + n * DAYS_PER_UNIT[u]);
    return to.toISOString().slice(0, 10);
  }

  function onDurationChange(value: string) {
    const rentTo = rentToFor(draft.rentFrom, value, unit);
    patch({ rentalDurationValue: value, rentalDurationUnit: unit, ...(rentTo ? { rentTo } : {}) });
  }

  function onUnitChange(u: DetailsDraft["rentalDurationUnit"]) {
    const rentTo = u ? rentToFor(draft.rentFrom, draft.rentalDurationValue, u) : undefined;
    patch({ rentalDurationUnit: u, ...(rentTo ? { rentTo } : {}) });
  }

  function onRentFromChange(value: string) {
    // Keep the duration fixed and move the end date with the start.
    const rentTo = rentToFor(value, draft.rentalDurationValue, unit);
    patch({ rentFrom: value, ...(rentTo ? { rentTo } : {}) });
  }

  function onRentToChange(value: string) {
    patch({ rentTo: value, rentalDurationValue: String(daysBetween(draft.rentFrom, value)), rentalDurationUnit: "day" });
  }

  return (
    <div className="grid grid-cols-1 gap-x-3 gap-y-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <div className="relative xl:col-span-1">
        {draft.customerId !== "" ? (
          <Link
            to={`/customers/${draft.customerId}`}
            target="_blank"
            title="Open the customer in a new tab"
            className="absolute -top-2 right-2 z-10 rounded bg-surface px-1 text-[11px] font-medium text-primary hover:underline"
          >
            View ↗
          </Link>
        ) : null}
        <CustomerPicker
          customerId={draft.customerId}
          customerName={draft.customerName}
          onSelect={(id, name, billing, shipping) =>
            patch({
              customerId: id,
              customerName: name,
              billingAddress: billing ?? draft.billingAddress,
              shippingAddress: shipping ?? draft.shippingAddress,
            })
          }
        />
      </div>

      {showTransportFields ? (
        <>
          <div className="flex gap-2 xl:col-span-2">
            <FloatInput label="Transport date" type="date" className="min-w-0 flex-1" value={draft.transportDate} onChange={(e) => patch({ transportDate: e.target.value })} />
            <FloatInput label="Time" type="time" className="w-[134px] shrink-0" disabled={!draft.transportDate} value={draft.transportTime} onChange={(e) => patch({ transportTime: e.target.value })} />
          </div>
          <FloatSelect label="Transport type" value={draft.transportType} onChange={(e) => patch({ transportType: e.target.value })}>
            <option value="" />
            {(draft.transportType && !transportTypes.includes(draft.transportType) ? [draft.transportType, ...transportTypes] : transportTypes).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </FloatSelect>
        </>
      ) : null}

      <FloatInput label="Booking date" type="date" value={draft.bookingDate} onChange={(e) => patch({ bookingDate: e.target.value })} />

      <FloatSelect label="Assigned to" value={draft.assignedToId} onChange={(e) => patch({ assignedToId: e.target.value ? Number(e.target.value) : "" })}>
        <option value="" />
        {users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name}
          </option>
        ))}
      </FloatSelect>

      <fieldset className="rounded-lg border border-slate-300 px-3 py-2 xl:row-span-2">
        <legend className="px-1 text-sm font-semibold text-slate-600">{showTransportFields ? "Rentout methods" : "Quotation method"}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-sm text-ink">
          {(
            [
              ["day_hour", "Day / Hour"],
              ["month", "Month"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex cursor-pointer items-center gap-1.5">
              <input
                type="radio"
                name="rentoutMethod"
                className="h-4 w-4 accent-primary"
                checked={draft.rentoutMethod === value}
                onChange={() => patch({ rentoutMethod: value })}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {/* Times are optional: rent is counted in calendar days; the return time decides when it's Overdue. */}
      <div className="flex gap-2 xl:col-span-2">
        <FloatInput label="Rent from" required type="date" className="min-w-0 flex-1" value={draft.rentFrom} onChange={(e) => onRentFromChange(e.target.value)} />
        <FloatInput label="Time" type="time" className="w-[134px] shrink-0" value={draft.rentFromTime} onChange={(e) => patch({ rentFromTime: e.target.value })} />
      </div>
      <div className="flex gap-2 xl:col-span-2">
        <FloatInput label="Rent to" required type="date" className="min-w-0 flex-1" value={draft.rentTo} min={draft.rentFrom || undefined} onChange={(e) => onRentToChange(e.target.value)} />
        <FloatInput label="Time" type="time" className="w-[134px] shrink-0" value={draft.rentToTime} onChange={(e) => patch({ rentToTime: e.target.value })} />
      </div>
      <FloatInput label="Referral person" value={draft.referralPerson} onChange={(e) => patch({ referralPerson: e.target.value })} />
      <FloatInput label="Source" list="rentout-sources" value={draft.sourceCode} onChange={(e) => patch({ sourceCode: e.target.value })} />
      <datalist id="rentout-sources">
        {sources.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>

      <FloatSelect label="Default branch" required value={draft.branchId} onChange={(e) => patch({ branchId: e.target.value ? Number(e.target.value) : "" })}>
        <option value="" />
        {branches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </FloatSelect>

      <FloatInput label="Billing address" list="customer-addresses" value={draft.billingAddress} onChange={(e) => patch({ billingAddress: e.target.value })} />
      <FloatInput label="Shipping address" list="customer-addresses" value={draft.shippingAddress} onChange={(e) => patch({ shippingAddress: e.target.value })} />
      <datalist id="customer-addresses">
        {addresses.map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
      <FloatInput label="Rental purpose" value={draft.rentalPurpose} onChange={(e) => patch({ rentalPurpose: e.target.value })} />
      <FloatInput
        label="Terms & Conditions"
        value={draft.termsTemplate}
        onChange={(e) => patch({ termsTemplate: e.target.value })}
        hint={<span className="text-muted">Leave empty to print your default terms (Settings → Tax &amp; terms)</span>}
      />

      <div className="flex gap-1.5">
        <FloatInput
          label="Duration"
          type="number"
          min={1}
          className="min-w-0 flex-1"
          value={draft.rentalDurationValue}
          onChange={(e) => onDurationChange(e.target.value)}
          hint={
            <span className="text-amber">
              ⚠ Changing this updates <b>Rent to</b>
            </span>
          }
        />
        <FloatSelect label="Unit" className="w-[92px]" value={unit} onChange={(e) => onUnitChange(e.target.value as DetailsDraft["rentalDurationUnit"])}>
          {DURATION_UNITS.map((u) => (
            <option key={u} value={u}>
              {u[0].toUpperCase() + u.slice(1)}
            </option>
          ))}
        </FloatSelect>
      </div>

      <FloatTextarea label="Notes" className="sm:col-span-2 xl:col-span-2" value={draft.notes} onChange={(e) => patch({ notes: e.target.value })} />
    </div>
  );
}
