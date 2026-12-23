import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ONBOARDING_STEPS, type OnboardingDTO } from "@aeoncare/shared";
import { api } from "../../lib/api.js";
import { useAuth } from "../../state/authStore.js";

/**
 * Getting-started checklist for owners and admins of a new business. Steps tick off by themselves
 * from the business's real data; it disappears when all are done or someone hides it.
 */
export function GettingStarted() {
  const { can, me } = useAuth();
  const qc = useQueryClient();
  const allowed = can("settings.manage");
  const q = useQuery({
    queryKey: ["onboarding"],
    queryFn: () => api.get<OnboardingDTO>("/settings/onboarding"),
    enabled: allowed,
  });
  const [confirmHide, setConfirmHide] = useState(false);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);

  if (!allowed || !q.data || q.data.hidden) return null;
  const steps = q.data.steps;
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done)?.id;
  const readOnly = me?.access.canWrite === false;

  async function hide() {
    setBusy(true);
    try {
      await api.post("/settings/onboarding/dismiss", {});
      await qc.invalidateQueries({ queryKey: ["onboarding"] });
    } finally {
      setBusy(false);
    }
  }

  const nextStep = next ? ONBOARDING_STEPS[next] : undefined;
  if (done * 2 >= steps.length && !expanded) {
    return (
      <section className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm" aria-label="Getting started">
        <span className="font-semibold text-ink">Setup</span>
        <span className="h-1.5 w-24 overflow-hidden rounded-full bg-background" aria-hidden>
          <span className="block h-full rounded-full bg-primary" style={{ width: `${(done / steps.length) * 100}%` }} />
        </span>
        <span className="text-muted">
          {done} of {steps.length} done
        </span>
        {nextStep ? (
          <span className="flex items-center gap-2 text-muted">
            Next: <span className="font-medium text-ink">{nextStep.title}</span>
            <Link to={nextStep.to} className="rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-white hover:bg-primary-dark">
              {nextStep.cta}
            </Link>
          </span>
        ) : null}
        <button type="button" onClick={() => setExpanded(true)} className="ml-auto text-xs font-semibold text-primary hover:underline">
          Show steps
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-line bg-surface p-5" aria-label="Getting started">
      <div className="flex flex-wrap items-start gap-3">
        <div className="mr-auto">
          <h2 className="text-base font-bold text-ink">Get started with {me?.organization.name}</h2>
          <p className="mt-0.5 text-sm text-muted">
            {done} of {steps.length} done. Finish these to start renting with confidence.
          </p>
        </div>
        {expanded ? (
          <button type="button" onClick={() => setExpanded(false)} className="text-xs font-semibold text-primary hover:underline">
            Show less
          </button>
        ) : null}
        {!confirmHide ? (
          <button type="button" onClick={() => setConfirmHide(true)} className="text-xs font-semibold text-muted hover:text-ink">
            Hide
          </button>
        ) : (
          <span className="flex items-center gap-2 text-xs">
            <span className="text-muted">Hide this checklist for everyone?</span>
            <button
              type="button"
              disabled={busy || readOnly}
              onClick={() => void hide()}
              className="font-semibold text-coral hover:underline disabled:opacity-50"
            >
              Hide
            </button>
            <button type="button" onClick={() => setConfirmHide(false)} className="font-semibold text-ink hover:underline">
              Keep
            </button>
          </span>
        )}
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-background">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {steps.map((s, i) => {
          const info = ONBOARDING_STEPS[s.id];
          const isNext = s.id === next;
          return (
            <li key={s.id} className={`flex items-start gap-3 rounded-lg border p-3 ${isNext ? "border-primary/40 bg-primary-soft/40" : "border-line"}`}>
              <span
                aria-hidden
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${s.done ? "bg-sage text-white" : "border border-slate-300 text-muted"}`}
              >
                {s.done ? "✓" : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold ${s.done ? "text-muted line-through" : "text-ink"}`}>
                  {info.title}
                  <span className="sr-only">{s.done ? " (done)" : " (to do)"}</span>
                </p>
                {!s.done ? <p className="mt-0.5 text-xs text-muted">{info.body}</p> : null}
              </div>
              {!s.done ? (
                <Link
                  to={info.to}
                  className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold ${isNext ? "bg-primary text-white hover:bg-primary-dark" : "border border-line text-ink hover:bg-background"}`}
                >
                  {info.cta}
                </Link>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
