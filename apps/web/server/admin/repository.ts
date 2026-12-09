"use server";

import { adminScanActivityWindow, adminScanActivityOperationalStatus, type AdminScanActivityPeriod } from "../../lib/admin/admin-scan-activity";
import { adminScanActivitySnapshotSql, type AdminScanActivitySnapshotData } from "./admin-scan-activity-query";
import { scanOriginalRequesterQaSql, scanOriginalRequesterMacMiniSql, scanOriginalRequestCanarySql } from "../../lib/admin/scan-traffic-classification-sql";
import { loadScanTrafficClassification } from "./scan-traffic-classification";
import { scanCanaryTargetSql } from "../../lib/admin/canary-scan-target";
import { activityTrafficDefaultVisibilitySql } from "../../lib/admin/activity-provenance";
import { ADMIN_FULL_SITE_PAGES_SCANNED_SQL } from "../../lib/admin/scan-page-count-sql";
import { query, queryOne, withWriteTransaction } from "@website-signal-risk-scanner/db";
import { getMonthlyScanUsageWindow, isFutureResetDate, type ScanUsageSchedule } from "../../lib/scans/monthly-scan-usage-window";
import { scanCreatedViaSql, scanCreatorSql, scanCreationSourceSql, type ScanCreationAttribution, type ScanCreationSource } from "../../lib/admin/scan-creation-source";
import { SCAN_FROM_VALUES, SCAN_NO_GO_SNAPSHOT_OUTCOMES, formatScanFromLabel } from "@website-signal-risk-scanner/shared";
import type { AccessPostureClass, RecoverableFindingClass, ScanExecutionTier } from "@website-signal-risk-scanner/shared";
import { ensureMonitorSiteRequestsTable } from "../monitor-site/monitor-site-request";
import { LOCAL_V2_DAG_LAMBDA_RESULT_RECEIVED_EVENT_TYPE } from "../scans/local-v2-dag-lambda-dispatch";
import { LOCAL_V2_DAG_SCAN_PROCESSOR } from "../scans/local-v2-dag-scan-config";
import { adminNoGoSql } from "./admin-no-go";
import { reportAwareScanStatusSql } from "../scans/scan-report-publication-sql";
import { getAdminUsersOrderBy, isAdminUserPageCountSort, type AdminUsersSortDirection, type AdminUsersSortKey } from "./admin-users-sort";
import { adminWorkspaceUsageBounds, getAdminWorkspaceUsageWindow, type AdminWorkspaceUsageSchedule } from "./admin-workspace-usage-window";
import { normalizeAdminExactHostname, normalizeAdminExactScanId, parseAdminActivitySearch } from "../../lib/admin/activity-search";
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

function adminTrafficVisibilitySql(input: {
  trafficClass?: string;
  excludeMacMiniParameter: string;
  includeInternalQaParameter: string;
  internalQaFilter: string;
  macMiniFilter: string;
}) {
  const internalQaFilter = `(${input.internalQaFilter})`;
  const macMiniFilter = `(${input.macMiniFilter})`;
  return `(
    (${input.excludeMacMiniParameter}::boolean = false and ${macMiniFilter})
    or (
      not ${macMiniFilter}
      and (${input.includeInternalQaParameter}::boolean = true or (not ${internalQaFilter} and ${activityTrafficDefaultVisibilitySql(input.trafficClass ?? "'unknown'")}))
    )
  )`;
}

export type AdminScanQueryRow = {
  completed_at: string | null;
  created_at: string;
  domain_id: string | null;
  egress_id?: string | null;
  egress_provider?: string | null;
  id: string;
  organization_id: string | null;
  pages_requested?: number;
  pages_scanned: number;
  full_site_pages_scanned?: number | null;
  page_language?: string | null;
  page_languages?: string[] | null;
  scan_config_json?: Record<string, unknown> | null;
  scan_type: string;
  started_at: string | null;
  status: string;
};

export type AdminScanRequestRow = {
  created_at: string;
  error_code: string | null;
  error_message: string | null;
  fulfilled_by_scan_id: string | null;
  organization_id: string | null;
  organization_name: string | null;
  normalized_domain: string | null;
  normalized_url: string | null;
  public_id: string;
  pulse_request_context: Record<string, unknown> | null;
  request_channel: string | null;
  requester_name: string | null;
  requester_email: string | null;
  request_context: Record<string, unknown> | null;
  requested_at: string;
  requested_by: Record<string, unknown> | null;
  requested_url: string | null;
  request_type: string;
  resolution_mode: string | null;
  reused_completed_at: string | null;
  reuse_window_hours: number | null;
  scan_domain_hostname: string | null;
  scan_created_at: string | null;
  scan_config_json: Record<string, unknown> | null;
  scan_id: string | null;
  scan_organization_id: string | null;
  scan_status: string | null;
  status: string;
};

export type AdminPulseScanAttributionRow = {
  normalized_url: string | null;
  public_id: string;
  request_channel: string | null;
  request_context: Record<string, unknown> | null;
  requested_at: string;
  requester_name: string | null;
  requester_email: string | null;
  resolution_mode: string | null;
  scan_id: string;
};

export type AdminScanDomainRow = {
  hostname: string;
  id?: string;
};

export type AdminScanOrganizationRow = {
  id?: string;
  name: string;
};

export type AdminScanDetailSummaryRow = AdminScanQueryRow & {
  accessibility_rule_count: number;
  change_count: number;
  domain_hostname: string | null;
  organization_name: string | null;
  page_count: number;
  snapshot: Record<string, unknown> | null;
  tracker_vendor_count: number;
};

export type AdminScanSnapshotRow = {
  admin_canonical_score_input?: unknown;
  admin_site_integrity?: unknown;
  admin_collection_surfaces?: unknown;
  admin_cms_security?: unknown;
  admin_evidence_matrix?: Record<string, unknown> | null;
  admin_industry_label?: string | null;
  admin_summary_generated_at?: string | null;
  access_posture_class?: AccessPostureClass | null;
  asn?: number | null;
  block_vendor_guess?: string | null;
  blocked_flag: boolean | null;
  captcha_flag: boolean | null;
  certscore_overall: number | null;
  cmp_vendor_name?: string | null;
  consent_accept_observed?: boolean | null;
  consent_evidence_status?: string | null;
  consent_options_observed?: boolean | null;
  consent_reject_observed?: boolean | null;
  duration_ms?: number | null;
  egress_id?: string | null;
  egress_type?: string | null;
  highest_successful_tier?: ScanExecutionTier | null;
  homepage_fetch_http_status: number | null;
  homepage_fetch_status?: string | null;
  legal_coverage_score?: number | null;
  normalized_body_hash?: string | null;
  report_finding_count?: number | null;
  report_projection_computed_at?: string | null;
  report_projection_status?: string | null;
  report_projection_version?: string | null;
  privacy_policy_present?: boolean | null;
  recoverable_finding_classes?: RecoverableFindingClass[] | null;
  robots_fetch_http_status: number | null;
  scan_id?: string;
  scan_outcome?: string | null;
  scan_no_go_assessment?: Record<string, unknown> | null;
  scan_timestamp?: string | null;
  stop_reason_code?: string | null;
  stop_reason_detail?: string | null;
  stop_reason_label?: string | null;
  score_coverage_confidence?: string | null;
  score_coverage_ratio?: number | null;
  score_scored_at?: string | null;
  score_source?: string | null;
  score_version?: string | null;
  tranco_rank?: number | null;
  tranco_list_id?: string | null;
  tranco_snapshot_date?: string | null;
  site_language_primary?: string | null;
  visual_access_review?: Record<string, unknown> | null;
  visual_evidence_artifact_id?: string | null;
  stop_tier?: ScanExecutionTier | null;
  total_signals?: number;
  top_finding_count?: number | null;
  verified_public_surfaces_count?: number | null;
};

export type AdminRuntimeArtifactRow = {
  scan_id: string;
  scan_no_go_assessment?: Record<string, unknown> | null;
  visual_access_review?: Record<string, unknown> | null;
  visual_evidence_artifact_id?: string | null;
  visual_evidence_artifacts?: unknown[] | null;
  scanner_evidence_missing?: boolean | null;
  [key: string]: unknown;
};

export type AdminScanActivityPageRef = {
  operationalStatus?: { label: string; className: string };
  status?: string;
  activity_at: string;
  activity_id: string;
  request_public_id: string | null;
  row_kind: "request" | "scan";
  scan_id: string | null;
};

type AdminScanActivityPageResultRow = {
  activity_at: string | null;
  activity_id: string | null;
  request_public_id: string | null;
  row_kind: "request" | "scan" | null;
  scan_id: string | null;
  total_count: number;
};

export type AdminScanActivityFilters = {
  createdVia?: ScanCreationSource | null;
  excludeMacMiniScanBot?: boolean;
  includeCanary?: boolean;
  query?: string | null;
  status?: "any" | "no_go" | "rejected" | "failed" | "running" | "queued" | "active" | "limited" | "completed";
  freshness?: "any" | "fresh" | "forced_fresh" | "reused";
  access?: "any" | "clear" | "blocked" | "captcha" | "robots_limited" | "limited" | "unknown";
  outcome?: string | null;
  language?: string | null;
  industry?: string | null;
  scanFrom?: string | null;
  timeSpan?: AdminScanActivityPeriod;
};

export type AdminScanFilterOptions = {
  languages: string[];
  industries: string[];
  outcomes: string[];
};

function retainedScannerExecutionEvidenceSql(eventAlias: string) {
  return `(
    ${eventAlias}.event_type in ('full_scan.started', 'full_scan.completed', 'preview_scan.started', 'preview_scan.completed')
    or (
      ${eventAlias}.event_type = '${LOCAL_V2_DAG_LAMBDA_RESULT_RECEIVED_EVENT_TYPE}'
      and ${eventAlias}.metadata_json ->> 'resultStatus' = 'completed'
      and ${eventAlias}.metadata_json ->> 'processor' = '${LOCAL_V2_DAG_SCAN_PROCESSOR}'
      and ${eventAlias}.metadata_json #>> '{artifactPointers,scanArtifactUri}' like 's3://%'
      and ${eventAlias}.metadata_json #>> '{artifactMetadata,scanArtifactUri,sha256}' ~ '^[a-f0-9]{64}$'
      and ${eventAlias}.metadata_json #>> '{artifactMetadata,scanArtifactUri,sizeBytes}' ~ '^[1-9][0-9]*$'
    )
  )`;
}

const SCAN_ACTIVITY_NO_GO_SQL = adminNoGoSql({
  accessPosture: "ss.access_posture_class",
  blockedFlag: "ss.blocked_flag",
  captchaFlag: "ss.captcha_flag",
  runtimeArtifacts: "sra",
  snapshotRuntimeAssessment: "ss.scan_no_go_assessment",
  snapshotOutcome: "ss.scan_outcome",
  snapshotStopReasonCode: "ss.stop_reason_code",
  snapshotVisualAccessReview: "ss.visual_access_review",
  scannerEvidenceMissing: `(
    s.status = 'completed'
    and exists (
      select 1
      from public.scan_events recovery
      where recovery.scan_id = s.id
        and recovery.metadata_json ->> 'recoveryMode' = 'completed_scan_backfill'
    )
    and not exists (
      select 1
      from public.scan_events scanner
      where scanner.scan_id = s.id
        and ${retainedScannerExecutionEvidenceSql("scanner")}
    )
  )`,
  outcomesParameter: "$12"
});

