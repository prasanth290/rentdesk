import { useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { assignableRoles, ROLE_DESCRIPTION, ROLE_LABEL, ROLES, type Role, type TeamMemberDTO } from "@aeoncare/shared";
import { Modal } from "../../components/Modal.js";
import { FloatInput, FloatSelect, btn } from "../../components/form/Float.js";
import { api } from "../../lib/api.js";
import { useAuth } from "../../state/authStore.js";
import { useCustomRoles } from "./CustomRolesPage.js";

/** A role choice: a built-in role id, or "c:<id>" for a custom role. */
type Choice = string;
const choiceOf = (m: { role: Role; customRoleId: number | null }): Choice => (m.customRoleId ? `c:${m.customRoleId}` : m.role);
const choiceBody = (c: Choice): { role?: Role; customRoleId?: number } => (c.startsWith("c:") ? { customRoleId: Number(c.slice(2)) } : { role: c as Role });

const ROLE_STYLE: Record<Role, string> = {
  owner: "bg-primary text-white",
  admin: "bg-primary-soft text-primary",
  manager: "bg-[#E3F6EF] text-[#1F7A5A]",
  staff: "bg-slate-100 text-slate-700",
  driver: "bg-[#FEF3E2] text-[#B45309]",
};

function useTeam() {
  return useQuery({ queryKey: ["team"], queryFn: () => api.get<TeamMemberDTO[]>("/team") });
}

function useTeamMutation<T, R = unknown>(fn: (v: T) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["team"] });
      qc.invalidateQueries({ queryKey: ["users"] });
    },
  });
}

/** Shows an invite link to copy and send (email delivery comes with the email integration). */
function InviteLinkBox({ link, name, emailSent }: { link: string; name: string; emailSent?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-lg border border-[#7DD3A8] bg-[#F0FBF5] p-3">
      <p className="text-sm font-semibold text-ink">Invite link for {name}</p>
      <p className="mt-0.5 text-xs text-muted">
        {emailSent ? "We've emailed them this link. You can also send it by WhatsApp." : "Send this to them (WhatsApp or email)."} It works once and expires in 7 days.
      </p>
      <div className="mt-2 flex gap-2">
        <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Invite link" className="h-9 min-w-0 flex-1 rounded-md border border-line bg-white px-2 font-mono text-xs" />
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard?.writeText(link).catch(() => undefined);
            setCopied(true);
          }}
          className="rounded-md bg-primary px-3 text-xs font-semibold text-white"
        >
          {copied ? "Copied ✓" : "Copy"}
        </button>
      </div>
    </div>
  );
}

