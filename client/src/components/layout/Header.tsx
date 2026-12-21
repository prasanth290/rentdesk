import type { ReactNode } from "react";
import clsx from "clsx";
import { BranchSelector } from "./BranchSelector.js";

export function Header({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mx-3 mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-line bg-surface px-4 py-3 sm:px-5">
      <div className="min-w-0 flex-1">
        {/* Plain text truncates; rich content (chips, links) wraps instead so nothing is cut off on phones. */}
        <h1 className={clsx("text-lg font-semibold text-ink", typeof title === "string" ? "truncate" : "min-w-0")}>{title}</h1>
        {subtitle ? <div className={clsx("text-xs text-muted", typeof subtitle === "string" ? "truncate" : "mt-1")}>{subtitle}</div> : null}
      </div>
      <div className="flex max-w-full flex-wrap items-center gap-2">
        {actions}
        <BranchSelector />
      </div>
    </header>
  );
}
