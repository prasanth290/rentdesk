import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

/**
 * Warns before leaving a form with unsaved changes: in-app links (sidebar etc.), the form's own
 * back/cancel buttons (via `leave`), and closing or reloading the tab (browser prompt).
 * Works with <BrowserRouter> (no data-router blocker needed).
 */
export function useUnsavedGuard(dirty: boolean) {
  const navigate = useNavigate();
  const [pendingTo, setPendingTo] = useState<string | null>(null);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    }
    function onClick(e: MouseEvent) {
      if (!dirtyRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.origin !== window.location.origin) return;
      const to = a.pathname + a.search + a.hash;
      if (to === window.location.pathname + window.location.search + window.location.hash) return;
      e.preventDefault();
      e.stopPropagation();
      setPendingTo(to);
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  /** Navigate away, asking first if there are unsaved changes. */
  const leave = useCallback(
    (to: string) => {
      if (dirtyRef.current) setPendingTo(to);
      else navigate(to);
    },
    [navigate],
  );

  /** Navigate without asking (e.g. right after a successful save). */
  const go = useCallback(
    (to: string) => {
      dirtyRef.current = false;
      navigate(to);
    },
    [navigate],
  );

  const dialog = pendingTo ? (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" onClick={() => setPendingTo(null)}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="unsaved-title"
        className="w-full max-w-sm rounded-xl bg-surface p-6 text-center shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF3C7] text-[#D97706]">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
          </svg>
        </span>
        <h2 id="unsaved-title" className="mt-3 text-base font-bold text-ink">
          Changes not saved
        </h2>
        <p className="mt-1 text-sm text-muted">You have unsaved changes. If you leave now, they'll be lost.</p>
        <div className="mt-5 flex justify-center gap-2">
          <button type="button" autoFocus onClick={() => setPendingTo(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-ink hover:bg-background">
            ✓ Keep editing
          </button>
          <button
            type="button"
            onClick={() => {
              const to = pendingTo;
              setPendingTo(null);
              go(to);
            }}
            className="rounded-lg bg-[#D63B3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#BF3030]"
          >
            Leave
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return { leave, go, dialog };
}
