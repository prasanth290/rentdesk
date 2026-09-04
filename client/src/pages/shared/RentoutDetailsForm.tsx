import { DURATION_UNITS } from "@aeoncare/shared";
import { useBranches, useUsers } from "../../hooks/useAssets.js";
import { CustomerPicker } from "./CustomerPicker.js";
import type { DetailsDraft } from "../Rentouts/wizard/types.js";

const inputClass =
  "rounded-lg border border-black/10 bg-surface px-3 py-2 text-sm text-ink shadow-sm focus-visible:ring-2 focus-visible:ring-primary";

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

  function onDurationChange(value: string) {
    patch({ rentalDurationValue: value });
    const n = Number(value);
    if (!n || !draft.rentFrom || !draft.rentalDurationUnit) return;
    const from = new Date(draft.rentFrom);
    const multiplier = { hour: 0, day: 1, week: 7, month: 30 }[draft.rentalDurationUnit];
    const to = new Date(from);
    to.setUTCDate(to.getUTCDate() + n * multiplier);
    patch({ rentTo: to.toISOString().slice(0, 10) });
  }

  function onRentToChange(value: string) {
    patch({ rentTo: value });
    if (!draft.rentFrom) return;
    const days = Math.max(
      1,
      Math.round((new Date(value).getTime() - new Date(draft.rentFrom).getTime()) / 86400000),
    );
    patch({ rentalDurationValue: String(days), rentalDurationUnit: "day" });
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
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

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-ink">Branch *</span>
        <select
          className={inputClass}
          value={draft.branchId}
          onChange={(e) => patch({ branchId: e.target.value ? Number(e.target.value) : "" })}
        >
          <option value="">Select branch</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-ink">Assigned to</span>
        <select
          className={inputClass}
          value={draft.assignedToId}
          onChange={(e) => patch({ assignedToId: e.target.value ? Number(e.target.value) : "" })}
        >
          <option value="">Unassigned</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-ink">Booking date</span>
        <input type="date" className={inputClass} value={draft.bookingDate} onChange={(e) => patch({ bookingDate: e.target.value })} />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-ink">Rentout method</span>
        <select
          className={inputClass}
          value={draft.rentoutMethod}
          onChange={(e) => patch({ rentoutMethod: e.target.value as DetailsDraft["rentoutMethod"] })}
        >
          <option value="day_hour">Day / Hour</option>
          <option value="month">Month</option>
        </select>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-ink">Rent from *</span>
        <input type="date" className={inputClass} value={draft.rentFrom} onChange={(e) => patch({ rentFrom: e.target.value })} />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-ink">Rent to *</span>
        <input type="date" className={inputClass} value={draft.rentTo} onChange={(e) => onRentToChange(e.target.value)} />
      </label>

      <div className="flex min-w-0 gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Duration</span>
          <input type="number" className={inputClass} value={draft.rentalDurationValue} onChange={(e) => onDurationChange(e.target.value)} />
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Unit</span>
          <select
            className={inputClass}
            value={draft.rentalDurationUnit}
            onChange={(e) => patch({ rentalDurationUnit: e.target.value as DetailsDraft["rentalDurationUnit"] })}
          >
            <option value="">—</option>
            {DURATION_UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </label>
      </div>

      {showTransportFields && (
        <>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">Transport date</span>
            <input
              type="date"
              className={inputClass}
              value={draft.transportDate}
              onChange={(e) => patch({ transportDate: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">Transport type</span>
            <select className={inputClass} value={draft.transportType} onChange={(e) => patch({ transportType: e.target.value })}>
              <option value="">—</option>
              <option value="Delivery">Delivery</option>
              <option value="Customer Pickup">Customer Pickup</option>
            </select>
          </label>
        </>
      )}

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-ink">Referral person</span>
        <input type="text" className={inputClass} value={draft.referralPerson} onChange={(e) => patch({ referralPerson: e.target.value })} />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-ink">Source code</span>
        <input type="text" className={inputClass} value={draft.sourceCode} onChange={(e) => patch({ sourceCode: e.target.value })} />
      </label>

      <label className="flex flex-col gap-1.5 sm:col-span-2">
        <span className="text-sm font-medium text-ink">Billing address</span>
        <textarea
          className={`${inputClass} min-h-[60px]`}
          value={draft.billingAddress}
          onChange={(e) => patch({ billingAddress: e.target.value })}
        />
      </label>

      <label className="flex flex-col gap-1.5 sm:col-span-2">
        <span className="text-sm font-medium text-ink">Shipping address</span>
        <textarea
          className={`${inputClass} min-h-[60px]`}
          value={draft.shippingAddress}
          onChange={(e) => patch({ shippingAddress: e.target.value })}
        />
      </label>

      <label className="flex flex-col gap-1.5 sm:col-span-2">
        <span className="text-sm font-medium text-ink">Rental purpose</span>
        <input
          type="text"
          className={inputClass}
          value={draft.rentalPurpose}
          onChange={(e) => patch({ rentalPurpose: e.target.value })}
        />
      </label>

      <label className="flex flex-col gap-1.5 sm:col-span-2">
        <span className="text-sm font-medium text-ink">Notes</span>
        <textarea className={`${inputClass} min-h-[60px]`} value={draft.notes} onChange={(e) => patch({ notes: e.target.value })} />
      </label>
    </div>
  );
}
