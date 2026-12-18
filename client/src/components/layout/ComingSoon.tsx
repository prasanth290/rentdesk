import { Header } from "./Header.js";

/** Placeholder for sections that are in the menu but not built yet. */
export function ComingSoon({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <>
      <Header title={title} subtitle={subtitle} />
      <div className="p-6">
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface px-6 py-20 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </div>
          <p className="text-base font-semibold text-ink">{title} is coming soon</p>
          <p className="mt-1 max-w-sm text-sm text-muted">This section is on the build plan and will be added in a later phase.</p>
        </div>
      </div>
    </>
  );
}
