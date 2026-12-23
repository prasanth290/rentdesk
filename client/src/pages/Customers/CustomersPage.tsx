import { Link, useSearchParams } from "react-router-dom";
import { TableCard, usePagination } from "../../components/table/TableCard.js";
import { useState } from "react";
import { whatsappNumber, type CustomerDTO } from "@aeoncare/shared";
import { ChipGroup } from "../../components/ChipGroup.js";
import { EmptyState, TableSkeleton } from "../../components/Placeholders.js";
import { Header } from "../../components/layout/Header.js";
import { FloatInput } from "../../components/form/Float.js";
import { ActionButton, DeleteIcon, EditIcon, actionLinkClass } from "../../components/table/RowActions.js";
import { ConfirmDialog } from "../../components/ConfirmDialog.js";
import { useCustomers, useDeleteCustomer } from "../../hooks/useCustomers.js";

export function CustomersPage() {
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState(() => searchParams.get("q") ?? "");
  const [isActive, setIsActive] = useState<boolean | undefined>(undefined);
  const [deleting, setDeleting] = useState<CustomerDTO | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { data: customers = [], isLoading } = useCustomers({ q: q || undefined, isActive });
  const pg = usePagination(customers);
  const deleteCustomer = useDeleteCustomer();

  return (
    <>
      <Header
        title="Customers"
        subtitle="Everyone the business rents to"
        actions={
          <>
            <FloatInput label="Search name, mobile or email" type="search" className="w-full sm:w-72" value={q} onChange={(e) => setQ(e.target.value)} />
            <Link to="/customers/new" className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark">
              <span className="text-base leading-none">+</span> Customer
            </Link>
          </>
        }
      />

      <div className="mx-3 mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2.5">
        <ChipGroup
          label="Show"
          options={[
            { key: "all", label: "All" },
            { key: "true", label: "Active" },
            { key: "false", label: "Inactive" },
          ]}
          value={isActive === undefined ? "all" : isActive ? "true" : "false"}
          onChange={(k) => setIsActive(k === "all" ? undefined : k === "true")}
        />
      </div>

      {deleteError ? <p className="mx-3 mt-3 rounded-lg bg-coral/10 px-3 py-2 text-sm text-coral">{deleteError}</p> : null}

      {isLoading ? (
        <TableSkeleton cols={7} label="Loading customers" />
      ) : customers.length === 0 ? (
        q || isActive !== undefined ? (
          <EmptyState title="No customers match" body="Check the spelling, or search by mobile number." onClear={() => (setQ(""), setIsActive(undefined))} />
        ) : (
          <EmptyState title="No customers yet" body="Add the people and companies you rent to. You can also add one while creating a rentout." action={{ label: "+ New customer", to: "/customers/new" }} />
        )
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
                    <Link to={`/customers/${c.id}/edit`} className="font-semibold text-primary hover:underline">
                      {c.name}
                    </Link>
                  </td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">
                    {c.mobile ?? "—"}
                    {whatsappNumber(c.mobile) ? (
                      <a
                        href={`https://wa.me/${whatsappNumber(c.mobile)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Chat with ${c.name} on WhatsApp`}
                        className="ml-2 rounded px-1.5 py-0.5 text-xs font-semibold text-[#128C4B] hover:bg-[#25D366]/10"
                      >
                        WhatsApp
                      </a>
                    ) : null}
                  </td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{c.email ?? "—"}</td>
                  <td className="border-b border-line px-3 py-2.5">
                    <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium capitalize text-primary">{c.customerType}</span>
                  </td>
                  <td className="border-b border-line px-3 py-2.5 text-muted">{c.customerCategoryName ?? "—"}</td>
                  <td className="num border-b border-line px-3 py-2.5">{c.totalRentals ?? 0}</td>
                  <td className="border-b border-line px-3 py-2.5">{c.verified ? <span className="text-sage">Yes</span> : <span className="text-muted">No</span>}</td>
                  <td className="border-b border-line px-3 py-2.5">{c.isActive ? <span className="text-sage">Yes</span> : <span className="text-coral">No</span>}</td>
                  <td className="border-b border-line px-3 py-2.5">
                    <div className="flex gap-1.5">
                      <Link to={`/customers/${c.id}/edit`} title="Edit customer" aria-label={`Edit ${c.name}`} className={actionLinkClass()}>
                        <EditIcon />
                      </Link>
                      <ActionButton title={`Delete ${c.name}`} tone="red" onClick={() => setDeleting(c)}>
                        <DeleteIcon />
                      </ActionButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}

      {deleting ? (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          message="This cannot be undone. Customers with existing rentouts or quotations cannot be deleted."
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            const target = deleting;
            setDeleting(null);
            setDeleteError(null);
            try {
              await deleteCustomer.mutateAsync(target.id);
            } catch (err) {
              setDeleteError(err instanceof Error ? err.message : "Could not delete the customer.");
            }
          }}
        />
      ) : null}
    </>
  );
}
