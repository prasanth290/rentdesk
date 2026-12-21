import express from "express";
import { errorHandler } from "./middleware/errorHandler.js";
import { authorize, enforceAccess, requireAuth } from "./middleware/auth.js";
import { billingRouter, billingWebhook } from "./routes/billing.routes.js";
import { documentsRouter } from "./routes/documents.routes.js";
import { alertsRouter } from "./routes/alerts.routes.js";
import { platformRouter } from "./routes/platform.routes.js";
import authRouter from "./routes/auth.routes.js";
import { orgRouter, teamRouter } from "./routes/team.routes.js";
import driverRouter from "./routes/driver.routes.js";
import { filesRouter } from "./lib/storage.js";
import branchesRouter from "./routes/branches.routes.js";
import categoriesRouter from "./routes/categories.routes.js";
import brandsRouter from "./routes/brands.routes.js";
import usersRouter from "./routes/users.routes.js";
import customersRouter from "./routes/customers.routes.js";
import assetsRouter from "./routes/assets.routes.js";
import rentoutsRouter from "./routes/rentouts.routes.js";
import paymentsRouter from "./routes/payments.routes.js";
import dashboardRouter from "./routes/dashboard.routes.js";
import reportsRouter from "./routes/reports.routes.js";
import inventoryRouter from "./routes/inventory.routes.js";
import suppliersRouter from "./routes/suppliers.routes.js";
import adjustmentOrdersRouter from "./routes/adjustmentOrders.routes.js";
import transferOrdersRouter from "./routes/transferOrders.routes.js";
import purchaseOrdersRouter from "./routes/purchaseOrders.routes.js";
import returnOrdersRouter from "./routes/returnOrders.routes.js";
import customerCategoriesRouter from "./routes/customerCategories.routes.js";
import notificationsRouter from "./routes/notifications.routes.js";
import expensesRouter from "./routes/expenses.routes.js";
import expenseCategoriesRouter from "./routes/expenseCategories.routes.js";
import tasksRouter from "./routes/tasks.routes.js";
import lookupsRouter from "./routes/lookups.routes.js";
import { cronRouter } from "./routes/cron.routes.js";
import { isProduction } from "./lib/runtime.js";


export const app = express();

// The client is served from the same origin (Vite proxy in dev), so no cross-origin access is needed.
app.set("trust proxy", 1);
app.disable("x-powered-by");
// Security headers for every server response (the web pages get the same from the host's config).
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  if (isProduction) res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
});
// Razorpay webhook: public, verified by signature over the raw body, so it comes before JSON parsing.
app.use("/api/billing/webhook", billingWebhook);
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRouter);
app.use("/api/cron", cronRouter);

// Everything below needs a signed-in user and runs as that user's organisation.
app.use("/api", requireAuth, authorize, enforceAccess);
// Uploaded files: only members of the business that owns them (see lib/storage.ts).
app.use("/files", requireAuth, filesRouter);

app.use("/api/branches", branchesRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/brands", brandsRouter);
app.use("/api/users", usersRouter);
app.use("/api/customers", customersRouter);
app.use("/api/assets", assetsRouter);
app.use("/api/rentouts", rentoutsRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/inventory", inventoryRouter);
app.use("/api/suppliers", suppliersRouter);
app.use("/api/adjustment-orders", adjustmentOrdersRouter);
app.use("/api/transfer-orders", transferOrdersRouter);
app.use("/api/purchase-orders", purchaseOrdersRouter);
app.use("/api/return-orders", returnOrdersRouter);
app.use("/api/customer-categories", customerCategoriesRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/expenses", expensesRouter);
app.use("/api/expense-categories", expenseCategoriesRouter);
app.use("/api/tasks", tasksRouter);
app.use("/api/settings", documentsRouter);
app.use("/api/settings", alertsRouter);
app.use("/api/settings", lookupsRouter);
app.use("/api/team", teamRouter);
app.use("/api/org", orgRouter);
app.use("/api/driver", driverRouter);
app.use("/api/billing", billingRouter);
app.use("/api/platform", platformRouter);

app.use(errorHandler);
