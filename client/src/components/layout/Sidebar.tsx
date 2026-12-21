import { useEffect, useMemo, useState, type ReactNode } from "react";
import { OrgLogo } from "../OrgLogo.js";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import clsx from "clsx";
import { PRODUCT, ROLE_LABEL, type Permission } from "@aeoncare/shared";
import { useNotifications } from "../../hooks/useNotifications.js";
import { initials, useAuth } from "../../state/authStore.js";

/* ---------- icons (18px, stroke) ---------- */

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

const I = {
  dashboard: <Icon><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9v12h14V9" /><path d="M10 21v-6h4v6" /></Icon>,
  calendar: <Icon><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></Icon>,
  customers: <Icon><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-3.9 3.1-6.5 7-6.5s7 2.6 7 6.5" /></Icon>,
  assets: <Icon><path d="M4 7l8-4 8 4-8 4-8-4Z" /><path d="M4 12l8 4 8-4M4 17l8 4 8-4" /></Icon>,
  rentout: <Icon><path d="M6 3h9l3 3v15H6Z" /><path d="M9 11h6M9 15h6" /></Icon>,
  rentouts: <Icon><circle cx="9" cy="20" r="1.3" /><circle cx="17" cy="20" r="1.3" /><path d="M3 4h2l2.4 11h10.2L20 8H7" /></Icon>,
  quotations: <Icon><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1.2" /></Icon>,
  payments: <Icon><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 9v6M18 9v6" /></Icon>,
  inventory: <Icon><path d="M3 10 12 4l9 6v10H3Z" /><path d="M7 20v-6h10v6M7 17h10" /></Icon>,
  stock: <Icon><path d="M12 3 4 7v10l8 4 8-4V7Z" /><path d="M4 7l8 4 8-4M12 11v10" /></Icon>,
  adjustment: <Icon><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M8 12h8M12 8v8" /></Icon>,
  transfer: <Icon><rect x="2" y="7" width="12" height="9" rx="1" /><path d="M14 10h4l3 3v3h-7" /><circle cx="6" cy="18" r="1.5" /><circle cx="17" cy="18" r="1.5" /></Icon>,
  purchase: <Icon><circle cx="9" cy="20" r="1.3" /><circle cx="17" cy="20" r="1.3" /><path d="M3 4h2l2.4 11h10.2L20 8H7M12 5v5M9.5 7.5h5" /></Icon>,
  returns: <Icon><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></Icon>,
  expenses: <Icon><path d="M7 4h11M7 9h11M7 4c4 0 6 1.5 6 5s-3 5-6 5l7 6" /></Icon>,
  reports: <Icon><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M8 16v-4M12 16V8M16 16v-6" /></Icon>,
  trend: <Icon><path d="m3 17 6-6 4 4 8-8" /><path d="M15 7h6v6" /></Icon>,
  truck: <Icon><path d="M3 6h11v10H3z" /><path d="M14 9h4l3 3v4h-7" /><circle cx="7" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></Icon>,
  tasks: <Icon><rect x="4" y="4" width="16" height="17" rx="2" /><path d="M9 3h6v3H9z" /><path d="m9 13 2 2 4-4" /></Icon>,
  settings: <Icon><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></Icon>,
  search: <Icon><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Icon>,
  bell: <Icon><path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 13 6 9Z" /><path d="M10 19a2 2 0 0 0 4 0" /></Icon>,
  collapse: <Icon><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /></Icon>,
  chevron: <Icon><path d="m6 9 6 6 6-6" /></Icon>,
  chevronRight: <Icon><path d="m9 6 6 6-6 6" /></Icon>,
};

/* ---------- menu definition ---------- */

interface Leaf {
  to: string;
  label: string;
  icon: ReactNode;
  badge?: string;
  /** hidden from roles without this permission */
  needs?: Permission;
}
interface Group {
  key: string;
  label: string;
  icon: ReactNode;
  children: Leaf[];
}
type Entry = Leaf | Group;
const isGroup = (e: Entry): e is Group => "children" in e;

