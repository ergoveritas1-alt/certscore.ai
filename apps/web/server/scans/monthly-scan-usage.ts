import { query, queryOne, withWriteTransaction } from "@website-signal-risk-scanner/db";
import { USAGE_METRIC_KEYS } from "@website-signal-risk-scanner/shared";
import { getMonthlyScanUsageWindow, type ScanUsageSchedule } from "../../lib/scans/monthly-scan-usage-window";

type UsageRow = { organization_id: string; counter_id: string | null; counter_value: number | null; scan_count: number };
type UsageWindow = { organizationId: string; periodStart: string; periodEnd: string };

const USAGE_SQL = `select windows.organization_id, counter.id as counter_id, counter.value as counter_value,
       (select count(*)::int from scans
         where organization_id = windows.organization_id and scan_type in ('full', 'scheduled')
           and created_at >= (windows.period_start::timestamp at time zone 'UTC')
           and created_at < ((windows.period_end + 1)::timestamp at time zone 'UTC')) as scan_count
  from unnest($1::uuid[], $2::date[], $3::date[]) as windows(organization_id, period_start, period_end)
  left join lateral (
    select id, value from usage_counters
     where organization_id = windows.organization_id and period_start = windows.period_start and metric_key = $4
     order by period_end desc limit 1
  ) counter on true`;

function usageParams(windows: readonly UsageWindow[]) {
  return [windows.map((window) => window.organizationId), windows.map((window) => window.periodStart),
    windows.map((window) => window.periodEnd), USAGE_METRIC_KEYS.manualFullScans];
}

export async function readWorkspaceMonthlyUsageInWindows(windows: readonly UsageWindow[]) {
  if (windows.length === 0) return new Map<string, number>();
  const { rows } = await query<UsageRow>(USAGE_SQL, usageParams(windows), { readOnly: true });
  return new Map(rows.map((row) => [row.organization_id, Math.max(row.counter_value ?? 0, row.scan_count)]));
}

export async function readWorkspaceMonthlyScanUsage(organizationId: string, now = new Date()) {
  const schedule = await queryOne<ScanUsageSchedule>(
    `select scan_usage_reset_anchor::text as "resetAnchor", scan_usage_transition_start::text as "transitionStart"
       from organizations where id = $1`,
    [organizationId], { readOnly: true }
  );
  const window = getMonthlyScanUsageWindow(schedule, now);
  const usage = await readWorkspaceMonthlyUsageInWindows([{ organizationId, ...window }]);
  return { ...window, used: usage.get(organizationId) ?? 0 };
}

export async function reserveWorkspaceMonthlyScan(organizationId: string, planLimit: number | null, now?: Date) {
  return withWriteTransaction(async (client) => {
    // Serialize reservations with other reservations and reset-date changes for this workspace.
    const { rows: [schedule] } = await client.query<ScanUsageSchedule & { limitOverride: number | null }>(
      `select scan_usage_reset_anchor::text as "resetAnchor", scan_usage_transition_start::text as "transitionStart",
              manual_rescan_limit_override as "limitOverride"
         from organizations where id = $1 for no key update`, [organizationId]
    );
    if (!schedule) throw new Error("Workspace scan limits are unavailable.");
    const window = getMonthlyScanUsageWindow(schedule, now ?? new Date());
    const { rows: [usage] } = await client.query<UsageRow>(USAGE_SQL, usageParams([{ organizationId, ...window }]));
    if (!usage) throw new Error("Workspace scan usage is unavailable.");
    const used = Math.max(usage.counter_value ?? 0, usage.scan_count);
    const limit = schedule.limitOverride ?? planLimit;
    if (limit !== null && used >= limit) return { reserved: false, limit };

    if (usage.counter_id) {
      await client.query(`update usage_counters set value = $2, period_end = $3 where id = $1`, [usage.counter_id, used + 1, window.periodEnd]);
    } else {
      await client.query(
        `insert into usage_counters (organization_id, period_start, period_end, metric_key, value)
         values ($1, $2, $3, $4, $5)`, [organizationId, window.periodStart, window.periodEnd, USAGE_METRIC_KEYS.manualFullScans, used + 1]
      );
    }
    return { reserved: true, limit };
  });
}
