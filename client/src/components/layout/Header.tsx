import type { ReactNode } from "react";
import { BranchSelector } from "./BranchSelector.js";

export function Header({ title, subtitle }: { title: ReactNode; subtitle?: ReactNode }) {
  return (
    <header className="flex items-center justify-between border-b border-black/5 bg-background px-6 py-4">
      <div>
        <h1 className="text-xl font-semibold text-ink">{title}</h1>
        {subtitle ? <p className="text-sm text-muted">{subtitle}</p> : null}
      </div>
      <BranchSelector />
    </header>
  );
}
