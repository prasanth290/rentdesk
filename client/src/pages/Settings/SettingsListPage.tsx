import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { LOOKUP_KINDS, type LookupItemDTO, type LookupKind } from "@aeoncare/shared";
import { ConfirmDialog } from "../../components/ConfirmDialog.js";
import { ActionButton, DeleteIcon, EditIcon } from "../../components/table/RowActions.js";
import { useDeleteLookup, useLookup, useSaveLookup } from "../../hooks/useSettings.js";

const META: Record<LookupKind, { title: string; singular: string; usedBy: string; section: string; about?: string }> = {
  units: { title: "Units", singular: "unit", usedBy: "assets", section: "Asset settings", about: "How an asset is counted (piece, set, box…). Chosen on the asset form." },
  models: { title: "Models", singular: "model", usedBy: "assets", section: "Asset settings", about: "Suggested on the asset form's Model box. Renaming a model renames it on its assets too." },
  attributes: {
    title: "Attributes",
    singular: "attribute",
    usedBy: "assets with a value for it",
    section: "Asset settings",
    about: "Extra details you track on assets, like Colour, Size or Capacity. Each one appears as a box on the asset form.",
  },
  "address-types": { title: "Address types", singular: "address type", usedBy: "customer addresses", section: "Customer settings", about: "Labels for customer addresses (Home, Office, Site…)." },
  sources: { title: "Sources", singular: "source", usedBy: "rentouts and quotations", section: "Customer settings", about: "Where a booking came from (walk-in, website, referral…), chosen in the Source box of a rentout or quotation." },
  "transport-types": { title: "Transport types", singular: "transport type", usedBy: "rentouts", section: "Rent settings", about: "How equipment reaches the customer, chosen on each rentout." },
  branches: { title: "Branches", singular: "branch", usedBy: "rentouts, stock and customers", section: "Business" },
  categories: { title: "Asset categories", singular: "category", usedBy: "assets", section: "Asset settings" },
  brands: { title: "Brands", singular: "brand", usedBy: "assets", section: "Asset settings" },
  "customer-categories": { title: "Customer categories", singular: "category", usedBy: "customers", section: "Customer settings" },
  "expense-categories": { title: "Expense categories", singular: "category", usedBy: "expenses", section: "Expense settings" },
  users: { title: "Users", singular: "user", usedBy: "rentouts, payments, expenses and tasks", section: "User management" },
};

const ROLES = ["Admin", "Manager", "Staff", "Driver", "Technician"];

function Row({ kind, item, onDelete }: { kind: LookupKind; item: LookupItemDTO; onDelete: () => void }) {
  const save = useSaveLookup(kind);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(item.name);
  const [role, setRole] = useState(item.role ?? "Staff");
  const [error, setError] = useState<string | null>(null);

  async function commit() {
    setError(null);
    if (!name.trim()) return setError("Name can't be empty");
    try {
      await save.mutateAsync({ id: item.id, name: name.trim(), role: kind === "users" ? role : undefined });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    }
  }

  return (
    <tr className="border-t border-line hover:bg-slate-50">
      <td className="px-4 py-2.5">
        {editing ? (
          <div className="flex items-center gap-2">
            <input
              autoFocus
              aria-label="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commit();
                if (e.key === "Escape") (setEditing(false), setName(item.name));
              }}
              className="h-9 w-64 rounded-lg border border-primary px-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {kind === "users" ? (
              <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} className="h-9 rounded-lg border border-slate-300 px-2 text-sm">
                {[...new Set([role, ...ROLES])].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            ) : null}
            <button type="button" onClick={commit} disabled={save.isPending} className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
              Save
            </button>
            <button type="button" onClick={() => (setEditing(false), setName(item.name), setError(null))} className="text-sm text-muted hover:text-ink">
              Cancel
            </button>
          </div>
        ) : (
          <span className="font-semibold text-ink">{item.name}</span>
        )}
        {error ? <p className="mt-1 text-xs text-coral">{error}</p> : null}
      </td>
      {kind === "users" ? <td className="px-4 py-2.5 text-slate-700">{!editing ? item.role : null}</td> : null}
      <td className="num px-4 py-2.5 text-right text-slate-600">{item.usage}</td>
      <td className="px-4 py-2.5">
        <div className="flex justify-end gap-1.5">
          <ActionButton title={`Rename ${item.name}`} tone="neutral" onClick={() => setEditing(true)}>
            <EditIcon />
          </ActionButton>
          <ActionButton title={item.usage ? `In use by ${item.usage} records — can't delete` : `Delete ${item.name}`} tone="red" disabled={item.usage > 0} onClick={onDelete}>
            <DeleteIcon />
          </ActionButton>
        </div>
      </td>
    </tr>
  );
}

