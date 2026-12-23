import clsx from "clsx";
import type { ReactNode } from "react";

/** Row actions share one look: neutral for edit / view / print, soft red only for delete. */
export const ACTION_TONES = {
  neutral: "bg-slate-100 text-slate-600 hover:bg-primary-soft hover:text-primary",
  red: "bg-[#FDF1EF] text-[#B4443A] hover:bg-[#FBE1DD]",
  blue: "bg-primary-soft text-primary hover:bg-[#D5E0EF]",
};
const TONES = { ...ACTION_TONES, violet: ACTION_TONES.neutral };
/** Class for a Link styled like an ActionButton (e.g. an Edit link in a table row). */
export const actionLinkClass = (tone: keyof typeof ACTION_TONES = "neutral") =>
  clsx("inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors", ACTION_TONES[tone]);

/** Small square tinted icon button used in table action columns. */
export function ActionButton({ title, tone, disabled, onClick, children }: { title: string; tone: keyof typeof TONES; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={(e) => (e.stopPropagation(), onClick())}
      className={clsx("inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-35", TONES[tone])}
    >
      {children}
    </button>
  );
}

export const EditIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25Zm17.7-10.2a1 1 0 0 0 0-1.42l-2.33-2.33a1 1 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.83-1.83Z" />
  </svg>
);

export const DeleteIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12ZM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4Z" />
  </svg>
);

export const ReceiptIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <path d="M6 3h9l3 3v15H6Z" />
    <path d="M9 13h6M9 17h4" />
  </svg>
);

/** Download a table as CSV. */
export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  Object.assign(document.createElement("a"), { href: url, download: filename }).click();
  URL.revokeObjectURL(url);
}
