import { NavLink } from "react-router-dom";
import clsx from "clsx";

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
}

const DashboardIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <rect x="3" y="3" width="7" height="9" rx="1.5" />
    <rect x="14" y="3" width="7" height="5" rx="1.5" />
    <rect x="14" y="12" width="7" height="9" rx="1.5" />
    <rect x="3" y="16" width="7" height="5" rx="1.5" />
  </svg>
);

const CalendarIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18" />
    <path d="M8 3v4M16 3v4" />
  </svg>
);

const AssetsIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M4 7l8-4 8 4-8 4-8-4Z" />
    <path d="M4 12l8 4 8-4" />
    <path d="M4 17l8 4 8-4" />
  </svg>
);

const RentoutsIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <path d="M8 9h8M8 13h8M8 17h5" />
  </svg>
);

const QuotationsIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M6 3h9l3 3v15H6Z" />
    <path d="M15 3v3h3" />
    <path d="M9 13h6M9 17h4" />
  </svg>
);

const PaymentsIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <rect x="3" y="6" width="18" height="12" rx="2" />
    <path d="M3 10h18" />
    <circle cx="7" cy="14.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

const InventoryIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <rect x="3" y="3" width="7" height="7" rx="1.2" />
    <rect x="14" y="3" width="7" height="7" rx="1.2" />
    <rect x="3" y="14" width="7" height="7" rx="1.2" />
    <rect x="14" y="14" width="7" height="7" rx="1.2" />
  </svg>
);

const CustomersIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3.5 20c0-3.6 2.9-6 5.5-6s5.5 2.4 5.5 6" />
    <circle cx="17" cy="8.5" r="2.4" />
    <path d="M15.5 14.3c2.2.3 4.5 2.3 4.5 5.7" />
  </svg>
);

const ExpensesIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M6 3h9l3 3v15H6Z" />
    <path d="M15 3v3h3" />
    <path d="M9 12h6M9 16h6" />
  </svg>
);

const NotificationsIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 13 6 9Z" />
    <path d="M10 19a2 2 0 0 0 4 0" />
  </svg>
);

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Dashboard", icon: DashboardIcon },
  { to: "/calendar", label: "Calendar", icon: CalendarIcon },
  { to: "/assets", label: "Assets", icon: AssetsIcon },
  { to: "/rentouts", label: "Rentouts", icon: RentoutsIcon },
  { to: "/quotations", label: "Quotations", icon: QuotationsIcon },
  { to: "/payments", label: "Payments", icon: PaymentsIcon },
  { to: "/inventory", label: "Inventory", icon: InventoryIcon },
  { to: "/customers", label: "Customers", icon: CustomersIcon },
  { to: "/expenses", label: "Expenses", icon: ExpensesIcon },
  { to: "/notifications", label: "Notifications", icon: NotificationsIcon },
];

export function IconRail() {
  return (
    <nav
      aria-label="Primary"
      className="flex h-full w-16 shrink-0 flex-col items-center gap-2 border-r border-black/5 bg-primary py-4"
    >
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === "/"}
          title={item.label}
          className={({ isActive }) =>
            clsx(
              "flex h-11 w-11 items-center justify-center rounded-lg text-white/70 transition-colors",
              "hover:bg-white/10 hover:text-white focus-visible:text-white",
              isActive && "bg-white/15 text-white",
            )
          }
        >
          <span className="sr-only">{item.label}</span>
          {item.icon}
        </NavLink>
      ))}
    </nav>
  );
}
