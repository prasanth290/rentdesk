import { useEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";

/** A button that opens a panel below it; closes on outside click or Escape. */
export function Dropdown({
  trigger,
  children,
  align = "left",
  className,
  panelClassName,
  title,
}: {
  trigger: (open: boolean) => ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "left" | "right";
  className?: string;
  panelClassName?: string;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div ref={ref} className={clsx("relative", className)}>
      <button type="button" title={title} aria-expanded={open} onClick={() => setOpen((v) => !v)} className="contents">
        {trigger(open)}
      </button>
      {open ? (
        <div
          className={clsx(
            "absolute top-full z-30 mt-1 min-w-[180px] rounded-lg border border-line bg-surface py-1 shadow-lg",
            align === "right" ? "right-0" : "left-0",
            panelClassName,
          )}
        >
          {typeof children === "function" ? children(close) : children}
        </div>
      ) : null}
    </div>
  );
}

export function MenuItem({ onClick, children, active, danger }: { onClick: () => void; children: ReactNode; active?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        "flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-background",
        active ? "font-semibold text-primary" : danger ? "text-coral" : "text-ink",
      )}
    >
      {children}
    </button>
  );
}

/** Square icon button used in list toolbars. */
export function IconButton({ title, onClick, children, tone = "default" }: { title: string; onClick?: () => void; children: ReactNode; tone?: "default" | "green" }) {
  return (
    <span
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      title={title}
      aria-label={title}
      onClick={onClick}
      onKeyDown={(e) => onClick && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onClick())}
      className={clsx(
        "inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface shadow-sm hover:bg-background",
        tone === "green" ? "text-sage" : "text-primary",
      )}
    >
      {children}
    </span>
  );
}
