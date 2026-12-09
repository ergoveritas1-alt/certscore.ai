import { getMonthlyScanUsageWindow } from "../../lib/scans/monthly-scan-usage-window";
import { entitlementPeriod } from "../../lib/promotions/black-friday";

export type AdminWorkspaceUsageSchedule = {
  allowance_source: "plan" | "marketplace" | "promotion" | "promotion_expired";
  scan_usage_reset_anchor: string | null;
  scan_usage_transition_start: string | null;
  promotion_activated_at: Date | null;
  promotion_application_id: string | null;
  promotion_entitlement_end: Date | null;
};

export function getAdminWorkspaceUsageWindow(schedule: AdminWorkspaceUsageSchedule, now: Date) {
  switch (schedule.allowance_source) {
    case "plan":
      return { kind: "monthly" as const, ...getMonthlyScanUsageWindow({
        resetAnchor: schedule.scan_usage_reset_anchor,
        transitionStart: schedule.scan_usage_transition_start
      }, now) };
    case "marketplace":
      return { kind: "monthly" as const, ...getMonthlyScanUsageWindow(null, now) };
    case "promotion": {
      if (!schedule.promotion_activated_at || !schedule.promotion_application_id) return null;
      const period = entitlementPeriod(schedule.promotion_activated_at, now);
      if (!period) return null;
      const end = schedule.promotion_entitlement_end && schedule.promotion_entitlement_end < period.end
        ? schedule.promotion_entitlement_end : period.end;
      return { kind: "promotion" as const, ...period, end, applicationId: schedule.promotion_application_id };
    }
    case "promotion_expired":
      return null;
  }
}

export function adminWorkspaceUsageBounds(window: ReturnType<typeof getAdminWorkspaceUsageWindow>) {
  if (!window) return { periodStart: null, periodEnd: null };
  return window.kind === "monthly"
    ? { periodStart: `${window.periodStart}T00:00:00Z`, periodEnd: `${window.resetDate}T00:00:00Z` }
    : { periodStart: window.start.toISOString(), periodEnd: window.end.toISOString() };
}