const MENU: Entry[] = [
  { to: "/", label: "Dashboard", icon: I.dashboard },
  { to: "/calendar", label: "Calendar", icon: I.calendar },
  { to: "/customers", label: "Customers", icon: I.customers },
  { to: "/assets", label: "Assets", icon: I.assets },
  {
    key: "rentout",
    label: "Rentout",
    icon: I.rentout,
    children: [
      { to: "/rentouts", label: "Rentouts", icon: I.rentouts },
      { to: "/quotations", label: "Quotations", icon: I.quotations },
    ],
  },
  { to: "/payments", label: "Payments", icon: I.payments },
  { to: "/driver", label: "Deliveries", icon: I.truck, needs: "deliveries.handle" },
  {
    key: "inventory",
    label: "Inventory",
    icon: I.inventory,
    children: [
      { to: "/inventory/stock", label: "Stock Overview", icon: I.stock },
      { to: "/inventory/adjustments", label: "Adjustment Orders", icon: I.adjustment },
      { to: "/inventory/transfers", label: "Transfer orders", icon: I.transfer },
      { to: "/inventory/purchases", label: "Purchase Orders", icon: I.purchase },
      { to: "/inventory/returns", label: "Return Orders", icon: I.returns },
    ],
  },
  { to: "/expenses", label: "Expenses", icon: I.expenses, needs: "expenses.view" },
  {
    key: "reports",
    label: "Reports",
    icon: I.reports,
    children: [
      { to: "/reports/rent", label: "Rent reports", icon: I.trend, needs: "reports.view" },
      { to: "/reports/profit-loss", label: "Profit & Loss", icon: I.trend, badge: "NEW", needs: "reports.view" },
      { to: "/reports/asset-performance", label: "Asset performance", icon: I.trend, needs: "reports.view" },
    ],
  },
  { to: "/tasks", label: "Tasks", icon: I.tasks },
];

function pathMatches(pathname: string, to: string) {
  if (to === "/") return pathname === "/";
  return pathname === to || pathname.startsWith(to + "/");
}

/* ---------- component ---------- */

/** Phone top bar: opens the menu drawer, shows the business and the bell. */
export function MobileTopBar({ onMenu }: { onMenu: () => void }) {
  const { me } = useAuth();
  const navigate = useNavigate();
  const { data } = useNotifications({}, { refetchInterval: 30000 });
  const unread = data?.unreadCount ?? 0;
  return (
    <div className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-surface px-2">
      <button type="button" onClick={onMenu} aria-label="Open menu" className="rounded-md p-2 text-ink hover:bg-background">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
      <OrgLogo name={me?.organization.name ?? PRODUCT.name} logoUrl={me?.organization.logoUrl} size={28} />
      <span className="min-w-0 flex-1 truncate text-sm font-bold text-primary">{me?.organization.name}</span>
      <button type="button" onClick={() => navigate("/notifications")} aria-label="Notifications" className="relative rounded-md p-2 text-muted hover:bg-background hover:text-ink">
        {I.bell}
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-coral px-1 text-[10px] font-semibold leading-none text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
    </div>
  );
}