function adminScanActivityBaseSql(metadataOnly = false, boundedTraffic = false) {
  const sql = `with scan_activity as (
    select
      'scan'::text as row_kind,
      coalesce(s.activity_traffic->>'class','unknown') as traffic_class,
      ('scan:' || s.id::text) as activity_id,
      s.id as scan_id,
      null::text as request_public_id,
      coalesce(s.completed_at, s.started_at, s.created_at) as activity_at,
      ${reportAwareScanStatusSql("s", "ss", "publication_request")} as status,
      ${scanCreatedViaSql("s.id", "s.scan_config_json")} as created_via_filter,
      case
        when coalesce(
          nullif(s.scan_config_json ->> 'source', ''),
          (
            select nullif(srq.request_channel, '')
            from public.scan_requests srq
            where coalesce(srq.fulfilled_by_scan_id, srq.scan_id) = s.id
            order by srq.requested_at desc
            limit 1
          )
        ) = 'api-full-scan'
        and exists (
          select 1
          from public.scan_requests srq
          where coalesce(srq.fulfilled_by_scan_id, srq.scan_id) = s.id
            and coalesce(srq.requested_by ->> 'anonymous', 'false') = 'true'
        ) then 'homepage-anonymous'
        else coalesce(
          nullif(s.scan_config_json ->> 'source', ''),
          (
            select nullif(srq.request_channel, '')
            from public.scan_requests srq
            where coalesce(srq.fulfilled_by_scan_id, srq.scan_id) = s.id
            order by srq.requested_at desc
            limit 1
          )
        )
      end as source_filter,
      ss.access_posture_class,
      ${SCAN_ACTIVITY_NO_GO_SQL} as no_go_flag,
      case
        when exists (
          select 1
            from public.scan_requests sr
           where coalesce(sr.fulfilled_by_scan_id, sr.scan_id) = s.id
             and coalesce(sr.request_context ->> 'bypassRecentScanReuse', sr.request_context ->> 'forceNewScan') = 'true'
        ) or exists (
          select 1
            from public.pulse_requests pr
           where pr.scan_id = s.id
             and coalesce(pr.request_context ->> 'forceNewScan', pr.request_context ->> 'bypassRecentScanReuse') = 'true'
        ) then 'forced_fresh'
        when exists (
          select 1
            from public.scan_requests sr
           where coalesce(sr.fulfilled_by_scan_id, sr.scan_id) = s.id
             and sr.resolution_mode = 'reused_existing_scan'
        ) or exists (
          select 1
            from public.pulse_requests pr
           where pr.scan_id = s.id
             and pr.resolution_mode = 'reused_existing_scan'
        ) then 'reused'
        else 'fresh'
      end as freshness_filter,
      nullif(trim(ss.site_language_primary), '') as language_filter,
      ind.label as industry_filter,
      coalesce(s.scan_config_json ->> 'scanFrom', 'default') as scan_from_filter,
      case
        when coalesce(ss.captcha_flag, false) then 'captcha'
        when coalesce(ss.blocked_flag, false) or ss.access_posture_class = 'early_loss' then 'blocked'
        when ss.access_posture_class = 'robots_limited' then 'robots_limited'
        when ss.access_posture_class = 'degraded_but_useful' then 'limited'
        when s.status = 'completed'
          and exists (
            select 1 from public.scan_events recovery
            where recovery.scan_id = s.id
              and recovery.metadata_json ->> 'recoveryMode' = 'completed_scan_backfill'
          )
          and not exists (
            select 1 from public.scan_events scanner
            where scanner.scan_id = s.id
              and ${retainedScannerExecutionEvidenceSql("scanner")}
          ) then 'unknown'
        when s.id is not null then 'clear'
        else 'unknown'
      end as access_filter
      ,coalesce(nullif(trim(ss.stop_reason_code), ''), ss.scan_outcome) as outcome_filter
      ,${boundedTraffic ? "exists (select 1 from activity_canary_scan_ids qa where qa.scan_id = s.id)" : `(
        exists (select 1 from public.scan_pages csp where csp.scan_id = s.id and csp.page_url ~* '^https?://[^/?#]+/\\.well-known/certscore-canary/')
        or ${scanOriginalRequestCanarySql("s.id")}
        or ${scanOriginalRequesterQaSql("s.id", "$23", "$24", "$25")}
        or ${scanCanaryTargetSql("s.scan_config_json")}
      )`} as canary_filter
      ,${boundedTraffic ? "exists (select 1 from activity_classified bot where bot.scan_id = s.id and bot.macmini)" : scanOriginalRequesterMacMiniSql("s.id", "$22")} as mac_mini_scan_bot_filter
    from ${boundedTraffic ? "activity_visible_scans" : "public.scans"} s
    left join public.domains d on d.id = s.domain_id
    left join public.industries ind on ind.id = d.industry_primary_id
    left join public.scan_snapshots ss on ss.scan_id = s.id
    left join public.scan_runtime_artifacts sra on sra.scan_id = s.id
    left join public.scan_score_materialization_requests publication_request on publication_request.scan_id = s.id
    where (
      $1::text is null
      or s.id::text ilike '%' || $1 || '%'
      or coalesce(d.hostname, '') ilike '%' || $1 || '%'
      or coalesce(s.scan_type, '') ilike '%' || $1 || '%'
      or exists (
        select 1
        from public.scan_requests srq
        left join public.users au on au.id::text = srq.requested_by ->> 'userId'
        left join public.better_auth_users bau on bau.id = srq.requested_by ->> 'userId'
        where coalesce(srq.fulfilled_by_scan_id, srq.scan_id) = s.id
          and concat_ws(' ', srq.public_id, srq.requested_url, srq.normalized_domain,
                coalesce(au.email, bau.email, ''), srq.request_channel,
                srq.requested_by::text, srq.request_context::text) ilike '%' || $1 || '%'
      )
      or exists (
        select 1
        from public.pulse_requests prq
        left join public.integration_api_keys aik on aik.public_id = prq.requested_by ->> 'apiKeyId'
        left join public.users pau on pau.id::text = coalesce(prq.requested_by ->> 'userId', aik.owner_user_id::text)
        left join public.better_auth_users pbau on pbau.id = prq.requested_by ->> 'userId'
        where prq.scan_id = s.id
          and concat_ws(' ', prq.public_id, prq.job_id, prq.requested_url, prq.normalized_domain,
                coalesce(pau.email, pbau.email, aik.created_by, ''), prq.request_channel,
                prq.requested_by::text, prq.request_context::text) ilike '%' || $1 || '%'
      )
    )
    and ($7::timestamptz is null or coalesce(s.completed_at, s.started_at, s.created_at) >= $7::timestamptz)
    and ($13::text[] is null or not (
      exists (
        select 1 from public.scan_requests srq
        left join public.users au on au.id::text = srq.requested_by ->> 'userId'
        left join public.better_auth_users bau on bau.id = srq.requested_by ->> 'userId'
        where coalesce(srq.fulfilled_by_scan_id, srq.scan_id) = s.id
          and concat_ws(' ', coalesce(au.email, bau.email, ''), srq.requested_by::text) ilike any($13::text[])
      )
      or exists (
        select 1 from public.pulse_requests prq
        left join public.integration_api_keys aik on aik.public_id = prq.requested_by ->> 'apiKeyId'
        left join public.users pau on pau.id::text = coalesce(prq.requested_by ->> 'userId', aik.owner_user_id::text)
        left join public.better_auth_users pbau on pbau.id = prq.requested_by ->> 'userId'
        where prq.scan_id = s.id
          and concat_ws(' ', coalesce(pau.email, pbau.email, aik.created_by, ''), prq.requested_by::text) ilike any($13::text[])
      )
    ))
    and ($15::text[] is null or not (coalesce(d.hostname, '') ilike any($15::text[])))
    and ($16::text[] is null or not (s.id::text ilike any($16::text[])))
    and ($17::text[] is null or not (
      exists (
        select 1 from public.scan_requests srq
        left join public.users au on au.id::text = srq.requested_by ->> 'userId'
        left join public.better_auth_users bau on bau.id = srq.requested_by ->> 'userId'
        where coalesce(srq.fulfilled_by_scan_id, srq.scan_id) = s.id
          and coalesce(au.email, bau.email, '') ilike any($17::text[])
      ) or exists (
        select 1 from public.pulse_requests prq
        left join public.integration_api_keys aik on aik.public_id = prq.requested_by ->> 'apiKeyId'
        left join public.users pau on pau.id::text = coalesce(prq.requested_by ->> 'userId', aik.owner_user_id::text)
        left join public.better_auth_users pbau on pbau.id = prq.requested_by ->> 'userId'
        where prq.scan_id = s.id
          and coalesce(pau.email, pbau.email, aik.created_by, '') ilike any($17::text[])
      )
    ))
    and ($18::text[] is null or not (
      exists (
        select 1 from public.scan_requests srq
        where coalesce(srq.fulfilled_by_scan_id, srq.scan_id) = s.id
          and concat_ws(' ',
            srq.request_context ->> 'sourceIp', srq.request_context ->> 'originIp', srq.request_context ->> 'ipHash',
            srq.request_context -> 'provenance' ->> 'sourceIp', srq.request_context -> 'provenance' ->> 'originIp',
            srq.request_context -> 'provenance' ->> 'ipHash', srq.requested_by ->> 'sourceIp', srq.requested_by ->> 'ipHash'
          ) ilike any($18::text[])
      ) or exists (
        select 1 from public.pulse_requests prq
        where prq.scan_id = s.id
          and concat_ws(' ',
            prq.request_context ->> 'sourceIp', prq.request_context ->> 'originIp', prq.request_context ->> 'ipHash',
            prq.request_context -> 'provenance' ->> 'sourceIp', prq.request_context -> 'provenance' ->> 'originIp',
            prq.request_context -> 'provenance' ->> 'ipHash', prq.requested_by ->> 'sourceIp', prq.requested_by ->> 'ipHash'
          ) ilike any($18::text[])
      )
    ))

    union all

    select
      'request'::text as row_kind,
      coalesce(sr.activity_traffic->>'class','unknown') as traffic_class,
      ('request:' || sr.public_id) as activity_id,
      coalesce(sr.fulfilled_by_scan_id, sr.scan_id) as scan_id,
      sr.public_id as request_public_id,
      sr.requested_at as activity_at,
      case
        when sr.status in ('failed', 'expired', 'rate_limited', 'no_go') then sr.status
        when s.status = 'failed' then 'failed'
        when s.status in ('completed', 'completed_limited') and sr.status in ('queued', 'running', 'finalizing') then s.status
        else sr.status end as status,
      ${scanCreatedViaSql("s.id", "s.scan_config_json")} as created_via_filter,
      case
        when coalesce(nullif(sr.request_channel, ''), nullif(s.scan_config_json ->> 'source', '')) = 'api-full-scan'
          and coalesce(sr.requested_by ->> 'anonymous', 'false') = 'true'
          then 'homepage-anonymous'
        else coalesce(nullif(sr.request_channel, ''), nullif(s.scan_config_json ->> 'source', ''))
      end as source_filter,
      ss.access_posture_class,
      case when coalesce(sr.fulfilled_by_scan_id, sr.scan_id) is null then false else ${SCAN_ACTIVITY_NO_GO_SQL} end as no_go_flag,
      case
        when coalesce(sr.request_context ->> 'bypassRecentScanReuse', sr.request_context ->> 'forceNewScan') = 'true' then 'forced_fresh'
        when sr.resolution_mode = 'reused_existing_scan' then 'reused'
        else 'fresh'
      end as freshness_filter,
      nullif(trim(ss.site_language_primary), '') as language_filter,
      ind.label as industry_filter,
      coalesce(s.scan_config_json ->> 'scanFrom', sr.request_context ->> 'scanFrom', 'default') as scan_from_filter,
      case
        when coalesce(ss.captcha_flag, false) then 'captcha'
        when coalesce(ss.blocked_flag, false) or ss.access_posture_class = 'early_loss' then 'blocked'
        when ss.access_posture_class = 'robots_limited' then 'robots_limited'
        when ss.access_posture_class = 'degraded_but_useful' then 'limited'
        when s.status = 'completed'
          and exists (
            select 1 from public.scan_events recovery
            where recovery.scan_id = s.id
              and recovery.metadata_json ->> 'recoveryMode' = 'completed_scan_backfill'
          )
          and not exists (
            select 1 from public.scan_events scanner
            where scanner.scan_id = s.id
              and ${retainedScannerExecutionEvidenceSql("scanner")}
          ) then 'unknown'
        when s.id is not null then 'clear'
        else 'unknown'
      end as access_filter
      ,coalesce(nullif(trim(ss.stop_reason_code), ''), ss.scan_outcome) as outcome_filter
      ,(
        coalesce(sr.requested_url, '') ~* '^https?://[^/?#]+/\\.well-known/certscore-canary/'
        or lower(coalesce(au.email, bau.email, request_key.created_by, '')) = any($23::text[])
        or trim(split_part(coalesce(nullif(sr.request_context ->> 'sourceIp', ''), nullif(sr.request_context -> 'provenance' ->> 'sourceIp', ''), nullif(sr.requested_by ->> 'sourceIp', ''), ''), '/', 1)) = any($24::text[])
        or lower(coalesce(nullif(sr.request_context ->> 'clientName', ''), nullif(sr.request_context ->> 'client', ''), '')) = any($25::text[])
      ) as canary_filter
      ,(
        exists (
          select 1 from public.integration_api_keys bot_key
          where bot_key.public_id = sr.requested_by ->> 'apiKeyId' and bot_key.name = any($22::text[])
        ) or ${boundedTraffic ? "exists (select 1 from activity_classified bot where bot.scan_id = coalesce(sr.fulfilled_by_scan_id, sr.scan_id) and bot.macmini)" : scanOriginalRequesterMacMiniSql("coalesce(sr.fulfilled_by_scan_id, sr.scan_id)", "$22")}
      ) as mac_mini_scan_bot_filter
    from public.scan_requests sr
    left join public.scans s on s.id = coalesce(sr.fulfilled_by_scan_id, sr.scan_id)
    left join public.domains d on d.id = s.domain_id
    left join public.industries ind on ind.id = d.industry_primary_id
    left join public.scan_snapshots ss on ss.scan_id = s.id
    left join public.scan_runtime_artifacts sra on sra.scan_id = s.id
    left join public.organizations org on org.id = sr.organization_id
    left join public.integration_api_keys request_key on request_key.public_id = sr.requested_by ->> 'apiKeyId'
    left join public.users au on au.id::text = coalesce(sr.requested_by ->> 'userId', request_key.owner_user_id::text)
    left join public.better_auth_users bau on bau.id = sr.requested_by ->> 'userId'
    where (coalesce(sr.fulfilled_by_scan_id, sr.scan_id) is null or sr.resolution_mode = 'reused_existing_scan')
      and (
        $1::text is null
        or concat_ws(' ', sr.public_id, sr.requested_url, sr.normalized_domain, d.hostname,
              coalesce(au.email, bau.email, ''), org.name, sr.request_channel,
              sr.requested_by::text, sr.request_context::text,
              coalesce(sr.fulfilled_by_scan_id, sr.scan_id)::text) ilike '%' || $1 || '%'
        or exists (
          select 1
          from public.pulse_requests prq
          left join public.integration_api_keys aik on aik.public_id = prq.requested_by ->> 'apiKeyId'
          left join public.users pau on pau.id::text = coalesce(prq.requested_by ->> 'userId', aik.owner_user_id::text)
          left join public.better_auth_users pbau on pbau.id = prq.requested_by ->> 'userId'
          where prq.scan_id = coalesce(sr.fulfilled_by_scan_id, sr.scan_id)
            and concat_ws(' ', prq.public_id, prq.job_id, prq.requested_url, prq.normalized_domain,
                  coalesce(pau.email, pbau.email, aik.created_by, ''), prq.request_channel,
                  prq.requested_by::text, prq.request_context::text) ilike '%' || $1 || '%'
        )
      )
      and ($7::timestamptz is null or sr.requested_at >= $7::timestamptz)
      and ($13::text[] is null or not (
        concat_ws(' ', coalesce(au.email, bau.email, ''), sr.requested_by::text) ilike any($13::text[])
        or exists (
          select 1
          from public.pulse_requests prq
          left join public.integration_api_keys aik on aik.public_id = prq.requested_by ->> 'apiKeyId'
          left join public.users pau on pau.id::text = coalesce(prq.requested_by ->> 'userId', aik.owner_user_id::text)
          left join public.better_auth_users pbau on pbau.id = prq.requested_by ->> 'userId'
          where prq.scan_id = coalesce(sr.fulfilled_by_scan_id, sr.scan_id)
            and concat_ws(' ', coalesce(pau.email, pbau.email, aik.created_by, ''), prq.requested_by::text) ilike any($13::text[])
        )
      ))
      and ($15::text[] is null or not (concat_ws(' ', sr.normalized_domain, sr.requested_url, d.hostname) ilike any($15::text[])))
      and ($16::text[] is null or not (concat_ws(' ', coalesce(sr.fulfilled_by_scan_id, sr.scan_id)::text, sr.public_id) ilike any($16::text[])))
      and ($17::text[] is null or not (
        coalesce(au.email, bau.email, '') ilike any($17::text[])
        or exists (
          select 1 from public.pulse_requests prq
          left join public.integration_api_keys aik on aik.public_id = prq.requested_by ->> 'apiKeyId'
          left join public.users pau on pau.id::text = coalesce(prq.requested_by ->> 'userId', aik.owner_user_id::text)
          left join public.better_auth_users pbau on pbau.id = prq.requested_by ->> 'userId'
          where prq.scan_id = coalesce(sr.fulfilled_by_scan_id, sr.scan_id)
            and coalesce(pau.email, pbau.email, aik.created_by, '') ilike any($17::text[])
        )
      ))
      and ($18::text[] is null or not (
        concat_ws(' ',
          sr.request_context ->> 'sourceIp', sr.request_context ->> 'originIp', sr.request_context ->> 'ipHash',
          sr.request_context -> 'provenance' ->> 'sourceIp', sr.request_context -> 'provenance' ->> 'originIp',
          sr.request_context -> 'provenance' ->> 'ipHash', sr.requested_by ->> 'sourceIp', sr.requested_by ->> 'ipHash'
        ) ilike any($18::text[])
        or exists (
          select 1 from public.pulse_requests prq
          where prq.scan_id = coalesce(sr.fulfilled_by_scan_id, sr.scan_id)
            and concat_ws(' ',
              prq.request_context ->> 'sourceIp', prq.request_context ->> 'originIp', prq.request_context ->> 'ipHash',
              prq.request_context -> 'provenance' ->> 'sourceIp', prq.request_context -> 'provenance' ->> 'originIp',
              prq.request_context -> 'provenance' ->> 'ipHash', prq.requested_by ->> 'sourceIp', prq.requested_by ->> 'ipHash'
            ) ilike any($18::text[])
        )
      ))
  ), filtered_activity as materialized (
    select ${metadataOnly ? "row_kind, activity_id, scan_id, request_public_id, activity_at, status, no_go_flag, access_posture_class, freshness_filter, scan_from_filter" : "*"}
    from scan_activity
    where (
         $2::text is null
         or $2 = 'any'
         or ($2 = 'no_go' and no_go_flag)
         or ($2 = 'rejected' and row_kind = 'request' and status in ('rejected', 'rate_limited'))
         or ($2 = 'failed' and status = 'failed')
         or ($2 = 'running' and status = 'running')
         or ($2 = 'queued' and status = 'queued')
         or ($2 = 'active' and status in ('queued', 'running', 'finalizing'))
         or ($2 = 'limited' and access_posture_class in ('degraded_but_useful', 'robots_limited'))
         or ($2 = 'completed' and row_kind = 'scan' and status = 'completed' and no_go_flag is not true
             and coalesce(access_posture_class, '') not in ('degraded_but_useful', 'robots_limited'))
       )
       and ($3::text is null or freshness_filter = $3)
       and ($4::text is null or language_filter = $4)
       and ($5::text is null or industry_filter = $5)
       and ($6::text is null or scan_from_filter = $6)
       and ($7::timestamptz is null or activity_at >= $7::timestamptz)
       and ($10::text is null or access_filter = $10)
       and ($11::text is null or outcome_filter = $11)
       and ($14::text is null or lower(source_filter) = lower($14))
       and ($26::text is null or created_via_filter = $26)
       and ($19::text[] is null or not (coalesce(source_filter, '') ilike any($19::text[])))
       and ${adminTrafficVisibilitySql({
         trafficClass: "traffic_class",
         excludeMacMiniParameter: "$21",
         includeInternalQaParameter: "$20",
         internalQaFilter: "canary_filter",
         macMiniFilter: "mac_mini_scan_bot_filter",
       })}
  )`;
  // Allow the previous-period count to prune report-only fields and request rows.
  return metadataOnly ? sql.replace("filtered_activity as materialized", "filtered_activity as not materialized") : sql;
}

function adminScanActivityParams(limit: number, offset: number, filters: AdminScanActivityFilters, since: string | null) {
  const parsedSearch = parseAdminActivitySearch(filters.query, { source: true });
  const queryText = parsedSearch.query;
  const exclusionArray = (values: string[]) => values.length > 0 ? values : null;
  const source = parsedSearch.source;
  const status = filters.status && filters.status !== "any" ? filters.status : null;
  const freshness = filters.freshness && filters.freshness !== "any" ? filters.freshness : null;
  const language = filters.language?.trim().slice(0, 80) || null;
  const industry = filters.industry?.trim().slice(0, 200) || null;
  const scanFrom = filters.scanFrom?.trim().slice(0, 80) || null;
  const access = filters.access && filters.access !== "any" ? filters.access : null;
  const outcome = filters.outcome?.trim().slice(0, 120) || null;
  return [
    queryText, status, freshness, language, industry, scanFrom, since, limit, offset, access, outcome,
    SCAN_NO_GO_SNAPSHOT_OUTCOMES, exclusionArray(parsedSearch.exclusions.requester), source,
    exclusionArray(parsedSearch.exclusions.domain), exclusionArray(parsedSearch.exclusions.scanId),
    exclusionArray(parsedSearch.exclusions.email), exclusionArray(parsedSearch.exclusions.ip),
    exclusionArray(parsedSearch.exclusions.source), filters.includeCanary === true,
    filters.excludeMacMiniScanBot !== false, MAC_MINI_SCAN_BOT_API_KEY_NAMES,
    INTERNAL_QA_EMAILS, INTERNAL_QA_REQUESTER_IPS, INTERNAL_QA_MCP_CLIENT_NAMES, filters.createdVia ?? null
  ];
}

