import type { ReactNode } from "react";
import { Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import type { Permission } from "@aeoncare/shared";
import { AuthProvider, useAuth } from "./state/authStore.js";
import { ForgotPasswordPage, InvitePage, LoginPage, ResetPasswordPage, SetupPage, SignupPage } from "./pages/Auth/AuthPages.js";
import { TeamPage } from "./pages/Settings/TeamPage.js";
import { BusinessProfilePage } from "./pages/Settings/BusinessProfilePage.js";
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
import { DriverAccountPage, DriverJobPage, DriverJobsPage } from "./pages/Driver/DriverPages.js";
import { BillingPage } from "./pages/Settings/BillingPage.js";
import { PlatformPage } from "./pages/Platform/PlatformPage.js";
import { InvoicePage } from "./pages/Settings/InvoicePage.js";
import { CustomRolesPage } from "./pages/Settings/CustomRolesPage.js";
import { NotifyRemindPage } from "./pages/Settings/NotifyRemindPage.js";
import { EmailTemplatesPage } from "./pages/Settings/EmailTemplatesPage.js";
import { DocumentSettingsPage } from "./pages/Settings/DocumentSettingsPage.js";
import { OrderPrintPage } from "./pages/Rentouts/OrderPrintPage.js";
import { ReturnReceiptPage } from "./pages/Rentouts/ReturnReceiptPage.js";
import { HomePage } from "./pages/Public/HomePage.js";
import { PricingPage } from "./pages/Public/PricingPage.js";
import { ContactPage } from "./pages/Public/ContactPage.js";
import { DeliveryPolicyPage, PrivacyPage, RefundPolicyPage, TermsPage } from "./pages/Public/LegalPages.js";

/** The app itself needs a signed-in user; others are sent to /login and come back afterwards. */
function RequireAuth() {
  const { me, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return <div className="flex h-screen items-center justify-center text-sm text-muted">Loading…</div>;
  }
  // Visitors who aren't signed in see the public home page at /; everywhere else asks them to sign in.
  if (!me && location.pathname === "/") return <HomePage />;
  if (!me) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  // Drivers get the phone app only; the office screens aren't theirs.
  if (me.user.role === "driver" && !location.pathname.startsWith("/driver")) return <Navigate to="/driver" replace />;
  return (
    <BranchProvider key={me.organization.id}>
      <Outlet />
    </BranchProvider>
  );
}

/** Pages a role can't use show a short explanation instead (the server refuses the data anyway). */
function Allow({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { can } = useAuth();
  if (can(permission)) return <>{children}</>;
  return (
    <div className="mx-3 mt-3 rounded-xl border border-line bg-surface p-10 text-center">
      <p className="text-base font-semibold text-ink">You don't have access to this page</p>
      <p className="mt-1 text-sm text-muted">Your role doesn't include it. Ask your business owner or an admin if you need it.</p>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/refund-policy" element={<RefundPolicyPage />} />
        <Route path="/delivery-policy" element={<DeliveryPolicyPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        <Route path="/invite/:token" element={<InvitePage />} />
        <Route path="/setup/:token" element={<SetupPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/payments/:paymentId/receipt" element={<PaymentReceiptPage />} />
          <Route path="/rentouts/:id/print" element={<OrderPrintPage />} />
          <Route path="/rentouts/:id/return-receipt" element={<ReturnReceiptPage />} />
          <Route path="/quotations/:id/print" element={<OrderPrintPage />} />
          <Route path="/settings/billing/invoices/:id" element={<Allow permission="org.manage"><InvoicePage /></Allow>} />
          <Route path="/platform/invoices/:id" element={<InvoicePage admin />} />
          <Route path="/driver" element={<Allow permission="deliveries.handle"><DriverJobsPage /></Allow>} />
          <Route path="/driver/account" element={<DriverAccountPage />} />
          <Route path="/driver/:id" element={<Allow permission="deliveries.handle"><DriverJobPage /></Allow>} />
          <Route element={<AppShell />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/assets" element={<AssetsPage />} />
            <Route path="/assets/new" element={<Allow permission="assets.edit"><AssetFormPage /></Allow>} />
            <Route path="/assets/:id/edit" element={<Allow permission="assets.edit"><AssetFormPage /></Allow>} />
            <Route path="/rentouts" element={<RentoutsPage />} />
            <Route path="/rentouts/new" element={<Allow permission="rentals.edit"><NewOrderPage key="rentout" type="rentout" /></Allow>} />
            <Route path="/rentouts/:id" element={<RentoutDetailPage basePath="/rentouts" />} />
            <Route path="/quotations" element={<QuotationsPage />} />
            <Route path="/quotations/new" element={<Allow permission="rentals.edit"><NewOrderPage key="quotation" type="quotation" /></Allow>} />
            <Route path="/quotations/:id" element={<RentoutDetailPage basePath="/quotations" />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/inventory" element={<Navigate to="/inventory/stock" replace />} />
            <Route path="/inventory/:section" element={<InventoryPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/customers/new" element={<Allow permission="customers.edit"><CustomerFormPage /></Allow>} />
            <Route path="/customers/:id/edit" element={<Allow permission="customers.edit"><CustomerFormPage /></Allow>} />
            <Route path="/expenses" element={<Allow permission="expenses.view"><ExpensesPage /></Allow>} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/reports/rent" element={<Allow permission="reports.view"><RentReportsPage /></Allow>} />
            <Route path="/reports/profit-loss" element={<Allow permission="reports.view"><ProfitLossPage /></Allow>} />
            <Route path="/reports/asset-performance" element={<Allow permission="reports.view"><AssetPerformancePage /></Allow>} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/settings/team" element={<Allow permission="team.manage"><TeamPage /></Allow>} />
            <Route path="/settings/roles" element={<Allow permission="team.manage"><CustomRolesPage /></Allow>} />
            <Route path="/settings/business" element={<BusinessProfilePage />} />
            <Route path="/settings/documents" element={<DocumentSettingsPage />} />
            <Route path="/settings/notifications" element={<NotifyRemindPage />} />
            <Route path="/settings/email-templates" element={<EmailTemplatesPage />} />
            <Route path="/settings/billing" element={<Allow permission="org.manage"><BillingPage /></Allow>} />
            <Route path="/platform" element={<PlatformPage />} />
            <Route path="/settings/users" element={<Navigate to="/settings/team" replace />} />
            <Route path="/settings/:kind" element={<Allow permission="settings.manage"><SettingsListPage /></Allow>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  );
}
