import { useEffect } from "react";

export function UndoBanner({ message, onUndo, onDismiss }: { message: string; onUndo: () => void; onDismiss: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 8000);
    return () => clearTimeout(t);
  }, [onDismiss]);

  return (
    <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 rounded-lg bg-ink px-5 py-3 text-sm text-white shadow-xl">
      <span>{message}</span>
      <button type="button" onClick={onUndo} className="font-semibold text-sage hover:underline">
        UNDO
      </button>
      <button type="button" onClick={onDismiss} className="text-white/60 hover:text-white" aria-label="Dismiss">
        ×
      </button>
    </div>
  );
}
