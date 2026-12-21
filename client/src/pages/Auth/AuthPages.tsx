import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { INDUSTRIES, PASSWORD_MIN, PRODUCT, ROLE_LABEL, type MeDTO, type Role } from "@aeoncare/shared";
import { FloatInput, FloatSelect } from "../../components/form/Float.js";
import { api } from "../../lib/api.js";
import { useAuth } from "../../state/authStore.js";

/* ---------------------------------------------------------------------------
 * Layout: brand panel on the left (hidden on phones), form on the right.
 * ------------------------------------------------------------------------- */

export function ProductMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <rect width="40" height="40" rx="10" fill="#1E4882" />
      <path d="M11 27V13h9.5a5 5 0 0 1 0 10H15" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m20 23 6 4" stroke="#7DD3A8" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

const POINTS = [
  { title: "Never double-book", text: "Live availability across every branch, on a calendar your whole team shares." },
  { title: "Know who owes what", text: "Deposits, payments and balances on every order, with receipts in one click." },
  { title: "See what earns", text: "Profit & loss and asset utilisation reports that update as you work." },
];

function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · ${PRODUCT.name}`;
  }, [title]);
  return (
    <div className="flex min-h-screen bg-background">
      <aside className="relative hidden w-[44%] max-w-xl flex-col justify-between overflow-hidden bg-[#13305A] p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-[#7DD3A8]/10" />
        <div className="relative flex items-center gap-3">
          <ProductMark />
          <span className="text-xl font-bold tracking-tight">{PRODUCT.name}</span>
        </div>
        <div className="relative">
          <h2 className="max-w-md text-3xl font-bold leading-tight">Run your rental business from one place.</h2>
          <ul className="mt-8 space-y-5">
            {POINTS.map((p) => (
              <li key={p.title} className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#7DD3A8]/20 text-[#7DD3A8]">✓</span>
                <span>
                  <span className="block font-semibold">{p.title}</span>
                  <span className="block text-sm text-white/70">{p.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/50">{PRODUCT.tagline}</p>
      </aside>

      <main className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <ProductMark size={32} />
            <span className="text-lg font-bold text-primary">{PRODUCT.name}</span>
          </div>
          <h1 className="text-2xl font-bold text-ink">{title}</h1>
          {subtitle ? <p className="mt-1.5 text-sm text-muted">{subtitle}</p> : null}
          <div className="mt-6">{children}</div>
          {footer ? <div className="mt-6 text-center text-sm text-muted">{footer}</div> : null}
          <p className="mt-10 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted">
            <Link to="/" className="hover:text-ink">Home</Link>
            <Link to="/pricing" className="hover:text-ink">Pricing</Link>
            <Link to="/terms" className="hover:text-ink">Terms</Link>
            <Link to="/privacy" className="hover:text-ink">Privacy</Link>
            <Link to="/refund-policy" className="hover:text-ink">Refunds</Link>
            <Link to="/contact" className="hover:text-ink">Contact</Link>
          </p>
        </div>
      </main>
    </div>
  );
}

const submitBtn =
  "flex h-11 w-full items-center justify-center rounded-lg bg-primary text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60";

function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg border border-coral/30 bg-coral/5 px-3 py-2 text-sm text-coral">
      {message}
    </p>
  );
}

function PasswordInput({ label = "Password", value, onChange, autoComplete }: { label?: string; value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <FloatInput label={label} required type={show ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} className="[&_input]:pr-16" />
      <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-2 rounded px-2 py-1 text-xs font-semibold text-primary hover:bg-primary-soft">
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
}

function useSubmit(run: () => Promise<MeDTO>) {
  const { signedIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const me = await run();
      signedIn(me);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && !from.startsWith("/login") ? from : "/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }
  return { submit, error, busy };
}

/** Signed-in users who open /login etc. go straight to the app. */
function GuestOnly({ children }: { children: ReactNode }) {
  const { me, loading } = useAuth();
  if (loading) return null;
  if (me) return <Navigate to="/" replace />;
  return <>{children}</>;
}

/* ---------------------------------------------------------------------------
 * Pages
 * ------------------------------------------------------------------------- */

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { submit, error, busy } = useSubmit(() => api.post<MeDTO>("/auth/login", { email, password }));
  return (
    <GuestOnly>
      <AuthLayout
        title="Sign in"
        subtitle={`Welcome back to ${PRODUCT.name}.`}
        footer={
          <>
            New here?{" "}
            <Link to="/signup" className="font-semibold text-primary hover:underline">
              Create a business account
            </Link>
          </>
        }
      >
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          <ErrorBox message={error} />
          <FloatInput label="Email" required type="email" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
          <PasswordInput value={password} onChange={setPassword} autoComplete="current-password" />
          <div className="-mt-2 text-right">
            <Link to="/forgot-password" className="text-sm font-semibold text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <button type="submit" disabled={busy || !email || !password} className={submitBtn}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </AuthLayout>
    </GuestOnly>
  );
}

export function SignupPage() {
  const [f, setF] = useState({ businessName: "", industry: "", name: "", email: "", password: "" });
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const { submit, error, busy } = useSubmit(() => api.post<MeDTO>("/auth/signup", { ...f, industry: f.industry || "general" }));
  const short = f.password.length > 0 && f.password.length < PASSWORD_MIN;
  return (
    <GuestOnly>
      <AuthLayout
        title="Create your business account"
        subtitle="Free for 14 days. No card needed."
        footer={
          <>
            Already have an account?{" "}
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Sign in
            </Link>
          </>
        }
      >
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          <ErrorBox message={error} />
          <FloatInput label="Business name" required autoFocus autoComplete="organization" value={f.businessName} onChange={(e) => set("businessName")(e.target.value)} />
          <FloatSelect label="What do you rent out?" value={f.industry} onChange={(e) => set("industry")(e.target.value)}>
            <option value="" />
            {INDUSTRIES.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </FloatSelect>
          <FloatInput label="Your name" required autoComplete="name" value={f.name} onChange={(e) => set("name")(e.target.value)} />
          <FloatInput label="Work email" required type="email" autoComplete="email" value={f.email} onChange={(e) => set("email")(e.target.value)} />
          <div>
            <PasswordInput value={f.password} onChange={set("password")} autoComplete="new-password" />
            <p className={short ? "mt-1 text-xs text-coral" : "mt-1 text-xs text-muted"}>At least {PASSWORD_MIN} characters.</p>
          </div>
          <button type="submit" disabled={busy || !f.businessName || !f.name || !f.email || f.password.length < PASSWORD_MIN} className={submitBtn}>
            {busy ? "Setting up your account…" : "Create account"}
          </button>
          <p className="text-center text-xs text-muted">We'll set up a main branch and starter categories for you — you can change them any time.</p>
          <p className="text-center text-xs text-muted">
            By creating an account you agree to the{" "}
            <Link to="/terms" target="_blank" className="font-semibold text-primary hover:underline">Terms of Service</Link> and{" "}
            <Link to="/privacy" target="_blank" className="font-semibold text-primary hover:underline">Privacy Policy</Link>.
          </p>
        </form>
      </AuthLayout>
    </GuestOnly>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.post("/auth/forgot-password", { email });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }
  return (
    <GuestOnly>
      <AuthLayout
        title="Reset your password"
        subtitle={sent ? undefined : "Enter your account email and we'll send you a link to choose a new password."}
        footer={
          <Link to="/login" className="font-semibold text-primary hover:underline">
            ← Back to sign in
          </Link>
        }
      >
        {sent ? (
          <div className="rounded-lg border border-line bg-surface p-4 text-sm text-ink">
            If <strong>{email}</strong> has an account, a reset link is on its way. It works for 24 hours.
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
            <ErrorBox message={error} />
            <FloatInput label="Email" required type="email" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
            <button type="submit" disabled={busy || !email} className={submitBtn}>
              {busy ? "Sending…" : "Send reset link"}
            </button>
          </form>
        )}
      </AuthLayout>
    </GuestOnly>
  );
}

interface LinkInfo {
  name: string;
  email: string | null;
  role: Role;
  roleName?: string | null;
  organizationName: string;
}

function useLinkInfo(type: "invite" | "setup" | "reset", token: string | undefined) {
  return useQuery({
    queryKey: ["auth-link", type, token],
    queryFn: () => api.get<LinkInfo>(`/auth/link/${type}/${token}`),
    enabled: !!token,
    retry: false,
  });
}

function BadLink({ message }: { message: string }) {
  return (
    <AuthLayout
      title="This link doesn't work"
      footer={
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Go to sign in
        </Link>
      }
    >
      <ErrorBox message={message} />
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const { token } = useParams();
  const info = useLinkInfo("reset", token);
  const [password, setPassword] = useState("");
  const { submit, error, busy } = useSubmit(() => api.post<MeDTO>("/auth/reset-password", { token, password }));
  if (info.isLoading) return null;
  if (info.error) return <BadLink message={(info.error as Error).message} />;
  return (
    <AuthLayout title="Choose a new password" subtitle={info.data?.email ? `For ${info.data.email}` : undefined}>
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <ErrorBox message={error} />
        <PasswordInput label="New password" value={password} onChange={setPassword} autoComplete="new-password" />
        <button type="submit" disabled={busy || password.length < PASSWORD_MIN} className={submitBtn}>
          {busy ? "Saving…" : "Save and sign in"}
        </button>
        <p className="text-center text-xs text-muted">You'll be signed out on other devices.</p>
      </form>
    </AuthLayout>
  );
}

export function InvitePage() {
  const { token } = useParams();
  const info = useLinkInfo("invite", token);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  useEffect(() => {
    if (info.data && !name) setName(info.data.name);
  }, [info.data, name]);
  const { submit, error, busy } = useSubmit(() => api.post<MeDTO>("/auth/accept-invite", { token, name, password }));
  if (info.isLoading) return null;
  if (info.error) return <BadLink message={(info.error as Error).message} />;
  const d = info.data!;
  return (
    <AuthLayout title={`Join ${d.organizationName}`} subtitle={`You've been invited as ${d.roleName ?? ROLE_LABEL[d.role] ?? d.role}. Set a password to finish.`}>
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <ErrorBox message={error} />
        <FloatInput label="Email" value={d.email ?? ""} disabled readOnly />
        <FloatInput label="Your name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        <div>
          <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" />
          <p className="mt-1 text-xs text-muted">At least {PASSWORD_MIN} characters.</p>
        </div>
        <button type="submit" disabled={busy || !name || password.length < PASSWORD_MIN} className={submitBtn}>
          {busy ? "Joining…" : "Join and sign in"}
        </button>
      </form>
    </AuthLayout>
  );
}

export function SetupPage() {
  const { token } = useParams();
  const info = useLinkInfo("setup", token);
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const { submit, error, busy } = useSubmit(() => api.post<MeDTO>("/auth/setup", { token, ...f }));
  if (info.isLoading) return null;
  if (info.error) return <BadLink message={(info.error as Error).message} />;
  return (
    <AuthLayout title={`Claim ${info.data!.organizationName}`} subtitle="Create the owner login for this business. You can invite your team afterwards.">
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <ErrorBox message={error} />
        <FloatInput label="Your name" required autoFocus autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <FloatInput label="Email" required type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <div>
          <PasswordInput value={f.password} onChange={(v) => setF({ ...f, password: v })} autoComplete="new-password" />
          <p className="mt-1 text-xs text-muted">At least {PASSWORD_MIN} characters.</p>
        </div>
        <button type="submit" disabled={busy || !f.name || !f.email || f.password.length < PASSWORD_MIN} className={submitBtn}>
          {busy ? "Creating…" : "Create owner login"}
        </button>
      </form>
    </AuthLayout>
  );
}
