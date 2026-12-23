import clsx from "clsx";

/** On phones a chip row scrolls sideways instead of wrapping onto several lines. */
export const chipRowClass = "flex flex-wrap items-center gap-1.5 max-sm:-mx-1 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-1 max-sm:pb-1";

/** Pill style for one-tap filters (lists, calendar). */
export const chipClass = (on: boolean) =>
  clsx(
    "shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
    on ? "border-primary bg-primary text-white" : "border-line bg-surface text-ink hover:border-primary/50 hover:bg-primary-soft",
  );

/** A row of one-tap filter chips; exactly one is on. */
export function ChipGroup<K extends string>({ options, value, onChange, label }: { options: { key: K; label: string }[]; value: K | undefined; onChange: (k: K) => void; label?: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5 max-sm:-mx-1 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-1 max-sm:pb-1">
      {options.map((o) => (
        <button key={o.key} type="button" aria-pressed={value === o.key} onClick={() => onChange(o.key)} className={chipClass(value === o.key)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
