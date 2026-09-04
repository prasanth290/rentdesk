import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useNotifications } from "../../hooks/useNotifications.js";

const HamburgerIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M3 6h18M3 12h18M3 18h18" />
  </svg>
);

const PlusIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v8M8 12h8" />
  </svg>
);

const HelpIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9a2.5 2.5 0 0 1 4.6 1.4c0 1.6-2.1 1.9-2.1 3.3" />
    <path d="M12 17.5h.01" />
  </svg>
);

const BellIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 13 6 9Z" />
    <path d="M10 19a2 2 0 0 0 4 0" />
  </svg>
);

const ExportIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3 7l9 6 9-6" />
  </svg>
);

const UserIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <circle cx="12" cy="8" r="3.4" />
    <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" />
  </svg>
);

const QUICK_CREATE = [
  { label: "New Rentout", to: "/rentouts" },
  { label: "New Quotation", to: "/quotations" },
  { label: "New Customer", to: "/customers" },
  { label: "New Purchase Order", to: "/inventory" },
  { label: "New Expense", to: "/expenses" },
];

export function TopNavBar({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const navigate = useNavigate();
  const [showCreate, setShowCreate] = useState(false);
  const { data } = useNotifications({}, { refetchInterval: 30000 });
  const unreadCount = data?.unreadCount ?? 0;

  return (
    <header className="flex h-14 w-full shrink-0 items-center gap-3 bg-primary px-3 text-white">
      <button
        type="button"
        onClick={onToggleSidebar}
        aria-label="Toggle sidebar"
        className="rounded-md p-2 text-white/85 hover:bg-white/10 hover:text-white"
      >
        {HamburgerIcon}
      </button>

      <div className="flex min-w-0 items-center gap-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white/10 font-heading text-sm font-semibold">
          AC
        </div>
        <span className="truncate font-heading text-sm font-semibold tracking-wide text-white">
          Axium Health Solutions Pvt Ltd
        </span>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1">
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            title="Quick create"
            className="rounded-md p-2 text-white/85 hover:bg-white/10 hover:text-white"
          >
            {PlusIcon}
          </button>
          {showCreate ? (
            <div
              onMouseLeave={() => setShowCreate(false)}
              className="absolute right-0 top-full z-20 mt-1 w-48 rounded-lg bg-surface py-1 text-ink shadow-xl"
            >
              {QUICK_CREATE.map((item) => (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => {
                    navigate(item.to);
                    setShowCreate(false);
                  }}
                  className="block w-full px-3 py-2 text-left text-sm hover:bg-background"
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <button type="button" title="Help" className="rounded-md p-2 text-white/85 hover:bg-white/10 hover:text-white">
          {HelpIcon}
        </button>

        <button
          type="button"
          onClick={() => navigate("/notifications")}
          title="Notifications"
          className="relative rounded-md p-2 text-white/85 hover:bg-white/10 hover:text-white"
        >
          {BellIcon}
          {unreadCount > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-coral px-1 text-[10px] font-semibold leading-none text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </button>

        <button type="button" title="Export" className="rounded-md p-2 text-white/85 hover:bg-white/10 hover:text-white">
          {ExportIcon}
        </button>

        <div className="ml-1 flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white" title="Account">
          {UserIcon}
        </div>
      </div>
    </header>
  );
}