export function SettingsListPage() {
  const { kind: raw } = useParams();
  const kind = (LOOKUP_KINDS as readonly string[]).includes(raw ?? "") ? (raw as LookupKind) : null;
  const { data: items = [], isLoading } = useLookup(kind ?? "branches");
  const save = useSaveLookup(kind ?? "branches");
  const del = useDeleteLookup(kind ?? "branches");
  const [name, setName] = useState("");
  const [role, setRole] = useState("Staff");
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<LookupItemDTO | null>(null);

  if (!kind) return <Navigate to="/settings" replace />;
  const meta = META[kind];

  async function add() {
    setError(null);
    const n = name.trim();
    if (!n) return;
    if (items.some((i) => i.name.toLowerCase() === n.toLowerCase())) return setError(`"${n}" already exists`);
    try {
      await save.mutateAsync({ name: n, role: kind === "users" ? role : undefined });
      setName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add");
    }
  }

  return (
    <div className="mx-3 mt-3 pb-6">
      <div className="rounded-xl border border-line bg-surface px-4 py-3">
        <p className="text-xs text-muted">
          <Link to="/settings" className="font-semibold text-primary hover:underline">
            Settings
          </Link>{" "}
          › {meta.section}
        </p>
        <h1 className="mt-0.5 text-lg font-bold text-ink">{meta.title}</h1>
        {meta.about ? <p className="mt-0.5 text-sm text-muted">{meta.about}</p> : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface px-4 py-3">
        <input
          aria-label={`New ${meta.singular} name`}
          placeholder={`New ${meta.singular} name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          maxLength={100}
          className="h-10 w-full rounded-lg sm:w-72 border border-slate-300 px-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />
        {kind === "users" ? (
          <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} className="h-10 rounded-lg border border-slate-300 px-2 text-sm">
            {ROLES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        ) : null}
        <button type="button" onClick={add} disabled={!name.trim() || save.isPending} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          + Add {meta.singular}
        </button>
        {error ? <span className="text-sm text-coral">{error}</span> : null}
      </div>

      <section className="mt-3 overflow-hidden rounded-xl border border-line bg-surface">
        {isLoading ? (
          <p className="p-8 text-center text-sm text-muted">Loading…</p>
        ) : items.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted">Nothing here yet — add the first {meta.singular} above.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-tablehead">
              <tr className="text-left text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Name</th>
                {kind === "users" ? <th className="px-4 py-3">Role</th> : null}
                <th className="px-4 py-3 text-right" title={`Records in ${meta.usedBy} that use this`}>
                  Used by
                </th>
                <th className="w-28 px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <Row key={item.id} kind={kind} item={item} onDelete={() => setDeleting(item)} />
              ))}
            </tbody>
          </table>
        )}
      </section>
      <p className="mt-2 text-xs text-muted">"Used by" counts {meta.usedBy}. Entries in use can be renamed but not deleted, so nothing loses its link.</p>

      {deleting ? (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          message={`This ${meta.singular} isn't used anywhere, so it can be removed safely. This can't be undone.`}
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            const target = deleting;
            setDeleting(null);
            try {
              await del.mutateAsync(target.id);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not delete");
            }
          }}
        />
      ) : null}
    </div>
  );
}
