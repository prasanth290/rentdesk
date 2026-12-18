import clsx from "clsx";
import type { ReactNode } from "react";

/** Small on/off switch with a label (checkbox semantics for screen readers). */
export function Toggle({ checked, onChange, children, className }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; className?: string }) {
  return (
    <label className={clsx("flex cursor-pointer select-none items-center gap-2 text-sm text-slate-600", className)}>
      <span className={clsx("relative h-5 w-9 shrink-0 rounded-full transition-colors", checked ? "bg-primary" : "bg-slate-300")}>
        <span className={clsx("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", checked ? "left-[18px]" : "left-0.5")} />
      </span>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}
