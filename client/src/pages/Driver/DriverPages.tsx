import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { addDays, formatCentsINR, PRODUCT, todayInKolkata, toCents, type DriverJobDTO, type HandoverDTO, type JobKind, type PaymentMode, formatTime12 } from "@aeoncare/shared";
import { initials, useAuth } from "../../state/authStore.js";
import { useAssignDriver, useAssignees, useCompleteHandover, useDriverJob, useDriverJobs, type JobScope } from "../../hooks/useDriver.js";
import { SignaturePad, type SignaturePadHandle } from "../../components/form/SignaturePad.js";
import { BusinessProfilePage } from "../Settings/BusinessProfilePage.js";

// ---------------------------------------------------------------------------
// Helpers

const iso = (d: Date) => d.toISOString().slice(0, 10);
const todayIso = () => iso(todayInKolkata());
const shiftIso = (day: string, n: number) => iso(addDays(new Date(`${day}T00:00:00Z`), n));
const dayLabel = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const shortDate = (isoStr: string) => new Date(isoStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

const mapUrl = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
const telUrl = (mobile: string) => `tel:${mobile.replace(/[^\d+]/g, "")}`;

const KIND: Record<JobKind, { label: string; cls: string }> = {
  delivery: { label: "Deliver", cls: "bg-primary-soft text-primary" },
  pickup: { label: "Pick up", cls: "bg-[#E5F3EC] text-sage" },
};

const MODES: { value: PaymentMode; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank" },
  { value: "cheque", label: "Cheque" },
  { value: "other", label: "Other" },
];

const Svg = ({ children, size = 18 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);
const PhoneIcon = () => (
  <Svg>
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />
  </Svg>
);
const PinIcon = () => (
  <Svg>
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </Svg>
);
const BackIcon = () => (
  <Svg size={20}>
    <path d="m15 18-6-6 6-6" />
  </Svg>
);

// ---------------------------------------------------------------------------
// Layout: a phone-first page with its own top bar (no sidebar).

function DriverShell({ title, back, children, footer }: { title: string; back?: string; children: ReactNode; footer?: ReactNode }) {
  const { me, signOut } = useAuth();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const isDriver = me?.user.role === "driver";
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen max-w-xl flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-2 bg-[#13305A] px-3 py-3 text-white shadow">
          {back ? (
            <button type="button" onClick={() => navigate(back)} className="-ml-1 rounded-lg p-1.5 hover:bg-white/10" aria-label="Back">
              <BackIcon />
            </button>
          ) : null}
          <div className="mr-auto min-w-0">
            <p className="truncate text-[11px] font-medium uppercase tracking-wider text-white/60">{me?.organization.name ?? PRODUCT.name}</p>
            <h1 className="truncate text-base font-semibold">{title}</h1>
          </div>
          {!isDriver && !back ? (
            <Link to="/" className="rounded-lg border border-white/25 px-2.5 py-1 text-xs font-medium hover:bg-white/10">
              Full app
            </Link>
          ) : null}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenu((m) => !m)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-sm font-semibold"
              aria-label="Account"
            >
              {initials(me?.user.name ?? "?")}
            </button>
            {menu ? (
              <div className="absolute right-0 top-11 w-48 overflow-hidden rounded-xl bg-surface text-sm text-ink shadow-lg ring-1 ring-black/5">
                <p className="border-b border-line px-3 py-2">
                  <span className="block font-medium">{me?.user.name}</span>
                  <span className="text-xs capitalize text-muted">{me?.user.role}</span>
                </p>
                <Link to="/driver/account" className="block px-3 py-2.5 hover:bg-background" onClick={() => setMenu(false)}>
                  Change password
                </Link>
                <button type="button" className="block w-full px-3 py-2.5 text-left text-coral hover:bg-background" onClick={() => void signOut()}>
                  Sign out
                </button>
              </div>
            ) : null}
          </div>
        </header>
        <main className="flex-1 px-3 pb-28 pt-3">{children}</main>
        {footer ? (
          <div className="sticky bottom-0 z-10 border-t border-line bg-surface/95 px-3 py-3 backdrop-blur [padding-bottom:max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Job list

export function DriverJobsPage() {
  const { me } = useAuth();
  const isDriver = me?.user.role === "driver";
  const [params, setParams] = useSearchParams();
  const day = params.get("date") ?? todayIso();
  const scope = (isDriver ? "mine" : (params.get("scope") as JobScope | null) ?? "all") as JobScope;
  const [kind, setKind] = useState<"all" | JobKind>("all");
  const jobs = useDriverJobs(day, scope);

  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (v === null) next.delete(k);
    else next.set(k, v);
    setParams(next, { replace: true });
  };

  const list = jobs.data ?? [];
  const counts = { all: list.length, delivery: list.filter((j) => j.kind === "delivery").length, pickup: list.filter((j) => j.kind === "pickup").length };
  const shown = kind === "all" ? list : list.filter((j) => j.kind === kind);
  const today = todayIso();

  return (
    <DriverShell title={isDriver ? "My jobs" : "Deliveries & pickups"}>
      {/* Day picker */}
      <div className="flex items-center gap-1.5">
        {[
          { d: shiftIso(today, -1), l: "Yesterday" },
          { d: today, l: "Today" },
          { d: shiftIso(today, 1), l: "Tomorrow" },
        ].map(({ d, l }) => (
          <button
            key={d}
            type="button"
            onClick={() => set("date", d === today ? null : d)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${day === d ? "bg-primary text-white" : "bg-surface text-ink ring-1 ring-line"}`}
          >
            {l}
          </button>
        ))}
        {/* Compact calendar button: an invisible date input sits over it so the phone's own picker opens. */}
        <label
          className={`relative ml-auto flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium ring-1 ${
            [shiftIso(today, -1), today, shiftIso(today, 1)].includes(day) ? "bg-surface text-ink ring-line" : "bg-primary text-white ring-primary"
          }`}
        >
          <Svg size={16}>
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M16 3v4M8 3v4M3 10h18" />
          </Svg>
          {[shiftIso(today, -1), today, shiftIso(today, 1)].includes(day) ? null : <span>{shortDate(`${day}T00:00:00Z`)}</span>}
          <span className="sr-only">Pick a date</span>
          <input
            type="date"
            value={day}
            onClick={(e) => (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.()}
            onChange={(e) => e.target.value && set("date", e.target.value === today ? null : e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      </div>
      <p className="mt-2 text-xs text-muted">
        Showing what's due by <span className="font-medium text-ink">{dayLabel(day)}</span>, including anything late.
      </p>

      {/* Office view: whose jobs */}
      {!isDriver ? (
        <div className="mt-3 grid grid-cols-3 rounded-xl bg-surface p-1 text-sm ring-1 ring-line">
          {(["all", "mine", "unassigned"] as JobScope[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => set("scope", s === "all" ? null : s)}
              className={`rounded-lg py-1.5 font-medium capitalize ${scope === s ? "bg-primary-soft text-primary" : "text-muted"}`}
            >
              {s === "all" ? "Everyone" : s === "mine" ? "Mine" : "No driver"}
            </button>
          ))}
        </div>
      ) : null}

      {/* Kind filter */}
      <div className="mt-3 flex gap-2">
        {(["all", "delivery", "pickup"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={`flex-1 rounded-xl py-2 text-sm font-medium ring-1 ${kind === k ? "bg-ink text-white ring-ink" : "bg-surface text-ink ring-line"}`}
          >
            {k === "all" ? "All" : k === "delivery" ? "Deliveries" : "Pickups"} <span className="opacity-70">{counts[k]}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-col gap-2.5">
        {jobs.isLoading ? <p className="py-10 text-center text-sm text-muted">Loading jobs…</p> : null}
        {jobs.isError ? <p className="py-10 text-center text-sm text-coral">{(jobs.error as Error).message}</p> : null}
        {jobs.isSuccess && shown.length === 0 ? (
          <div className="rounded-2xl bg-surface px-4 py-12 text-center ring-1 ring-line">
            <p className="text-base font-semibold text-ink">Nothing to do</p>
            <p className="mt-1 text-sm text-muted">{isDriver ? "No jobs are assigned to you for this day." : "No deliveries or pickups are due for this day."}</p>
          </div>
        ) : null}
        {shown.map((j) => (
          <JobCard key={`${j.kind}-${j.rentoutId}`} job={j} showDriver={!isDriver} />
        ))}
      </div>
    </DriverShell>
  );
}

function JobCard({ job, showDriver }: { job: DriverJobDTO; showDriver: boolean }) {
  return (
    <article className="overflow-hidden rounded-2xl bg-surface shadow-sm ring-1 ring-line">
      <Link to={`/driver/${job.rentoutId}`} className="block px-4 pb-3 pt-3.5 active:bg-background">
        <div className="flex items-center gap-2">
          <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${KIND[job.kind].cls}`}>{KIND[job.kind].label}</span>
          {job.late ? <span className="rounded-md bg-[#FBE9E7] px-2 py-0.5 text-xs font-semibold text-coral">Late · {shortDate(job.dueDate)}</span> : null}
          {job.dueTime ? <span className="rounded-md bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">{formatTime12(job.dueTime)}</span> : null}
          <span className="ml-auto text-xs font-medium text-muted">{job.rentoutId}</span>
        </div>
        <h2 className="mt-2 text-base font-semibold text-ink">{job.customerName}</h2>
        {job.address ? <p className="mt-0.5 line-clamp-2 text-sm text-muted">{job.address}</p> : <p className="mt-0.5 text-sm italic text-muted">No address on this order</p>}
        <p className="mt-2 line-clamp-1 text-sm text-ink">
          <span className="font-medium">{job.itemCount} item{job.itemCount === 1 ? "" : "s"}</span>
          {job.itemsSummary ? <span className="text-muted"> · {job.itemsSummary}</span> : null}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-muted">
          {job.balanceDueCents > 0 ? <span className="font-semibold text-amber">Collect {formatCentsINR(job.balanceDueCents)}</span> : null}
          {showDriver ? <span>{job.driverName ? `Driver: ${job.driverName}` : "No driver yet"}</span> : null}
          {job.status === "Partially delivered" ? <span>Partly delivered</span> : null}
        </div>
      </Link>
      <div className="grid grid-cols-2 border-t border-line text-sm font-medium">
        {job.customerMobile ? (
          <a href={telUrl(job.customerMobile)} className="flex items-center justify-center gap-1.5 py-2.5 text-primary active:bg-background">
            <PhoneIcon /> Call
          </a>
        ) : (
          <span className="flex items-center justify-center gap-1.5 py-2.5 text-slate-300">
            <PhoneIcon /> No phone
          </span>
        )}
        {job.address ? (
          <a href={mapUrl(job.address)} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 border-l border-line py-2.5 text-primary active:bg-background">
            <PinIcon /> Directions
          </a>
        ) : (
          <span className="flex items-center justify-center gap-1.5 border-l border-line py-2.5 text-slate-300">
            <PinIcon /> No address
          </span>
        )}
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// One job: check items, collect money, take photos, get a signature.

export function DriverJobPage() {
  const { id } = useParams();
  const { me, can } = useAuth();
  const isDriver = me?.user.role === "driver";
  const job = useDriverJob(id);
  const [done, setDone] = useState<string | null>(null);

  if (job.isLoading) return <DriverShell title="Job" back="/driver"><p className="py-10 text-center text-sm text-muted">Loading…</p></DriverShell>;
  if (job.isError || !job.data) {
    return (
      <DriverShell title="Job" back="/driver">
        <p className="py-10 text-center text-sm text-coral">{(job.error as Error | null)?.message ?? "Job not found"}</p>
      </DriverShell>
    );
  }
  const j = job.data;
  const actionable = ["Upcoming", "Postponed", "Partially delivered", "Delivered", "Ongoing", "Overdue"].includes(j.status);

  if (done) {
    return (
      <DriverShell title={j.rentoutId} back="/driver">
        <div className="mt-6 rounded-2xl bg-surface px-5 py-10 text-center shadow-sm ring-1 ring-line">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E5F3EC] text-sage">
            <Svg size={28}>
              <path d="m5 12 5 5 9-10" />
            </Svg>
          </div>
          <p className="mt-4 text-lg font-semibold text-ink">{done}</p>
          <p className="mt-1 text-sm text-muted">The office can see it now.</p>
          <Link to="/driver" className="mt-6 inline-block rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white">
            Back to jobs
          </Link>
        </div>
      </DriverShell>
    );
  }

  return (
    <DriverShell title={`${j.kind === "delivery" ? "Deliver" : "Pick up"} · ${j.rentoutId}`} back="/driver" footer={actionable ? <span id="driver-footer" /> : undefined}>
      <section className="rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-line">
        <div className="flex items-center gap-2">
          <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${KIND[j.kind].cls}`}>{KIND[j.kind].label}</span>
          <span className="text-xs text-muted">Status: {j.status}</span>
          {j.late ? <span className="ml-auto rounded-md bg-[#FBE9E7] px-2 py-0.5 text-xs font-semibold text-coral">Late</span> : null}
        </div>
        <h2 className="mt-2 text-lg font-semibold text-ink">{j.customerName}</h2>
        <p className="mt-0.5 text-sm text-muted">{j.address ?? "No address on this order"}</p>
        <p className="mt-1 text-xs text-muted">
          Rent {shortDate(j.rentFrom)}{j.rentFromTime ? ` ${formatTime12(j.rentFromTime)}` : ""} – {shortDate(j.rentTo)}{j.rentToTime ? ` ${formatTime12(j.rentToTime)}` : ""} · {j.branchName}
          {j.transportType ? ` · ${j.transportType}` : ""}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm font-medium">
          {j.customerMobile ? (
            <a href={telUrl(j.customerMobile)} className="flex items-center justify-center gap-1.5 rounded-xl bg-primary-soft py-2.5 text-primary">
              <PhoneIcon /> {j.customerMobile}
            </a>
          ) : (
            <span className="flex items-center justify-center rounded-xl bg-background py-2.5 text-muted">No phone</span>
          )}
          {j.address ? (
            <a href={mapUrl(j.address)} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-xl bg-primary-soft py-2.5 text-primary">
              <PinIcon /> Directions
            </a>
          ) : (
            <span className="flex items-center justify-center rounded-xl bg-background py-2.5 text-muted">No address</span>
          )}
        </div>
        {j.notes ? <p className="mt-3 rounded-lg bg-[#FFF7E8] px-3 py-2 text-sm text-ink">📝 {j.notes}</p> : null}
      </section>

      {!isDriver && can("rentals.edit") ? <AssignDriver rentoutId={j.rentoutId} driverId={j.driverId} /> : null}

      {actionable ? <HandoverFormInner key={j.kind + j.status} job={j} onDone={setDone} /> : (
        <p className="mt-3 rounded-2xl bg-surface px-4 py-6 text-center text-sm text-muted ring-1 ring-line">
          This order is <span className="font-medium text-ink">{j.status}</span>; there is nothing left to deliver or pick up.
        </p>
      )}

      {j.handovers.length ? (
        <section className="mt-3 rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-line">
          <h3 className="text-sm font-semibold text-ink">History</h3>
          <HandoverHistory handovers={j.handovers} />
        </section>
      ) : null}
    </DriverShell>
  );
}

/** Past deliveries/pickups with who did them, signature and photos. Also shown on the rentout's Deliver tab. */
export function HandoverHistory({ handovers }: { handovers: HandoverDTO[] }) {
  return (
    <ul className="mt-2 divide-y divide-line">
      {handovers.map((h) => (
        <li key={h.id} className="py-3 text-sm">
          <p className="font-medium text-ink">
            {h.kind === "delivery" ? (h.resultStatus === "Delivered" ? "Delivered" : "Partly delivered") : "Picked up · order completed"}
            <span className="font-normal text-muted"> · {new Date(h.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
          </p>
          <p className="text-xs text-muted">
            {h.createdByName ? `By ${h.createdByName}` : ""}
            {h.receivedBy ? ` · received by ${h.receivedBy}` : ""}
            {h.collectedCents ? ` · collected ${formatCentsINR(h.collectedCents)}` : ""}
          </p>
          {h.note ? <p className="mt-1 text-ink">{h.note}</p> : null}
          {h.signatureUrl || h.photoUrls.length ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {h.signatureUrl ? <img src={h.signatureUrl} alt="Signature" className="h-14 rounded-md border border-line bg-white object-contain px-1" /> : null}
              {h.photoUrls.map((u) => (
                <a key={u} href={u} target="_blank" rel="noreferrer">
                  <img src={u} alt="Photo" className="h-14 w-14 rounded-md object-cover ring-1 ring-line" />
                </a>
              ))}
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function AssignDriver({ rentoutId, driverId }: { rentoutId: string; driverId: number | null }) {
  const people = useAssignees();
  const assign = useAssignDriver(rentoutId);
  return (
    <section className="mt-3 flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 shadow-sm ring-1 ring-line">
      <label htmlFor="assign-driver" className="text-sm font-medium text-ink">
        Driver
      </label>
      <select
        id="assign-driver"
        value={driverId ?? ""}
        disabled={assign.isPending}
        onChange={(e) => assign.mutate(e.target.value ? Number(e.target.value) : null)}
        className="ml-auto min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 py-2 text-sm"
      >
        <option value="">No driver</option>
        {(people.data ?? []).map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
            {p.role === "driver" ? "" : ` (${p.role})`}
          </option>
        ))}
      </select>
      {assign.isError ? <span className="text-xs text-coral">{(assign.error as Error).message}</span> : null}
    </section>
  );
}

type Photo = { file: File; url: string };

function HandoverFormInner({ job, onDone }: { job: NonNullable<ReturnType<typeof useDriverJob>["data"]>; onDone: (msg: string) => void }) {
  const { can } = useAuth();
  const isPickup = job.kind === "pickup";
  const kind: JobKind = job.kind;
  const complete = useCompleteHandover(job.rentoutId, kind);
  const sig = useRef<SignaturePadHandle>(null);
  const [hasInk, setHasInk] = useState(false);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [receivedBy, setReceivedBy] = useState("");
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [collect, setCollect] = useState("");
  const [purpose, setPurpose] = useState<"payment" | "deposit">(job.kind === "delivery" && job.depositDueCents > 0 && job.balanceDueCents === 0 ? "deposit" : "payment");
  const [mode, setMode] = useState<PaymentMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (hasInk) setError((e) => (e?.startsWith("Ask the customer to sign") ? null : e));
  }, [hasInk]);
  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), [photos]);

  const allChecked = job.items.length > 0 && checked.size === job.items.length;
  const collectCents = useMemo(() => {
    const n = Number(collect);
    return Number.isFinite(n) && n > 0 ? toCents(n) : 0;
  }, [collect]);

  function toggle(id: number) {
    setChecked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function addPhotos(files: FileList | null) {
    if (!files) return;
    const next = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPhotos((p) => [...p, ...next].slice(0, 6));
  }

  async function submit(result: "Delivered" | "Partially delivered" | "Completed") {
    setError(null);
    if (kind === "delivery" && !hasInk) return setError("Ask the customer to sign before finishing.");
    if (collectCents > 0 && !mode) return setError("Choose how the customer paid.");
    const form = new FormData();
    form.append("result", result);
    if (receivedBy.trim()) form.append("receivedBy", receivedBy.trim());
    if (note.trim()) form.append("note", note.trim());
    if (collectCents > 0 && mode) {
      form.append("collectCents", String(collectCents));
      form.append("collectPurpose", purpose);
      form.append("collectMode", mode);
    }
    const file = await sig.current?.toFile();
    if (file) form.append("signature", file);
    photos.forEach((p) => form.append("photos", p.file));
    try {
      await complete.mutateAsync(form);
      onDone(result === "Completed" ? "Pickup done — order completed" : result === "Delivered" ? "Delivered" : "Saved as partially delivered");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save. Check your connection and try again.");
    }
  }

  const footer = (
    <div className="flex flex-col gap-2">
      {error ? <p className="text-center text-sm font-medium text-coral">{error}</p> : null}
      {kind === "delivery" ? (
        <div className="flex gap-2">
          <button
            type="button"
            disabled={complete.isPending}
            onClick={() => void submit("Partially delivered")}
            className="flex-1 rounded-xl border border-line bg-surface py-3 text-sm font-semibold text-ink disabled:opacity-50"
          >
            Part delivered
          </button>
          <button
            type="button"
            disabled={complete.isPending}
            onClick={() => void submit("Delivered")}
            className={`flex-[1.4] rounded-xl py-3 text-sm font-semibold text-white disabled:opacity-50 ${allChecked || !job.items.length ? "bg-primary" : "bg-primary/80"}`}
          >
            {complete.isPending ? "Saving…" : "All delivered"}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={complete.isPending}
          onClick={() => void submit("Completed")}
          className="w-full rounded-xl bg-sage py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          {complete.isPending ? "Saving…" : "Picked up — complete order"}
        </button>
      )}
    </div>
  );

  return (
    <>
      <section className="mt-3 rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-line">
        <div className="flex items-baseline">
          <h3 className="text-sm font-semibold text-ink">{isPickup ? "Collect these items" : "Hand over these items"}</h3>
          <span className="ml-auto text-xs text-muted">
            {checked.size}/{job.items.length} checked
          </span>
        </div>
        <ul className="mt-2 flex flex-col gap-1.5">
          {job.items.map((it) => (
            <li key={it.id}>
              <label className={`flex items-start gap-3 rounded-xl px-3 py-2.5 ring-1 ${checked.has(it.id) ? "bg-[#EEF7F2] ring-sage/40" : "ring-line"}`}>
                <input type="checkbox" checked={checked.has(it.id)} onChange={() => toggle(it.id)} className="mt-0.5 h-5 w-5 accent-[#4C9A73]" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-ink">
                    {it.assetName} <span className="text-muted">× {it.qty}</span>
                  </span>
                  {it.serialNo || it.comment ? (
                    <span className="block text-xs text-muted">
                      {it.serialNo ? `S/N ${it.serialNo}` : ""}
                      {it.serialNo && it.comment ? " · " : ""}
                      {it.comment ?? ""}
                    </span>
                  ) : null}
                </span>
              </label>
            </li>
          ))}
          {!job.items.length ? <li className="text-sm text-muted">No items on this order.</li> : null}
        </ul>
      </section>

      {can("payments.record") ? (
        <section className="mt-3 rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-line">
          <h3 className="text-sm font-semibold text-ink">Money</h3>
          <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-xl bg-background px-3 py-2">
              <dt className="text-xs text-muted">Rent balance</dt>
              <dd className={`font-semibold ${job.balanceDueCents > 0 ? "text-amber" : "text-sage"}`}>{job.balanceDueCents > 0 ? formatCentsINR(job.balanceDueCents) : "Paid"}</dd>
            </div>
            <div className="rounded-xl bg-background px-3 py-2">
              <dt className="text-xs text-muted">Deposit due</dt>
              <dd className={`font-semibold ${job.depositDueCents > 0 ? "text-amber" : "text-sage"}`}>{job.depositDueCents > 0 ? formatCentsINR(job.depositDueCents) : "None"}</dd>
            </div>
          </dl>
          <label className="mt-3 block text-xs font-medium text-muted" htmlFor="collect-amount">
            Collected now (₹)
          </label>
          <div className="mt-1 flex gap-2">
            <input
              id="collect-amount"
              inputMode="decimal"
              value={collect}
              onChange={(e) => setCollect(e.target.value.replace(/[^\d.]/g, ""))}
              placeholder="0"
              className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2.5 text-base"
            />
            <select value={purpose} onChange={(e) => setPurpose(e.target.value as "payment" | "deposit")} className="rounded-xl border border-line bg-surface px-2 text-sm" aria-label="Collected for">
              <option value="payment">Rent</option>
              <option value="deposit">Deposit</option>
            </select>
          </div>
          {collectCents > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Paid by">
              {MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  role="radio"
                  aria-checked={mode === m.value}
                  onClick={() => setMode(m.value)}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ${mode === m.value ? "bg-primary text-white ring-primary" : "bg-surface text-ink ring-line"}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="mt-3 rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-line">
        <h3 className="text-sm font-semibold text-ink">Proof</h3>
        <label className="mt-2 block text-xs font-medium text-muted" htmlFor="received-by">
          {isPickup ? "Handed back by" : "Received by"}
        </label>
        <input
          id="received-by"
          value={receivedBy}
          onChange={(e) => setReceivedBy(e.target.value)}
          placeholder={job.customerName}
          className="mt-1 w-full rounded-xl border border-line px-3 py-2.5 text-base"
        />

        <div className="mt-3 flex items-baseline">
          <span className="text-xs font-medium text-muted">Photos ({photos.length}/6)</span>
        </div>
        <div className="mt-1 flex flex-wrap gap-2">
          {photos.map((p, i) => (
            <div key={p.url} className="relative">
              <img src={p.url} alt={`Photo ${i + 1}`} className="h-20 w-20 rounded-xl object-cover ring-1 ring-line" />
              <button
                type="button"
                aria-label={`Remove photo ${i + 1}`}
                onClick={() => setPhotos((ps) => ps.filter((x) => x !== p))}
                className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-sm text-white"
              >
                ×
              </button>
            </div>
          ))}
          {photos.length < 6 ? (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex h-20 w-20 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-xs font-medium text-muted"
            >
              <Svg size={22}>
                <path d="M3 8a2 2 0 0 1 2-2h2l2-3h6l2 3h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
                <circle cx="12" cy="13" r="4" />
              </Svg>
              Add
            </button>
          ) : null}
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            className="hidden"
            data-testid="photo-input"
            onChange={(e) => {
              addPhotos(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        <div className="mt-3">
          <SignaturePad ref={sig} onChange={setHasInk} />
          <p className="mt-1 text-xs text-muted">{kind === "delivery" ? "Required: customer signs to confirm they received the items." : "Optional for pickups."}</p>
        </div>

        <label className="mt-3 block text-xs font-medium text-muted" htmlFor="handover-note">
          Note (optional)
        </label>
        <textarea
          id="handover-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder={isPickup ? "e.g. minor scratch on the side rail" : "e.g. left with the security guard"}
          className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-base"
        />
      </section>

      <FooterPortal>{footer}</FooterPortal>
    </>
  );
}

/** Renders the action buttons into the shell's sticky footer slot so they stay under the thumb. */
function FooterPortal({ children }: { children: ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => setEl(document.getElementById("driver-footer")), []);
  if (!el) return null;
  return <PortalInto el={el}>{children}</PortalInto>;
}

function PortalInto({ el, children }: { el: HTMLElement; children: ReactNode }) {
  return createPortal(children, el);
}

/** Drivers have no sidebar, so their profile/password page lives inside the driver shell. */
export function DriverAccountPage() {
  return (
    <DriverShell title="My account" back="/driver">
      <BusinessProfilePage />
    </DriverShell>
  );
}
