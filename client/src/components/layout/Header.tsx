import type { ReactNode } from "react";
import { BranchSelector } from "./BranchSelector.js";

export function Header({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mx-3 mt-3 flex items-center justify-between gap-4 rounded-xl border border-line bg-surface px-5 py-3">
      <div className="min-w-0">
        <h1 className="truncate text-lg font-semibold text-ink">{title}</h1>
        {subtitle ? <p className="truncate text-xs text-muted">{subtitle}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {actions}
        <BranchSelector />
      </div>
    </header>
  );
}
