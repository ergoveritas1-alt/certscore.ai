import { mcpWorkflowCohortSql } from "../../lib/admin/mcp-workflow-cohort";
import { activityTrafficSql, activityTrafficDefaultVisibilitySql } from "../../lib/admin/activity-provenance";
import { MCP_TRAFFIC_EXCLUSIONS_SQL } from "../../lib/admin/mcp-traffic-exclusions";
import { cache } from "react";
import { withServerTiming } from "../performance/log-server-timing";
import { MCP_RESPONSE_CATEGORY_SQL, MCP_AGENT_NEXT_STEP_SQL, MCP_RETRY_SQL, MCP_FAILURE_SOURCE_SQL, MCP_RESPONSE_CAPTURED_SQL, MCP_RESPONSE_CATEGORIES, MCP_AGENT_NEXT_STEPS, MCP_FAILURE_SOURCES, type McpResponseCategory, type McpAgentNextStep, type McpFailureSource } from "../../lib/admin/mcp-response-review";
import { MCP_INVALID_REQUEST_SQL, MCP_EXECUTION_ERROR_SQL, MCP_SCAN_LIMITED_SQL } from "../../lib/admin/mcp-request-outcome";
import { mcpContextAnchors, mcpRelatedContextSql, parseMcpRelatedContext, type McpRelatedContext } from "../../lib/admin/mcp-related-context";
import "server-only";
import { mcpFunnelSql, MCP_FUNNEL_RESULT_TOOLS, MCP_FUNNEL_FOLLOW_UP_MINUTES, type McpFunnelData } from "../../lib/admin/mcp-funnel";
import { SCAN_NO_GO_SNAPSHOT_OUTCOMES } from "@website-signal-risk-scanner/shared";
import { mcpCallerAnchors, mcpCallerActivitySql, type McpCallerActivity } from "../../lib/admin/mcp-caller-activity";

import { MCP_DISCOVERY_PERIODS, mcpDiscoverySql, type McpDiscoveryClient, type McpDiscoveryPeriod } from "../../lib/admin/mcp-discovery";

import { unstable_cache } from "next/cache";
import { query, queryOne } from "@website-signal-risk-scanner/db";
import { isScanNoGoSnapshotOutcome, MCP_TELEMETRY_RETENTION_DAYS, type McpTelemetrySurface } from "@website-signal-risk-scanner/shared";
import { calculateMcpTelemetryRates } from "../../lib/admin/mcp-telemetry-rates";
import { MAC_MINI_SCAN_BOT_API_KEY_NAMES } from "../../lib/admin/mac-mini-scan-bot";
import {
  INTERNAL_QA_EMAILS,
  INTERNAL_QA_MCP_CLIENT_NAMES,
  INTERNAL_QA_REQUESTER_IPS,
} from "../../lib/admin/admin-traffic-scope";
import {
  ADMIN_OPERATIONAL_SNAPSHOT_CONFIG,
  type AdminOperationalSnapshotPeriod,
} from "../../lib/admin/admin-operational-snapshot";
import { requesterIpAttributionFromRequest, type RequesterIpAttributionSource } from "../../lib/admin/requester-ip-attribution";
import { parseAdminEvidenceMatrix, type AdminEvidenceMatrix } from "../../lib/scans/admin-evidence-matrix";
import { requirePlatformAdminContext } from "./platform-admin";

type CountValue = number | string | null;

type SummaryRow = {
  actor_count: CountValue;
  bundle_count: CountValue;
  scan_limited_count: CountValue;
  invalid_request_count: CountValue;
  error_count: CountValue;
  invocation_count: CountValue;
  newest_event_at: string | null;
  new_scan_count: CountValue;
  p50_duration_ms: CountValue;
  p95_duration_ms: CountValue;
  quota_limited_count: CountValue;
  reused_scan_count: CountValue;
  scan_count: CountValue;
  session_count: CountValue;
  status_count: CountValue;
  success_count: CountValue;
};

type ComparisonRow = {
  scan_limited_count: CountValue;
  invalid_request_count: CountValue;
  error_count: CountValue;
  invocation_count: CountValue;
  p95_duration_ms: CountValue;
};

type TrendRow = {
  bucket_label: string;
  scan_limited: CountValue;
  invalid_requests: CountValue;
  errors: CountValue;
  invocations: CountValue;
  quota_limited: CountValue;
};

export type AdminMcpSnapshotPeriod = AdminOperationalSnapshotPeriod;

type ToolRow = {
  calls: CountValue;
  scan_limited: CountValue;
  invalid_requests: CountValue;
  errors: CountValue;
  p50_duration_ms: CountValue;
  p95_duration_ms: CountValue;
  surface: McpTelemetrySurface;
  tool_name: string;
};

type SurfaceRow = {
  actors: CountValue;
  calls: CountValue;
  scan_limited: CountValue;
  invalid_requests: CountValue;
  errors: CountValue;
  sessions: CountValue;
  surface: McpTelemetrySurface;
};

type SourceRow = {
  actor_count: CountValue;
  auth_class: "anonymous" | "authenticated";
  calls: CountValue;
  client_family: string;
  session_count: CountValue;
  source: "openai" | "anthropic" | "google" | "xai" | "other" | "unknown";
  source_attribution: string;
  surface: McpTelemetrySurface;
};

type HostnameRow = {
  calls: CountValue;
  last_requested_at: string;
  scan_requests: CountValue;
  target_hostname: string;
};

