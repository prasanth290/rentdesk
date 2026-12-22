import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { isQuotationId, type NotificationDTO } from "@aeoncare/shared";
import { Header } from "../../components/layout/Header.js";
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from "../../hooks/useNotifications.js";

const TYPE_ICON: Record<string, string> = {
  payment_reminder: "⏰",
  refund_made: "↩️",
  assets_received: "📥",
  assets_delivered: "📤",
  rent_starting: "🗓️",
  rent_payment_received: "💰",
  return_due: "📅",
  overdue: "⚠️",
};

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function NotificationRow({ notification }: { notification: NotificationDTO }) {
  const navigate = useNavigate();
  const markRead = useMarkNotificationRead();

  return (
    <div
      className={`flex items-start gap-3 border-b border-black/5 px-6 py-4 ${notification.read ? "" : "bg-primary/5"}`}
    >
      <span className="text-xl leading-none">{TYPE_ICON[notification.type] ?? "🔔"}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="font-medium text-ink">{notification.title}</p>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
              notification.category === "payment" ? "bg-sage/15 text-sage" : "bg-primary/15 text-primary"
            }`}
          >
            {notification.category}
          </span>
        </div>
        <p className="mt-0.5 text-sm text-muted">
          {notification.relatedRentoutId ? (
            <button
              type="button"
              onClick={() =>
                navigate(isQuotationId(notification.relatedRentoutId!) ? `/quotations/${notification.relatedRentoutId}` : `/rentouts/${notification.relatedRentoutId}`)
              }
              className="text-primary hover:underline"
            >
              {notification.description}
            </button>
          ) : (
            notification.description
          )}
        </p>
        <p className="mt-1 text-xs text-muted">{timeAgo(notification.createdAt)}</p>
      </div>
      {!notification.read ? (
        <button
          type="button"
          onClick={() => markRead.mutate(notification.id)}
          title="Mark as read"
          className="shrink-0 rounded-md p-1.5 text-muted hover:bg-background hover:text-primary"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </button>
      ) : null}
    </div>
  );
}

export function NotificationsPage() {
  const [view, setView] = useState<"all" | "unread">("all");
  const [category, setCategory] = useState<"rent" | "payment" | undefined>(undefined);

  const { data, isLoading } = useNotifications({ read: view === "unread" ? false : undefined, category });
  const markAllRead = useMarkAllNotificationsRead();

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  return (
    <>
      <Header title={`Notifications ${unreadCount > 0 ? unreadCount : ""}`} subtitle="Everything happening across the business" />

      <div className="flex flex-wrap items-center gap-3 mx-3 mt-3 rounded-xl border border-line bg-surface px-4 py-3">
        <div className="flex overflow-hidden rounded-lg border border-black/10">
          {(["all", "unread"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`px-3 py-2 text-sm font-medium ${view === v ? "bg-primary text-white" : "bg-background text-ink hover:bg-black/5"}`}
            >
              {v === "all" ? "All" : "Unread"}
            </button>
          ))}
        </div>
        <select
          className="rounded-lg border border-black/10 bg-background px-3 py-2 text-sm"
          value={category ?? ""}
          onChange={(e) => setCategory(e.target.value === "" ? undefined : (e.target.value as "rent" | "payment"))}
        >
          <option value="">All categories</option>
          <option value="rent">Rent</option>
          <option value="payment">Payment</option>
        </select>
        <button
          type="button"
          disabled={unreadCount === 0 || markAllRead.isPending}
          onClick={() => markAllRead.mutate()}
          className="ml-auto rounded-lg border border-black/10 px-4 py-2 text-sm font-medium text-ink hover:bg-background disabled:opacity-50"
        >
          READ ALL
        </button>
      </div>

      {isLoading ? (
        <p className="p-8 text-center text-sm text-muted">Loading notifications…</p>
      ) : notifications.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted">Nothing here.</p>
      ) : (
        <div>
          {notifications.map((n) => (
            <NotificationRow key={n.id} notification={n} />
          ))}
        </div>
      )}
    </>
  );
}