export async function loadAdminScanActivitySnapshot(limit: number, offset: number, filters: AdminScanActivityFilters) {
  const period = filters.timeSpan ?? "24h";
  const window = adminScanActivityWindow(period);
  const trafficSql = adminTrafficVisibilitySql({
    trafficClass: "coalesce(s.activity_traffic->>'class','unknown')",
    excludeMacMiniParameter: "$21", includeInternalQaParameter: "$20",
    internalQaFilter: "exists (select 1 from activity_canary_scan_ids qa where qa.scan_id = s.id)",
    macMiniFilter: "exists (select 1 from activity_classified bot where bot.scan_id = s.id and bot.macmini)"
  });
  const result = await query<AdminScanActivitySnapshotData>(
    adminScanActivitySnapshotSql(adminScanActivityBaseSql(true, true), true, trafficSql),
    [...adminScanActivityParams(limit, offset, filters, window.previousStart), window.end, window.start],
    { readOnly: true }
  );
  const data = result.rows[0];
  if (!data) throw new Error("Admin activity snapshot unavailable");
  const rows = data.rows.map((row) => ({ ...row, operationalStatus: adminScanActivityOperationalStatus(row) }));
  return { ...data, rows, totalCount: data.metrics.items, refreshedAt: new Date().toISOString(), window, period };
}

export async function loadAdminScanActivityPageRefs(
  limit: number,
  offset: number,
  filters: AdminScanActivityFilters = {}
): Promise<{ rows: AdminScanActivityPageRef[]; totalCount: number }> {
  const parsedSearch = parseAdminActivitySearch(filters.query, { source: true });
  const queryText = parsedSearch.query;
  const source = parsedSearch.source;
  const status = filters.status && filters.status !== "any" ? filters.status : null;
  const freshness = filters.freshness && filters.freshness !== "any" ? filters.freshness : null;
  const language = filters.language?.trim().slice(0, 80) || null;
  const industry = filters.industry?.trim().slice(0, 200) || null;
  const scanFrom = filters.scanFrom?.trim().slice(0, 80) || null;
  const access = filters.access && filters.access !== "any" ? filters.access : null;
  const outcome = filters.outcome?.trim().slice(0, 120) || null;
  const since = adminScanActivityWindow(filters.timeSpan ?? "all").start;
  const params = adminScanActivityParams(limit, offset, filters, since);

  const canUseBoundedActivityPath = Boolean(
    !filters.createdVia &&
    since &&
    !queryText &&
    !status &&
    !freshness &&
    !language &&
    !industry &&
    !access &&
    !outcome &&
    !source &&
    parsedSearch.exclusions.requester.length === 0 &&
    parsedSearch.exclusions.domain.length === 0 &&
    parsedSearch.exclusions.scanId.length === 0 &&
    parsedSearch.exclusions.email.length === 0 &&
    parsedSearch.exclusions.ip.length === 0 &&
    parsedSearch.exclusions.source.length === 0 &&
    filters.includeCanary === true && filters.excludeMacMiniScanBot === false
  );

  const canUseDefaultActivityPath = Boolean(
    !filters.createdVia &&
    !queryText &&
    !status &&
    !freshness &&
    !language &&
    !industry &&
    !access &&
    !outcome &&
    !source &&
    parsedSearch.exclusions.requester.length === 0 &&
    parsedSearch.exclusions.domain.length === 0 &&
    parsedSearch.exclusions.scanId.length === 0 &&
    parsedSearch.exclusions.email.length === 0 &&
    parsedSearch.exclusions.ip.length === 0 &&
    parsedSearch.exclusions.source.length === 0
  );

  const exactHostname = normalizeAdminExactHostname(queryText);
  const exactScanId = normalizeAdminExactScanId(queryText);
  const canUseExactIdentityPath = Boolean(
    !filters.createdVia &&
    since &&
    (exactHostname || exactScanId) &&
    !status &&
    !freshness &&
    !language &&
    !industry &&
    !access &&
    !outcome &&
    !source &&
    parsedSearch.exclusions.requester.length === 0 &&
    parsedSearch.exclusions.domain.length === 0 &&
    parsedSearch.exclusions.scanId.length === 0 &&
    parsedSearch.exclusions.email.length === 0 &&
    parsedSearch.exclusions.ip.length === 0 &&
    parsedSearch.exclusions.source.length === 0 &&
    filters.includeCanary === true && filters.excludeMacMiniScanBot === false
  );

  if (canUseDefaultActivityPath) {
    const trafficClassification = filters.includeCanary === true && filters.excludeMacMiniScanBot === false
      ? { qa: [], macmini: [] } : await loadScanTrafficClassification();
    const defaultResult = await query<AdminScanActivityPageResultRow>(
      `with canary_scan_ids as (select unnest($11::uuid[]) as scan_id),
       mac_mini_scan_bot_keys as (select public_id from public.integration_api_keys where name = any($5::text[])),
       mac_mini_scan_bot_scan_ids as (select unnest($12::uuid[]) as scan_id), activity as (
         select 'scan'::text as row_kind,
                ('scan:' || s.id::text) as activity_id,
                s.id as scan_id,
                null::text as request_public_id,
                coalesce(s.completed_at, s.started_at, s.created_at) as activity_at
           from public.scans s
          where ($1::timestamptz is null or coalesce(s.completed_at, s.started_at, s.created_at) >= $1::timestamptz)
            and ($2::text is null or coalesce(s.scan_config_json ->> 'scanFrom', 'default') = $2)
            and ${adminTrafficVisibilitySql({
              trafficClass: "coalesce(s.activity_traffic->>'class','unknown')",
              excludeMacMiniParameter: "$4",
              includeInternalQaParameter: "$3",
              internalQaFilter: "exists (select 1 from canary_scan_ids canary where canary.scan_id = s.id)",
              macMiniFilter: "exists (select 1 from mac_mini_scan_bot_scan_ids bot where bot.scan_id = s.id)",
            })}
         union all
         select 'request'::text as row_kind,
                ('request:' || sr.public_id) as activity_id,
                coalesce(sr.fulfilled_by_scan_id, sr.scan_id) as scan_id,
                sr.public_id as request_public_id,
                sr.requested_at as activity_at
           from public.scan_requests sr
           left join public.scans s on s.id = coalesce(sr.fulfilled_by_scan_id, sr.scan_id)
           left join public.integration_api_keys request_key on request_key.public_id = sr.requested_by ->> 'apiKeyId'
           left join public.users request_user on request_user.id::text = coalesce(sr.requested_by ->> 'userId', request_key.owner_user_id::text)
           left join public.better_auth_users request_auth_user on request_auth_user.id = sr.requested_by ->> 'userId'
          where (coalesce(sr.fulfilled_by_scan_id, sr.scan_id) is null or sr.resolution_mode = 'reused_existing_scan')
            and ($1::timestamptz is null or sr.requested_at >= $1::timestamptz)
            and ($2::text is null or coalesce(s.scan_config_json ->> 'scanFrom', sr.request_context ->> 'scanFrom', 'default') = $2)
            and ${adminTrafficVisibilitySql({
              trafficClass: "coalesce(sr.activity_traffic->>'class','unknown')",
              excludeMacMiniParameter: "$4",
              includeInternalQaParameter: "$3",
              internalQaFilter: `
                coalesce(sr.requested_url, '') ~* '^https?://[^/?#]+/\\.well-known/certscore-canary/'
                or lower(coalesce(request_user.email, request_auth_user.email, request_key.created_by, '')) = any($6::text[])
                or trim(split_part(coalesce(nullif(sr.request_context ->> 'sourceIp', ''), nullif(sr.request_context -> 'provenance' ->> 'sourceIp', ''), nullif(sr.requested_by ->> 'sourceIp', ''), ''), '/', 1)) = any($7::text[])
                or lower(coalesce(nullif(sr.request_context ->> 'clientName', ''), nullif(sr.request_context ->> 'client', ''), '')) = any($8::text[])
                or exists (
                  select 1 from canary_scan_ids canary
                  where canary.scan_id = coalesce(sr.fulfilled_by_scan_id, sr.scan_id)
                )
              `,
              macMiniFilter: `
                exists (
                  select 1 from mac_mini_scan_bot_keys bot_key
                  where bot_key.public_id = sr.requested_by ->> 'apiKeyId'
                )
                or exists (
                  select 1 from mac_mini_scan_bot_scan_ids bot
                  where bot.scan_id = coalesce(sr.fulfilled_by_scan_id, sr.scan_id)
                )
              `,
            })}
       )
       select activity.row_kind,
              activity.activity_id,
              activity.scan_id::text as scan_id,
              activity.request_public_id,
              activity.activity_at,
              count(*) over ()::int as total_count
         from activity
        order by activity.activity_at desc, activity.activity_id desc
        limit $9 offset $10`,
      [
        since,
        scanFrom,
        filters.includeCanary === true,
        filters.excludeMacMiniScanBot !== false,
        MAC_MINI_SCAN_BOT_API_KEY_NAMES,
        INTERNAL_QA_EMAILS,
        INTERNAL_QA_REQUESTER_IPS,
        INTERNAL_QA_MCP_CLIENT_NAMES,
        limit,
        offset,
        trafficClassification.qa,
        trafficClassification.macmini
      ],
      { readOnly: true }
    );
    return {
      rows: defaultResult.rows.flatMap((row): AdminScanActivityPageRef[] => {
        if (!row.row_kind || !row.activity_id || !row.activity_at) return [];
        return [{
          activity_at: row.activity_at,
          activity_id: row.activity_id,
          request_public_id: row.request_public_id,
          row_kind: row.row_kind,
          scan_id: row.scan_id
        }];
      }),
      totalCount: defaultResult.rows[0]?.total_count ?? 0
    };
  }

  if (canUseBoundedActivityPath) {
    const boundedResult = await query<AdminScanActivityPageResultRow>(
      `select activity.row_kind,
              activity.activity_id,
              activity.scan_id::text as scan_id,
              activity.request_public_id,
              activity.activity_at,
              count(*) over ()::int as total_count
         from (
           select 'scan'::text as row_kind,
                  ('scan:' || s.id::text) as activity_id,
                  s.id as scan_id,
                  null::text as request_public_id,
                  coalesce(s.completed_at, s.started_at, s.created_at) as activity_at
             from public.scans s
            where coalesce(s.completed_at, s.started_at, s.created_at) >= $1::timestamptz
              and ($2::text is null or coalesce(s.scan_config_json ->> 'scanFrom', 'default') = $2)
           union all
           select 'request'::text as row_kind,
                  ('request:' || sr.public_id) as activity_id,
                  coalesce(sr.fulfilled_by_scan_id, sr.scan_id) as scan_id,
                  sr.public_id as request_public_id,
                  sr.requested_at as activity_at
             from public.scan_requests sr
            where sr.requested_at >= $1::timestamptz
              and (coalesce(sr.fulfilled_by_scan_id, sr.scan_id) is null or sr.resolution_mode = 'reused_existing_scan')
              and ($2::text is null or coalesce(sr.request_context ->> 'scanFrom', 'default') = $2)
         ) activity
        order by activity.activity_at desc, activity.activity_id desc
        limit $3 offset $4`,
      [since, scanFrom, limit, offset],
      { readOnly: true }
    );
    return {
      rows: boundedResult.rows.flatMap((row): AdminScanActivityPageRef[] => {
        if (!row.row_kind || !row.activity_id || !row.activity_at) return [];
        return [{
          activity_at: row.activity_at,
          activity_id: row.activity_id,
          request_public_id: row.request_public_id,
          row_kind: row.row_kind,
          scan_id: row.scan_id
        }];
      }),
      totalCount: boundedResult.rows[0]?.total_count ?? 0
    };
  }

  if (canUseExactIdentityPath) {
    const hostnameCandidates = exactHostname ? [exactHostname, `www.${exactHostname}`] : null;
    const exactResult = await query<AdminScanActivityPageResultRow>(
      `select activity.row_kind,
              activity.activity_id,
              activity.scan_id::text as scan_id,
              activity.request_public_id,
              activity.activity_at,
              count(*) over ()::int as total_count
         from (
           select 'scan'::text as row_kind,
                  ('scan:' || s.id::text) as activity_id,
                  s.id as scan_id,
                  null::text as request_public_id,
                  coalesce(s.completed_at, s.started_at, s.created_at) as activity_at
             from public.scans s
             left join public.domains d on d.id = s.domain_id
            where coalesce(s.completed_at, s.started_at, s.created_at) >= $1::timestamptz
              and ($2::text[] is null or lower(d.hostname) = any($2::text[]))
              and ($3::uuid is null or s.id = $3::uuid)
              and ($4::text is null or coalesce(s.scan_config_json ->> 'scanFrom', 'default') = $4)
           union all
           select 'request'::text as row_kind,
                  ('request:' || sr.public_id) as activity_id,
                  coalesce(sr.fulfilled_by_scan_id, sr.scan_id) as scan_id,
                  sr.public_id as request_public_id,
                  sr.requested_at as activity_at
             from public.scan_requests sr
             left join public.scans s on s.id = coalesce(sr.fulfilled_by_scan_id, sr.scan_id)
             left join public.domains d on d.id = s.domain_id
            where sr.requested_at >= $1::timestamptz
              and (coalesce(sr.fulfilled_by_scan_id, sr.scan_id) is null or sr.resolution_mode = 'reused_existing_scan')
              and ($2::text[] is null or sr.normalized_domain = any($2::text[]) or lower(d.hostname) = any($2::text[]))
              and ($3::uuid is null or coalesce(sr.fulfilled_by_scan_id, sr.scan_id) = $3::uuid)
              and ($4::text is null or coalesce(s.scan_config_json ->> 'scanFrom', sr.request_context ->> 'scanFrom', 'default') = $4)
         ) activity
        order by activity.activity_at desc, activity.activity_id desc
        limit $5 offset $6`,
      [since, hostnameCandidates, exactScanId, scanFrom, limit, offset],
      { readOnly: true }
    );
    return {
      rows: exactResult.rows.flatMap((row): AdminScanActivityPageRef[] => {
        if (!row.row_kind || !row.activity_id || !row.activity_at) return [];
        return [{
          activity_at: row.activity_at,
          activity_id: row.activity_id,
          request_public_id: row.request_public_id,
          row_kind: row.row_kind,
          scan_id: row.scan_id
        }];
      }),
      totalCount: exactResult.rows[0]?.total_count ?? 0
    };
  }

  const baseSql = adminScanActivityBaseSql();
  const result = await query<AdminScanActivityPageResultRow>(
    `${baseSql},
     paged_activity as (
       select row_kind, activity_id, scan_id::text as scan_id, request_public_id, activity_at
         from filtered_activity
        order by activity_at desc, activity_id desc
        limit $8 offset $9
     ),
     activity_total as (
       select count(*)::int as total_count
         from filtered_activity
     )
     select paged_activity.row_kind,
            paged_activity.activity_id,
            paged_activity.scan_id,
            paged_activity.request_public_id,
            paged_activity.activity_at,
            activity_total.total_count
       from activity_total
       left join paged_activity on true
      order by paged_activity.activity_at desc nulls last,
               paged_activity.activity_id desc nulls last`,
    params,
    { readOnly: true }
  );
  const rows = result.rows.flatMap((row): AdminScanActivityPageRef[] => {
    if (!row.row_kind || !row.activity_id || !row.activity_at) {
      return [];
    }
    return [{
      activity_at: row.activity_at,
      activity_id: row.activity_id,
      request_public_id: row.request_public_id,
      row_kind: row.row_kind,
      scan_id: row.scan_id
    }];
  });
  return {
    rows,
    totalCount: result.rows[0]?.total_count ?? 0
  };
}

export async function loadAdminScanFilterOptions(): Promise<AdminScanFilterOptions> {
  const [languagesResult, industriesResult, outcomesResult] = await Promise.all([
    query<{ value: string }>(
      `select distinct nullif(trim(site_language_primary), '') as value
         from public.scan_snapshots
        where nullif(trim(site_language_primary), '') is not null
        order by value asc
        limit 100`,
      [],
      { readOnly: true }
    ),
    query<{ value: string }>(
      `select label as value
         from public.industries
        order by sort_order asc, label asc`,
      [],
      { readOnly: true }
    ),
    query<{ value: string }>(
      `select distinct value
         from (
           select scan_outcome as value from public.scan_snapshots
           union all
           select stop_reason_code as value from public.scan_snapshots
         ) outcomes
        where nullif(trim(value), '') is not null
        order by value asc`,
      [],
      { readOnly: true }
    )
  ]);

  return {
    languages: languagesResult.rows.flatMap((row) => row.value ? [row.value] : []),
    industries: industriesResult.rows.flatMap((row) => row.value ? [row.value] : []),
    outcomes: outcomesResult.rows.flatMap((row) => row.value ? [row.value] : [])
  };
}

export type AdminValidationRunSummaryRow = {
  created_at: string;
  finding_count: number;
  id: string;
  scan_id: string;
};

export type AdminScanDiagnosticEventRow = {
  created_at: string;
  event_type: string;
  message: string;
  metadata_json: Record<string, unknown> | null;
  scan_id: string;
};

export type AdminPolicyEnrichmentRow = Record<string, unknown> & {
  scan_id?: string;
};

