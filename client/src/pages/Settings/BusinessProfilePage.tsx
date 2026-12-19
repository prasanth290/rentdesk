import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { INDUSTRIES, PASSWORD_MIN, ROLE_LABEL } from "@aeoncare/shared";
import { FloatInput, FloatSelect, btn } from "../../components/form/Float.js";
import { api } from "../../lib/api.js";
import { ME_KEY, useAuth } from "../../state/authStore.js";

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <h2 className="text-sm font-bold text-ink">{title}</h2>
      {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Business profile (owner only can edit) and the signed-in user's own password. */
export function BusinessProfilePage() {
  const { me, can } = useAuth();
  const qc = useQueryClient();
  const org = me!.organization;
  const [name, setName] = useState(org.name);
  const [industry, setIndustry] = useState(org.industry);
  const [orgMsg, setOrgMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const editable = can("org.manage");

  async function saveOrg(e: FormEvent) {
    e.preventDefault();
    setOrgMsg(null);
    try {
      await api.patch("/org", { name, industry });
      await qc.invalidateQueries({ queryKey: ME_KEY });
      setOrgMsg({ ok: true, text: "Saved" });
    } catch (err) {
      setOrgMsg({ ok: false, text: err instanceof Error ? err.message : "Could not save" });
    }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    try {
      await api.post("/auth/change-password", pw);
      setPw({ currentPassword: "", newPassword: "" });
      setPwMsg({ ok: true, text: "Password changed. Other devices were signed out." });
    } catch (err) {
      setPwMsg({ ok: false, text: err instanceof Error ? err.message : "Could not change password" });
    }
  }

  return (
    <div className="mx-3 mt-3 flex max-w-3xl flex-col gap-3 pb-6">
      <div className="rounded-xl border border-line bg-surface px-4 py-3">
        <p className="text-xs text-muted">
          <Link to="/settings" className="font-semibold text-primary hover:underline">
            Settings
          </Link>{" "}
          › Business
        </p>
        <h1 className="mt-0.5 text-lg font-bold text-ink">Business profile</h1>
      </div>

      <Card title="Business" subtitle={editable ? "Shown in the menu and on documents." : "Only the owner can change these."}>
        <form onSubmit={saveOrg} className="grid gap-5 sm:grid-cols-2">
          <FloatInput label="Business name" required value={name} disabled={!editable} onChange={(e) => setName(e.target.value)} />
          <FloatSelect label="Industry" value={industry} disabled={!editable} onChange={(e) => setIndustry(e.target.value)}>
            {INDUSTRIES.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </FloatSelect>
          <p className="text-xs text-muted sm:col-span-2">
            Plan: <strong className="capitalize text-ink">{org.plan}</strong>
            {org.trialEndsAt ? ` · trial ends ${new Date(org.trialEndsAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}` : ""}
          </p>
          {editable ? (
            <div className="flex items-center gap-3 sm:col-span-2">
              <button type="submit" disabled={!name.trim()} className={btn.primary}>
                Save
              </button>
              {orgMsg ? <span className={orgMsg.ok ? "text-sm text-[#1F8A3A]" : "text-sm text-coral"}>{orgMsg.text}</span> : null}
            </div>
          ) : null}
        </form>
      </Card>

      <Card title="Your account" subtitle={`${me!.user.name} · ${me!.user.email} · ${ROLE_LABEL[me!.user.role]}`}>
        <form onSubmit={changePassword} className="grid gap-5 sm:grid-cols-2">
          <FloatInput label="Current password" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
          <FloatInput label={`New password (${PASSWORD_MIN}+ characters)`} type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
          <div className="flex items-center gap-3 sm:col-span-2">
            <button type="submit" disabled={!pw.currentPassword || pw.newPassword.length < PASSWORD_MIN} className={btn.outline}>
              Change password
            </button>
            {pwMsg ? <span className={pwMsg.ok ? "text-sm text-[#1F8A3A]" : "text-sm text-coral"}>{pwMsg.text}</span> : null}
          </div>
        </form>
      </Card>
    </div>
  );
}
