import { prisma } from "../lib/prisma.js";
import { runAsSystem, runAsTenant } from "../lib/tenant.js";
import { runScheduledNotificationChecks } from "./notifications.service.js";
import { sendBillingNotices } from "./billing.service.js";

/**
 * Everything that runs on a timer. Called every 15 minutes by the long-running server
 * (your computer, an AWS server), or by Vercel Cron through POST /api/cron/run.
 */
export async function runScheduledJobs() {
  const started = Date.now();
  const orgs = await runAsSystem(() => prisma.organization.findMany({ select: { id: true } }));
  // Notifications run once per business, each inside its own tenant context.
  for (const o of orgs) await runAsTenant({ organizationId: o.id, userId: null, role: null }, () => runScheduledNotificationChecks());
  await sendBillingNotices();
  // Housekeeping: expired attempt counters, sessions and one-time links.
  const now = new Date();
  await runAsSystem(async () => {
    await prisma.rateLimit.deleteMany({ where: { resetAt: { lt: now } } });
    await prisma.session.deleteMany({ where: { expiresAt: { lt: now } } });
    await prisma.authToken.deleteMany({ where: { expiresAt: { lt: new Date(now.getTime() - 7 * 864e5) } } });
  });
  return { businesses: orgs.length, ms: Date.now() - started };
}
