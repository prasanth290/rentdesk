import "./env.js";
import { app } from "./app.js";
import { runAsSystem, runAsTenant } from "./lib/tenant.js";
import { prisma } from "./lib/prisma.js";
import { printSetupLinks } from "./routes/auth.routes.js";
import { runScheduledNotificationChecks } from "./services/notifications.service.js";
import { sendBillingNotices } from "./services/billing.service.js";

const PORT = Number(process.env.PORT ?? 4000);

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});

// §3.1: "Rent Starting" and "Payment Reminder" are scheduled-job notification types —
// run once at startup, then on a recurring interval, in-process (no external cron in this build).
// Scheduled notifications run once per organisation, each inside its own tenant context.
async function runChecksForAllOrganisations() {
  const orgs = await runAsSystem(() => prisma.organization.findMany({ select: { id: true } }));
  for (const o of orgs) await runAsTenant({ organizationId: o.id, userId: null, role: null }, () => runScheduledNotificationChecks());
  await sendBillingNotices();
}
void runChecksForAllOrganisations().catch((err) => console.error("Scheduled checks failed:", err));
setInterval(() => void runChecksForAllOrganisations().catch((err) => console.error("Scheduled checks failed:", err)), 15 * 60 * 1000);

void printSetupLinks().catch((err) => console.error("Owner setup check failed:", err));
