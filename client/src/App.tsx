import { Routes, Route, Navigate } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell.js";
import { BranchProvider } from "./state/branchStore.js";
import { DashboardPage } from "./pages/Dashboard/DashboardPage.js";
import { CalendarPage } from "./pages/Calendar/CalendarPage.js";
import { AssetsPage } from "./pages/Assets/AssetsPage.js";
import { RentoutsPage } from "./pages/Rentouts/RentoutsPage.js";
import { RentoutDetailPage } from "./pages/Rentouts/detail/RentoutDetailPage.js";
import { QuotationsPage } from "./pages/Quotations/QuotationsPage.js";
import { PaymentsPage } from "./pages/Payments/PaymentsPage.js";
import { InventoryPage } from "./pages/Inventory/InventoryPage.js";
import { CustomersPage } from "./pages/Customers/CustomersPage.js";
import { NotificationsPage } from "./pages/Notifications/NotificationsPage.js";
import { ExpensesPage } from "./pages/Expenses/ExpensesPage.js";
import { ComingSoon } from "./components/layout/ComingSoon.js";

export default function App() {
  return (
    <BranchProvider>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/assets" element={<AssetsPage />} />
          <Route path="/rentouts" element={<RentoutsPage />} />
          <Route path="/rentouts/:id" element={<RentoutDetailPage basePath="/rentouts" />} />
          <Route path="/quotations" element={<QuotationsPage />} />
          <Route path="/quotations/:id" element={<RentoutDetailPage basePath="/quotations" />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/inventory" element={<Navigate to="/inventory/stock" replace />} />
          <Route path="/inventory/:section" element={<InventoryPage />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/expenses" element={<ExpensesPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/reports/rent" element={<ComingSoon title="Rent reports" />} />
          <Route path="/reports/profit-loss" element={<ComingSoon title="Profit & Loss" />} />
          <Route path="/reports/asset-performance" element={<ComingSoon title="Asset performance" />} />
          <Route path="/tasks" element={<ComingSoon title="Tasks" />} />
          <Route path="/settings" element={<ComingSoon title="Settings" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BranchProvider>
  );
}