export type AdminValidationFindingSummaryRow = {
  category: string | null;
  description: string | null;
  evidence_json: Record<string, unknown> | null;
  finding_family: string | null;
  finding_scope: string | null;
  finding_source: string | null;
  finding_subject: string | null;
  id: string;
  page_url: string | null;
  rule_key: string;
  severity: string | null;
  subtype: string | null;
  title: string;
  validation_run_id: string;
  validation_verdicts:
    | {
        agreement_score: number | null;
        confidence: number | null;
        created_at: string | null;
        evidence_json: Record<string, unknown> | null;
        model: string | null;
        prompt_version: string | null;
        rationale: string | null;
        system_confidence_band: "very_high" | "high" | "moderate" | "low" | "very_low" | null;
        system_confidence_explanation: string | null;
        system_confidence_score: number | null;
        verdict: "supported" | "inconclusive" | "not_supported" | null;
      }
    | Array<{
        agreement_score: number | null;
        confidence: number | null;
        created_at: string | null;
        evidence_json: Record<string, unknown> | null;
        model: string | null;
        prompt_version: string | null;
        rationale: string | null;
        system_confidence_band: "very_high" | "high" | "moderate" | "low" | "very_low" | null;
        system_confidence_explanation: string | null;
        system_confidence_score: number | null;
        verdict: "supported" | "inconclusive" | "not_supported" | null;
      }>
    | null;
};

export type AdminValidationVerdictRow = {
  agreement_score: number | null;
  confidence: number | null;
  created_at: string | null;
  evidence_json: Record<string, unknown> | null;
  model: string | null;
  prompt_version: string | null;
  rationale: string | null;
  system_confidence_band: "very_high" | "high" | "moderate" | "low" | "very_low" | null;
  system_confidence_explanation: string | null;
  system_confidence_score: number | null;
  validation_run_finding_id: string;
  verdict: "supported" | "inconclusive" | "not_supported" | null;
};

export type AdminUserRow = {
  auth_provider: string;
  created_at: string;
  email: string;
  full_name: string | null;
  id: string;
  last_login_at: string | null;
  updated_at: string;
};

export type AdminMembershipRow = {
  created_at: string;
  organization_id: string;
  role: string;
  user_id: string;
};

export type AdminOrganizationSummaryRow = {
  id: string;
  name: string;
  plan: string | null;
  plan_status: string | null;
  slug: string;
};

export type AdminDomainSummaryRow = {
  id: string;
  organization_id: string | null;
};

export type AdminOrganizationScanSummaryRow = {
  completed_at: string | null;
  created_at: string;
  id: string;
  organization_id: string | null;
};

export type AdminUserOverviewRow = AdminUserRow & {
  active_mcp_connector_count?: number;
  completed_scans: number;
  domain_count: number;
  last_mcp_connector_at?: string | null;
  last_product_event_at: string | null;
  last_product_event_feature: string | null;
  last_product_event_name: string | null;
  last_product_event_outcome: string | null;
  last_completed_scan_at: string | null;
  last_associated_scan_at: string | null;
  last_scan_at: string | null;
  last_scan_requested_at: string | null;
  membership_role: string | null;
  mcp_connector_names?: string[] | null;
  organization_id: string | null;
  organization_name: string | null;
  organization_slug: string | null;
  plan: string | null;
  plan_status: string | null;
  associated_scan_count: number;
  scan_request_count: number;
  total_scans: number;
};

export type AdminUsersPageRow = AdminUserOverviewRow & AdminWorkspaceUsageSchedule & {
  manual_rescan_limit_override: number | null;
  user_pages_since_reset?: string | null;
  user_pages_all_time?: string;
};

export type AdminUserOverviewMetricsRow = {
  free_plan_users: number;
  individual_plan_users: number;
  pro_plan_users: number;
  team_plan_users: number;
  total_users: number;
  total_workspaces: number;
};

export type AdminMcpToolUsageRow = {
  actor_id: string;
  last_tool_invocation_at: string | null;
  tool_invocation_count: number;
};

export type AdminMcpActivationRow = {
  last_mcp_initialized_at: string | null;
  last_mcp_tools_listed_at: string | null;
  last_oauth_authorized_at: string | null;
  user_id: string;
};

export type AdminMcpActivationFunnelRow = {
  authorized_users: number;
  first_tool_1h: number;
  first_tool_24h: number;
  initialized_1h: number;
  initialized_24h: number;
  scan_requested_1h: number;
  scan_requested_24h: number;
  tools_listed_1h: number;
  tools_listed_24h: number;
};

export type AdminPolicyReviewQueueRow = {
  assigned_to: string | null;
  created_at: string;
  id: string;
  policy_enrichment_id: string | null;
  reason: string | null;
  review_status: string | null;
  review_verdict: string | null;
  reviewed_at: string | null;
  reviewer_notes: string | null;
  scan_id: string | null;
};

export type AdminMonitorSiteRequestStatus = "pending" | "contacted" | "converted" | "closed";

export type AdminMonitorSiteRequestRow = {
  company: string | null;
  created_at: string;
  full_name: string | null;
  id: string;
  metadata_json: Record<string, unknown> | null;
  monitoring_goal: string;
  normalized_hostname: string;
  notes: string | null;
  source_page_url: string | null;
  source_report_url: string | null;
  status: AdminMonitorSiteRequestStatus;
  updated_at: string;
  website: string;
  work_email: string;
};

export type AdminMonitorSiteRequestCounts = {
  closed: number;
  contacted: number;
  converted: number;
  pending: number;
  total: number;
};

export type AdminMonitorSiteRequestStageCounts = Record<AdminMonitorSiteRequestStageFilter, number>;

export type AdminMonitorSiteRequestSetupFilter = "activated" | "pending_setup" | "unprepared";

export type AdminMonitorSiteRequestStageFilter = "complete" | "confirmed_not_notified" | "linked_not_confirmed";

export type AdminMonitorSiteRequestListFilters = {
  plan?: string | null;
  query?: string | null;
  setup?: AdminMonitorSiteRequestSetupFilter | null;
  stage?: AdminMonitorSiteRequestStageFilter | null;
  status?: AdminMonitorSiteRequestStatus | null;
};

export type AdminOrganizationOptionRow = {
  id: string;
  name: string;
  plan: string | null;
  slug: string;
};

export type AdminScanOverviewCounts = {
  blockedOrCaptchaCount: number;
  http403Count: number;
  http429Count: number;
  scanFromCounts: Array<{ count: number; label: string; value: string }>;
  totalPhysicalScans: number;
  totalScanRequests: number;
  totalScans: number;
};

export type AdminScanOperationalSnapshotPeriod = AdminOperationalSnapshotPeriod;

export type AdminScanOperationalSnapshot = {
  comparison: {
    failedRuns: number;
    p95DurationSeconds: number | null;
    runs: number;
  };
  metrics: {
    activeRuns: number;
    completedRuns: number;
    failedRuns: number;
    limitedRuns: number;
    noGoRuns: number;
    p50DurationSeconds: number | null;
    p95DurationSeconds: number | null;
    requests: number;
    reusedRequests: number;
    runs: number;
  };
  period: {
    label: string;
    value: AdminScanOperationalSnapshotPeriod;
  };
  newestAt: string | null;
  rates: {
    completion: number | null;
    failure: number | null;
    limited: number | null;
    reuse: number | null;
  };
  scanFromCounts: Array<{
    completed: number;
    count: number;
    failed: number;
    label: string;
    value: string;
  }>;
  trend: Array<{
    bucket: string;
    failed: number;
    label: string;
    limited: number;
    runs: number;
  }>;
};

type AdminScanOperationalSnapshotRow = {
  active_run_count: number | string | null;
  completed_run_count: number | string | null;
  failed_run_count: number | string | null;
  limited_run_count: number | string | null;
  no_go_run_count: number | string | null;
  newest_at: string | null;
  p50_duration_seconds: number | string | null;
  p95_duration_seconds: number | string | null;
  previous_failed_run_count: number | string | null;
  previous_p95_duration_seconds: number | string | null;
  previous_run_count: number | string | null;
  request_count: number | string | null;
  reused_request_count: number | string | null;
  run_count: number | string | null;
  scan_from_counts: Array<{ completed: number | string; count: number | string; failed: number | string; scan_from: string }> | null;
  trend: Array<{ bucket: string; failed: number | string; label: string; limited: number | string; runs: number | string }> | null;
};


export type AdminBlockedRunTelemetryRow = {
  asn?: number | null;
  block_vendor_guess?: string | null;
  egress_id?: string | null;
  egress_type?: string | null;
  homepage_fetch_http_status: number | null;
  normalized_body_hash?: string | null;
  scan_id?: string;
  scan_outcome?: string | null;
  scan_timestamp?: string | null;
};

export async function loadAdminScanListPageData(limit: number, offset = 0, requesterEmail: string | null = null, selectedScanIds: string[] | null = null, includeReportDetails = true): Promise<{
  diagnosticEvents: AdminScanDiagnosticEventRow[];
  domains: AdminScanDomainRow[];
  organizations: AdminScanOrganizationRow[];
  policyEnrichmentRows: AdminPolicyEnrichmentRow[];
  resolvedSnapshots: AdminScanSnapshotRow[];
  runtimeArtifacts: AdminRuntimeArtifactRow[];
  scanRows: AdminScanQueryRow[];
  validationFindingRows: AdminValidationFindingSummaryRow[];
  validationRuns: AdminValidationRunSummaryRow[];
  verdictByFindingId: Map<string, AdminValidationVerdictRow>;
}> {
  const scansResult = await query<AdminScanQueryRow>(
    `select id, organization_id, domain_id, scan_type, status, created_at, started_at, completed_at, pages_scanned, scan_config_json,
            egress_id, egress_provider,
            ${ADMIN_FULL_SITE_PAGES_SCANNED_SQL} as full_site_pages_scanned,
            ${includeReportDetails ? `(select sp.page_language
               from scan_pages sp
              where sp.scan_id = scans.id
                and nullif(trim(sp.page_language), '') is not null
              order by case when sp.page_type = 'homepage' then 0 else 1 end, sp.page_url asc
              limit 1)` : "null::text"} as page_language,
            ${includeReportDetails ? `(select array_agg(sp.page_language order by case when sp.page_type = 'homepage' then 0 else 1 end, sp.page_url asc)
               from scan_pages sp
              where sp.scan_id = scans.id
                and nullif(trim(sp.page_language), '') is not null)` : "null::text[]"} as page_languages
       from scans
      where ($4::uuid[] is null or scans.id = any($4::uuid[]))
        and ($3::text is null or exists (
              select 1
                from public.scan_requests sr
                left join public.users request_app_user on request_app_user.id::text = sr.requested_by ->> 'userId'
                left join public.better_auth_users request_auth_user on request_auth_user.id = sr.requested_by ->> 'userId'
               where coalesce(sr.fulfilled_by_scan_id, sr.scan_id) = scans.id
                 and lower(coalesce(request_app_user.email, request_auth_user.email, '')) like '%' || lower($3) || '%'
            ) or exists (
              select 1
                from public.pulse_requests pr
                left join public.integration_api_keys request_api_key on request_api_key.public_id = pr.requested_by ->> 'apiKeyId'
                left join public.users request_pulse_app_user on request_pulse_app_user.id::text = coalesce(pr.requested_by ->> 'userId', request_api_key.owner_user_id::text)
                left join public.better_auth_users request_pulse_auth_user on request_pulse_auth_user.id = pr.requested_by ->> 'userId'
               where pr.scan_id = scans.id
                 and lower(coalesce(request_pulse_app_user.email, request_pulse_auth_user.email, request_api_key.created_by, '')) like '%' || lower($3) || '%'
            ))
      order by coalesce(completed_at, started_at, created_at) desc, created_at desc
      limit $1 offset $2`,
    [limit, offset, requesterEmail, selectedScanIds],
    { readOnly: true }
  );

  const scanRows = scansResult.rows;
  const domainIds = [...new Set(scanRows.flatMap((scan) => (scan.domain_id ? [scan.domain_id] : [])))];
  const organizationIds = [...new Set(scanRows.flatMap((scan) => (scan.organization_id ? [scan.organization_id] : [])))];
  const scanIds = scanRows.map((scan) => scan.id);

  const loadTopFindingCounts = async (missingScanIds: string[]) => {
    if (missingScanIds.length === 0) {
      return new Map<string, number>();
    }
    const reportsTable = await queryOne<{ table_name: string | null }>(
      `select to_regclass('public.reports')::text as table_name`,
      [],
      { readOnly: true }
    );
    if (!reportsTable?.table_name) {
      return new Map<string, number>();
    }
    const result = await query<{ scan_id: string; top_finding_count: number | null }>(
      `select scan_id,
              case
                when jsonb_typeof(coalesce(
                  summary_json -> 'topFindings',
                  summary_json -> 'top_findings',
                  report_payload_json -> 'topFindings',
                  report_payload_json -> 'top_findings'
                )) = 'array'
                then jsonb_array_length(coalesce(
                  summary_json -> 'topFindings',
                  summary_json -> 'top_findings',
                  report_payload_json -> 'topFindings',
                  report_payload_json -> 'top_findings'
                ))
                else null
              end as top_finding_count
         from reports
        where scan_id = any($1::uuid[])`,
      [missingScanIds],
      { readOnly: true }
    );
    return new Map(result.rows.flatMap((row) => row.top_finding_count === null ? [] : [[row.scan_id, row.top_finding_count] as const]));
  };

  const [domainsResult, organizationsResult, snapshotsResult, diagnosticEventsResult, runtimeArtifactsResult, scannerEvidenceResult] = await Promise.all([
    domainIds.length
      ? query<AdminScanDomainRow>(
          `select id, hostname
             from domains
            where id = any($1::uuid[])`,
          [domainIds],
          { readOnly: true }
        )
      : Promise.resolve({ rows: [] as AdminScanDomainRow[] }),
    organizationIds.length
      ? query<AdminScanOrganizationRow>(
          `select id, name
             from organizations
            where id = any($1::uuid[])`,
          [organizationIds],
          { readOnly: true }
        )
      : Promise.resolve({ rows: [] as AdminScanOrganizationRow[] }),
    scanIds.length
      ? query<AdminScanSnapshotRow>(
          `select scan_id,
                  ${includeReportDetails ? `admin_evidence_matrix,
                  report_projection_payload #> '{runtimeArtifacts,siteIntegrity}' as admin_site_integrity,
                  report_projection_payload #> '{canonicalReportProjection,collectionSurfaceAssessment}' as admin_collection_surfaces,
                  report_projection_payload #> '{runtimeArtifacts,cmsSecurity}' as admin_cms_security,
` : ""}
                  jsonb_build_object(
                    'scanId', report_projection_payload #>> '{scan,id}',
                    'projectionScanId', report_projection_payload #>> '{canonicalReportProjection,legacyScoreAssessmentInput,scanId}',
                    'assessment', report_projection_payload #> '{runtimeArtifacts,consentControlAssessment,californiaPrivacyReview}',
                    'gpcAssessment', report_projection_payload #> '{runtimeArtifacts,gpcResponseAssessment}',
                    'withdrawalAfterAccept', report_projection_payload #> '{runtimeArtifacts,withdrawalAfterAccept}',
                    'rejectSourceHash', report_projection_payload #>> '{runtimeArtifacts,postRefusalEvidenceProjection,packetSha256}',
                    'checklistRows', (
                      select coalesce(jsonb_agg(item), '[]'::jsonb)
                        from jsonb_array_elements(case when jsonb_typeof(report_projection_payload #> '{canonicalReportProjection,checklistRows}') = 'array'
                          then report_projection_payload #> '{canonicalReportProjection,checklistRows}' else '[]'::jsonb end) item
                       where item->>'id' in ('privacy_notice_availability', 'post_reject_tracking_reduction')
                    ),
                    'unifiedFindings', (
                      select coalesce(jsonb_agg(finding), '[]'::jsonb)
                        from jsonb_array_elements(case when jsonb_typeof(report_projection_payload #> '{canonicalReportProjection,globalUnifiedFindings}') = 'array'
                          then report_projection_payload #> '{canonicalReportProjection,globalUnifiedFindings}' else '[]'::jsonb end) finding
                       where finding->'scoreEffects' @> '[{"appliesTo":"california_posture"}]'::jsonb
                          or finding->'scoreEffects' @> '[{"framework":"accessibility"}]'::jsonb
                    )
                  ) as admin_canonical_score_input,
                  certscore_overall,
                  admin_industry_label,
                  admin_summary_generated_at,
                  total_signals,
                  top_finding_count,
                  report_finding_count,
                  privacy_policy_present,
                  cmp_vendor_name,
                  consent_accept_observed,
                  consent_evidence_status,
                  consent_options_observed,
                  consent_reject_observed,
                  duration_ms,
                  homepage_fetch_http_status,
                  robots_fetch_http_status,
                  blocked_flag,
                  captcha_flag,
                  access_posture_class,
                  highest_successful_tier,
                  stop_tier,
                  recoverable_finding_classes,
                  legal_coverage_score,
                  verified_public_surfaces_count,
                  site_language_primary,
                  scan_outcome,
                  stop_reason_code,
                  stop_reason_detail,
                  stop_reason_label,
                  egress_id,
                  egress_type,
                  tranco_rank,
                  tranco_list_id,
                  tranco_snapshot_date,
                  score_coverage_confidence,
                  score_coverage_ratio,
                  score_scored_at,
                  score_source,
                  score_version,
                  report_projection_computed_at,
                  report_projection_status,
                  report_projection_version,
                  scan_no_go_assessment,
                  visual_access_review,
                  (
                    select coalesce(nullif(artifact->>'id', ''), 'initial_load:' || (artifact->>'key'))
                      from jsonb_array_elements(visual_evidence_artifacts) as artifact
                     where artifact->>'status' = 'available'
                       and nullif(trim(artifact->>'key'), '') is not null
                     limit 1
                  ) as visual_evidence_artifact_id
             from scan_snapshots
            where scan_id = any($1::uuid[])`,
          [scanIds],
          { readOnly: true }
        )
      : Promise.resolve({ rows: [] as AdminScanSnapshotRow[] }),
    scanIds.length
      ? query<AdminScanDiagnosticEventRow>(
          `select scan_id, event_type, message, metadata_json, created_at
             from scan_events
            where scan_id = any($1::uuid[])
              and event_type in ('scan.request', 'scan.request.received', 'request_context', 'scanner.request')
            order by created_at asc`,
          [scanIds],
          { readOnly: true }
        )
      : Promise.resolve({ rows: [] as AdminScanDiagnosticEventRow[] }),
    scanIds.length
      ? query<AdminRuntimeArtifactRow>(
          `select scan_id,
                  scan_no_go_assessment,
                  visual_access_review,
                  (
                    select coalesce(nullif(artifact->>'id', ''), 'initial_load:' || (artifact->>'key'))
                      from jsonb_array_elements(visual_evidence_artifacts) as artifact
                     where artifact->>'status' = 'available'
                       and nullif(trim(artifact->>'key'), '') is not null
                     limit 1
                  ) as visual_evidence_artifact_id
             from scan_runtime_artifacts
            where scan_id = any($1::uuid[])`,
          [scanIds],
          { readOnly: true }
        )
      : Promise.resolve({ rows: [] as AdminRuntimeArtifactRow[] }),
    scanIds.length
      ? query<{ scan_id: string; has_recovery: boolean | null; has_scanner_event: boolean | null }>(
          `select scan_id,
                  bool_or(metadata_json ->> 'recoveryMode' = 'completed_scan_backfill') as has_recovery,
                  bool_or(${retainedScannerExecutionEvidenceSql("scan_events")}) as has_scanner_event
             from scan_events
            where scan_id = any($1::uuid[])
              and (
                metadata_json ->> 'recoveryMode' = 'completed_scan_backfill'
                or ${retainedScannerExecutionEvidenceSql("scan_events")}
              )
            group by scan_id`,
          [scanIds],
          { readOnly: true }
        )
      : Promise.resolve({ rows: [] as Array<{ scan_id: string; has_recovery: boolean | null; has_scanner_event: boolean | null }> })
  ]);

  // Most published snapshots already retain this count. Read legacy reports
  // only for the displayed snapshots that still need the existing fallback.
  const topFindingCounts = await loadTopFindingCounts(snapshotsResult.rows.flatMap(
    (snapshot) => snapshot.scan_id && snapshot.top_finding_count == null ? [snapshot.scan_id] : []
  ));

  const scannerEvidenceByScanId = new Map(
    scannerEvidenceResult.rows.map((row) => [row.scan_id, row] as const)
  );
  const runtimeArtifacts = runtimeArtifactsResult.rows.map((row) => {
    const evidence = scannerEvidenceByScanId.get(row.scan_id);
    return {
      ...row,
      scanner_evidence_missing: evidence?.has_recovery === true && evidence.has_scanner_event !== true
    };
  });

  return {
    diagnosticEvents: diagnosticEventsResult.rows,
    domains: domainsResult.rows,
    organizations: organizationsResult.rows,
    policyEnrichmentRows: [],
    resolvedSnapshots: snapshotsResult.rows.map((snapshot) => ({
      ...snapshot,
      top_finding_count: snapshot.top_finding_count ?? (snapshot.scan_id ? topFindingCounts.get(snapshot.scan_id) ?? null : null)
    })),
    runtimeArtifacts,
    scanRows,
    validationFindingRows: [],
    validationRuns: [],
    verdictByFindingId: new Map()
  };
}

