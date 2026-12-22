import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { GST_STATES, gstinState, INDUSTRIES, PASSWORD_MIN, ROLE_LABEL, suggestNumberPrefix } from "@aeoncare/shared";
import { FloatInput, FloatSelect, btn } from "../../components/form/Float.js";
import { api } from "../../lib/api.js";
import { ME_KEY, useAuth } from "../../state/authStore.js";
import { OrgLogo } from "../../components/OrgLogo.js";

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
  const [code, setCode] = useState(org.numberPrefix ?? "");
  const [details, setDetails] = useState({ address: org.address ?? "", phone: org.phone ?? "", email: org.email ?? "", gstNumber: org.gstNumber ?? "", state: org.state ?? "" });
  const [logoMsg, setLogoMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const logoInput = useRef<HTMLInputElement>(null);
  const [orgMsg, setOrgMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const editable = can("org.manage");

  async function saveOrg(e: FormEvent) {
    e.preventDefault();
    setOrgMsg(null);
    try {
      const codeChanged = code.trim() && code.trim().toUpperCase() !== (org.numberPrefix ?? "");
      await api.patch("/org", { name, industry, ...details, ...(codeChanged ? { numberPrefix: code.trim().toUpperCase() } : {}) });
      await qc.invalidateQueries({ queryKey: ME_KEY });
      setOrgMsg({ ok: true, text: "Saved" });
    } catch (err) {
      setOrgMsg({ ok: false, text: err instanceof Error ? err.message : "Could not save" });
    }
  }

  async function uploadLogo(file: File | undefined) {
    if (!file) return;
    setLogoMsg(null);
    if (file.size > 2 * 1024 * 1024) return setLogoMsg({ ok: false, text: "Logo must be under 2 MB" });
    setLogoBusy(true);
    try {
      await api.upload("/org/logo", file, "logo");
      await qc.invalidateQueries({ queryKey: ME_KEY });
      setLogoMsg({ ok: true, text: "Logo updated" });
    } catch (err) {
      setLogoMsg({ ok: false, text: err instanceof Error ? err.message : "Could not upload the logo" });
    } finally {
      setLogoBusy(false);
    }
  }

  async function removeLogo() {
    setLogoMsg(null);
    try {
      await api.delete("/org/logo");
      await qc.invalidateQueries({ queryKey: ME_KEY });
    } catch (err) {
      setLogoMsg({ ok: false, text: err instanceof Error ? err.message : "Could not remove the logo" });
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
          <FloatInput
            label="Address (for receipts)"
            className="sm:col-span-2"
            value={details.address}
            disabled={!editable}
            onChange={(e) => setDetails({ ...details, address: e.target.value })}
          />
          <FloatInput label="Phone" inputMode="tel" value={details.phone} disabled={!editable} onChange={(e) => setDetails({ ...details, phone: e.target.value })} />
          <FloatInput label="Email" type="email" value={details.email} disabled={!editable} onChange={(e) => setDetails({ ...details, email: e.target.value })} />
          <FloatInput
            label="GSTIN (optional)"
            value={details.gstNumber}
            disabled={!editable}
            maxLength={15}
            onChange={(e) => {
              const gstNumber = e.target.value.toUpperCase();
              setDetails({ ...details, gstNumber, state: gstinState(gstNumber) ?? details.state });
            }}
          />
          <FloatSelect
            label="State"
            alwaysFloat
            value={details.state}
            disabled={!editable || !!gstinState(details.gstNumber)}
            onChange={(e) => setDetails({ ...details, state: e.target.value })}
          >
            <option value="">Select state</option>
            {GST_STATES.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </FloatSelect>
          <div className="sm:col-span-2">
            <FloatInput
              label="Order number code"
              value={code}
              maxLength={4}
              disabled={!editable}
              placeholder={org.numberPrefix === "" ? "None" : suggestNumberPrefix(name)}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            />
            <p className="mt-1 text-xs text-muted">
              {(() => {
                const c = code.trim() || (org.numberPrefix === "" ? "" : suggestNumberPrefix(name));
                const eg = c ? `${c}-R100001, ${c}-Q100001` : "R100001, Q100001";
                return `Your orders and quotations are numbered like ${eg}. 2 to 4 letters or digits; changing it only affects new numbers.`;
              })()}
            </p>
          </div>
          <p className="text-xs text-muted sm:col-span-2">
            Plan: <strong className="capitalize text-ink">{org.plan}</strong>
            {org.plan === "trial" && org.trialEndsAt ? ` · trial ends ${new Date(org.trialEndsAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}` : ""}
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

      <Card title="Logo" subtitle={editable ? "PNG or JPG, square works best, up to 2 MB. Shown in the menu and on receipts." : "Shown in the menu and on receipts."}>
        <div className="flex items-center gap-4">
          <OrgLogo name={org.name} logoUrl={org.logoUrl} size={64} className="ring-1 ring-line" />
          {editable ? (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={logoBusy} onClick={() => logoInput.current?.click()} className={btn.outline}>
                {logoBusy ? "Uploading…" : org.logoUrl ? "Change logo" : "Upload logo"}
              </button>
              {org.logoUrl ? (
                <button type="button" onClick={() => void removeLogo()} className="text-sm font-medium text-coral hover:underline">
                  Remove
                </button>
              ) : null}
              <input
                ref={logoInput}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                data-testid="logo-input"
                onChange={(e) => {
                  void uploadLogo(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              {logoMsg ? <span className={logoMsg.ok ? "text-sm text-[#1F8A3A]" : "text-sm text-coral"}>{logoMsg.text}</span> : null}
            </div>
          ) : null}
        </div>
      </Card>

      <Card title="Your account" subtitle={`${me!.user.name} · ${me!.user.email} · ${(me!.user.customRole?.name ?? ROLE_LABEL[me!.user.role])}`}>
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