export type AdminMcpTelemetryEvent = {
  response_category?: McpResponseCategory;
  agent_next_step?: McpAgentNextStep;
  response_retry?: string;
  failure_source?: McpFailureSource;
  caller_activity?: McpCallerActivity | null;
  related_context?: McpRelatedContext | null;
  request_details?: unknown;
  access_posture_class: string | null;
  admin_summary_generated_at: string | null;
  actor_id: string | null;
  attribution_confidence: "verified" | "corroborated" | "declared" | "inferred" | "unknown";
  attribution_ruleset_version: string;
  attribution_signals: string[];
  auth_class: "anonymous" | "authenticated";
  blocked_flag: boolean | null;
  captcha_flag: boolean | null;
  client_family: string;
  client_name: string | null;
  caller_product: "chatgpt" | "codex" | "claude" | "claude_code" | "gemini_cli" | "grok" | "other" | "unknown";
  duration_ms: number;
  error_code: string | null;
  evidence_matrix: AdminEvidenceMatrix | null;
  execution_channel: "hosted_connector" | "api_managed_mcp" | "desktop_cli" | "custom_mcp" | "unknown";
  event_id: string;
  freshness: "latest" | "refresh" | null;
  industry: string | null;
  installation_origin: "openai_directory" | "anthropic_directory" | "xai_catalog" | "direct" | "unknown";
  mode_detail: string | null;
  mode_format: string | null;
  occurred_at: string;
  outcome: "success" | "error" | "rate_limited";
  page_url: string | null;
  primary_language: string | null;
  quota_outcome: "allowed" | "rate_limited" | "not_applicable";
  request_id: string;
  requested_resource: string | null;
  requested_resource_type: "url" | "domain" | "scan_id" | "job_id" | null;
  requester_network: "anthropic" | "direct" | "unknown";
  scan_decision: "reused" | "new" | "unavailable" | "not_applicable";
  scan_elapsed_seconds: number | null;
  scan_from: string | null;
  scan_id: string | null;
  scan_outcome: string | null;
  scan_status: string | null;
  scanner_egress_id: string | null;
  scanner_egress_provider: string | null;
  score: number | null;
  session_id: string | null;
  source: "openai" | "anthropic" | "google" | "xai" | "other" | "unknown";
  source_attribution: string;
  source_ip: string | null;
  source_ip_hash: string | null;
  source_ip_source: RequesterIpAttributionSource;
  surface: McpTelemetrySurface;
  target_hostname: string | null;
  target_provenance: "request" | "canonical_scan" | null;
  tool_name: string;
  top_finding_count: number | null;
  tranco_rank: number | null;
  transport_outcome: "mcp_result" | "mcp_error" | "http_429";
  perspective_provenance: "request" | "canonical_scan" | null;
};

type AdminMcpTelemetryEventRow = Omit<AdminMcpTelemetryEvent, "evidence_matrix" | "source_ip" | "source_ip_hash" | "source_ip_source"> & {
  admin_evidence_matrix: unknown;
  retained_requester_ip: string | null;
  retained_requester_ip_hash: string | null;
  requester_request_context: unknown;
  requester_requested_by: unknown;
};

export function isAdminMcpEvidenceUnavailable(input: Pick<AdminMcpTelemetryEvent, "scan_outcome" | "scan_status">) {
  return isScanNoGoSnapshotOutcome(input.scan_outcome)
    || input.scan_status === "failed"
    || input.scan_status === "expired"
    || input.scan_status === "rate_limited";
}

export type AdminMcpTelemetryEventFilters = {
  responseCategory?: McpResponseCategory | null;
  agentNextStep?: McpAgentNextStep | null;
  failureSource?: McpFailureSource | null;
  responseCapture?: "recorded" | "missing" | null;
  clientName?: string | null;
  confidence?: "verified" | "corroborated" | "declared" | "inferred" | "unknown" | null;
  excludeMacMiniScanBot?: boolean;
  includeCanary?: boolean;
  outcome?: "success" | "error" | "invalid_request" | "scan_limited" | "rate_limited" | null;
  query?: string | null;
  scanDecision?: "reused" | "new" | "unavailable" | "not_applicable" | null;
  product?: "chatgpt" | "codex" | "claude" | "claude_code" | "gemini_cli" | "grok" | "other" | "unknown" | null;
  source?: "openai" | "anthropic" | "google" | "xai" | "other" | "unknown" | null;
  surface?: McpTelemetrySurface | null;
  timeSpan?: "all" | "4h" | "6h" | "12h" | "24h" | "7d" | "30d";
  toolName?: string | null;
};

type TotalRow = {
  total_count: CountValue;
};

type RetentionRow = {
  expired_event_count: CountValue;
  newest_event_at: string | null;
  oldest_event_at: string | null;
  total_event_count: CountValue;
};

type ActivationFunnelRow = {
  first_tool_count: CountValue;
  initialized_count: CountValue;
  scan_requested_count: CountValue;
  tools_listed_count: CountValue;
};

type GrowthRow = {
  bundle_retrieval_count: CountValue;
  completed_scan_count: CountValue;
  repeat_actor_30d_count: CountValue;
  repeat_actor_7d_count: CountValue;
};