function AddMemberModal({ onClose }: { onClose: () => void }) {
  const { me } = useAuth();
  const roles = assignableRoles(me!.user.role);
  const { data: customRoles = [] } = useCustomRoles();
  const custom = customRoles.filter((r) => roles.includes(r.base));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Choice>(roles.includes("staff") ? "staff" : roles[0]);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ link: string | null; name: string; emailSent: boolean } | null>(null);
  const add = useTeamMutation((v: { name: string; email: string; role?: Role; customRoleId?: number }) =>
    api.post<{ member: TeamMemberDTO; inviteLink: string | null; emailSent?: boolean }>("/team", v),
  );

  async function save() {
    setError(null);
    try {
      const r = await add.mutateAsync({ name: name.trim(), email: email.trim(), ...choiceBody(role) });
      setResult({ link: r.inviteLink, name: r.member.name, emailSent: !!r.emailSent });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add");
    }
  }

  return (
    <Modal title="Add team member" onClose={onClose}>
      {result ? (
        <div className="flex flex-col gap-4 pt-2">
          {result.link ? (
            <InviteLinkBox link={result.link} name={result.name} emailSent={result.emailSent} />
          ) : (
            <p className="text-sm text-ink">{result.name} was added without a login. You can assign rentals and tasks to them, and invite them later.</p>
          )}
          <div className="flex justify-end">
            <button type="button" onClick={onClose} className={btn.primary}>
              Done
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-5 pt-2">
            <FloatInput label="Name" required autoFocus value={name} onChange={(e) => setName(e.target.value)} />
            <div>
              <FloatInput label="Email (for their login)" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <p className="mt-1 text-xs text-muted">Leave empty for someone who won't sign in — e.g. a helper you only assign deliveries to.</p>
            </div>
            <fieldset>
              <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Role</legend>
              <div className="flex flex-col gap-1.5">
                {roles.map((r) => (
                  <label key={r} className={clsx("flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2", role === r ? "border-primary bg-primary-soft" : "border-line hover:bg-background")}>
                    <input type="radio" name="role" className="mt-1 accent-primary" checked={role === r} onChange={() => setRole(r)} />
                    <span>
                      <span className="block text-sm font-semibold text-ink">{ROLE_LABEL[r]}</span>
                      <span className="block text-xs text-muted">{ROLE_DESCRIPTION[r]}</span>
                    </span>
                  </label>
                ))}
                {custom.length ? <p className="mt-2 text-xs font-semibold text-muted">Your roles</p> : null}
                {custom.map((r) => (
                  <label
                    key={r.id}
                    className={clsx("flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2", role === `c:${r.id}` ? "border-primary bg-primary-soft" : "border-line hover:bg-background")}
                  >
                    <input type="radio" name="role" className="mt-1 accent-primary" checked={role === `c:${r.id}`} onChange={() => setRole(`c:${r.id}`)} />
                    <span>
                      <span className="block text-sm font-semibold text-ink">{r.name}</span>
                      <span className="block text-xs text-muted">{r.description || (r.base === "driver" ? "Driver app" : "Office app")}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={onClose} className={btn.ghost}>
              Cancel
            </button>
            <button type="button" onClick={save} disabled={!name.trim() || add.isPending} className={btn.primary}>
              {email.trim() ? "Add and create invite link" : "Add member"}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

function MemberRow({ m, onInvite }: { m: TeamMemberDTO; onInvite: (link: string, name: string, emailSent: boolean) => void }) {
  const { me } = useAuth();
  const canManage = !m.isYou && assignableRoles(me!.user.role).includes(m.role);
  const { data: customRoles = [] } = useCustomRoles();
  const update = useTeamMutation((v: { role?: Role; customRoleId?: number; active?: boolean }) => api.patch(`/team/${m.id}`, v));
  const invite = useTeamMutation((v: { email?: string }) => api.post<{ inviteLink: string; emailSent?: boolean }>(`/team/${m.id}/invite`, v));
  const [error, setError] = useState<string | null>(null);

  async function run(p: Promise<unknown>) {
    setError(null);
    try {
      await p;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  }

  const [askEmail, setAskEmail] = useState(false);
  const [emailDraft, setEmailDraft] = useState("");

  async function sendInvite(email?: string) {
    if (!email && !m.email) return setAskEmail(true);
    await run(
      invite.mutateAsync({ email: email ?? m.email ?? undefined }).then((r) => {
        onInvite(r.inviteLink, m.name, !!r.emailSent);
        setAskEmail(false); // only on success, so an error stays visible in the dialog
      }),
    );
  }

  const status = !m.active ? "Deactivated" : m.hasLogin ? (m.lastLoginAt ? `Last seen ${new Date(m.lastLoginAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : "Can sign in") : m.invitePending ? "Invite sent" : "No login";

  return (
    <tr className={clsx("border-t border-line", !m.active && "opacity-60")}>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">{m.name.slice(0, 1).toUpperCase()}</span>
          <span>
            <span className="block font-semibold text-ink">
              {m.name} {m.isYou ? <span className="text-xs font-normal text-muted">(you)</span> : null}
            </span>
            <span className="block text-xs text-muted">{m.email ?? "—"}</span>
          </span>
        </div>
        {error ? <p className="mt-1 text-xs text-coral">{error}</p> : null}
      </td>
      <td className="px-4 py-3">
        {canManage && m.active ? (
          <select
            aria-label={`Role of ${m.name}`}
            value={choiceOf(m)}
            onChange={(e) => run(update.mutateAsync(choiceBody(e.target.value)))}
            className="h-8 rounded-md border border-line bg-surface px-2 text-sm"
          >
            {ROLES.filter((r) => assignableRoles(me!.user.role).includes(r)).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
            {customRoles.some((r) => assignableRoles(me!.user.role).includes(r.base)) ? (
              <optgroup label="Your roles">
                {customRoles
                  .filter((r) => assignableRoles(me!.user.role).includes(r.base))
                  .map((r) => (
                    <option key={r.id} value={`c:${r.id}`}>
                      {r.name}
                    </option>
                  ))}
              </optgroup>
            ) : null}
          </select>
        ) : (
          <span className={clsx("rounded-full px-2.5 py-1 text-xs font-semibold", ROLE_STYLE[m.role])}>{m.customRoleName ?? ROLE_LABEL[m.role] ?? m.role}</span>
        )}
      </td>
      <td className="px-4 py-3 text-sm text-slate-600">{status}</td>
      <td className="px-4 py-3 text-right">
        {canManage ? (
          <div className="flex justify-end gap-2">
            {m.active && !m.hasLogin ? (
              <button type="button" onClick={() => sendInvite()} className="rounded-md border border-primary/40 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary-soft">
                {m.invitePending ? "New invite link" : "Invite to sign in"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => run(update.mutateAsync({ active: !m.active }))}
              className={clsx("rounded-md px-2.5 py-1 text-xs font-semibold", m.active ? "text-coral hover:bg-coral/10" : "text-primary hover:bg-primary-soft")}
            >
              {m.active ? "Deactivate" : "Reactivate"}
            </button>
          </div>
        ) : null}
        {askEmail ? (
          <Modal title={`Invite ${m.name} to sign in`} onClose={() => setAskEmail(false)}>
            <div className="pt-2">
              <FloatInput label="Email for their login" type="email" autoFocus value={emailDraft} onChange={(e) => setEmailDraft(e.target.value)} />
              {error ? <p className="mt-2 text-sm text-coral">{error}</p> : null}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setAskEmail(false)} className={btn.ghost}>
                Cancel
              </button>
              <button type="button" disabled={!emailDraft.trim() || invite.isPending} onClick={() => sendInvite(emailDraft.trim())} className={btn.primary}>
                Create invite link
              </button>
            </div>
          </Modal>
        ) : null}
      </td>
    </tr>
  );
}

export function TeamPage() {
  const { data: team = [], isLoading } = useTeam();
  const [adding, setAdding] = useState(false);
  const [lastInvite, setLastInvite] = useState<{ link: string; name: string; emailSent: boolean } | null>(null);

  return (
    <div className="mx-3 mt-3 pb-6">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <div>
          <p className="text-xs text-muted">
            <Link to="/settings" className="font-semibold text-primary hover:underline">
              Settings
            </Link>{" "}
            › User management
          </p>
          <h1 className="mt-0.5 text-lg font-bold text-ink">Team</h1>
        </div>
        <button type="button" onClick={() => setAdding(true)} className="ml-auto rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark">
          + Add member
        </button>
      </div>

      {lastInvite ? (
        <div className="mt-3">
          <InviteLinkBox link={lastInvite.link} name={lastInvite.name} emailSent={lastInvite.emailSent} />
        </div>
      ) : null}

      <section className="mt-3 overflow-hidden rounded-xl border border-line bg-surface">
        {isLoading ? (
          <p className="p-8 text-center text-sm text-muted">Loading…</p>
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-tablehead">
              <tr className="text-left text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {team.map((m) => (
                <MemberRow key={m.id} m={m} onInvite={(link, name, emailSent) => setLastInvite({ link, name, emailSent })} />
              ))}
            </tbody>
          </table>
          </div>
        )}
      </section>

      <section className="mt-3 rounded-xl border border-line bg-surface p-4">
        <div className="flex items-center">
          <h2 className="text-sm font-bold text-ink">What each role can do</h2>
          <Link to="/settings/roles" className="ml-auto text-sm font-medium text-primary hover:underline">
            Make your own roles →
          </Link>
        </div>
        <dl className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          {ROLES.map((r) => (
            <div key={r} className="rounded-lg bg-background p-3">
              <dt>
                <span className={clsx("rounded-full px-2 py-0.5 text-xs font-semibold", ROLE_STYLE[r])}>{ROLE_LABEL[r]}</span>
              </dt>
              <dd className="mt-1.5 text-xs text-slate-600">{ROLE_DESCRIPTION[r]}</dd>
            </div>
          ))}
        </dl>
      </section>

      {adding ? <AddMemberModal onClose={() => setAdding(false)} /> : null}
    </div>
  );
}
