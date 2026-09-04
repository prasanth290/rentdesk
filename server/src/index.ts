import { app } from "./app.js";
import { runScheduledNotificationChecks } from "./services/notifications.service.js";

const PORT = Number(process.env.PORT ?? 4000);

app.listen(PORT, () => {
  console.log(`AeonCare API listening on http://localhost:${PORT}`);
});

// §3.1: "Rent Starting" and "Payment Reminder" are scheduled-job notification types —
// run once at startup, then on a recurring interval, in-process (no external cron in this build).
void runScheduledNotificationChecks();
setInterval(() => void runScheduledNotificationChecks(), 15 * 60 * 1000);