function count(value: CountValue) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function nullableNumber(value: CountValue) {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

// Resolve historical ownership once per cache window, not once per dashboard query.
const loadCachedMcpTrafficExclusions = unstable_cache(async () => {
  const result = await withServerTiming("app.admin.mcp.exclusions", () => queryOne<{ qa: string[]; macmini: string[] }>(MCP_TRAFFIC_EXCLUSIONS_SQL,
    [INTERNAL_QA_EMAILS, MAC_MINI_SCAN_BOT_API_KEY_NAMES], { readOnly: true }));
  if (!result) throw new Error("MCP traffic classification unavailable");
  return result;
}, ["admin-mcp-traffic-exclusions-v2-original-requester"], { revalidate: 30 });
const loadMcpTrafficExclusions = cache(() => loadCachedMcpTrafficExclusions());

function macMiniMcpTrafficFilter(alias: string, excludeParameter: string, scanIdsParameter: string) {
  const prefix = alias ? `${alias}.` : "";
  return `and (${excludeParameter}::boolean = false or not coalesce(${prefix}scan_id = any(${scanIdsParameter}::text[]), false))`;
}

function internalQaMcpTrafficFilter(alias: string, scanIdsParameter: string, requesterIpParameter: string, clientNameParameter: string) {
  const prefix = alias ? `${alias}.` : "";
  return `and ${activityTrafficDefaultVisibilitySql(activityTrafficSql(alias || "events"))} and not (
    ${prefix}is_canary
    or lower(coalesce(${prefix}client_name, '')) = any(${clientNameParameter}::text[])
    or coalesce(host(${prefix}requester_ip), '') = any(${requesterIpParameter}::text[])
    or coalesce(${prefix}scan_id = any(${scanIdsParameter}::text[]), false)
  )`;
}

async function loadAdminMcpTelemetryDashboardUncached(
  snapshotPeriod: AdminMcpSnapshotPeriod = "24h",
  toolPeriod: AdminMcpSnapshotPeriod = "24h",
  sourcePeriod: AdminMcpSnapshotPeriod = "24h",
  includeCanary = false,
  excludeMacMiniScanBot = true,
) {
  const exclusions = await loadMcpTrafficExclusions();
  const snapshotConfig = ADMIN_OPERATIONAL_SNAPSHOT_CONFIG[snapshotPeriod] ?? ADMIN_OPERATIONAL_SNAPSHOT_CONFIG["24h"];
  const toolConfig = ADMIN_OPERATIONAL_SNAPSHOT_CONFIG[toolPeriod] ?? ADMIN_OPERATIONAL_SNAPSHOT_CONFIG["24h"];
  const sourceConfig = ADMIN_OPERATIONAL_SNAPSHOT_CONFIG[sourcePeriod] ?? ADMIN_OPERATIONAL_SNAPSHOT_CONFIG["24h"];
  const internalQaFilter = includeCanary ? "" : internalQaMcpTrafficFilter("events", "$3", "$4", "$5");
  const macMiniFilter = macMiniMcpTrafficFilter("events", "$1", "$2");
  const macMiniEventFilter = macMiniMcpTrafficFilter("events", "$1", "$2");
  const dashboardFilterValues: unknown[] = [
    excludeMacMiniScanBot,
    exclusions.macmini,
  ];
  if (!includeCanary) {
    dashboardFilterValues.push(
      exclusions.qa,
      INTERNAL_QA_REQUESTER_IPS,
      INTERNAL_QA_MCP_CLIENT_NAMES,
    );
  }
  const retentionDaysParameter = `$${dashboardFilterValues.length + 1}`;
  const activationFilter = includeCanary
    ? ""
    : `and ${activityTrafficDefaultVisibilitySql(activityTrafficSql("activation"))} and lower(coalesce(activation.client_name, '')) <> all($1::text[])
       and not exists (
         select 1
           from public.mcp_tool_invocation_events linked
          where linked.is_canary
            and ((activation.session_id is not null and linked.session_id = activation.session_id)
              or (activation.actor_id is not null and linked.actor_id = activation.actor_id))
       )`;
  const [summaryResult, trendResult, toolResult, surfaceResult, sourceResult, hostnameResult, retentionResult, comparisonResult, activationResult, growthResult] = await Promise.all([
    queryOne<SummaryRow>(
      `select count(*) as invocation_count,
              count(distinct session_id) filter (where session_id is not null) as session_count,
              count(distinct actor_id) filter (where actor_id is not null) as actor_count,
              count(*) filter (where tool_name = 'certscore_scan_site') as scan_count,
              count(*) filter (where tool_name = 'certscore_get_scan_status') as status_count,
              count(*) filter (where tool_name = 'certscore_get_scan_bundle') as bundle_count,
              count(*) filter (where outcome = 'success') as success_count,
              count(*) filter (where ${MCP_SCAN_LIMITED_SQL}) as scan_limited_count,
              count(*) filter (where ${MCP_INVALID_REQUEST_SQL}) as invalid_request_count,
              count(*) filter (where ${MCP_EXECUTION_ERROR_SQL}) as error_count,
              count(*) filter (where outcome = 'rate_limited') as quota_limited_count,
              count(*) filter (where scan_decision = 'reused') as reused_scan_count,
              count(*) filter (where scan_decision = 'new') as new_scan_count,
              max(occurred_at) as newest_event_at,
              percentile_cont(0.5) within group (order by duration_ms) as p50_duration_ms,
              percentile_cont(0.95) within group (order by duration_ms) as p95_duration_ms
         from public.mcp_tool_invocation_events events
        where occurred_at >= ${snapshotConfig.bucketStart}
          and occurred_at < ${snapshotConfig.bucketEnd} + interval '${snapshotConfig.step}'
          ${internalQaFilter}
          ${macMiniFilter}`,
      dashboardFilterValues,
      { readOnly: true },
    ),
    query<TrendRow>(
      `with buckets as (
         select generate_series(
           ${snapshotConfig.bucketStart},
           ${snapshotConfig.bucketEnd},
           interval '${snapshotConfig.step}'
         ) as bucket
       )
       select to_char(buckets.bucket at time zone 'America/Los_Angeles', '${snapshotConfig.bucketLabel}') as bucket_label,
              count(events.event_id) as invocations,
              count(events.event_id) filter (where ${MCP_SCAN_LIMITED_SQL}) as scan_limited,
              count(events.event_id) filter (where ${MCP_INVALID_REQUEST_SQL}) as invalid_requests,
              count(events.event_id) filter (where ${MCP_EXECUTION_ERROR_SQL}) as errors,
              count(events.event_id) filter (where events.outcome = 'rate_limited') as quota_limited
         from buckets
         left join public.mcp_tool_invocation_events events
           on events.occurred_at >= buckets.bucket
          and events.occurred_at < buckets.bucket + interval '${snapshotConfig.step}'
          ${includeCanary ? "" : internalQaMcpTrafficFilter("events", "$3", "$4", "$5")}
          ${macMiniEventFilter}
        group by buckets.bucket
        order by buckets.bucket asc`,
      dashboardFilterValues,
      { readOnly: true },
    ),
    query<ToolRow>(
      `select surface,
              tool_name,
              count(*) as calls,
              count(*) filter (where ${MCP_SCAN_LIMITED_SQL}) as scan_limited,
              count(*) filter (where ${MCP_INVALID_REQUEST_SQL}) as invalid_requests,
              count(*) filter (where ${MCP_EXECUTION_ERROR_SQL}) as errors,
              percentile_cont(0.5) within group (order by duration_ms) as p50_duration_ms,
              percentile_cont(0.95) within group (order by duration_ms) as p95_duration_ms
         from public.mcp_tool_invocation_events events
        where occurred_at >= ${toolConfig.bucketStart}
          and occurred_at < ${toolConfig.bucketEnd} + interval '${toolConfig.step}'
          ${internalQaFilter}
          ${macMiniFilter}
        group by surface, tool_name
        order by calls desc, surface asc, tool_name asc
        limit 100`,
      dashboardFilterValues,
      { readOnly: true },
    ),
    query<SurfaceRow>(
      `select surface,
              count(*) as calls,
              count(*) filter (where ${MCP_SCAN_LIMITED_SQL}) as scan_limited,
              count(*) filter (where ${MCP_INVALID_REQUEST_SQL}) as invalid_requests,
              count(*) filter (where ${MCP_EXECUTION_ERROR_SQL}) as errors,
              count(distinct session_id) filter (where session_id is not null) as sessions,
              count(distinct actor_id) filter (where actor_id is not null) as actors
         from public.mcp_tool_invocation_events events
        where occurred_at >= ${snapshotConfig.bucketStart}
          and occurred_at < ${snapshotConfig.bucketEnd} + interval '${snapshotConfig.step}'
          ${internalQaFilter}
          ${macMiniFilter}
        group by surface
        order by calls desc`,
      dashboardFilterValues,
      { readOnly: true },
    ),
    query<SourceRow>(
      `select surface, source, source_attribution, auth_class, client_family,
              count(*) as calls,
              count(distinct session_id) filter (where session_id is not null) as session_count,
              count(distinct actor_id) filter (where actor_id is not null) as actor_count
         from public.mcp_tool_invocation_events events
        where occurred_at >= ${sourceConfig.bucketStart}
          and occurred_at < ${sourceConfig.bucketEnd} + interval '${sourceConfig.step}'
          ${internalQaFilter}
          ${macMiniFilter}
        group by surface, source, source_attribution, auth_class, client_family
        order by calls desc
        limit 50`,
      dashboardFilterValues,
      { readOnly: true },
    ),
    query<HostnameRow>(
      `select target_hostname,
              count(*) as calls,
              count(*) filter (where tool_name = 'certscore_scan_site') as scan_requests,
              max(occurred_at) as last_requested_at
         from public.mcp_tool_invocation_events events
        where occurred_at >= now() - interval '30 days'
          and target_hostname is not null
          ${internalQaFilter}
          ${macMiniFilter}
        group by target_hostname
        order by calls desc, scan_requests desc, target_hostname asc
        limit 20`,
      dashboardFilterValues,
      { readOnly: true },
    ),
    queryOne<RetentionRow>(
      `select min(occurred_at) as oldest_event_at,
              max(occurred_at) as newest_event_at,
              count(*) as total_event_count,
              count(*) filter (
                where occurred_at < now() - (${retentionDaysParameter}::int * interval '1 day')
                  and surface <> 'mcp_marketplace_light'
              ) as expired_event_count
         from public.mcp_tool_invocation_events events
        where true ${internalQaFilter} ${macMiniFilter}`,
      [...dashboardFilterValues, MCP_TELEMETRY_RETENTION_DAYS],
      { readOnly: true },
    ),
    queryOne<ComparisonRow>(
      `select count(*) as invocation_count,
              count(*) filter (where ${MCP_SCAN_LIMITED_SQL}) as scan_limited_count,
              count(*) filter (where ${MCP_INVALID_REQUEST_SQL}) as invalid_request_count,
              count(*) filter (where ${MCP_EXECUTION_ERROR_SQL}) as error_count,
              percentile_cont(0.95) within group (order by duration_ms) as p95_duration_ms
         from public.mcp_tool_invocation_events events
        where occurred_at >= ${snapshotConfig.previousStart}
          and occurred_at < ${snapshotConfig.bucketStart}
          ${internalQaFilter}
          ${macMiniFilter}`,
      dashboardFilterValues,
      { readOnly: true },
    ),
    queryOne<ActivationFunnelRow>(
      `select count(distinct coalesce(session_id, actor_id)) filter (where stage = 'mcp_initialized') as initialized_count,
              count(distinct coalesce(session_id, actor_id)) filter (where stage = 'mcp_tools_listed') as tools_listed_count,
              count(distinct coalesce(session_id, actor_id)) filter (where stage = 'mcp_first_tool_invoked') as first_tool_count,
              count(distinct coalesce(session_id, actor_id)) filter (where stage = 'mcp_scan_requested') as scan_requested_count
         from public.mcp_activation_events activation
        where occurred_at >= ${snapshotConfig.bucketStart}
          and occurred_at < ${snapshotConfig.bucketEnd} + interval '${snapshotConfig.step}'
          ${activationFilter}`,
      includeCanary ? [] : [INTERNAL_QA_MCP_CLIENT_NAMES],
      { readOnly: true },
    ),
    queryOne<GrowthRow>(
      `select count(distinct coalesce(events.session_id, events.actor_id)) filter (
                where events.tool_name = 'certscore_get_scan_bundle'
                  and events.outcome = 'success'
              ) as bundle_retrieval_count,
              count(distinct events.scan_id) filter (
                where events.tool_name = 'certscore_get_scan_bundle'
                  and events.outcome = 'success'
                  and events.scan_status in ('completed', 'completed_limited')
              ) as completed_scan_count,
              (select count(*) from (
                 select repeat_7.actor_id
                   from public.mcp_tool_invocation_events repeat_7
                  where repeat_7.occurred_at >= now() - interval '7 days'
                    and repeat_7.actor_id is not null
                    ${includeCanary ? "" : internalQaMcpTrafficFilter("repeat_7", "$3", "$4", "$5")}
                    ${macMiniMcpTrafficFilter("repeat_7", "$1", "$2")}
                  group by repeat_7.actor_id
                 having count(distinct date_trunc('day', repeat_7.occurred_at at time zone 'UTC')) >= 2
              ) repeat_actors_7d) as repeat_actor_7d_count,
              (select count(*) from (
                 select repeat_30.actor_id
                   from public.mcp_tool_invocation_events repeat_30
                  where repeat_30.occurred_at >= now() - interval '30 days'
                    and repeat_30.actor_id is not null
                    ${includeCanary ? "" : internalQaMcpTrafficFilter("repeat_30", "$3", "$4", "$5")}
                    ${macMiniMcpTrafficFilter("repeat_30", "$1", "$2")}
                  group by repeat_30.actor_id
                 having count(distinct date_trunc('day', repeat_30.occurred_at at time zone 'UTC')) >= 2
              ) repeat_actors_30d) as repeat_actor_30d_count
         from public.mcp_tool_invocation_events events
        where events.occurred_at >= ${snapshotConfig.bucketStart}
          and events.occurred_at < ${snapshotConfig.bucketEnd} + interval '${snapshotConfig.step}'
          ${internalQaFilter}
          ${macMiniFilter}`,
      dashboardFilterValues,
      { readOnly: true },
    ),
  ]);

  const summary = summaryResult ?? {
    actor_count: 0, bundle_count: 0, scan_limited_count: 0, invalid_request_count: 0, error_count: 0, invocation_count: 0,
    newest_event_at: null,
    new_scan_count: 0, p50_duration_ms: null, p95_duration_ms: null,
    quota_limited_count: 0, reused_scan_count: 0, scan_count: 0,
    session_count: 0, status_count: 0, success_count: 0,
  };
  const metrics = {
    actors: count(summary.actor_count),
    bundles: count(summary.bundle_count),
    scanLimited: count(summary.scan_limited_count),
    invalidRequests: count(summary.invalid_request_count),
    errors: count(summary.error_count),
    invocations: count(summary.invocation_count),
    newScans: count(summary.new_scan_count),
    p50DurationMs: nullableNumber(summary.p50_duration_ms),
    p95DurationMs: nullableNumber(summary.p95_duration_ms),
    quotaLimited: count(summary.quota_limited_count),
    reusedScans: count(summary.reused_scan_count),
    scans: count(summary.scan_count),
    sessions: count(summary.session_count),
    statusPolls: count(summary.status_count),
    successes: count(summary.success_count),
  };

  return {
    comparison: {
      errors: count(comparisonResult?.error_count ?? 0),
      invocations: count(comparisonResult?.invocation_count ?? 0),
      p95DurationMs: nullableNumber(comparisonResult?.p95_duration_ms ?? null),
    },
    activation: {
      firstTool: count(activationResult?.first_tool_count ?? 0),
      initialized: count(activationResult?.initialized_count ?? 0),
      scanRequested: count(activationResult?.scan_requested_count ?? 0),
      toolsListed: count(activationResult?.tools_listed_count ?? 0),
    },
    growth: {
      bundleRetrievals: count(growthResult?.bundle_retrieval_count ?? 0),
      completedScans: count(growthResult?.completed_scan_count ?? 0),
      repeatActors30d: count(growthResult?.repeat_actor_30d_count ?? 0),
      repeatActors7d: count(growthResult?.repeat_actor_7d_count ?? 0),
    },
    snapshot: {
      label: snapshotConfig.label,
      period: snapshotPeriod,
    },
    sourceAnalytics: {
      label: sourceConfig.label,
      period: sourcePeriod,
    },
    toolAnalytics: {
      label: toolConfig.label,
      period: toolPeriod,
    },
    trend: trendResult.rows.map((row) => ({
      scanLimited: count(row.scan_limited),
      invalidRequests: count(row.invalid_requests),
      errors: count(row.errors),
      invocations: count(row.invocations),
      label: row.bucket_label,
      quotaLimited: count(row.quota_limited),
    })),
    metrics,
    rates: calculateMcpTelemetryRates({
      bundles: metrics.bundles,
      errors: metrics.errors,
      invocations: metrics.invocations,
      newScans: metrics.newScans,
      quotaLimited: metrics.quotaLimited,
      reusedScans: metrics.reusedScans,
      scans: metrics.scans,
      statusPolls: metrics.statusPolls,
    }),
    retention: {
      days: MCP_TELEMETRY_RETENTION_DAYS,
      expiredEvents: count(retentionResult?.expired_event_count ?? 0),
      newestEventAt: retentionResult?.newest_event_at ?? null,
      oldestEventAt: retentionResult?.oldest_event_at ?? null,
      totalEvents: count(retentionResult?.total_event_count ?? 0),
    },
    newestAt: summary.newest_event_at,
    sources: sourceResult.rows.map((row) => ({
      actors: count(row.actor_count),
      authClass: row.auth_class,
      calls: count(row.calls),
      clientFamily: row.client_family,
      sessions: count(row.session_count),
      source: row.source,
      sourceAttribution: row.source_attribution,
      surface: row.surface,
    })),
    surfaces: surfaceResult.rows.map((row) => ({
      actors: count(row.actors),
      calls: count(row.calls),
      scanLimited: count(row.scan_limited),
      invalidRequests: count(row.invalid_requests),
      errors: count(row.errors),
      sessions: count(row.sessions),
      surface: row.surface,
    })),
    tools: toolResult.rows.map((row) => ({
      calls: count(row.calls),
      scanLimited: count(row.scan_limited),
      invalidRequests: count(row.invalid_requests),
      errors: count(row.errors),
      p50DurationMs: nullableNumber(row.p50_duration_ms),
      p95DurationMs: nullableNumber(row.p95_duration_ms),
      surface: row.surface,
      toolName: row.tool_name,
    })),
    topHostnames: hostnameResult.rows.map((row) => ({
      calls: count(row.calls),
      hostname: row.target_hostname,
      lastRequestedAt: row.last_requested_at,
      scanRequests: count(row.scan_requests),
    })),
  };
}

const loadCachedAdminMcpTelemetryDashboard = unstable_cache(
  loadAdminMcpTelemetryDashboardUncached,
  ["admin-mcp-operational-snapshot-v1"],
  { revalidate: 30 },
);

export async function loadAdminMcpTelemetryDashboard(
  snapshotPeriod: AdminMcpSnapshotPeriod = "24h",
  toolPeriod: AdminMcpSnapshotPeriod = "24h",
  sourcePeriod: AdminMcpSnapshotPeriod = "24h",
  includeCanary = false,
  excludeMacMiniScanBot = true,
) {
  await requirePlatformAdminContext();
  return loadCachedAdminMcpTelemetryDashboard(snapshotPeriod, toolPeriod, sourcePeriod, includeCanary, excludeMacMiniScanBot);
}

export async function listAdminMcpTelemetryEventsPage(
  limit: number,
  offset: number,
  filters: AdminMcpTelemetryEventFilters = {},
) {
  await requirePlatformAdminContext();

  const exclusions = await loadMcpTrafficExclusions();
  const conditions: string[] = [];
  const values: unknown[] = [];
  const addValue = (value: unknown) => {
    values.push(value);
    return `$${values.length}`;
  };
  const queryText = filters.query?.trim().slice(0, 160) ?? "";
  if (!filters.includeCanary) {
    const emailParameter = addValue(exclusions.qa);
    const requesterIpParameter = addValue(INTERNAL_QA_REQUESTER_IPS);
    const clientNameParameter = addValue(INTERNAL_QA_MCP_CLIENT_NAMES);
    conditions.push(internalQaMcpTrafficFilter("events", emailParameter, requesterIpParameter, clientNameParameter).replace(/^and /, ""));
  }
  if (filters.excludeMacMiniScanBot !== false) {
    const apiKeyNamesParameter = addValue(exclusions.macmini);
    conditions.push(macMiniMcpTrafficFilter("events", "true", apiKeyNamesParameter).replace(/^and /, ""));
  }

  if (queryText) {
    const parameter = addValue(`%${queryText}%`);
    conditions.push(`(
      target_hostname ilike ${parameter}
      or scan_id ilike ${parameter}
      or request_id::text ilike ${parameter}
      or event_id::text ilike ${parameter}
      or session_id ilike ${parameter}
      or actor_id ilike ${parameter}
      or tool_name ilike ${parameter}
      or client_family ilike ${parameter}
      or coalesce(client_name, '') ilike ${parameter}
      or caller_product ilike ${parameter}
      or attribution_confidence ilike ${parameter}
      or coalesce(requested_resource, '') ilike ${parameter}
      or coalesce(requester_ip::text, '') ilike ${parameter}
      or events.event_id::text ilike ${parameter}
      or error_code ilike ${parameter}
    )`);
  }
  if (filters.clientName) conditions.push(`client_name = ${addValue(filters.clientName.slice(0, 100))}`);
  if (filters.surface) conditions.push(`surface = ${addValue(filters.surface)}`);
  if (filters.source) conditions.push(`source = ${addValue(filters.source)}`);
  if (filters.product) conditions.push(`caller_product = ${addValue(filters.product)}`);
  if (filters.confidence) conditions.push(`attribution_confidence = ${addValue(filters.confidence)}`);
  if (filters.toolName) conditions.push(`tool_name = ${addValue(filters.toolName.slice(0, 100))}`);
  if (filters.responseCategory && Object.hasOwn(MCP_RESPONSE_CATEGORIES, filters.responseCategory)) conditions.push(`${MCP_RESPONSE_CATEGORY_SQL} = ${addValue(filters.responseCategory)}`);
  if (filters.agentNextStep && Object.hasOwn(MCP_AGENT_NEXT_STEPS, filters.agentNextStep)) conditions.push(`${MCP_AGENT_NEXT_STEP_SQL} = ${addValue(filters.agentNextStep)}`);
  if (filters.failureSource && Object.hasOwn(MCP_FAILURE_SOURCES, filters.failureSource)) conditions.push(`${MCP_FAILURE_SOURCE_SQL} = ${addValue(filters.failureSource)}`);
  if (filters.responseCapture === "recorded") conditions.push(MCP_RESPONSE_CAPTURED_SQL);
  if (filters.responseCapture === "missing") conditions.push(`not (${MCP_RESPONSE_CAPTURED_SQL})`);
  if (filters.outcome === "invalid_request") conditions.push(MCP_INVALID_REQUEST_SQL);
  else if (filters.outcome === "scan_limited") conditions.push(MCP_SCAN_LIMITED_SQL);
  else if (filters.outcome === "error") conditions.push(MCP_EXECUTION_ERROR_SQL);
  else if (filters.outcome) conditions.push(`outcome = ${addValue(filters.outcome)}`);
  if (filters.scanDecision) conditions.push(`scan_decision = ${addValue(filters.scanDecision)}`);

  const timeSpan = filters.timeSpan ?? "30d";
  const timeSpanSql = timeSpan === "all" ? null : {
    "4h": "occurred_at >= now() - interval '4 hours'",
    "6h": "occurred_at >= now() - interval '6 hours'",
    "12h": "occurred_at >= now() - interval '12 hours'",
    "24h": "occurred_at >= now() - interval '24 hours'",
    "7d": "occurred_at >= now() - interval '7 days'",
    "30d": "occurred_at >= now() - interval '30 days'",
  }[timeSpan];
  if (timeSpanSql) conditions.push(timeSpanSql);

  const whereSql = conditions.length > 0 ? `where ${conditions.join("\n and ")}` : "";
  const limitParameter = `$${values.length + 1}`;
  const offsetParameter = `$${values.length + 2}`;
  const [totalResult, eventResult] = await Promise.all([
    queryOne<TotalRow>(
      `select count(*) as total_count
         from public.mcp_tool_invocation_events events
         ${whereSql}`,
      values,
      { readOnly: true },
    ),
    query<AdminMcpTelemetryEventRow>(
      `with page_events as materialized (
         select events.*, case when events.scan_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
           then events.scan_id::uuid else null end as linked_scan_id
         from public.mcp_tool_invocation_events events
         ${whereSql}
         order by events.occurred_at desc, events.event_id desc
         limit ${limitParameter} offset ${offsetParameter}
       ) select ${MCP_RESPONSE_CATEGORY_SQL} as response_category,
              ${MCP_AGENT_NEXT_STEP_SQL} as agent_next_step,
              ${MCP_RETRY_SQL} as response_retry,
              ${MCP_FAILURE_SOURCE_SQL} as failure_source,
              events.event_id, events.occurred_at, events.surface, events.source,
              events.source_attribution, events.auth_class, events.client_family, events.client_name,
              events.caller_product, events.attribution_confidence, events.attribution_signals,
              events.attribution_ruleset_version, events.execution_channel, events.installation_origin,
              events.tool_name, events.request_id, to_jsonb(events) -> 'request_details' as request_details,
              coalesce(events.target_hostname, canonical_domain.hostname) as target_hostname,
              case
                when events.target_hostname is not null then 'request'
                when canonical_domain.hostname is not null then 'canonical_scan'
                else null
              end as target_provenance,
              events.freshness,
              coalesce(
                events.scan_from,
                case
                  when canonical_scan.scan_config_json ->> 'scanFrom' in ('eu_de', 'eu_ie', 'california', 'gb_london', 'au_sydney', 'sg_singapore')
                    then canonical_scan.scan_config_json ->> 'scanFrom'
                  else null
                end
              ) as scan_from,
              case
                when events.scan_from is not null then 'request'
                when canonical_scan.scan_config_json ->> 'scanFrom' in ('eu_de', 'eu_ie', 'california', 'gb_london', 'au_sydney', 'sg_singapore') then 'canonical_scan'
                else null
              end as perspective_provenance,
              events.scan_id, events.scan_decision, events.scan_status, events.outcome,
              events.transport_outcome, events.duration_ms, events.quota_outcome, events.error_code,
              events.session_id, events.actor_id,
              events.requested_resource, events.requested_resource_type, events.requester_network,
              events.requester_ip::text as retained_requester_ip,
              events.requester_ip_hash as retained_requester_ip_hash,
              coalesce(requester.requested_url, canonical_page.page_url) as page_url,
              requester.request_context ->> 'detail' as mode_detail,
              requester.request_context ->> 'format' as mode_format,
              snapshot.tranco_rank,
              snapshot.certscore_overall::int as score,
              snapshot.top_finding_count::int as top_finding_count,
              snapshot.admin_evidence_matrix,
              snapshot.access_posture_class,
              snapshot.blocked_flag,
              snapshot.captcha_flag,
              snapshot.admin_summary_generated_at,
              snapshot.scan_outcome,
              snapshot.site_language_primary as primary_language,
              snapshot.admin_industry_label as industry,
              canonical_scan.egress_id as scanner_egress_id,
              canonical_scan.egress_provider as scanner_egress_provider,
              case
                when canonical_scan.completed_at is not null and canonical_scan.started_at is not null
                then extract(epoch from (canonical_scan.completed_at - canonical_scan.started_at))::float8
                else null
              end as scan_elapsed_seconds,
              requester.request_context as requester_request_context,
              requester.requested_by as requester_requested_by
         from page_events events
         left join public.scans canonical_scan
           on not ${MCP_INVALID_REQUEST_SQL} and canonical_scan.id = case
             when events.scan_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
               then events.scan_id::uuid
             else null
           end
         left join public.domains canonical_domain on canonical_domain.id = canonical_scan.domain_id
         left join lateral (
           select retained.tranco_rank,
                  retained.certscore_overall,
                  retained.top_finding_count,
                  retained.admin_evidence_matrix,
                  retained.access_posture_class,
                  retained.blocked_flag,
                  retained.captcha_flag,
                  retained.admin_summary_generated_at,
                  retained.scan_outcome,
                  retained.site_language_primary,
                  retained.admin_industry_label
             from public.scan_snapshots retained
            where retained.scan_id = canonical_scan.id
            limit 1
         ) snapshot on true
         left join lateral (
           select page.page_url
             from public.scan_pages page
            where page.scan_id = canonical_scan.id
            order by case when page.page_type = 'homepage' then 0 else 1 end, page.page_url asc
            limit 1
         ) canonical_page on true
         left join lateral (
           select candidate.request_context, candidate.requested_by, candidate.requested_url
             from (
               select request.request_context, request.requested_by, request.requested_url, request.requested_at
                 from public.pulse_requests request
                where request.scan_id = events.linked_scan_id
               union all
               select request.request_context, request.requested_by, request.requested_url, request.requested_at
                 from public.scan_requests request
                where (request.fulfilled_by_scan_id = events.linked_scan_id or (request.fulfilled_by_scan_id is null and request.scan_id = events.linked_scan_id))
             ) candidate
            order by (
              coalesce(
                nullif(candidate.request_context ->> 'sourceIp', ''),
                nullif(candidate.request_context -> 'provenance' ->> 'sourceIp', ''),
                nullif(candidate.request_context ->> 'originIp', ''),
                nullif(candidate.request_context -> 'provenance' ->> 'originIp', ''),
                nullif(candidate.request_context ->> 'ipHash', ''),
                nullif(candidate.request_context -> 'provenance' ->> 'ipHash', ''),
                nullif(candidate.requested_by ->> 'sourceIp', ''),
                nullif(candidate.requested_by ->> 'ipHash', '')
              ) is not null
            ) desc,
            (nullif(candidate.requested_url, '') is not null) desc,
            candidate.requested_at desc
            limit 1
         ) requester on not ${MCP_INVALID_REQUEST_SQL}
        order by events.occurred_at desc, events.event_id desc`,
      [...values, limit, offset],
      { readOnly: true },
    ),
  ]);


  return {
    items: eventResult.rows.map((row) => {
      const requesterIp = requesterIpAttributionFromRequest({
        request_context: row.requester_request_context,
        requested_by: row.requester_requested_by,
      });
      const {
        admin_evidence_matrix: rawEvidenceMatrix,
        retained_requester_ip: retainedRequesterIp,
        retained_requester_ip_hash: retainedRequesterIpHash,
        requester_request_context: _requestContext,
        requester_requested_by: _requestedBy,
        ...event
      } = row;
      const evidenceUnavailable = isAdminMcpEvidenceUnavailable(event);
      return {
        ...event,
        caller_activity: null,
        related_context: null,
        evidence_matrix: evidenceUnavailable ? null : parseAdminEvidenceMatrix(rawEvidenceMatrix),
        score: evidenceUnavailable ? null : event.score,
        top_finding_count: evidenceUnavailable ? null : event.top_finding_count,
        source_ip: retainedRequesterIp ?? requesterIp.sourceIp,
        source_ip_hash: retainedRequesterIpHash ?? requesterIp.ipHash,
        source_ip_source: retainedRequesterIp ? "event" : retainedRequesterIpHash ? "hash_only" : requesterIp.source,
      };
    }),
    totalCount: count(totalResult?.total_count ?? 0),
  };
}

async function loadAdminMcpDiscoveryUncached(
  period: McpDiscoveryPeriod, search: string, surface: string | null, client: string | null,
  source: string | null, includeInternalQa: boolean, excludeMacMini: boolean,
) {
  const exclusions = await loadMcpTrafficExclusions();
  const invocationVisibility = [
    `($13::boolean or ${internalQaMcpTrafficFilter("events", "$8", "$9", "$10").replace(/^and /, "")})`,
    macMiniMcpTrafficFilter("events", "$12", "$11").replace(/^and /, ""),
  ].join(" and ");
  const result = await queryOne<{ total_count: number; items: McpDiscoveryClient[] }>(
    mcpDiscoverySql({
      invocationVisibility,
      activationVisibility: `($13::boolean or ${activityTrafficDefaultVisibilitySql(activityTrafficSql("activation"))})`,
    }),
    [MCP_DISCOVERY_PERIODS[period], search, surface, client, 2147483647, 0, source,
      exclusions.qa, INTERNAL_QA_REQUESTER_IPS, INTERNAL_QA_MCP_CLIENT_NAMES,
      exclusions.macmini, excludeMacMini, includeInternalQa],
    { readOnly: true },
  );
  return result ?? { total_count: 0, items: [] };
}

const loadCachedAdminMcpDiscovery = unstable_cache(loadAdminMcpDiscoveryUncached, ["admin-mcp-discovery-v4"], { revalidate: 30 });

export async function loadAdminMcpDiscovery(input: {
  period: McpDiscoveryPeriod; search: string; surface: string | null; client: string | null; source: string | null;
  limit: number; offset: number; includeInternalQa: boolean; excludeMacMini: boolean;
}) {
  await requirePlatformAdminContext();
  const grouped = await loadCachedAdminMcpDiscovery(
    input.period in MCP_DISCOVERY_PERIODS ? input.period : "24h", input.search.slice(0, 100),
    input.surface, input.client?.slice(0, 100) ?? null, input.source,
    input.includeInternalQa, input.excludeMacMini,
  );
  const offset = Math.max(0, Math.min(1_000_000, input.offset));
  return { total_count: grouped.total_count, items: grouped.items.slice(offset, offset + Math.max(1, Math.min(100, input.limit))) };
}

async function loadAdminMcpWorkflowEventsUncached(input: {
  period: McpDiscoveryPeriod; client: string | null; surface: string | null; source: string | null;
  includeInternalQa: boolean; excludeMacMini: boolean;
}) {
  const exclusions = await loadMcpTrafficExclusions();
  const visibility = [
    `($5::boolean or ${internalQaMcpTrafficFilter("events", "$6", "$7", "$8").replace(/^and /, "")})`,
    macMiniMcpTrafficFilter("events", "$9", "$10").replace(/^and /, ""),
  ].join(" and ");
  const result = await queryOne<{ events: import("../../lib/admin/mcp-workflows").McpWorkflowEvent[]; total_events: string }>(`
    with ${mcpWorkflowCohortSql(visibility)}, enriched as (
    select recent.event_id, recent.request_id, recent.occurred_at, recent.session_id, recent.scan_id,
      recent.client_name, recent.source, recent.surface, recent.tool_name, recent.outcome,
      recent.error_code, recent.quota_outcome, recent.duration_ms, recent.scan_decision,
      recent.scan_status, recent.requested_resource, to_jsonb(recent)->'request_details' as request_details,
      scan.status as canonical_status, snapshot.scan_outcome as canonical_outcome
    from recent
    left join public.scans scan on scan.id = case when recent.scan_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then recent.scan_id::uuid else null end
    left join public.scan_snapshots snapshot on snapshot.scan_id = scan.id
    ) select (select count(*) from cohort) as total_events,
      coalesce((select jsonb_agg(enriched order by occurred_at desc, event_id desc) from enriched), '[]'::jsonb) as events`,
    [MCP_DISCOVERY_PERIODS[input.period], input.client, input.surface, input.source, input.includeInternalQa,
      exclusions.qa, INTERNAL_QA_REQUESTER_IPS, INTERNAL_QA_MCP_CLIENT_NAMES, input.excludeMacMini, exclusions.macmini],
    { readOnly: true });
  if (!result) throw new Error("MCP workflow cohort unavailable");
  return { events: result.events, totalEvents: Number(result.total_events) };
}


const loadCachedMcpWorkflowEvents = unstable_cache(loadAdminMcpWorkflowEventsUncached, ["admin-mcp-workflow-events-v2"], { revalidate: 30 });
export async function loadAdminMcpWorkflowEvents(input: Parameters<typeof loadAdminMcpWorkflowEventsUncached>[0]) {
  await requirePlatformAdminContext();
  return loadCachedMcpWorkflowEvents(input);
}

async function loadMcpFunnelUncached(period: McpDiscoveryPeriod, client: string | null, surface: string | null,
  source: string | null, includeInternalQa: boolean, excludeMacMini: boolean, followUpMinutes: number) {
  const exclusions = await loadMcpTrafficExclusions();
  const visibility = [
    `($5::boolean or ${internalQaMcpTrafficFilter("events", "$6", "$7", "$8").replace(/^and /, "")})`,
    macMiniMcpTrafficFilter("events", "$9", "$10").replace(/^and /, ""),
  ].join(" and ");
  const result = await queryOne<McpFunnelData>(mcpFunnelSql({ invocationVisibility: visibility,
    activationVisibility: `($5::boolean or ${activityTrafficDefaultVisibilitySql(activityTrafficSql("activation"))})` }),
    [MCP_DISCOVERY_PERIODS[period], client, surface, source, includeInternalQa,
      exclusions.qa, INTERNAL_QA_REQUESTER_IPS, INTERNAL_QA_MCP_CLIENT_NAMES, excludeMacMini,
      exclusions.macmini, followUpMinutes, SCAN_NO_GO_SNAPSHOT_OUTCOMES, MCP_FUNNEL_RESULT_TOOLS], { readOnly: true });
  if (!result) throw new Error("MCP funnel query returned no summary");
  return result;
}
const loadCachedMcpFunnel = unstable_cache(loadMcpFunnelUncached, ["admin-mcp-session-funnel-v1"], { revalidate: 30 });
export async function loadAdminMcpFunnel(input: { period: McpDiscoveryPeriod; client: string | null; surface: string | null;
  source: string | null; includeInternalQa: boolean; excludeMacMini: boolean; followUpMinutes: number }) {
  await requirePlatformAdminContext();
  return loadCachedMcpFunnel(input.period in MCP_DISCOVERY_PERIODS ? input.period : "24h", input.client, input.surface, input.source,
    input.includeInternalQa, input.excludeMacMini, (MCP_FUNNEL_FOLLOW_UP_MINUTES as readonly number[]).includes(input.followUpMinutes) ? input.followUpMinutes : 30);
}


export async function loadAdminMcpEventContext(eventId: string, visibility: { includeInternalQa: boolean; includeMacMini: boolean }) {
  await requirePlatformAdminContext();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(eventId)) throw new Error("Invalid event ID");
  const exclusions = await loadMcpTrafficExclusions();
  const activityVisibilityValues = [visibility.includeInternalQa, exclusions.qa, INTERNAL_QA_REQUESTER_IPS, INTERNAL_QA_MCP_CLIENT_NAMES, !visibility.includeMacMini, exclusions.macmini];
  const activityVisibilitySql = `($1::boolean or ${internalQaMcpTrafficFilter("events", "$2", "$3", "$4").replace(/^and /, "")}) ${macMiniMcpTrafficFilter("events", "$5", "$6")}`;
  // Derive every correlation anchor from a visible retained event, never client input.
  const retained = await query<AdminMcpTelemetryEvent>(`select event_id, occurred_at::text as occurred_at, session_id, actor_id, scan_id, source, surface, request_details
    from public.mcp_tool_invocation_events events where event_id = $7::uuid and (${activityVisibilitySql})`,
    [...activityVisibilityValues, eventId], { readOnly: true });
  if (!retained.rows.length) throw new Error("Event unavailable in this traffic scope");
  const events = retained.rows;
  const contextAnchors = mcpContextAnchors(events);
  const relatedRowsPromise = contextAnchors.length ? query<{
    event_id: string; source_event_id: string; source_occurred_at: string; request_details: unknown;
  }>(mcpRelatedContextSql(activityVisibilitySql, activityVisibilityValues.length + 1),
    [...activityVisibilityValues, JSON.stringify(contextAnchors)], { readOnly: true }) : { rows: [] };

  const anchors = mcpCallerAnchors(events);
  const activityRowsPromise = anchors.length ? query<{
    event_id: string; calls5m: number; calls10m: number; calls60m: number; calls24h: number; quota_hits60m: number;
  }>(mcpCallerActivitySql(activityVisibilitySql, activityVisibilityValues.length + 1),
    [...activityVisibilityValues, JSON.stringify(anchors)], { readOnly: true }) : { rows: [] };
  const [relatedRows, activityRows] = await Promise.all([relatedRowsPromise, activityRowsPromise]);
  const relatedByEvent = new Map(relatedRows.rows.map(row => [row.event_id, parseMcpRelatedContext(row)]));
  const activityByEvent = new Map(activityRows.rows.map((row) => [row.event_id, {
    calls5m: row.calls5m, calls10m: row.calls10m, calls60m: row.calls60m, calls24h: row.calls24h, quotaHits60m: row.quota_hits60m,
  }]));

  return { callerActivity: activityByEvent.get(eventId) ?? null, relatedContext: relatedByEvent.get(eventId) ?? null };
}