export function Sidebar({ collapsed, onToggleCollapsed, mobile = false }: { collapsed: boolean; onToggleCollapsed: () => void; mobile?: boolean }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const { data } = useNotifications({}, { refetchInterval: 30000 });
  const { me, can } = useAuth();
  const menu = useMemo(
    () =>
      MENU.flatMap<Entry>((e) => {
        if (!isGroup(e)) return !e.needs || can(e.needs) ? [e] : [];
        const kids = e.children.filter((c) => !c.needs || can(c.needs));
        return kids.length ? [{ ...e, children: kids }] : [];
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [me?.permissions.join(",")],
  );
  const unread = data?.unreadCount ?? 0;

  const activeGroup = menu.find((e) => isGroup(e) && e.children.some((c) => pathMatches(pathname, c.to))) as Group | undefined;
  const [open, setOpen] = useState<Record<string, boolean>>(() => (activeGroup ? { [activeGroup.key]: true } : {}));

  // Opening a page inside a group expands that group.
  useEffect(() => {
    if (activeGroup) setOpen((o) => (o[activeGroup.key] ? o : { ...o, [activeGroup.key]: true }));
  }, [activeGroup]);

  const q = query.trim().toLowerCase();
  const visible = useMemo(() => {
    if (!q) return menu;
    return menu.flatMap<Entry>((e) => {
      if (!isGroup(e)) return e.label.toLowerCase().includes(q) ? [e] : [];
      if (e.label.toLowerCase().includes(q)) return [e];
      const kids = e.children.filter((c) => c.label.toLowerCase().includes(q));
      return kids.length ? [{ ...e, children: kids }] : [];
    });
  }, [q, menu]);

  const settingsActive = pathMatches(pathname, "/settings");

  return (
    <nav
      aria-label="Primary"
      className={clsx(
        "flex h-full shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-150",
        collapsed ? "w-[68px]" : mobile ? "w-[272px] max-w-[85vw] shadow-xl" : "w-[232px]",
      )}
    >
      {/* brand + utilities */}
      <div className={clsx("flex items-center gap-2 px-3 pb-2 pt-3", collapsed && "flex-col")}>
        <OrgLogo name={me?.organization.name ?? PRODUCT.name} logoUrl={me?.organization.logoUrl} size={32} />
        {!collapsed && (
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-bold text-primary">{me?.organization.name}</span>
            <span className="block truncate text-[10px] font-medium uppercase tracking-wide text-slate-400">{PRODUCT.name}</span>
          </span>
        )}
        <button
          type="button"
          onClick={() => navigate("/notifications")}
          title="Notifications"
          className={clsx(
            "relative rounded-md p-1.5 text-muted hover:bg-background hover:text-ink",
            pathMatches(pathname, "/notifications") && "bg-primary-soft text-primary",
          )}
        >
          {I.bell}
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-coral px-1 text-[10px] font-semibold leading-none text-white">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={onToggleCollapsed}
          title={mobile ? "Close menu" : collapsed ? "Expand menu" : "Collapse menu"}
          aria-label={mobile ? "Close menu" : collapsed ? "Expand menu" : "Collapse menu"}
          className="rounded-md p-1.5 text-muted hover:bg-background hover:text-ink"
        >
          {mobile ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          ) : (
            I.collapse
          )}
        </button>
      </div>

      {/* search */}
      {!collapsed && (
        <div className="px-3 pb-2">
          <label className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-muted focus-within:border-primary">
            {I.search}
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search menu"
              className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted"
            />
          </label>
        </div>
      )}

      {/* menu */}
      <div className="flex-1 overflow-y-auto px-2 pb-2">
        {visible.length === 0 && <p className="px-3 py-4 text-sm text-muted">No menu items match “{query}”.</p>}
        <ul className="space-y-0.5">
          {visible.map((entry) =>
            isGroup(entry) ? (
              <GroupItem
                key={entry.key}
                group={entry}
                collapsed={collapsed}
                expanded={!!q || !!open[entry.key]}
                active={entry.children.some((c) => pathMatches(pathname, c.to))}
                pathname={pathname}
                onToggle={() => {
                  if (collapsed) {
                    onToggleCollapsed();
                    setOpen((o) => ({ ...o, [entry.key]: true }));
                  } else setOpen((o) => ({ ...o, [entry.key]: !o[entry.key] }));
                }}
              />
            ) : (
              <li key={entry.to}>
                <TopLink item={entry} collapsed={collapsed} />
              </li>
            ),
          )}
        </ul>
      </div>

      {/* settings + account */}
      <div className="space-y-1.5 border-t border-line p-2">
        <NavLink
          to="/settings"
          title="Settings"
          className={clsx(
            "flex h-10 items-center gap-3 rounded-lg border border-line px-2 text-sm font-semibold text-ink shadow-sm hover:bg-background",
            settingsActive && "bg-primary-soft",
            collapsed && "justify-center",
          )}
        >
          <IconBox active={settingsActive}>{I.settings}</IconBox>
          {!collapsed && (
            <>
              <span className="flex-1">Settings</span>
              <span className="text-muted">{I.chevronRight}</span>
            </>
          )}
        </NavLink>
        <AccountMenu collapsed={collapsed} />
      </div>
    </nav>
  );
}

function AccountMenu({ collapsed }: { collapsed: boolean }) {
  const { me, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  if (!me) return null;
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        title={`${me.user.name} · ${(me.user.customRole?.name ?? ROLE_LABEL[me.user.role])}`}
        className={clsx("flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left hover:bg-background", collapsed && "justify-center")}
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E3F6EF] text-[11px] font-bold text-[#1F7A5A]">{initials(me.user.name)}</span>
        {!collapsed && (
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[13px] font-semibold text-ink">{me.user.name}</span>
            <span className="block truncate text-[11px] text-muted">{(me.user.customRole?.name ?? ROLE_LABEL[me.user.role])}</span>
          </span>
        )}
      </button>
      {open ? (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute bottom-full left-0 z-50 mb-1 w-56 rounded-lg border border-line bg-surface p-1 shadow-lg">
            <p className="truncate px-3 py-2 text-xs text-muted">{me.user.email}</p>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate("/settings/business");
              }}
              className="block w-full rounded-md px-3 py-2 text-left text-sm text-ink hover:bg-background"
            >
              Profile & password
            </button>
            {me.permissions.includes("org.manage") ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate("/settings/billing");
                }}
                className="block w-full rounded-md px-3 py-2 text-left text-sm text-ink hover:bg-background"
              >
                Billing &amp; plan
              </button>
            ) : null}
            {me.user.isPlatformAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate("/platform");
                }}
                className="block w-full rounded-md px-3 py-2 text-left text-sm text-ink hover:bg-background"
              >
                All businesses (admin)
              </button>
            ) : null}
            <button
              type="button"
              onClick={async () => {
                setOpen(false);
                await signOut();
                navigate("/login", { replace: true });
              }}
              className="block w-full rounded-md px-3 py-2 text-left text-sm font-semibold text-coral hover:bg-coral/10"
            >
              Sign out
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

