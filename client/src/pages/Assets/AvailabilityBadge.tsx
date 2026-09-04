import clsx from "clsx";

export function AvailabilityBadge({ available, total }: { available: number; total: number }) {
  const isAvailable = available > 0;
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium num",
        isAvailable ? "bg-sage/15 text-sage" : "bg-coral/15 text-coral",
      )}
    >
      <span className={clsx("h-1.5 w-1.5 rounded-full", isAvailable ? "bg-sage" : "bg-coral")} aria-hidden />
      {available} of {total}
    </span>
  );
}