export async function loadAdminScanCreationAttributions(scanIds: string[]): Promise<Array<ScanCreationAttribution & { scanId: string }>> {
  if (!scanIds.length) return [];
  const result = await query<ScanCreationAttribution & { scanId: string }>(
    `select s.id as "scanId", ${scanCreationSourceSql("coalesce(origin.channel, s.scan_config_json ->> 'source')")} as kind,
      origin.public_id as "requestId", origin.requested_at as "requestedAt",
      coalesce(s.activity_traffic->>'class','unknown') as "trafficClass"
    from public.scans s left join lateral (${scanCreatorSql("s.id")}) origin on true
    where s.id = any($1::uuid[])`, [scanIds], { readOnly: true }
  );
  return result.rows;
}

export async function loadAdminScanRequestRows(
  limit: number,
  requesterEmail: string | null = null,
  selection?: { publicIds?: string[]; scanIds?: string[] }
): Promise<AdminScanRequestRow[]> {
  const result = await query<AdminScanRequestRow>(
    `select sr.public_id,
            sr.request_type,
            sr.request_channel,
            coalesce(app_user.email, auth_user.email) as requester_name,
            coalesce(app_user.email, auth_user.email) as requester_email,
            sr.requested_url,
            sr.normalized_url,
            sr.normalized_domain,
            sr.organization_id,
            org.name as organization_name,
            sr.requested_by,
            sr.request_context,
            pulse_attribution.request_context as pulse_request_context,
            sr.status,
            sr.resolution_mode,
            sr.scan_id,
            sr.fulfilled_by_scan_id,
            sr.reuse_window_hours,
            sr.reused_completed_at,
            sr.error_code,
            sr.error_message,
            sr.requested_at,
            sr.created_at,
            scan.status as scan_status,
            scan.created_at as scan_created_at,
            scan.scan_config_json as scan_config_json,
            scan.organization_id as scan_organization_id,
            domain.hostname as scan_domain_hostname
       from public.scan_requests sr
       left join public.scans scan on scan.id = coalesce(sr.fulfilled_by_scan_id, sr.scan_id)
       left join public.domains domain on domain.id = scan.domain_id
       left join public.organizations org on org.id = sr.organization_id
       left join public.users app_user on app_user.id::text = sr.requested_by ->> 'userId'
       left join public.better_auth_users auth_user on auth_user.id = sr.requested_by ->> 'userId'
       left join lateral (
         select pr.request_context
           from public.pulse_requests pr
          where pr.scan_id = coalesce(sr.fulfilled_by_scan_id, sr.scan_id)
            and pr.normalized_domain = sr.normalized_domain
            and abs(extract(epoch from (pr.requested_at - sr.requested_at))) <= 30
          order by abs(extract(epoch from (pr.requested_at - sr.requested_at))) asc
          limit 1
       ) pulse_attribution on true
      where ($2::text is null or lower(coalesce(app_user.email, auth_user.email, '')) like '%' || lower($2) || '%')
        and (
          ($3::uuid[] is null and $4::text[] is null)
          or coalesce(sr.fulfilled_by_scan_id, sr.scan_id) = any(coalesce($3::uuid[], '{}'::uuid[]))
          or sr.public_id = any(coalesce($4::text[], '{}'::text[]))
        )
      order by sr.requested_at desc
      limit $1`,
    [limit, requesterEmail, selection?.scanIds?.length ? selection.scanIds : null, selection?.publicIds?.length ? selection.publicIds : null],
    { readOnly: true }
  );

  return result.rows;
}

export async function loadAdminPulseScanAttributionRows(scanIds: string[], requesterEmail: string | null = null): Promise<AdminPulseScanAttributionRow[]> {
  if (scanIds.length === 0) {
    return [];
  }

  const result = await query<AdminPulseScanAttributionRow>(
    `select distinct on (pr.scan_id)
            pr.scan_id,
            pr.public_id,
            pr.request_channel,
            pr.request_context,
            pr.requested_at,
            pr.normalized_url,
            pr.resolution_mode,
            coalesce(app_user.email, auth_user.email, api_key.created_by) as requester_name
            ,coalesce(app_user.email, auth_user.email, api_key.created_by) as requester_email
       from public.pulse_requests pr
       left join public.integration_api_keys api_key
         on api_key.public_id = pr.requested_by ->> 'apiKeyId'
       left join public.users app_user
         on app_user.id::text = coalesce(pr.requested_by ->> 'userId', api_key.owner_user_id::text)
       left join public.better_auth_users auth_user
         on auth_user.id = pr.requested_by ->> 'userId'
      where pr.scan_id = any($1::uuid[])
        and ($2::text is null or lower(coalesce(app_user.email, auth_user.email, api_key.created_by, '')) like '%' || lower($2) || '%')
      order by pr.scan_id,
               case when pr.resolution_mode in ('created_new_scan', 'queued_new_scan') then 0 else 1 end,
               pr.requested_at asc`,
    [scanIds, requesterEmail],
    { readOnly: true }
  );

  return result.rows;
}

export async function persistAdminScanSummary(input: {
  adminEvidenceMatrix: unknown;
  cmpVendorName: string | null;
  industry: string | null;
  primaryLanguage: string | null;
  privacyPolicyPresent: boolean | null;
  scanOutcome?: string | null;
  scanId: string;
  topFindingCount: number;
  trancoRank?: number | null;
  scanNoGoAssessment?: Record<string, unknown> | null;
  visualAccessReview?: Record<string, unknown> | null;
  visualEvidenceArtifacts?: unknown[] | null;
}) {
  await query(
    `insert into scan_snapshots (
       scan_id, organization_id, domain_id, pages_requested, pages_scanned,
       admin_summary_generated_at, admin_industry_label, top_finding_count,
       site_language_primary, scan_outcome,
       privacy_policy_present, cmp_vendor_name, tranco_rank,
       scan_no_go_assessment, visual_access_review, visual_evidence_artifacts,
       admin_evidence_matrix
     )
     select scans.id,
            scans.organization_id,
            scans.domain_id,
            greatest(coalesce(scans.pages_requested, scans.pages_scanned, 1), 1),
            coalesce(scans.pages_scanned, 0),
            timezone('utc', now()),
            $5,
            $2,
            $6, $7,
            coalesce($3, false),
            $4,
            $8,
            $9::jsonb,
            $10::jsonb,
            $11::jsonb,
            $12::jsonb
      from scans
      where scans.id = $1
        and scans.domain_id is not null
     on conflict (scan_id) do update
       set admin_summary_generated_at = excluded.admin_summary_generated_at,
           admin_industry_label = excluded.admin_industry_label,
           top_finding_count = excluded.top_finding_count,
           site_language_primary = excluded.site_language_primary,
           scan_outcome = coalesce(excluded.scan_outcome, scan_snapshots.scan_outcome),
           privacy_policy_present = excluded.privacy_policy_present,
           cmp_vendor_name = excluded.cmp_vendor_name,
           tranco_rank = coalesce(excluded.tranco_rank, scan_snapshots.tranco_rank),
           scan_no_go_assessment = coalesce(excluded.scan_no_go_assessment, scan_snapshots.scan_no_go_assessment),
           visual_access_review = coalesce(excluded.visual_access_review, scan_snapshots.visual_access_review),
           visual_evidence_artifacts = coalesce(excluded.visual_evidence_artifacts, scan_snapshots.visual_evidence_artifacts),
           admin_evidence_matrix = excluded.admin_evidence_matrix`,
    [
      input.scanId,
      input.topFindingCount,
      input.privacyPolicyPresent,
      input.cmpVendorName,
      input.industry,
      input.primaryLanguage,
      input.scanOutcome ?? null,
      input.trancoRank ?? null,
      input.scanNoGoAssessment ? JSON.stringify(input.scanNoGoAssessment) : null,
      input.visualAccessReview ? JSON.stringify(input.visualAccessReview) : null,
      input.visualEvidenceArtifacts ? JSON.stringify(input.visualEvidenceArtifacts) : null,
      JSON.stringify(input.adminEvidenceMatrix)
    ]
  );

  if (input.scanNoGoAssessment || input.visualAccessReview || input.visualEvidenceArtifacts) {
    await query(
      `update public.scan_runtime_artifacts
          set scan_no_go_assessment = coalesce($2::jsonb, scan_no_go_assessment),
              visual_access_review = coalesce($3::jsonb, visual_access_review),
              visual_evidence_artifacts = coalesce($4::jsonb, visual_evidence_artifacts),
              updated_at = timezone('utc', now())
        where scan_id = $1`,
      [
        input.scanId,
        input.scanNoGoAssessment ? JSON.stringify(input.scanNoGoAssessment) : null,
        input.visualAccessReview ? JSON.stringify(input.visualAccessReview) : null,
        input.visualEvidenceArtifacts ? JSON.stringify(input.visualEvidenceArtifacts) : null
      ]
    );
  }
}

export async function loadAdminScanDetailSummaryData(scanId: string): Promise<AdminScanDetailSummaryRow | null> {
  return queryOne<AdminScanDetailSummaryRow>(
    `select s.id,
            s.organization_id,
            s.domain_id,
            s.scan_type,
            s.status,
            s.created_at,
            s.started_at,
            s.completed_at,
            s.pages_requested,
            s.pages_scanned,
            s.scan_config_json,
            d.hostname as domain_hostname,
            o.name as organization_name,
            to_jsonb(ss) as snapshot,
            (select count(*)::int from scan_tracker_vendors stv where stv.scan_id = s.id) as tracker_vendor_count,
            (select count(*)::int from scan_accessibility_rule_counts sarc where sarc.scan_id = s.id) as accessibility_rule_count,
            (select count(*)::int from scan_pages sp where sp.scan_id = s.id) as page_count,
            (select count(*)::int from compliance_change_events cce where cce.scan_id_current = s.id) as change_count
       from scans s
       left join domains d on d.id = s.domain_id
       left join organizations o on o.id = s.organization_id
       left join scan_snapshots ss on ss.scan_id = s.id
      where s.id = $1`,
    [scanId],
    { readOnly: true }
  );
}

export async function loadAdminScanRuntimeDiagnosticsData(scanId: string): Promise<{
  localV2DagLambdaEvents: Array<Record<string, unknown>>;
  runtimeArtifacts: Record<string, unknown> | null;
  runtimeContextEvents: Array<Record<string, unknown>>;
}> {
  const [runtimeArtifacts, runtimeContextEvents, localV2DagLambdaEvents] = await Promise.all([
    queryOne<Record<string, unknown>>(
      `select sra.*,
              coalesce(sra.scan_no_go_assessment, ss.scan_no_go_assessment) as scan_no_go_assessment,
              coalesce(sra.visual_access_review, ss.visual_access_review) as visual_access_review,
              coalesce(sra.visual_evidence_artifacts, ss.visual_evidence_artifacts) as visual_evidence_artifacts
         from scan_snapshots ss
         left join scan_runtime_artifacts sra on sra.scan_id = ss.scan_id
        where ss.scan_id = $1`,
      [scanId],
      { readOnly: true }
    ),
    query<Record<string, unknown>>(
      `select event_type, message, metadata_json, created_at
         from scan_events
        where scan_id = $1
          and event_type = 'scanner.runtime_context'
        order by created_at desc
        limit 1`,
      [scanId],
      { readOnly: true }
    ).then((result) => result.rows),
    query<Record<string, unknown>>(
      `select event_type, message, metadata_json, created_at
         from scan_events
        where scan_id = $1
          and event_type in (
            'v2_lambda_dispatch.requested',
            'v2_lambda_dispatch.started',
            'v2_lambda_dispatch.accepted',
            'v2_lambda_dispatch.failed',
            'v2_lambda_result.received',
            'v2_lambda_result.failed'
          )
        order by created_at asc
        limit 25`,
      [scanId],
      { readOnly: true }
    ).then((result) => result.rows)
  ]);

  return {
    localV2DagLambdaEvents,
    runtimeArtifacts,
    runtimeContextEvents
  };
}

export async function loadAdminScanReviewDiagnosticsData(scanId: string): Promise<{
  policyReviewQueue: Array<Record<string, unknown>>;
}> {
  const policyReviewQueue = await query<Record<string, unknown>>(
    `select *
       from policy_review_queue
      where scan_id = $1
      order by created_at asc
      limit 100`,
    [scanId],
    { readOnly: true }
  ).then((result) => result.rows);

  return { policyReviewQueue };
}

