import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

type Point = { x: number; y: number };

export interface SignaturePadHandle {
  /** PNG of the drawn signature, or null if nothing was drawn. */
  toFile: () => Promise<File | null>;
  isEmpty: () => boolean;
}

/**
 * Draw-with-finger/mouse signature box with undo and clear. An existing signature image (from the
 * server) is shown until the user draws over it or clears it.
 */
export const SignaturePad = forwardRef<SignaturePadHandle, { existingUrl?: string | null; onChange?: (hasInk: boolean) => void }>(
  function SignaturePad({ existingUrl, onChange }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [strokes, setStrokes] = useState<Point[][]>([]);
    const drawing = useRef<Point[] | null>(null);
    const [showExisting, setShowExisting] = useState(!!existingUrl);

    const redraw = useCallback((all: Point[][]) => {
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext("2d")!;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#1F2A37";
      for (const s of all) {
        ctx.beginPath();
        s.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        if (s.length === 1) ctx.lineTo(s[0].x + 0.1, s[0].y);
        ctx.stroke();
      }
    }, []);

    // Size the bitmap to the element so strokes aren't blurry or offset.
    useEffect(() => {
      const c = canvasRef.current!;
      const r = c.getBoundingClientRect();
      c.width = Math.round(r.width);
      c.height = Math.round(r.height);
      redraw(strokes);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      redraw(strokes);
      onChange?.(strokes.length > 0);
    }, [strokes, redraw, onChange]);

    const pos = (e: React.PointerEvent): Point => {
      const r = canvasRef.current!.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    useImperativeHandle(ref, () => ({
      isEmpty: () => strokes.length === 0,
      toFile: () =>
        new Promise((resolve) => {
          if (!strokes.length || !canvasRef.current) return resolve(null);
          canvasRef.current.toBlob((b) => resolve(b ? new File([b], "signature.png", { type: "image/png" }) : null), "image/png");
        }),
    }));

    const tool = "flex h-7 w-7 items-center justify-center rounded-md border border-line bg-surface text-slate-600 hover:bg-background disabled:opacity-40";

    return (
      <section className="w-full max-w-sm overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <header className="flex items-center gap-1.5 border-b border-line px-3 py-2">
          <h3 className="mr-auto text-sm font-semibold text-ink">Signature</h3>
          <button type="button" className={tool} title="Undo last stroke" aria-label="Undo last stroke" disabled={!strokes.length} onClick={() => setStrokes((s) => s.slice(0, -1))}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M9 14 4 9l5-5" />
              <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
            </svg>
          </button>
          <button
            type="button"
            className={`${tool} text-coral`}
            title="Clear signature"
            aria-label="Clear signature"
            disabled={!strokes.length && !showExisting}
            onClick={() => (setStrokes([]), setShowExisting(false))}
          >
            ×
          </button>
        </header>
        <div className="relative m-2 h-40 rounded-lg border border-dashed border-slate-300 bg-[repeating-linear-gradient(135deg,#F8FAFC_0_10px,#F1F5F9_10px_20px)]">
          {showExisting && existingUrl && !strokes.length ? <img src={existingUrl} alt="Saved signature" className="pointer-events-none absolute inset-0 h-full w-full object-contain" /> : null}
          {!strokes.length && !(showExisting && existingUrl) ? (
            <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-xs font-semibold text-slate-400">✍ Sign here</span>
          ) : null}
          <canvas
            ref={canvasRef}
            aria-label="Signature drawing area"
            className="absolute inset-0 h-full w-full touch-none cursor-crosshair"
            onPointerDown={(e) => {
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                /* capture is a nicety; drawing still works without it */
              }
              const stroke = [pos(e)];
              drawing.current = stroke;
              setShowExisting(false);
              setStrokes((s) => [...s, stroke]);
            }}
            onPointerMove={(e) => {
              if (!drawing.current) return;
              drawing.current.push(pos(e));
              redraw([...strokes.slice(0, -1), drawing.current]);
            }}
            onPointerCancel={() => (drawing.current = null)}
            onPointerUp={() => {
              const stroke = drawing.current;
              drawing.current = null;
              if (stroke) setStrokes((s) => [...s.slice(0, -1), [...stroke]]);
            }}
          />
        </div>
      </section>
    );
  },
);
