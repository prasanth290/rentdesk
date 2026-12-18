import { Routes, Route, Navigate } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell.js";
import { BranchProvider } from "./state/branchStore.js";
import { DashboardPage } from "./pages/Dashboard/DashboardPage.js";
import { CalendarPage } from "./pages/Calendar/CalendarPage.js";
import { AssetsPage } from "./pages/Assets/AssetsPage.js";
import { RentoutsPage } from "./pages/Rentouts/RentoutsPage.js";
import { RentoutDetailPage } from "./pages/Rentouts/detail/RentoutDetailPage.js";
import { QuotationsPage } from "./pages/Quotations/QuotationsPage.js";
import { AssetFormPage } from "./pages/Assets/form/AssetFormPage.js";
import { CustomerFormPage } from "./pages/Customers/CustomerFormPage.js";
import { RentReportsPage } from "./pages/Reports/RentReportsPage.js";
import { ProfitLossPage } from "./pages/Reports/ProfitLossPage.js";
import { AssetPerformancePage } from "./pages/Reports/AssetPerformancePage.js";
import { TasksPage } from "./pages/Tasks/TasksPage.js";
import { SettingsPage } from "./pages/Settings/SettingsPage.js";
import { SettingsListPage } from "./pages/Settings/SettingsListPage.js";
import { PaymentReceiptPage } from "./pages/Payments/PaymentReceiptPage.js";
import { PaymentsPage } from "./pages/Payments/PaymentsPage.js";
import { InventoryPage } from "./pages/Inventory/InventoryPage.js";
import { CustomersPage } from "./pages/Customers/CustomersPage.js";
import { NotificationsPage } from "./pages/Notifications/NotificationsPage.js";
import { ExpensesPage } from "./pages/Expenses/ExpensesPage.js";
import { NewOrderPage } from "./pages/Rentouts/wizard/NewOrderPage.js";

export default function App() {
  return (
    <BranchProvider>
      <Routes>
        <Route path="/payments/:paymentId/receipt" element={<PaymentReceiptPage />} />
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/assets" element={<AssetsPage />} />
          <Route path="/assets/new" element={<AssetFormPage />} />
          <Route path="/assets/:id/edit" element={<AssetFormPage />} />
          <Route path="/rentouts" element={<RentoutsPage />} />
          <Route path="/rentouts/new" element={<NewOrderPage key="rentout" type="rentout" />} />
          <Route path="/rentouts/:id" element={<RentoutDetailPage basePath="/rentouts" />} />
          <Route path="/quotations" element={<QuotationsPage />} />
          <Route path="/quotations/new" element={<NewOrderPage key="quotation" type="quotation" />} />
          <Route path="/quotations/:id" element={<RentoutDetailPage basePath="/quotations" />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/inventory" element={<Navigate to="/inventory/stock" replace />} />
          <Route path="/inventory/:section" element={<InventoryPage />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/customers/new" element={<CustomerFormPage />} />
          <Route path="/customers/:id/edit" element={<CustomerFormPage />} />
          <Route path="/expenses" element={<ExpensesPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/reports/rent" element={<RentReportsPage />} />
          <Route path="/reports/profit-loss" element={<ProfitLossPage />} />
          <Route path="/reports/asset-performance" element={<AssetPerformancePage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/:kind" element={<SettingsListPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BranchProvider>
  );
}
