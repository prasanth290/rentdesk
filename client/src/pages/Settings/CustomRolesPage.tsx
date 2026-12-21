import { useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CUSTOM_ROLE_BASE_LABEL,
  CUSTOM_ROLE_BASES,
  CUSTOM_ROLE_CHOICES,
  PERMISSION_INFO,
  ROLE_PERMISSIONS,
  type CustomRoleBase,
  type CustomRoleDTO,
  type Permission,
} from "@aeoncare/shared";
import { Modal } from "../../components/Modal.js";
import { FloatInput, btn } from "../../components/form/Float.js";
import { api } from "../../lib/api.js";

export const CUSTOM_ROLES_KEY = ["team", "roles"];

export function useCustomRoles() {
  return useQuery({ queryKey: CUSTOM_ROLES_KEY, queryFn: () => api.get<CustomRoleDTO[]>("/team/roles") });
}

type Draft = { id?: number; name: string; description: string; base: CustomRoleBase; permissions: Permission[] };

/** Ready-made starting points, so nobody has to tick every box from scratch. */
const officeOnly = (ps: readonly Permission[]) => ps.filter((p) => p !== "office.view");
const STARTERS: { label: string; draft: Omit<Draft, "name" | "description"> }[] = [
  { label: "Like Staff", draft: { base: "staff", permissions: officeOnly(ROLE_PERMISSIONS.staff) } },
  { label: "Like Manager", draft: { base: "staff", permissions: officeOnly(ROLE_PERMISSIONS.manager) } },
  { label: "View only", draft: { base: "staff", permissions: [] } },
  { label: "Like Driver", draft: { base: "driver", permissions: [...ROLE_PERMISSIONS.driver] } },
];