export async function loadAdminScanInventoryDiagnosticsData(scanId: string): Promise<{
  accessibilityRuleCounts: Array<Record<string, unknown>>;
  changes: Array<Record<string, unknown>>;
  pages: Array<Record<string, unknown>>;
  trackerVendors: Array<Record<string, unknown>>;
}> {
  const [trackerVendors, accessibilityRuleCounts, pages, changes] = await Promise.all([
    query<Record<string, unknown>>(
      `select vendor_name, vendor_category, detection_source, confidence, first_party_or_third_party, before_consent, script_host, matched_signature_id
         from scan_tracker_vendors
        where scan_id = $1
        order by vendor_name asc
        limit 250`,
      [scanId],
      { readOnly: true }
    ).then((result) => result.rows),
    query<Record<string, unknown>>(
      `select rule_code, rule_group, severity, instance_count
         from scan_accessibility_rule_counts
        where scan_id = $1
        order by instance_count desc
        limit 250`,
      [scanId],
      { readOnly: true }
    ).then((result) => result.rows),
    query<Record<string, unknown>>(
      `select page_type, page_url, fetch_status, fetched_via, normalized_content_hash, title_hash, page_language
         from scan_pages
        where scan_id = $1
        order by page_type asc
        limit 100`,
      [scanId],
      { readOnly: true }
    ).then((result) => result.rows),
    query<Record<string, unknown>>(
      `select event_type, field_name, old_value_text, new_value_text, severity, event_group, event_timestamp
         from compliance_change_events
        where scan_id_current = $1
        order by event_timestamp desc
        limit 100`,
      [scanId],
      { readOnly: true }
    ).then((result) => result.rows)
  ]);

  return {
    accessibilityRuleCounts,
    changes,
    pages,
    trackerVendors
  };
}

export async function loadAdminUsersData(): Promise<{
  domains: AdminDomainSummaryRow[];
  memberships: AdminMembershipRow[];
  organizations: AdminOrganizationSummaryRow[];
  scans: AdminOrganizationScanSummaryRow[];
  users: AdminUserRow[];
}> {
  const [users, memberships, organizations, domains, scans] = await Promise.all([
    query<AdminUserRow>(
      `select users.id,
              users.email,
              users.full_name,
              users.auth_provider,
              users.created_at,
              users.updated_at,
              login_activity.last_login_at
         from users
         left join lateral (
           select max(better_auth_sessions.created_at) as last_login_at
             from better_auth_users
             left join better_auth_sessions on better_auth_sessions.user_id = better_auth_users.id
            where better_auth_users.email = users.email
         ) login_activity on true
        order by users.created_at desc`,
      [],
      { readOnly: true }
    ).then((result) => result.rows),
    query<AdminMembershipRow>(`select user_id, organization_id, role, created_at from organization_members`, [], { readOnly: true }).then(
      (result) => result.rows
    ),
    query<AdminOrganizationSummaryRow>(`select id, name, slug, plan, plan_status from organizations`, [], { readOnly: true }).then(
      (result) => result.rows
    ),
    query<AdminDomainSummaryRow>(`select id, organization_id from domains`, [], { readOnly: true }).then((result) => result.rows),
    query<AdminOrganizationScanSummaryRow>(`select id, organization_id, created_at, completed_at from scans`, [], { readOnly: true }).then(
      (result) => result.rows
    )
  ]);

  return {
    domains,
    memberships,
    organizations,
    scans,
    users
  };
}

const ADMIN_WORKSPACE_PROMOTION_JOIN_SQL = `left join promotion_applications promotion
  on promotion.organization_id = organizations.id and organizations.plan = 'free'`;

function adminWorkspaceScheduleColumnsSql(nowParameter: "$1" | "$3") {
  return `organizations.scan_usage_reset_anchor::text as scan_usage_reset_anchor,
          organizations.scan_usage_transition_start::text as scan_usage_transition_start,
          promotion.activated_at as promotion_activated_at,
          promotion.id as promotion_application_id,
          promotion.entitlement_end as promotion_entitlement_end,
          case
            when organizations.marketplace_browser then 'marketplace'
            when promotion.activated_at is null then 'plan'
            when promotion_active(organizations.id, ${nowParameter}::timestamptz) then 'promotion'
            else 'promotion_expired'
          end as allowance_source`;
}

async function loadAdminWorkspaceRankingPeriods(now: Date) {
  const { rows } = await query<AdminWorkspaceUsageSchedule & { organization_id: string }>(
    `select organizations.id as organization_id, ${adminWorkspaceScheduleColumnsSql("$1")}
       from organizations ${ADMIN_WORKSPACE_PROMOTION_JOIN_SQL}
      where exists (select 1 from organization_members where organization_id = organizations.id)`,
    [now], { readOnly: true }
  );
  return rows.flatMap((row) => {
    const window = getAdminWorkspaceUsageWindow(row, now);
    return window ? [{ organizationId: row.organization_id, ...adminWorkspaceUsageBounds(window) }] : [];
  });
}

function adminUserPageCountsSql(selectionSql: string) {
  return `with captured_pages as materialized (
     select selected.user_id,
            scans.organization_id = selected.organization_id
              and scans.created_at >= selected.period_start
              and scans.created_at < selected.period_end as in_current_period,
            coalesce(${ADMIN_FULL_SITE_PAGES_SCANNED_SQL}, scans.pages_scanned, 0) as pages
       from (${selectionSql}) selected
       join scans on scans.submitted_by_user_id = selected.user_id
   )
   select user_id, sum(pages) as all_time,
          coalesce(sum(pages) filter (where in_current_period), 0) as since_reset
     from captured_pages group by user_id`;
}

export async function loadAdminUsersPageData(
  limit: number,
  offset = 0,
  sortKey: AdminUsersSortKey = "user",
  direction: AdminUsersSortDirection = "desc",
  now = new Date()
): Promise<{
  totalCount: number;
  users: AdminUsersPageRow[];
}> {
  const normalizedLimit = Math.min(Math.max(limit, 1), 100);
  const normalizedOffset = Math.max(offset, 0);
  // Count across all users only when those counts are needed to rank the SQL page.
  const rankByPages = isAdminUserPageCountSort(sortKey);
  const rankingPeriods = rankByPages ? await loadAdminWorkspaceRankingPeriods(now) : [];
  const rankingCtes = rankByPages ? `,
    workspace_periods as (
      select * from unnest($4::uuid[], $5::timestamptz[], $6::timestamptz[]) as period(organization_id, period_start, period_end)
    ), ranked_user_pages as (
      ${adminUserPageCountsSql(`select selected_users.id as user_id, selected_memberships.organization_id,
             workspace_periods.period_start, workspace_periods.period_end
        from selected_users
        left join selected_memberships on selected_memberships.user_id = selected_users.id
        left join workspace_periods on workspace_periods.organization_id = selected_memberships.organization_id`)}
    )` : "";
  const rankingColumns = rankByPages ? `,
    coalesce(ranked_user_pages.all_time, 0) as user_pages_all_time,
    case when workspace_periods.organization_id is not null then coalesce(ranked_user_pages.since_reset, 0) end as user_pages_since_reset` : "";
  const rankingJoins = rankByPages ? `
    left join workspace_periods on workspace_periods.organization_id = selected_memberships.organization_id
    left join ranked_user_pages on ranked_user_pages.user_id = selected_users.id` : "";
  const params = [normalizedLimit, normalizedOffset, now];
  const [totalCountRow, users] = await Promise.all([
    queryOne<{ total_count: number }>(
      `select count(*)::int as total_count
         from users`,
      [],
      { readOnly: true }
    ),
    query<AdminUsersPageRow>(
      `with selected_users as (
       select id, email, full_name, auth_provider, created_at, updated_at
           from users
       ),
       selected_memberships as (
         select distinct on (organization_members.user_id)
                organization_members.user_id,
                organization_members.organization_id,
                organization_members.role
           from organization_members
           join selected_users on selected_users.id = organization_members.user_id
          order by organization_members.user_id, organization_members.created_at desc
       ),
       login_activity as (
         select better_auth_users.email,
                max(better_auth_sessions.created_at) as last_login_at
           from better_auth_users
           left join better_auth_sessions on better_auth_sessions.user_id = better_auth_users.id
           join selected_users on selected_users.email = better_auth_users.email
          group by better_auth_users.email
       ),
       connector_activity as (
         select tokens.owner_user_id,
                array_agg(distinct clients.client_name order by clients.client_name) as connector_names,
                count(distinct tokens.client_id) filter (
                  where tokens.revoked_at is null
                    and tokens.expires_at > timezone('utc', now())
                )::int as active_connector_count,
                max(greatest(
                  tokens.created_at,
                  coalesce(tokens.last_used_at, tokens.created_at),
                  coalesce(tokens.revoked_at, tokens.created_at)
                )) as last_connector_at
           from mcp_oauth_refresh_tokens tokens
           join mcp_oauth_clients clients on clients.client_id = tokens.client_id
           join selected_users on selected_users.id::text = tokens.owner_user_id
          group by tokens.owner_user_id
       ), user_activity as (
         select submitted_by_user_id as user_id, count(distinct domain_id)::int as domain_count,
           count(*)::int as total_scans, count(*) filter(where completed_at is not null)::int as completed_scans,
           max(created_at) as last_scan_at, max(completed_at) as last_completed_scan_at
         from scans where submitted_by_user_id is not null group by submitted_by_user_id
       ), associated_activity as (
         select user_id, count(*)::int as total_scans, max(created_at) as last_scan_at
         from (
           select submitted_by_user_id as user_id, created_at from scans where submitted_by_user_id is not null
           union all
           select claimed_by_user_id, created_at from scans where claimed_by_user_id is not null
             and claimed_by_user_id is distinct from submitted_by_user_id
         ) associations group by user_id
       ), request_activity as (
         select user_id, max(requested_at) as last_scan_requested_at, count(*)::int as scan_request_count
         from (
           select requested_by ->> 'userId' as user_id, requested_at from scan_requests
           union all
           select requested_by ->> 'userId', requested_at from pulse_requests
         ) requests where user_id is not null group by user_id
       ), latest_product_activity as (
         select distinct on (events.user_id)
                events.user_id,
                events.occurred_at,
                events.event_name,
                events.feature,
                events.outcome
           from product_analytics_events events
           join selected_users on selected_users.id = events.user_id
          where events.occurred_at >= timezone('utc', now()) - interval '90 days'
          order by events.user_id, events.occurred_at desc, events.event_id desc
       )${rankingCtes}
       select selected_users.id,
              selected_users.email,
              selected_users.full_name,
              selected_users.auth_provider,
              selected_users.created_at,
              selected_users.updated_at,
              login_activity.last_login_at,
              coalesce(connector_activity.connector_names, array[]::text[]) as mcp_connector_names,
              coalesce(connector_activity.active_connector_count, 0)::int as active_mcp_connector_count,
              connector_activity.last_connector_at as last_mcp_connector_at,
              latest_product_activity.occurred_at as last_product_event_at,
              latest_product_activity.event_name as last_product_event_name,
              latest_product_activity.feature as last_product_event_feature,
              latest_product_activity.outcome as last_product_event_outcome,
              selected_memberships.organization_id,
              selected_memberships.role as membership_role,
              organizations.name as organization_name,
              organizations.slug as organization_slug,
              organizations.plan,
              organizations.plan_status,
              organizations.manual_rescan_limit_override,
              ${adminWorkspaceScheduleColumnsSql("$3")},
              coalesce(user_activity.domain_count, 0)::int as domain_count,
              coalesce(user_activity.total_scans, 0)::int as total_scans,
              coalesce(user_activity.completed_scans, 0)::int as completed_scans,
              user_activity.last_scan_at,
              user_activity.last_completed_scan_at,
              coalesce(associated_activity.total_scans, 0)::int as associated_scan_count,
              associated_activity.last_scan_at as last_associated_scan_at,
              request_activity.last_scan_requested_at,
              coalesce(request_activity.scan_request_count, 0)::int as scan_request_count${rankingColumns}
         from selected_users
         left join login_activity on login_activity.email = selected_users.email
         left join connector_activity on connector_activity.owner_user_id = selected_users.id::text
         left join selected_memberships on selected_memberships.user_id = selected_users.id
         left join organizations on organizations.id = selected_memberships.organization_id
         ${ADMIN_WORKSPACE_PROMOTION_JOIN_SQL}
         left join user_activity on user_activity.user_id = selected_users.id
         left join associated_activity on associated_activity.user_id = selected_users.id
         left join request_activity on request_activity.user_id = selected_users.id::text
         left join latest_product_activity on latest_product_activity.user_id = selected_users.id${rankingJoins}
        order by ${getAdminUsersOrderBy(sortKey, direction)}
        limit $1 offset $2`,
      rankByPages ? [...params, rankingPeriods.map((period) => period.organizationId),
        rankingPeriods.map((period) => period.periodStart), rankingPeriods.map((period) => period.periodEnd)] : params,
      { readOnly: true }
    ).then((result) => result.rows)
  ]);

  return {
    totalCount: totalCountRow?.total_count ?? 0,
    users
  };
}

export async function loadAdminEntitlementPageUsage(
  marketplaceIds: readonly string[],
  marketplacePeriodStart: string,
  promotions: readonly { organizationId: string; applicationId: string; periodIndex: number }[]
) {
  if (marketplaceIds.length === 0 && promotions.length === 0) return new Map<string, number>();
  const { rows } = await query<{ organization_id: string; used: number }>(
    `select organization_id, used from marketplace_browser_usage where organization_id = any($1::uuid[]) and month = $2::date
     union all
     select selected.organization_id, usage.pages as used
       from unnest($3::uuid[], $4::uuid[], $5::int[]) as selected(organization_id, application_id, period_index)
       join promotion_usage usage using (application_id, period_index)`,
    [marketplaceIds, marketplacePeriodStart, promotions.map((period) => period.organizationId),
      promotions.map((period) => period.applicationId), promotions.map((period) => period.periodIndex)],
    { readOnly: true }
  );
  return new Map(rows.map((row) => [row.organization_id, row.used]));
}

export async function loadAdminUserPageCounts(
  users: readonly { userId: string; organizationId: string | null; periodStart: string | null; periodEnd: string | null }[]
) {
  if (users.length === 0) return new Map<string, { allTime: number; sinceReset: number }>();
  const { rows } = await query<{ user_id: string; all_time: string; since_reset: string }>(
    adminUserPageCountsSql(`select *
         from unnest($1::uuid[], $2::uuid[], $3::timestamptz[], $4::timestamptz[])
           as periods(user_id, organization_id, period_start, period_end)`),
    [users.map((user) => user.userId), users.map((user) => user.organizationId),
      users.map((user) => user.periodStart), users.map((user) => user.periodEnd)],
    { readOnly: true }
  );
  return new Map(rows.map((row) => [row.user_id, { allTime: Number(row.all_time), sinceReset: Number(row.since_reset) }]));
}

export async function loadAdminMcpToolUsageByActorIds(actorIds: readonly string[]): Promise<AdminMcpToolUsageRow[]> {
  const normalizedActorIds = Array.from(new Set(actorIds))
    .filter((actorId) => /^[a-f0-9]{24}$/.test(actorId))
    .slice(0, 100);
  if (normalizedActorIds.length === 0) {
    return [];
  }
  const result = await query<AdminMcpToolUsageRow>(
    `select actor_id,
            count(*)::int as tool_invocation_count,
            max(occurred_at) as last_tool_invocation_at
       from public.mcp_tool_invocation_events
      where actor_id = any($1::text[])
        and auth_class = 'authenticated'
        and occurred_at >= timezone('utc', now()) - interval '90 days'
      group by actor_id`,
    [normalizedActorIds],
    { readOnly: true }
  );
  return result.rows;
}

export async function loadAdminMcpActivationByUserIds(userIds: readonly string[]): Promise<AdminMcpActivationRow[]> {
  const normalizedUserIds = Array.from(new Set(userIds))
    .filter((userId) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId))
    .slice(0, 100);
  if (normalizedUserIds.length === 0) {
    return [];
  }
  const result = await query<AdminMcpActivationRow>(
    `select user_id::text as user_id,
            max(occurred_at) filter (where event_name = 'oauth_authorized') as last_oauth_authorized_at,
            max(occurred_at) filter (where event_name = 'mcp_initialized') as last_mcp_initialized_at,
            max(occurred_at) filter (where event_name = 'mcp_tools_listed') as last_mcp_tools_listed_at
       from public.product_analytics_events
      where user_id = any($1::uuid[])
        and feature = 'mcp:claude'
        and event_name in ('oauth_authorized', 'mcp_initialized', 'mcp_tools_listed')
        and occurred_at >= timezone('utc', now()) - interval '90 days'
      group by user_id`,
    [normalizedUserIds],
    { readOnly: true }
  );
  return result.rows;
}

