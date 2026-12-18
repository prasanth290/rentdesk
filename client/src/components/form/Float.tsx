import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import clsx from "clsx";

/*
 * Outlined fields whose label sits inside as a placeholder and floats onto the
 * border once the field has a value or focus — the form style used across the app.
 */

const box =
  "peer w-full rounded-lg border border-slate-300 bg-surface px-3 text-sm text-ink outline-none transition-colors placeholder:text-transparent hover:border-slate-400 focus:border-primary focus:ring-1 focus:ring-primary disabled:bg-slate-50 disabled:text-muted";

function Label({
  htmlFor,
  children,
  required,
  floating,
  select,
}: {
  htmlFor: string;
  children: ReactNode;
  required?: boolean;
  floating?: boolean;
  /** selects have no placeholder, so only focus or a value lifts the label */
  select?: boolean;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={clsx(
        "pointer-events-none absolute left-2.5 max-w-[calc(100%-2rem)] truncate whitespace-nowrap bg-surface px-1 text-muted transition-all",
        floating
          ? "-top-2 text-[11px] leading-none"
          : clsx(
              "top-1/2 -translate-y-1/2 text-sm peer-focus:-top-2 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:leading-none peer-focus:text-primary",
              !select &&
                "peer-[:not(:placeholder-shown)]:-top-2 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:leading-none",
            ),
      )}
    >
      {children}
      {required ? <span className="text-coral"> *</span> : null}
    </label>
  );
}

type FieldProps = { label: string; required?: boolean; className?: string; suffix?: ReactNode; hint?: ReactNode };

export function FloatInput({ label, required, className, suffix, hint, id, type = "text", ...rest }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId();
  const fieldId = id ?? auto;
  // Date-like inputs always show their own text, so their label always floats.
  const alwaysFloat = ["date", "datetime-local", "time", "month"].includes(type);
  return (
    <div className={className}>
      <div className="relative">
        <input id={fieldId} type={type} placeholder=" " className={clsx(box, "h-10", suffix ? "pr-14" : "")} {...rest} />
        <Label htmlFor={fieldId} required={required} floating={alwaysFloat}>
          {label}
        </Label>
        {suffix ? <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">{suffix}</span> : null}
      </div>
      {hint ? <div className="mt-1 text-xs">{hint}</div> : null}
    </div>
  );
}

export function FloatSelect({
  label,
  required,
  className,
  hint,
  id,
  children,
  value,
  alwaysFloat,
  ...rest
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement> & {
  /** keep the label raised even when empty, for selects whose empty option has text ("All branches") */
  alwaysFloat?: boolean;
}) {
  const auto = useId();
  const fieldId = id ?? auto;
  const empty = !alwaysFloat && (value === "" || value === undefined || value === null);
  return (
    <div className={className}>
      <div className="relative">
        <select id={fieldId} value={value} className={clsx(box, "h-10 cursor-pointer appearance-none pr-8")} {...rest}>
          {children}
        </select>
        <Label htmlFor={fieldId} required={required} floating={!empty} select>
          {label}
        </Label>
        <svg className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
      {hint ? <div className="mt-1 text-xs">{hint}</div> : null}
    </div>
  );
}

export function FloatTextarea({ label, required, className, id, ...rest }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <div className={clsx("relative", className)}>
      <textarea id={fieldId} placeholder=" " className={clsx(box, "min-h-[60px] py-2.5")} {...rest} />
      <label
        htmlFor={fieldId}
        className="pointer-events-none absolute -top-2 left-2.5 bg-surface px-1 text-[11px] leading-none text-muted peer-placeholder-shown:top-3 peer-placeholder-shown:text-sm peer-focus:-top-2 peer-focus:text-[11px] peer-focus:text-primary"
      >
        {label}
        {required ? <span className="text-coral"> *</span> : null}
      </label>
    </div>
  );
}

/** Section heading bar used inside long forms ("Other details", "Address details"). */
export function FormSection({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-5">
      <div className="mb-4 flex items-center gap-3 rounded-r-lg border-l-4 border-primary bg-gradient-to-r from-slate-100 to-transparent px-3 py-2.5">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {actions ? <div className="ml-auto">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

/** Sticky bottom bar for full-page forms. */
export function FormFooter({ children, info }: { children: ReactNode; info?: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 mx-3 mb-3 mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-[0_-4px_12px_rgba(15,23,42,0.04)]">
      {info ? (
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5M12 8h.01" />
          </svg>
          {info}
        </p>
      ) : null}
      <div className="ml-auto flex items-center gap-3">{children}</div>
    </div>
  );
}

export const btn = {
  green: "inline-flex items-center gap-2 rounded-lg bg-[#2FB344] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#28A03C] disabled:opacity-50",
  blue: "inline-flex items-center gap-2 rounded-lg bg-[#2D9CDB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#2489C2] disabled:opacity-50",
  primary: "inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark disabled:opacity-50",
  ghost: "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-ink hover:bg-background",
  outline: "inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm font-semibold text-ink hover:bg-background",
};