function IconBox({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <span
      className={clsx(
        "flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors",
        active ? "bg-primary text-white" : "text-slate-500",
      )}
    >
      {children}
    </span>
  );
}

function TopLink({ item, collapsed }: { item: Leaf; collapsed: boolean }) {
  return (
    <NavLink
      to={item.to}
      end={item.to === "/"}
      title={item.label}
      className={({ isActive }) =>
        clsx(
          "relative flex h-9 items-center gap-2.5 rounded-lg px-1.5 text-sm transition-colors",
          collapsed && "justify-center",
          isActive ? "bg-primary-soft font-semibold text-primary" : "text-slate-600 hover:bg-background hover:text-ink",
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute -left-2 top-1.5 h-6 w-1 rounded-r bg-primary" />}
          <IconBox active={isActive}>{item.icon}</IconBox>
          {collapsed ? <span className="sr-only">{item.label}</span> : <span className="truncate">{item.label}</span>}
        </>
      )}
    </NavLink>
  );
}

function GroupItem({
  group,
  collapsed,
  expanded,
  active,
  pathname,
  onToggle,
}: {
  group: Group;
  collapsed: boolean;
  expanded: boolean;
  active: boolean;
  pathname: string;
  onToggle: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        title={group.label}
        aria-expanded={expanded}
        className={clsx(
          "flex h-9 w-full items-center gap-2.5 rounded-lg px-1.5 text-left text-sm transition-colors hover:bg-background",
          collapsed && "justify-center",
          active || expanded ? "font-semibold text-ink" : "text-slate-600",
        )}
      >
        <span className={clsx("flex h-7 w-7 shrink-0 items-center justify-center", active ? "text-primary" : "text-slate-500")}>{group.icon}</span>
        {collapsed ? (
          <span className="sr-only">{group.label}</span>
        ) : (
          <>
            <span className="flex-1 truncate">{group.label}</span>
            <span className={clsx("text-slate-400 transition-transform", expanded && "rotate-180")}>{I.chevron}</span>
          </>
        )}
      </button>
      {expanded && !collapsed && (
        <ul className="ml-[19px] mt-0.5 space-y-0.5 border-l border-line pl-1.5">
          {group.children.map((c) => {
            const isActive = pathMatches(pathname, c.to);
            return (
              <li key={c.to}>
                <NavLink
                  to={c.to}
                  className={clsx(
                    "relative flex h-8 items-center gap-2 rounded-lg px-2 text-[13px] transition-colors",
                    isActive ? "bg-primary-soft font-semibold text-primary" : "text-slate-600 hover:bg-background hover:text-ink",
                  )}
                >
                  {isActive && <span className="absolute -left-[9px] top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-primary" />}
                  <span className={isActive ? "text-primary" : "text-slate-400"}>{c.icon}</span>
                  <span className="truncate">{c.label}</span>
                  {c.badge && (
                    <span className="rounded-full border border-sage/40 bg-sage/10 px-1.5 text-[9px] font-bold tracking-wide text-sage">{c.badge}</span>
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}
