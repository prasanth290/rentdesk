import { Link } from "react-router-dom";
import { useAuth } from "../../state/authStore.js";

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long" });

/** Trial ending / grace period / read-only notice across the top of the app. */
export function AccessBanner() {
  const { me, can } = useAuth();
  if (!me) return null;
  const a = me.access;
  const owner = can("org.manage");
  const scheduled = !!me.organization.nextPlan;

  let tone: "info" | "warn" | "stop" | null = null;
  let text = "";
  if (a.status === "trialing" && !scheduled && a.daysLeftInPeriod !== null && a.daysLeftInPeriod <= 5) {
    tone = "info";
    text = a.daysLeftInPeriod <= 1 ? "Your free trial ends today." : `Your free trial ends in ${a.daysLeftInPeriod} days.`;
  } else if (a.status === "grace" && !scheduled) {
    tone = "warn";
    text = `Your ${a.plan === "trial" ? "trial" : "plan"} has ended. You can keep working until ${longDate(a.readOnlyAt!)}; after that the account becomes read-only.`;
  } else if (a.status === "read_only") {
    tone = "stop";
    text = "This account is read-only: you can view and print everything, but changes are paused until a plan is chosen. Nothing has been deleted.";
  }
  if (!tone) return null;

  const cls = { info: "bg-primary-soft text-primary", warn: "bg-[#FFF4E0] text-[#8A5A00]", stop: "bg-[#FBE9E7] text-[#A8382C]" }[tone];
  return (
    <div role="status" className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm ${cls}`}>
      <span className="font-medium">{text}</span>
      {owner ? (
        <Link to="/settings/billing" className="rounded-md bg-white/70 px-2.5 py-1 text-xs font-semibold ring-1 ring-current/20 hover:bg-white">
          Choose a plan
        </Link>
      ) : (
        <span className="text-xs opacity-80">Ask the business owner to choose a plan.</span>
      )}
    </div>
  );
}