function RoleEditor({ initial, onClose }: { initial: Draft; onClose: () => void }) {
  const qc = useQueryClient();
  const [d, setD] = useState<Draft>(initial);
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (v: Draft) => {
      const body = { name: v.name.trim(), description: v.description.trim() || null, base: v.base, permissions: v.permissions };
      return v.id ? api.put<CustomRoleDTO>(`/team/roles/${v.id}`, body) : api.post<CustomRoleDTO>("/team/roles", body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CUSTOM_ROLES_KEY });
      qc.invalidateQueries({ queryKey: ["team"] });
    },
  });

  const choices = CUSTOM_ROLE_CHOICES[d.base];
  const groups = [...new Set(choices.map((p) => PERMISSION_INFO[p].group))];
  const toggle = (p: Permission, on: boolean) => setD((x) => ({ ...x, permissions: on ? [...x.permissions, p] : x.permissions.filter((q) => q !== p) }));

  async function submit() {
    setError(null);
    try {
      await save.mutateAsync(d);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
    }
  }

  return (
    <Modal title={d.id ? `Edit "${initial.name}"` : "New role"} onClose={onClose} wide>
      <div className="flex flex-col gap-4 pt-2">
        {!d.id ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-muted">Start from:</span>
            {STARTERS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => setD((x) => ({ ...x, ...s.draft }))}
                className="rounded-full border border-line px-2.5 py-1 text-xs font-medium text-ink hover:border-primary hover:text-primary"
              >
                {s.label}
              </button>
            ))}
          </div>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <FloatInput label="Role name" required autoFocus maxLength={40} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="e.g. Accountant" />
          <FloatInput label="Short description" maxLength={200} value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} />
        </div>

        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Which app they use</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {CUSTOM_ROLE_BASES.map((b) => (
              <label key={b} className={clsx("flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2", d.base === b ? "border-primary bg-primary-soft" : "border-line hover:bg-background")}>
                <input
                  type="radio"
                  name="base"
                  className="mt-1 accent-primary"
                  checked={d.base === b}
                  onChange={() => setD({ ...d, base: b, permissions: d.permissions.filter((p) => CUSTOM_ROLE_CHOICES[b].includes(p)) })}
                />
                <span>
                  <span className="block text-sm font-semibold text-ink">{CUSTOM_ROLE_BASE_LABEL[b]}</span>
                  <span className="block text-xs text-muted">
                    {b === "staff" ? "The full office screens. They can always look; the boxes below decide what they can change." : "Only their own deliveries and pickups, on the phone."}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">What they can do</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {groups.map((g) => (
              <div key={g} className="rounded-lg border border-line p-3">
                <p className="mb-1.5 text-xs font-semibold text-muted">{g}</p>
                {choices
                  .filter((p) => PERMISSION_INFO[p].group === g)
                  .map((p) => (
                    <label key={p} className="flex cursor-pointer items-start gap-2.5 py-1 text-sm">
                      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={d.permissions.includes(p)} onChange={(e) => toggle(p, e.target.checked)} />
                      <span>
                        <span className="font-medium text-ink">{PERMISSION_INFO[p].label}</span>
                        <span className="block text-xs text-muted">{PERMISSION_INFO[p].about}</span>
                      </span>
                    </label>
                  ))}
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">Managing the team, the business profile and billing stay with Owner and Admin.</p>
        </fieldset>

        {error ? <p className="text-sm text-coral">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btn.ghost}>
            Cancel
          </button>
          <button type="button" disabled={d.name.trim().length < 2 || save.isPending} onClick={submit} className={btn.primary}>
            {save.isPending ? "Saving…" : d.id ? "Save role" : "Create role"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Settings → Custom roles: the business's own roles, each a named set of permissions. */
export function CustomRolesPage() {
  const qc = useQueryClient();
  const { data: roles, isLoading } = useCustomRoles();
  const [editing, setEditing] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/team/roles/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: CUSTOM_ROLES_KEY }),
  });

  async function del(r: CustomRoleDTO) {
    setError(null);
    if (!window.confirm(`Delete the role "${r.name}"?`)) return;
    try {
      await remove.mutateAsync(r.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete");
    }
  }

  return (
    <div className="mx-3 mt-3 flex max-w-5xl flex-col gap-3 pb-8">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <div>
          <p className="text-xs text-muted">
            <Link to="/settings" className="font-semibold text-primary hover:underline">
              Settings
            </Link>{" "}
            › Custom roles
          </p>
          <h1 className="mt-0.5 text-lg font-bold text-ink">Custom roles</h1>
          <p className="text-sm text-muted">
            Make roles that fit your business, like Accountant or Store keeper, then give them to people in{" "}
            <Link to="/settings/team" className="text-primary hover:underline">
              Team
            </Link>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ name: "", description: "", base: "staff", permissions: [...ROLE_PERMISSIONS.staff].filter((p) => p !== "office.view") })}
          className="ml-auto rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark"
        >
          + New role
        </button>
      </div>

      {error ? <p className="rounded-lg bg-coral/10 px-4 py-2 text-sm text-coral">{error}</p> : null}

      <section className="overflow-hidden rounded-xl border border-line bg-surface">
        {isLoading ? (
          <p className="p-8 text-center text-sm text-muted">Loading…</p>
        ) : !roles?.length ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-ink">No custom roles yet</p>
            <p className="mt-1 text-sm text-muted">The built-in roles (Owner, Admin, Manager, Staff, Driver) are always there. Add your own when they don't fit.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {roles.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink">{r.name}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{CUSTOM_ROLE_BASE_LABEL[r.base]}</span>
                    <span className="text-xs text-muted">
                      {r.memberCount} {r.memberCount === 1 ? "person" : "people"}
                    </span>
                  </p>
                  {r.description ? <p className="mt-0.5 text-sm text-slate-600">{r.description}</p> : null}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {r.permissions
                      .filter((p) => p !== "office.view")
                      .map((p) => (
                        <span key={p} className="rounded-full bg-primary-soft px-2 py-0.5 text-xs text-primary">
                          {PERMISSION_INFO[p].label}
                        </span>
                      ))}
                    {r.permissions.filter((p) => p !== "office.view").length === 0 ? <span className="text-xs text-muted">View only</span> : null}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({ id: r.id, name: r.name, description: r.description ?? "", base: r.base, permissions: r.permissions.filter((p) => p !== "office.view") })
                    }
                    className="rounded-md border border-line px-3 py-1 text-xs font-semibold text-ink hover:bg-background"
                  >
                    Edit
                  </button>
                  <button type="button" onClick={() => del(r)} className="rounded-md px-3 py-1 text-xs font-semibold text-coral hover:bg-coral/10">
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {editing ? <RoleEditor initial={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
