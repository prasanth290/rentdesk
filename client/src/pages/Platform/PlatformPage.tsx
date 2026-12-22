import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PLAN_LABEL, type AccessStatus, type PlatformOrgDTO } from "@aeoncare/shared";
import { api } from "../../lib/api.js";
import { useAuth } from "../../state/authStore.js";
import { InvoiceRegisterCard, InvoiceSettingsCard } from "./PlatformInvoices.js";

const STATUS: Record<AccessStatus, { label: string; cls: string }> = {
  trialing: { label: "Trial", cls: "bg-primary-soft text-primary" },
  active: { label: "Paying", cls: "bg-[#E5F3EC] text-sage" },
  grace: { label: "Grace", cls: "bg-[#FFF4E0] text-[#8A5A00]" },
  read_only: { label: "Read-only", cls: "bg-[#FBE9E7] text-coral" },
  free: { label: "Free", cls: "bg-[#EEF0F3] text-slate-600" },
};
const shortDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");

type Action = { action: "make_free" } | { action: "end_free" } | { action: "extend_trial"; days: number };

/** The product owner's list of every business using the product. */
export function PlatformPage() {
  const { me } = useAuth();
  const qc = useQueryClient();
  const orgs = useQuery({ queryKey: ["platform", "orgs"], queryFn: () => api.get<PlatformOrgDTO[]>("/platform/orgs"), enabled: !!me?.user.isPlatformAdmin });
  const [error, setError] = useState<string | null>(null);
  const [setup, setSetup] = useState<{ org: string; link: string; copied?: boolean } | null>(null);
  const makeLink = useMutation({
    mutationFn: (o: PlatformOrgDTO) => api.post<{ link: string }>(`/platform/orgs/${o.id}/setup-link`, {}).then((r) => ({ org: o.name, link: r.link })),
    onSuccess: (r) => {
      setError(null);
      setSetup(r);
    },
    onError: (e) => setError((e as Error).message),
  });
  const act = useMutation({
    mutationFn: ({ id, a }: { id: number; a: Action }) => api.patch(`/platform/orgs/${id}`, a),
    onSuccess: () => {
      setError(null);
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
    onError: (e) => setError((e as Error).message),
  });

  if (!me?.user.isPlatformAdmin) {
    return <div className="mx-3 mt-3 rounded-xl border border-line bg-surface p-10 text-center text-sm text-muted">Page not found.</div>;
  }
  const list = orgs.data ?? [];
  const counts = list.reduce<Record<string, number>>((m, o) => ((m[o.status] = (m[o.status] ?? 0) + 1), m), {});

  return (
    <div className="mx-3 mt-3 flex flex-col gap-3 pb-8">
      <div className="rounded-xl border border-line bg-surface px-4 py-3">
        <p className="text-xs text-muted">Product admin</p>
        <h1 className="mt-0.5 text-lg font-bold text-ink">All businesses</h1>
        <p className="mt-1 text-xs text-muted">
          {list.length} total · {(Object.keys(STATUS) as AccessStatus[]).map((s) => `${counts[s] ?? 0} ${STATUS[s].label.toLowerCase()}`).join(" · ")}
        </p>
      </div>
      {error ? <p className="rounded-lg bg-[#FBE9E7] px-4 py-2 text-sm text-[#A8382C]">{error}</p> : null}
      {setup ? (
        <div className="rounded-xl border border-primary/30 bg-primary-soft px-4 py-3 text-sm">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">Owner setup link for {setup.org}</p>
              <p className="mt-0.5 text-xs text-muted">
                Valid 7 days, works once. Open it (signed out, or in a private window) or send it to the owner: they choose their name, email and password. Making a new link stops this one.
              </p>
              <code className="mt-2 block break-all rounded-md bg-surface px-2 py-1.5 text-xs text-ink">{setup.link}</code>
            </div>
            <button type="button" onClick={() => setSetup(null)} aria-label="Close" className="text-muted hover:text-ink">
              ✕
            </button>
          </div>
          <button
            type="button"
            onClick={() => void navigator.clipboard.writeText(setup.link).then(() => setSetup({ ...setup, copied: true }))}
            className="mt-2 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-dark"
          >
            {setup.copied ? "Copied ✓" : "Copy link"}
          </button>
        </div>
      ) : null}
      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full min-w-[960px] text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-slate-600">
              {["Business", "Owner", "Plan", "Status", "Trial ends", "Paid until", "Team", "Orders", "Joined", ""].map((h) => (
                <th key={h} className="border-b border-line bg-tablehead px-3 py-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orgs.isLoading ? (
              <tr>
                <td colSpan={10} className="px-3 py-8 text-center text-muted">
                  Loading…
                </td>
              </tr>
            ) : null}
            {list.map((o) => (
              <tr key={o.id} className="border-b border-line last:border-0">
                <td className="px-3 py-2.5">
                  <span className="font-medium text-ink">{o.name}</span>
                  <span className="block text-xs capitalize text-muted">{o.industry}</span>
                </td>
                <td className="px-3 py-2.5 text-muted">
                  {o.needsOwnerSetup ? (
                    <button type="button" disabled={makeLink.isPending} onClick={() => makeLink.mutate(o)} className="rounded-md bg-[#FFF4E0] px-2 py-0.5 text-xs font-semibold text-[#8A5A00] hover:underline">
                      No login · Get setup link
                    </button>
                  ) : (
                    (o.ownerEmail ?? "—")
                  )}
                </td>
                <td className="px-3 py-2.5">{PLAN_LABEL[o.plan]}</td>
                <td className="px-3 py-2.5">
                  <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${STATUS[o.status].cls}`}>{STATUS[o.status].label}</span>
                  {o.subscriptionStatus ? <span className="ml-1 text-xs text-muted">{o.subscriptionStatus}</span> : null}
                </td>
                <td className="px-3 py-2.5">{o.plan === "trial" ? shortDate(o.trialEndsAt) : "—"}</td>
                <td className="px-3 py-2.5">{shortDate(o.paidUntil)}</td>
                <td className="num px-3 py-2.5">{o.users}</td>
                <td className="num px-3 py-2.5">{o.rentouts}</td>
                <td className="px-3 py-2.5">{shortDate(o.createdAt)}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right">
                  {o.plan === "trial" ? (
                    <>
                      <button type="button" disabled={act.isPending} onClick={() => act.mutate({ id: o.id, a: { action: "extend_trial", days: 14 } })} className="mr-3 text-xs font-semibold text-primary hover:underline">
                        +14 days
                      </button>
                    </>
                  ) : null}
                  {o.plan === "free" ? (
                    <button type="button" disabled={act.isPending || o.id === me.organization.id} onClick={() => act.mutate({ id: o.id, a: { action: "end_free" } })} className="text-xs font-semibold text-coral hover:underline disabled:opacity-40">
                      End free
                    </button>
                  ) : (
                    <button type="button" disabled={act.isPending} onClick={() => act.mutate({ id: o.id, a: { action: "make_free" } })} className="text-xs font-semibold text-primary hover:underline">
                      Make free
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <InvoiceRegisterCard />
      <InvoiceSettingsCard />
    </div>
  );
}