export async function loadAdminMcpActivationFunnel(): Promise<AdminMcpActivationFunnelRow> {
  const row = await queryOne<AdminMcpActivationFunnelRow>(
    `with authorized_users as (
       select user_id, min(occurred_at) as authorized_at
        from public.product_analytics_events
        where event_name = 'oauth_authorized'
          and feature = 'mcp:claude'
          and user_id is not null
          and is_staff = false
          and occurred_at >= timezone('utc', now()) - interval '90 days'
        group by user_id
     )
     select count(*)::int as authorized_users,
            count(*) filter (where exists (
              select 1 from public.product_analytics_events stage
               where stage.user_id = authorized_users.user_id and stage.event_name = 'mcp_initialized'
                 and stage.feature = 'mcp:claude'
                 and stage.occurred_at between authorized_users.authorized_at and authorized_users.authorized_at + interval '1 hour'
            ))::int as initialized_1h,
            count(*) filter (where exists (
              select 1 from public.product_analytics_events stage
               where stage.user_id = authorized_users.user_id and stage.event_name = 'mcp_initialized'
                 and stage.feature = 'mcp:claude'
                 and stage.occurred_at between authorized_users.authorized_at and authorized_users.authorized_at + interval '24 hours'
            ))::int as initialized_24h,
            count(*) filter (where exists (
              select 1 from public.product_analytics_events stage
               where stage.user_id = authorized_users.user_id and stage.event_name = 'mcp_tools_listed'
                 and stage.feature = 'mcp:claude'
                 and stage.occurred_at between authorized_users.authorized_at and authorized_users.authorized_at + interval '1 hour'
            ))::int as tools_listed_1h,
            count(*) filter (where exists (
              select 1 from public.product_analytics_events stage
               where stage.user_id = authorized_users.user_id and stage.event_name = 'mcp_tools_listed'
                 and stage.feature = 'mcp:claude'
                 and stage.occurred_at between authorized_users.authorized_at and authorized_users.authorized_at + interval '24 hours'
            ))::int as tools_listed_24h,
            count(*) filter (where exists (
              select 1 from public.product_analytics_events stage
               where stage.user_id = authorized_users.user_id and stage.event_name = 'mcp_first_tool_invoked'
                 and stage.feature = 'mcp:claude'
                 and stage.occurred_at between authorized_users.authorized_at and authorized_users.authorized_at + interval '1 hour'
            ))::int as first_tool_1h,
            count(*) filter (where exists (
              select 1 from public.product_analytics_events stage
               where stage.user_id = authorized_users.user_id and stage.event_name = 'mcp_first_tool_invoked'
                 and stage.feature = 'mcp:claude'
                 and stage.occurred_at between authorized_users.authorized_at and authorized_users.authorized_at + interval '24 hours'
            ))::int as first_tool_24h,
            count(*) filter (where exists (
              select 1 from public.product_analytics_events stage
               where stage.user_id = authorized_users.user_id and stage.event_name = 'mcp_scan_requested'
                 and stage.feature = 'mcp:claude'
                 and stage.occurred_at between authorized_users.authorized_at and authorized_users.authorized_at + interval '1 hour'
            ))::int as scan_requested_1h,
            count(*) filter (where exists (
              select 1 from public.product_analytics_events stage
               where stage.user_id = authorized_users.user_id and stage.event_name = 'mcp_scan_requested'
                 and stage.feature = 'mcp:claude'
                 and stage.occurred_at between authorized_users.authorized_at and authorized_users.authorized_at + interval '24 hours'
            ))::int as scan_requested_24h
       from authorized_users`,
    [],
    { readOnly: true }
  );
  return row ?? {
    authorized_users: 0,
    first_tool_1h: 0,
    first_tool_24h: 0,
    initialized_1h: 0,
    initialized_24h: 0,
    scan_requested_1h: 0,
    scan_requested_24h: 0,
    tools_listed_1h: 0,
    tools_listed_24h: 0
  };
}

export async function loadAdminUserOverviewData(limit = 8): Promise<{
  metrics: AdminUserOverviewMetricsRow | null;
  users: AdminUserOverviewRow[];
}> {
  const normalizedLimit = Math.min(Math.max(limit, 1), 25);
  const [metrics, users] = await Promise.all([
    queryOne<AdminUserOverviewMetricsRow>(
      `with selected_memberships as (
         select distinct on (user_id) user_id, organization_id
           from organization_members
          order by user_id, created_at desc
       )
       select
         (select count(*)::int from users) as total_users,
         (select count(distinct organization_id)::int from organization_members) as total_workspaces,
         count(*) filter (where organizations.plan = 'free')::int as free_plan_users,
         count(*) filter (where organizations.plan = 'individual')::int as individual_plan_users,
         count(*) filter (where organizations.plan = 'pro')::int as pro_plan_users,
         count(*) filter (where organizations.plan = 'team')::int as team_plan_users
        from users
        left join selected_memberships on selected_memberships.user_id = users.id
        left join organizations on organizations.id = selected_memberships.organization_id`,
      [],
      { readOnly: true }
    ),
    query<AdminUserOverviewRow>(
      `with recent_users as materialized (
         select * from users order by created_at desc, id desc limit $1
       ) select users.id,
              users.email,
              users.full_name,
              users.auth_provider,
              users.created_at,
              users.updated_at,
              login_activity.last_login_at,
              membership.organization_id,
              membership.role as membership_role,
              organizations.name as organization_name,
              organizations.slug as organization_slug,
              organizations.plan,
              organizations.plan_status,
              coalesce(user_activity.domain_count, 0)::int as domain_count,
              coalesce(user_activity.total_scans, 0)::int as total_scans,
              coalesce(user_activity.completed_scans, 0)::int as completed_scans,
              user_activity.last_scan_at,
              user_activity.last_completed_scan_at,
              coalesce(associated_activity.total_scans, 0)::int as associated_scan_count,
              associated_activity.last_scan_at as last_associated_scan_at,
              request_activity.last_scan_requested_at,
              coalesce(request_activity.scan_request_count, 0)::int as scan_request_count
         from recent_users users
         left join lateral (
           select max(better_auth_sessions.created_at) as last_login_at
             from better_auth_users
             left join better_auth_sessions on better_auth_sessions.user_id = better_auth_users.id
            where better_auth_users.email = users.email
         ) login_activity on true
         left join lateral (
           select organization_id, role
             from organization_members
            where organization_members.user_id = users.id
            order by created_at desc
            limit 1
         ) membership on true
         left join organizations on organizations.id = membership.organization_id
         left join lateral (
           select count(distinct scans.domain_id)::int as domain_count,
                  count(*)::int as total_scans,
                  count(*) filter (where scans.completed_at is not null)::int as completed_scans,
                  max(scans.created_at) as last_scan_at,
                  max(scans.completed_at) as last_completed_scan_at
             from scans
            where scans.submitted_by_user_id = users.id
         ) user_activity on true
         left join lateral (
           select count(*)::int as total_scans,
                  max(scans.created_at) as last_scan_at
             from scans
            where scans.submitted_by_user_id = users.id
               or scans.claimed_by_user_id = users.id
         ) associated_activity on true
         left join lateral (
           select max(activity.requested_at) as last_scan_requested_at,
                  count(*)::int as scan_request_count
             from (
               select scan_requests.requested_at
                 from scan_requests
                where scan_requests.requested_by ->> 'userId' = users.id::text
               union all
               select pulse_requests.requested_at
                 from pulse_requests
                where pulse_requests.requested_by ->> 'userId' = users.id::text
             ) activity
         ) request_activity on true
        order by users.created_at desc, users.id desc`,
      [normalizedLimit],
      { readOnly: true }
    ).then((result) => result.rows)
  ]);

  return {
    metrics,
    users
  };
}

export async function loadPolicyReviewQueueRows(reviewStatus?: string | null): Promise<AdminPolicyReviewQueueRow[]> {
  const result = reviewStatus
    ? await query<AdminPolicyReviewQueueRow>(
        `select *
           from policy_review_queue
          where review_status = $1
          order by created_at desc`,
        [reviewStatus],
        { readOnly: true }
      )
    : await query<AdminPolicyReviewQueueRow>(
        `select *
           from policy_review_queue
          order by created_at desc`,
        [],
        { readOnly: true }
      );

  return result.rows;
}

export async function loadAdminMonitorSiteRequestRows(
  filters: AdminMonitorSiteRequestListFilters = {},
  limit = 100
): Promise<AdminMonitorSiteRequestRow[]> {
  await ensureMonitorSiteRequestsTable();

  const normalizedLimit = Math.min(Math.max(limit, 1), 250);
  const clauses: string[] = [];
  const values: unknown[] = [];

  if (filters.status) {
    values.push(filters.status);
    clauses.push(`status = $${values.length}`);
  }

  if (filters.setup === "unprepared") {
    clauses.push(`metadata_json->'monitorSetup' is null`);
  } else if (filters.setup) {
    values.push(filters.setup);
    clauses.push(`metadata_json->'monitorSetup'->>'setupStatus' = $${values.length}`);
  }

  if (filters.stage === "linked_not_confirmed") {
    clauses.push(`metadata_json->'monitorSetup' is not null`);
    clauses.push(`metadata_json->'monitorSetup'->>'setupStatus' = 'pending_setup'`);
  } else if (filters.stage === "confirmed_not_notified") {
    clauses.push(`metadata_json->'monitorSetup'->>'setupStatus' = 'activated'`);
    clauses.push(`metadata_json->'monitorSetup'->>'confirmationEmailSentAt' is null`);
  } else if (filters.stage === "complete") {
    clauses.push(`metadata_json->'monitorSetup'->>'setupStatus' = 'activated'`);
    clauses.push(`metadata_json->'monitorSetup'->>'confirmationEmailSentAt' is not null`);
  }

  if (filters.plan) {
    values.push(filters.plan);
    clauses.push(`metadata_json->>'sourcePlan' = $${values.length}`);
  }

  const normalizedQuery = filters.query?.trim();
  if (normalizedQuery) {
    values.push(`%${normalizedQuery.toLowerCase()}%`);
    clauses.push(`(
      lower(website) like $${values.length}
      or lower(normalized_hostname) like $${values.length}
      or lower(work_email) like $${values.length}
      or lower(coalesce(full_name, '')) like $${values.length}
      or lower(coalesce(company, '')) like $${values.length}
    )`);
  }

  values.push(normalizedLimit);
  const whereClause = clauses.length ? `where ${clauses.join(" and ")}` : "";
  const result = await query<AdminMonitorSiteRequestRow>(
    `select id,
            website,
            normalized_hostname,
            work_email,
            full_name,
            company,
            monitoring_goal,
            notes,
            source_page_url,
            source_report_url,
            metadata_json,
            status,
            created_at,
            updated_at
       from monitor_site_requests
      ${whereClause}
      order by created_at desc
      limit $${values.length}`,
    values,
    { readOnly: true }
  );

  return result.rows;
}

export async function loadAdminMonitorSiteRequestById(id: string): Promise<AdminMonitorSiteRequestRow | null> {
  await ensureMonitorSiteRequestsTable();

  return await queryOne<AdminMonitorSiteRequestRow>(
    `select id,
            website,
            normalized_hostname,
            work_email,
            full_name,
            company,
            monitoring_goal,
            notes,
            source_page_url,
            source_report_url,
            metadata_json,
            status,
            created_at,
            updated_at
       from monitor_site_requests
      where id = $1`,
    [id],
    { readOnly: true }
  );
}

export async function loadAdminMonitorSiteRequestCounts(): Promise<AdminMonitorSiteRequestCounts> {
  await ensureMonitorSiteRequestsTable();

  const result = await query<{ count: string; status: AdminMonitorSiteRequestStatus }>(
    `select status, count(*)::text as count
       from monitor_site_requests
      group by status`,
    [],
    { readOnly: true }
  );

  const counts: AdminMonitorSiteRequestCounts = {
    closed: 0,
    contacted: 0,
    converted: 0,
    pending: 0,
    total: 0
  };

  for (const row of result.rows) {
    const count = Number(row.count);
    counts[row.status] = count;
    counts.total += count;
  }

  return counts;
}

export async function loadAdminMonitorSiteRequestStageCounts(): Promise<AdminMonitorSiteRequestStageCounts> {
  await ensureMonitorSiteRequestsTable();

  const result = await query<{
    complete: string;
    confirmed_not_notified: string;
    linked_not_confirmed: string;
  }>(
    `select
       count(*) filter (
         where metadata_json->'monitorSetup' is not null
           and metadata_json->'monitorSetup'->>'setupStatus' = 'pending_setup'
       )::text as linked_not_confirmed,
       count(*) filter (
         where metadata_json->'monitorSetup'->>'setupStatus' = 'activated'
           and metadata_json->'monitorSetup'->>'confirmationEmailSentAt' is null
       )::text as confirmed_not_notified,
       count(*) filter (
         where metadata_json->'monitorSetup'->>'setupStatus' = 'activated'
           and metadata_json->'monitorSetup'->>'confirmationEmailSentAt' is not null
       )::text as complete
       from monitor_site_requests`,
    [],
    { readOnly: true }
  );

  const row = result.rows[0];

  return {
    complete: Number(row?.complete ?? 0),
    confirmed_not_notified: Number(row?.confirmed_not_notified ?? 0),
    linked_not_confirmed: Number(row?.linked_not_confirmed ?? 0)
  };
}

export async function loadAdminOrganizationOptions(): Promise<AdminOrganizationOptionRow[]> {
  const result = await query<AdminOrganizationOptionRow>(
    `select id, name, slug, plan
       from organizations
      order by name asc, created_at desc`,
    [],
    { readOnly: true }
  );

  return result.rows;
}

export async function updateAdminMonitorSiteRequestStatus(input: {
  id: string;
  status: AdminMonitorSiteRequestStatus;
}): Promise<AdminMonitorSiteRequestRow | null> {
  await ensureMonitorSiteRequestsTable();

  return await queryOne<AdminMonitorSiteRequestRow>(
    `update monitor_site_requests
        set status = $2
      where id = $1
      returning id,
                website,
                normalized_hostname,
                work_email,
                full_name,
                company,
                monitoring_goal,
                notes,
                source_page_url,
                source_report_url,
                metadata_json,
                status,
                created_at,
                updated_at`,
    [input.id, input.status]
  );
}

export async function updateAdminMonitorSiteRequestSetup(input: {
  id: string;
  metadata: Record<string, unknown>;
  status: AdminMonitorSiteRequestStatus;
}): Promise<AdminMonitorSiteRequestRow | null> {
  await ensureMonitorSiteRequestsTable();

  return await queryOne<AdminMonitorSiteRequestRow>(
    `update monitor_site_requests
        set status = $2,
            metadata_json = coalesce(metadata_json, '{}'::jsonb) || $3::jsonb
      where id = $1
      returning id,
                website,
                normalized_hostname,
                work_email,
                full_name,
                company,
                monitoring_goal,
                notes,
                source_page_url,
                source_report_url,
                metadata_json,
                status,
                created_at,
                updated_at`,
    [input.id, input.status, JSON.stringify(input.metadata)]
  );
}

export async function loadPolicyReviewQueueUpdateContext(queueItemId: string): Promise<{
  pageType: string | null;
  queueItem: Pick<AdminPolicyReviewQueueRow, "policy_enrichment_id" | "reason"> | null;
}> {
  const existingQueueItem = await queryOne<Pick<AdminPolicyReviewQueueRow, "policy_enrichment_id" | "reason">>(
    `select reason, policy_enrichment_id
       from policy_review_queue
      where id = $1`,
    [queueItemId],
    { readOnly: true }
  );

  const policyEnrichmentRow =
    existingQueueItem?.policy_enrichment_id
      ? await queryOne<{ page_type: string | null }>(
          `select page_type
             from policy_enrichment
            where id = $1`,
          [existingQueueItem.policy_enrichment_id],
          { readOnly: true }
        )
      : null;

  return {
    pageType: typeof policyEnrichmentRow?.page_type === "string" ? policyEnrichmentRow.page_type : null,
    queueItem: existingQueueItem ?? null
  };
}

export async function updatePolicyReviewQueueRow(input: {
  assignedTo?: string | null;
  queueItemId: string;
  reviewStatus: string;
  reviewVerdict: string | null;
  reviewedAt: string;
  reviewerNotes?: string | null;
}) {
  return await queryOne<AdminPolicyReviewQueueRow>(
    `update policy_review_queue
        set assigned_to = $2,
            review_status = $3,
            review_verdict = $4,
            reviewed_at = $5,
            reviewer_notes = $6
      where id = $1
      returning *`,
    [
      input.queueItemId,
      input.assignedTo ?? null,
      input.reviewStatus,
      input.reviewVerdict,
      input.reviewedAt,
      input.reviewerNotes ?? null
    ]
  );
}

export async function updateAdminMembershipRole(input: {
  organizationId: string;
  role: "advanced" | "user";
  userId: string;
}) {
  await query(
    `update organization_members
        set role = $3
      where organization_id = $1
        and user_id = $2`,
    [input.organizationId, input.userId, input.role]
  );
}

export async function updateAdminOrganizationPlan(input: {
  organizationId: string;
  plan: string;
  planStatus: string;
}) {
  await query(
    `update organizations
        set plan = $2,
            plan_status = $3
      where id = $1`,
    [input.organizationId, input.plan, input.planStatus]
  );
}

const EDITABLE_SCAN_ALLOWANCE_SQL = `not marketplace_browser
  and not (plan = 'free' and exists (
    select 1 from promotion_applications
     where organization_id = organizations.id and activated_at is not null
  ))`;

export async function updateAdminOrganizationPageAllowance(organizationId: string, allowance: number | null) {
  return queryOne<{ id: string }>(
    `update organizations
        set manual_rescan_limit_override = $2
      where id = $1
        and ${EDITABLE_SCAN_ALLOWANCE_SQL}
      returning id`,
    [organizationId, allowance]
  );
}

export async function updateAdminOrganizationScanUsageResetDate(organizationId: string, resetDate: string | null) {
  return withWriteTransaction(async (client) => {
    const { rows: [schedule] } = await client.query<ScanUsageSchedule>(
      `select scan_usage_reset_anchor::text as "resetAnchor", scan_usage_transition_start::text as "transitionStart"
         from organizations where id = $1 and ${EDITABLE_SCAN_ALLOWANCE_SQL} for no key update`, [organizationId]
    );
    if (!schedule) return "unavailable";

    const now = new Date();
    if (resetDate !== null && !isFutureResetDate(resetDate, now)) return "invalid_date";
    const current = getMonthlyScanUsageWindow(schedule, now);
    const calendar = getMonthlyScanUsageWindow(null, now);
    // Keep the current usage period when returning from a non-calendar schedule.
    const useCalendar = (resetDate === null || resetDate === calendar.resetDate) && current.periodStart === calendar.periodStart;
    await client.query(
      `update organizations set scan_usage_reset_anchor = $2, scan_usage_transition_start = $3 where id = $1`,
      [organizationId, useCalendar ? null : resetDate ?? calendar.resetDate, useCalendar ? null : current.periodStart]
    );
    return "saved";
  });
}

export async function loadAdminScanOperationalSnapshot(
  period: AdminScanOperationalSnapshotPeriod = "24h",
  includeCanary = false,
  excludeMacMiniScanBot = true,
): Promise<AdminScanOperationalSnapshot> {
  const config = ADMIN_OPERATIONAL_SNAPSHOT_CONFIG[period] ?? ADMIN_OPERATIONAL_SNAPSHOT_CONFIG["24h"];
  const classification = includeCanary && !excludeMacMiniScanBot ? { qa: [], macmini: [] } : await loadScanTrafficClassification();
  const snapshotScanInternalQaFilter = "coalesce(s.id = any($8::uuid[]), false)";
  const snapshotScanMacMiniFilter = "coalesce(s.id = any($9::uuid[]), false)";
  const snapshotRequestInternalQaFilter = `
    coalesce(sr.requested_url, '') ~* '^https?://[^/?#]+/\\.well-known/certscore-canary/'
    or exists (
      select 1 from public.scan_pages sp
      where sp.scan_id = coalesce(sr.fulfilled_by_scan_id, sr.scan_id)
        and sp.page_url ~* '^https?://[^/?#]+/\\.well-known/certscore-canary/'
    )
    or ${scanOriginalRequestCanarySql("coalesce(sr.fulfilled_by_scan_id, sr.scan_id)")}
    or lower(coalesce(request_user.email, request_auth_user.email, request_key.created_by, '')) = any($5::text[])
    or trim(split_part(coalesce(nullif(sr.request_context ->> 'sourceIp', ''), nullif(sr.request_context -> 'provenance' ->> 'sourceIp', ''), nullif(sr.requested_by ->> 'sourceIp', ''), ''), '/', 1)) = any($6::text[])
    or lower(coalesce(nullif(sr.request_context ->> 'clientName', ''), nullif(sr.request_context ->> 'client', ''), '')) = any($7::text[])
    or ${scanOriginalRequesterQaSql("coalesce(sr.fulfilled_by_scan_id, sr.scan_id)", "$5", "$6", "$7")}
  `;
  const snapshotRequestMacMiniFilter = `
    exists (select 1 from mac_mini_scan_bot_keys bot_key where bot_key.public_id = sr.requested_by ->> 'apiKeyId')
    or ${scanOriginalRequesterMacMiniSql("coalesce(sr.fulfilled_by_scan_id, sr.scan_id)", "$3")}
  `;
  const result = await queryOne<AdminScanOperationalSnapshotRow>(
    `with mac_mini_scan_bot_keys as materialized (
       select public_id
         from public.integration_api_keys
        where name = any($3::text[])
     ), all_visible_scans as materialized (
       select s.id,
              s.created_at,
              s.started_at,
              s.completed_at,
              s.status,
              coalesce(s.scan_config_json ->> 'scanFrom', 'default') as scan_from,
              ss.access_posture_class,
              ss.blocked_flag,
              ss.captcha_flag,
              ss.scan_outcome
         from public.scans s
         left join public.scan_snapshots ss on ss.scan_id = s.id
        where s.created_at >= ${config.previousStart}
          and s.created_at < ${config.bucketEnd} + interval '${config.step}'
          and ${adminTrafficVisibilitySql({
            trafficClass: "coalesce(s.activity_traffic->>'class','unknown')",
            excludeMacMiniParameter: "$2",
            includeInternalQaParameter: "$1",
            internalQaFilter: snapshotScanInternalQaFilter,
            macMiniFilter: snapshotScanMacMiniFilter,
          })}
     ), all_visible_requests as materialized (
       select sr.public_id, sr.requested_at, sr.resolution_mode
         from public.scan_requests sr
         left join public.integration_api_keys request_key on request_key.public_id = sr.requested_by ->> 'apiKeyId'
         left join public.users request_user on request_user.id::text = coalesce(sr.requested_by ->> 'userId', request_key.owner_user_id::text)
         left join public.better_auth_users request_auth_user on request_auth_user.id = sr.requested_by ->> 'userId'
        where sr.requested_at >= ${config.previousStart}
          and sr.requested_at < ${config.bucketEnd} + interval '${config.step}'
          and ${adminTrafficVisibilitySql({
            trafficClass: "coalesce(sr.activity_traffic->>'class','unknown')",
            excludeMacMiniParameter: "$2",
            includeInternalQaParameter: "$1",
            internalQaFilter: snapshotRequestInternalQaFilter,
            macMiniFilter: snapshotRequestMacMiniFilter,
          })}
     ), visible_scans as materialized (
       select * from all_visible_scans where created_at >= ${config.bucketStart}
     ), visible_requests as materialized (
       select * from all_visible_requests where requested_at >= ${config.bucketStart}
     ), previous_scans as materialized (
       select * from all_visible_scans where created_at < ${config.bucketStart}
     ), buckets as (
       select generate_series(${config.bucketStart}, ${config.bucketEnd}, interval '${config.step}') as bucket
     ), trend_rows as (
       select buckets.bucket,
              to_char(buckets.bucket at time zone 'America/Los_Angeles', '${config.bucketLabel}') as label,
              count(scans.id)::int as runs,
              count(scans.id) filter (where scans.status = 'failed')::int as failed,
              count(scans.id) filter (where scans.access_posture_class in ('degraded_but_useful', 'robots_limited'))::int as limited
         from buckets
         left join visible_scans scans
           on scans.created_at >= buckets.bucket
          and scans.created_at < buckets.bucket + interval '${config.step}'
        group by buckets.bucket
        order by buckets.bucket asc
     ), scan_from_rows as (
       select scan_from,
              count(*)::int as count,
              count(*) filter (where status = 'completed')::int as completed,
              count(*) filter (where status = 'failed')::int as failed
         from visible_scans
        group by scan_from
     )
     select (select count(*)::int from visible_scans) as run_count,
            (select max(created_at) from visible_scans) as newest_at,
            (select count(*)::int from previous_scans) as previous_run_count,
            (select count(*) filter (where status = 'failed')::int from previous_scans) as previous_failed_run_count,
            (select percentile_cont(0.95) within group (order by extract(epoch from (completed_at - started_at))) from previous_scans where completed_at is not null and started_at is not null and completed_at >= started_at) as previous_p95_duration_seconds,
            (select count(*)::int from visible_requests) as request_count,
            (select count(*) filter (where resolution_mode = 'reused_existing_scan')::int from visible_requests) as reused_request_count,
            (select count(*) filter (where status = 'completed')::int from visible_scans) as completed_run_count,
            (select count(*) filter (where status = 'failed')::int from visible_scans) as failed_run_count,
            (select count(*) filter (where status in ('queued', 'running', 'finalizing'))::int from visible_scans) as active_run_count,
            (select count(*) filter (where access_posture_class in ('degraded_but_useful', 'robots_limited'))::int from visible_scans) as limited_run_count,
            (select count(*) filter (
              where scan_outcome = any($4::text[])
                 or blocked_flag = true
                 or captcha_flag = true
                 or access_posture_class = 'early_loss'
            )::int from visible_scans) as no_go_run_count,
            (select percentile_cont(0.5) within group (order by extract(epoch from (completed_at - started_at)))
               from visible_scans where completed_at is not null and started_at is not null and completed_at >= started_at) as p50_duration_seconds,
            (select percentile_cont(0.95) within group (order by extract(epoch from (completed_at - started_at)))
               from visible_scans where completed_at is not null and started_at is not null and completed_at >= started_at) as p95_duration_seconds,
            (select coalesce(jsonb_agg(jsonb_build_object(
              'bucket', bucket,
              'label', label,
              'runs', runs,
              'failed', failed,
              'limited', limited
            ) order by bucket), '[]'::jsonb) from trend_rows) as trend,
            (select coalesce(jsonb_agg(jsonb_build_object(
              'scan_from', scan_from,
              'count', count,
              'completed', completed,
              'failed', failed
            ) order by scan_from), '[]'::jsonb) from scan_from_rows) as scan_from_counts`,
    [
      includeCanary,
      excludeMacMiniScanBot,
      MAC_MINI_SCAN_BOT_API_KEY_NAMES,
      SCAN_NO_GO_SNAPSHOT_OUTCOMES,
      INTERNAL_QA_EMAILS,
      INTERNAL_QA_REQUESTER_IPS,
      INTERNAL_QA_MCP_CLIENT_NAMES,
      classification.qa,
      classification.macmini,
    ],
    { readOnly: true },
  );

  const value = (input: number | string | null | undefined) => {
    const parsed = Number(input ?? 0);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const nullableValue = (input: number | string | null | undefined) => input === null || input === undefined ? null : value(input);
  const runs = value(result?.run_count);
  const requests = value(result?.request_count);
  const metric = {
    activeRuns: value(result?.active_run_count),
    completedRuns: value(result?.completed_run_count),
    failedRuns: value(result?.failed_run_count),
    limitedRuns: value(result?.limited_run_count),
    noGoRuns: value(result?.no_go_run_count),
    p50DurationSeconds: nullableValue(result?.p50_duration_seconds),
    p95DurationSeconds: nullableValue(result?.p95_duration_seconds),
    requests,
    reusedRequests: value(result?.reused_request_count),
    runs,
  };

  return {
    comparison: {
      failedRuns: value(result?.previous_failed_run_count),
      p95DurationSeconds: nullableValue(result?.previous_p95_duration_seconds),
      runs: value(result?.previous_run_count),
    },
    metrics: metric,
    newestAt: result?.newest_at ?? null,
    period: { label: config.label, value: period },
    rates: {
      completion: runs > 0 ? metric.completedRuns / runs : null,
      failure: runs > 0 ? metric.failedRuns / runs : null,
      limited: runs > 0 ? metric.limitedRuns / runs : null,
      reuse: requests > 0 ? metric.reusedRequests / requests : null,
    },
    scanFromCounts: SCAN_FROM_VALUES.map((scanFrom) => {
      const row = result?.scan_from_counts?.find((candidate) => candidate.scan_from === scanFrom);
      return {
        completed: value(row?.completed),
        count: value(row?.count),
        failed: value(row?.failed),
        label: formatScanFromLabel(scanFrom),
        value: scanFrom,
      };
    }),
    trend: (result?.trend ?? []).map((row) => ({
      bucket: row.bucket,
      failed: value(row.failed),
      label: row.label,
      limited: value(row.limited),
      runs: value(row.runs),
    })),
  };
}

export async function loadAdminScanOverviewCounts(includeCanary = false, excludeMacMiniScanBot = true): Promise<AdminScanOverviewCounts> {
  const classification = includeCanary && !excludeMacMiniScanBot ? { qa: [], macmini: [] } : await loadScanTrafficClassification();
  const [scanFromResult, scanRequestCounts, snapshotCounts] = await Promise.all([
    query<{ count: string; scan_from: string }>(
      `select coalesce(scan_config_json->>'scanFrom', 'default') as scan_from,
              count(*)::text as count
        from scans s
        where ($1::boolean = true or not coalesce(s.id = any($3::uuid[]), false))
          and ($2::boolean = false or not coalesce(s.id = any($4::uuid[]), false))
        group by coalesce(scan_config_json->>'scanFrom', 'default')`,
      [includeCanary, excludeMacMiniScanBot, classification.qa, classification.macmini],
      { readOnly: true }
    ),
    queryOne<{ total_count: number; unlinked_count: number }>(
      `select count(*)::int as total_count,
              count(*) filter (
                where coalesce(fulfilled_by_scan_id, scan_id) is null
                   or resolution_mode = 'reused_existing_scan'
              )::int as unlinked_count
         from scan_requests sr
         left join integration_api_keys request_key on request_key.public_id = sr.requested_by ->> 'apiKeyId'
         left join users request_user on request_user.id::text = coalesce(sr.requested_by ->> 'userId', request_key.owner_user_id::text)
         left join better_auth_users request_auth_user on request_auth_user.id = sr.requested_by ->> 'userId'
        where ($1::boolean = true or (
          coalesce(sr.requested_url, '') !~* '^https?://[^/?#]+/\\.well-known/certscore-canary/'
          and not exists (
            select 1 from scan_pages sp
            where sp.scan_id = coalesce(sr.fulfilled_by_scan_id, sr.scan_id)
              and sp.page_url ~* '^https?://[^/?#]+/\\.well-known/certscore-canary/'
          )
          and not ${scanOriginalRequestCanarySql("coalesce(sr.fulfilled_by_scan_id, sr.scan_id)")}
          and lower(coalesce(request_user.email, request_auth_user.email, request_key.created_by, '')) <> all($4::text[])
          and trim(split_part(coalesce(nullif(sr.request_context ->> 'sourceIp', ''), nullif(sr.request_context -> 'provenance' ->> 'sourceIp', ''), nullif(sr.requested_by ->> 'sourceIp', ''), ''), '/', 1)) <> all($5::text[])
          and lower(coalesce(nullif(sr.request_context ->> 'clientName', ''), nullif(sr.request_context ->> 'client', ''), '')) <> all($6::text[])
          and not ${scanOriginalRequesterQaSql("coalesce(sr.fulfilled_by_scan_id, sr.scan_id)", "$4", "$5", "$6")}
        ))
          and ($2::boolean = false or not (
            exists (select 1 from integration_api_keys bot_key where bot_key.public_id = sr.requested_by ->> 'apiKeyId' and bot_key.name = any($3::text[]))
            or ${scanOriginalRequesterMacMiniSql("coalesce(sr.fulfilled_by_scan_id, sr.scan_id)", "$3")}
          ))`,
      [includeCanary, excludeMacMiniScanBot, MAC_MINI_SCAN_BOT_API_KEY_NAMES, INTERNAL_QA_EMAILS, INTERNAL_QA_REQUESTER_IPS, INTERNAL_QA_MCP_CLIENT_NAMES],
      { readOnly: true }
    ),
    queryOne<{ blocked_or_captcha_count: number; http_403_count: number; http_429_count: number }>(
      `select count(*) filter (
                where homepage_fetch_http_status = 403
                   or robots_fetch_http_status = 403
              )::int as http_403_count,
              count(*) filter (
                where homepage_fetch_http_status = 429
                   or robots_fetch_http_status = 429
              )::int as http_429_count,
              count(*) filter (
                where blocked_flag = true
                   or captcha_flag = true
                   or scan_outcome = 'content_capture_degraded'
              )::int as blocked_or_captcha_count
        from scan_snapshots ss
        where ($1::boolean = true or not coalesce(ss.scan_id = any($3::uuid[]), false))
          and ($2::boolean = false or not coalesce(ss.scan_id = any($4::uuid[]), false))`,
      [includeCanary, excludeMacMiniScanBot, classification.qa, classification.macmini],
      { readOnly: true }
    )
  ]);

  const totalPhysicalScans = scanFromResult.rows.reduce((total, row) => total + Number(row.count), 0);
  const totalScanRequests = scanRequestCounts?.total_count ?? 0;
  const totalUnlinkedScanRequests = scanRequestCounts?.unlinked_count ?? 0;

  return {
    totalScans: totalPhysicalScans + totalUnlinkedScanRequests,
    totalPhysicalScans,
    totalScanRequests,
    scanFromCounts: SCAN_FROM_VALUES.map((scanFrom) => ({
      count: Number(scanFromResult.rows.find((row) => row.scan_from === scanFrom)?.count ?? "0"),
      label: formatScanFromLabel(scanFrom),
      value: scanFrom
    })),
    http403Count: snapshotCounts?.http_403_count ?? 0,
    http429Count: snapshotCounts?.http_429_count ?? 0,
    blockedOrCaptchaCount: snapshotCounts?.blocked_or_captcha_count ?? 0
  };
}

export async function loadBlockedRunTelemetryRows(hours: number): Promise<AdminBlockedRunTelemetryRow[]> {
  const since = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
  const result = await query<AdminBlockedRunTelemetryRow>(
    `select scan_id, scan_timestamp, scan_outcome, homepage_fetch_http_status, egress_id, egress_type, asn, block_vendor_guess, normalized_body_hash
       from scan_snapshots
      where scan_timestamp >= $1
      order by scan_timestamp asc`,
    [since],
    { readOnly: true }
  );

  return result.rows;
}
