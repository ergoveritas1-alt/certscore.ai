import { McpCaptureDiagnostics } from "./mcp-capture-diagnostics";
import { McpContextOnDemand } from "./mcp-context-on-demand";
import { certScoreMcpToolContracts } from "@certscore/api-contracts";
import { Suspense } from "react";
import { McpPanelBoundary, McpPanelLoading } from "./mcp-panel-boundary";
import { McpSessionFunnel } from "./mcp-session-funnel";
import { MCP_RESPONSE_CATEGORIES, MCP_AGENT_NEXT_STEPS, MCP_FAILURE_SOURCES, MCP_RESPONSE_CAPTURE_OPTIONS } from "../../../../lib/admin/mcp-response-review";
import { mcpRequestValidationLabel, mcpScanLimitationLabel } from "../../../../lib/admin/mcp-request-outcome";
import { MCP_FUNNEL_FOLLOW_UP_MINUTES } from "../../../../lib/admin/mcp-funnel";
import Link from "next/link";
import { McpWorkflowView } from "./mcp-workflow-view";
import { McpThrottleReminder } from "./mcp-throttle-reminder";
import { McpCallerActivity } from "./mcp-caller-activity";
import { McpRequestDetails } from "./mcp-request-details";
import { McpDetailsPopup } from "./mcp-details-popup";
import { McpNavigation } from "./mcp-navigation";
import { McpDiscoveryView } from "./mcp-discovery-view";
import { MCP_DISCOVERY_PERIODS, mcpClientHref, type McpDiscoveryPeriod } from "../../../../lib/admin/mcp-discovery";
import { Card, CardContent, CardHeader, CardTitle } from "@website-signal-risk-scanner/ui";
import { getScanFromMarkerInput, ScanFromMarker } from "../../../../components/scans/scan-from-icons";
import { PaginationControls, normalizePage, normalizePageSize } from "../../../../components/ui/pagination-controls";
import { formatAdminDateTime } from "../../../../lib/admin/date-time";
import { getAdminAuthenticatedScanHref } from "../../../../server/admin/admin-scan-links";
import { loadAdminMcpFunnel, loadAdminMcpWorkflowEvents, loadAdminMcpDiscovery, loadAdminMcpTelemetryDashboard, listAdminMcpTelemetryEventsPage, type AdminMcpSnapshotPeriod, type AdminMcpTelemetryEvent } from "../../../../server/admin/mcp-telemetry";
import { withServerTiming } from "../../../../server/performance/log-server-timing";
import { AdminScansFilterForm } from "../scans/admin-scans-filter-form";
import { AdminTrafficFilters } from "../../../../components/admin/admin-traffic-filters";
import { AdminOperationalSnapshot } from "../../../../components/admin/admin-operational-snapshot";
import { AdminTableRefreshBoundary } from "../../../../components/admin/admin-table-refresh-boundary";
import { adminOperationalSnapshotDelta, adminOperationalSnapshotHealth, adminOperationalSnapshotHref } from "../../../../lib/admin/admin-operational-snapshot";
import { adminTrafficScopeVisibility, resolveAdminTrafficScope } from "../../../../lib/admin/admin-traffic-scope";
import {
  adminPolicyEvidenceDiagnosticTitle,
  adminPolicyEvidenceStageLabel,
  type AdminEvidenceAggregate,
  type AdminEvidenceResult,
  type AdminPolicyEvidenceDiagnostic,
} from "../../../../lib/scans/admin-evidence-matrix";
import { formatScanFromLabel, isScanNoGoSnapshotOutcome, resolveScanNoGoPresentation } from "@website-signal-risk-scanner/shared";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const surfaceLabels = {
  mcp_light: "Light · /mcp/light",
  mcp_marketplace_light: "Marketplace Light · /mcp/marketplace/light",
  mcp_anonymous: "Anonymous full · /mcp/anonymous",
  mcp_authenticated: "Authenticated · /mcp",
} as const;

const surfaces = ["mcp_light", "mcp_marketplace_light", "mcp_anonymous", "mcp_authenticated"] as const;
const sources = ["openai", "anthropic", "google", "xai", "other", "unknown"] as const;
const products = ["chatgpt", "codex", "claude", "claude_code", "gemini_cli", "grok", "other", "unknown"] as const;
const confidenceLevels = ["verified", "corroborated", "declared", "inferred", "unknown"] as const;
const outcomes = ["success", "error", "invalid_request", "scan_limited", "rate_limited"] as const;
const scanDecisions = ["reused", "new", "unavailable", "not_applicable"] as const;
const timeSpans = ["all", "4h", "6h", "12h", "24h", "7d", "30d"] as const;
const snapshotPeriods = ["1h", "24h", "7d", "30d", "1y"] as const;

type AdminMcpPageProps = {
  searchParams?: Promise<{
    tab?: string;
    analysis?: string;
    purpose?: string;
    followUp?: string;
    client?: string;
    confidence?: string;
    decision?: string;
    excludeMacMiniScanBot?: string;
    includeCanary?: string;
    outcome?: string;
    responseCategory?: string;
    agentNextStep?: string;
    failureSource?: string;
    responseCapture?: string;
    page?: string;
    perPage?: string;
    product?: string;
    q?: string;
    source?: string;
    sourcePeriod?: string;
    snapshot?: string;
    scanBotFilter?: string;
    traffic?: string;
    surface?: string;
    timeSpan?: string;
    tool?: string;
    toolPeriod?: string;
  }>;
};

function number(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function percentage(value: number | null) {
  return value === null ? "—" : `${(value * 100).toFixed(1)}%`;
}

function duration(value: number | null) {
  if (value === null) return "—";
  return value >= 1_000 ? `${(value / 1_000).toFixed(2)}s` : `${Math.round(value)}ms`;
}

function sourceLabel(source: string, attribution: string) {
  if (source === "unknown" || attribution === "unknown") return "Unattributed";
  if (source === "xai") return "xAI";
  if (source === "other") return "Other caller";
  return formatLabel(source);
}

function sourceConfidenceLabel(source: AdminMcpTelemetryEvent["source"], confidenceOrLegacy: string) {
  if (confidenceOrLegacy === "verified") return "Verified attribution";
  if (confidenceOrLegacy === "corroborated") return "Corroborated signals";
  if (confidenceOrLegacy === "declared") return "Client-declared";
  if (confidenceOrLegacy === "inferred") return "Inferred signal";
  if (source === "anthropic" && confidenceOrLegacy === "verified_network") return "Connector network signal";
  if (source === "openai" && confidenceOrLegacy === "self_declared_header") return "OpenAI header claim";
  if (confidenceOrLegacy === "self_declared_client") return "Client-declared";
  return "No provider signal";
}

function normalizeOption<T extends string>(value: string | undefined, options: readonly T[]): T | null {
  return options.includes(value as T) ? value as T : null;
}

function formatLabel(value: string | null) {
  if (value === "error") return "Execution error";
  return value ? value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "—";
}

function formatRequestedDateTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return { date: "Unavailable", time: "" };
  return {
    date: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" }).format(parsed),
    time: new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true, timeZone: "America/Los_Angeles", timeZoneName: "short" }).format(parsed),
  };
}

function outcomePresentation(outcome: AdminMcpTelemetryEvent["outcome"]) {
  if (outcome === "success") return { dot: "bg-emerald-500", label: "Success", text: "text-slate-700" };
  if (outcome === "rate_limited") return { dot: "bg-amber-400", label: "Rate limited", text: "text-amber-700" };
  return { dot: "bg-rose-500", label: "Failed", text: "text-rose-700" };
}

function surfaceClass(surface: AdminMcpTelemetryEvent["surface"]) {
  if (surface === "mcp_light") return "bg-sky-50 text-sky-700 ring-sky-100";
  if (surface === "mcp_authenticated") return "bg-violet-50 text-violet-700 ring-violet-100";
  return "bg-cyan-50 text-cyan-700 ring-cyan-100";
}

function sourceClass(source: AdminMcpTelemetryEvent["source"], attribution: string) {
  if (sourceLabel(source, attribution) === "Unattributed") return "bg-slate-100 text-slate-600 ring-slate-200";
  if (source === "openai") return "bg-emerald-50 text-emerald-700 ring-emerald-100";
  if (source === "anthropic") return "bg-amber-50 text-amber-700 ring-amber-100";
  if (source === "google") return "bg-blue-50 text-blue-700 ring-blue-100";
  if (source === "xai") return "bg-zinc-100 text-zinc-800 ring-zinc-200";
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

function sourceIpLabel(event: Pick<AdminMcpTelemetryEvent, "source_ip" | "source_ip_hash">) {
  if (event.source_ip) return event.source_ip;
  if (event.source_ip_hash) return `Hash ${event.source_ip_hash.slice(0, 12)}`;
  return "IP not recorded";
}

function clientDetail(event: Pick<AdminMcpTelemetryEvent, "client_family" | "client_name" | "source_attribution">) {
  const family = formatLabel(event.client_family);
  return event.client_name
    ? event.client_name
    : `${family} · ${clientSignalReason(event.source_attribution, event.client_family)}`;
}

function requestedResourceLabel(event: Pick<AdminMcpTelemetryEvent, "page_url" | "requested_resource" | "requested_resource_type" | "target_hostname">) {
  if (event.page_url) return event.page_url;
  if (event.target_hostname) return event.target_hostname;
  if (!event.requested_resource) return "Page URL unavailable";
  if (event.requested_resource_type === "scan_id") return `Scan ID ${event.requested_resource}`;
  if (event.requested_resource_type === "job_id") return `Job ID ${event.requested_resource}`;
  return event.requested_resource;
}

const EVIDENCE_MARKS = {
  observed: { mark: "✓", className: "text-emerald-700" },
  gap_observed: { mark: "!", className: "text-rose-700" },
  review_signal: { mark: "△", className: "text-amber-700" },
  not_observed: { mark: "—", className: "text-slate-500" },
  no_match_found: { mark: "—", className: "text-slate-500" },
  not_confirmed: { mark: "?", className: "text-amber-700" },
  not_testable: { mark: "×", className: "text-slate-400" },
  insufficient_evidence: { mark: "×", className: "text-slate-400" },
  out_of_scope: { mark: "·", className: "text-slate-400" },
} as const;

const STATUS_LABELS = {
  observed: "Observed", gap_observed: "Gap observed", review_signal: "Review signal", not_observed: "Not observed",
  no_match_found: "No match found", not_confirmed: "Not confirmed", not_testable: "Not testable", insufficient_evidence: "Insufficient evidence", out_of_scope: "Out of scope",
} as const;

function evidenceTitle(label: string, result: AdminEvidenceResult | null) {
  return result ? `${label}: ${STATUS_LABELS[result.status]} — ${result.descriptor}` : `${label}: not projected for this request`;
}

function EvidenceCode({ code, disposition, label, result }: { code: string; disposition?: string | null; label: string; result: AdminEvidenceResult | null }) {
  const presentation = result ? EVIDENCE_MARKS[result.status] : { mark: "·", className: "text-slate-300" };
  const title = [evidenceTitle(label, result), disposition ? `Pipeline disposition: ${disposition.replaceAll("_", " ")}` : null]
    .filter((value): value is string => Boolean(value))
    .join(" · ");
  return <span className={`whitespace-nowrap font-semibold ${presentation.className}`} title={title}>{code}{presentation.mark}</span>;
}

function EvidenceGroupCell({ aggregate, labels, policyEvidence, results }: { aggregate: AdminEvidenceAggregate | null; labels: Record<string, string>; policyEvidence?: AdminPolicyEvidenceDiagnostic | null; results: Record<string, AdminEvidenceResult | null> | null }) {
  const summary = aggregate && aggregate.projected > 0 ? `${aggregate.observed}/${aggregate.total} ✓ · ${aggregate.review}△ · ${aggregate.concern}!` : "Not projected";
  return <><p className="truncate text-[10px] font-medium text-slate-600" title={policyEvidence ? adminPolicyEvidenceDiagnosticTitle(policyEvidence) : undefined}>{policyEvidence ? `${adminPolicyEvidenceStageLabel(policyEvidence.stage)} · ` : ""}{summary}</p>
    <McpDetailsPopup title="Evidence details" trigger="Evidence details">
      {policyEvidence ? <p>{adminPolicyEvidenceDiagnosticTitle(policyEvidence)}</p> : null}
      <dl className="space-y-3">{Object.entries(labels).map(([code, label]) => <div key={code}>
        <dt className="font-semibold"><EvidenceCode code={code} disposition={policyEvidence?.topicDispositions?.[code]?.disposition} label={label} result={results?.[code] ?? null} /> {label}</dt>
        <dd>{evidenceTitle(label, results?.[code] ?? null)}</dd>
      </div>)}</dl>
    </McpDetailsPopup></>;
}

const TRANSPARENCY_LABELS = { CC: "Controller/contact", LB: "Legal basis", DR: "Data retention", PP: "Processing purposes", RC: "Recipients/categories", DS: "Data-subject rights", IT: "International transfers", PC: "Privacy contact", SA: "Supervisory authority", AD: "Automated decisions/profiling" };
const TRANSPORT_LABELS = { HD: "HTTPS delivery", HR: "HTTP redirect", MC: "Mixed content", TC: "TLS certificate", FT: "Form transport" };
const RUNTIME_LABELS = { FP: "Device ID/fingerprinting", SR: "Session replay", IF: "Third-party iframe", SM: "Social media", "3P": "Embedded third-party services" };

function accessLabel(event: Pick<AdminMcpTelemetryEvent, "access_posture_class" | "admin_summary_generated_at" | "blocked_flag" | "captcha_flag" | "scan_outcome">) {
  if (isScanNoGoSnapshotOutcome(event.scan_outcome)) {
    return resolveScanNoGoPresentation(event.scan_outcome).customerTitle;
  }
  if (event.captcha_flag) return "CAPTCHA";
  if (event.blocked_flag || event.access_posture_class === "early_loss") return "Blocked";
  if (event.access_posture_class === "robots_limited") return "Robots-limited";
  if (event.access_posture_class === "degraded_but_useful") return "Limited";
  return event.access_posture_class || event.admin_summary_generated_at ? "Clear" : "—";
}

function freshnessLabel(value: AdminMcpTelemetryEvent["freshness"]) {
  if (value === "latest") return "Latest";
  if (value === "refresh") return "Refresh";
  return "—";
}

function scanElapsed(value: number | null) {
  if (value === null) return "—";
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}s`;
}

function clientSignalReason(attribution: string, clientFamily: string) {
  if (attribution === "verified_network") return "Verified network";
  if (attribution === "self_declared_header") return "Provider header claim";
  if (attribution === "self_declared_client") return "Recognized client info";
  return clientFamily === "other" ? "Unrecognized client info" : "No client signal";
}

function provenanceLabel(value: "request" | "canonical_scan" | null) {
  if (value === "request") return "Direct request";
  if (value === "canonical_scan") return "From scan";
  return null;
}

function decisionClass(decision: AdminMcpTelemetryEvent["scan_decision"]) {
  if (decision === "reused") return "bg-sky-50 text-sky-700 ring-sky-100";
  if (decision === "new") return "bg-emerald-50 text-emerald-700 ring-emerald-100";
  if (decision === "unavailable") return "bg-rose-50 text-rose-700 ring-rose-100";
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

export default async function AdminMcpTelemetryPage({ searchParams }: AdminMcpPageProps) {
  const resolved = searchParams ? await searchParams : {};
  const active = resolved.tab === "discovery" || resolved.tab === "workflows" ? resolved.tab : "usage";
  const traffic = resolveAdminTrafficScope(resolved);
  const key = JSON.stringify(resolved);
  return <div className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-semibold">MCP operations</h2>
      <AdminTrafficFilters basePath="/app/admin/mcp" scope={traffic} searchParams={resolved} />
    </div>
    <McpNavigation active={active} traffic={traffic} client={resolved.client} surface={resolved.surface} source={resolved.source} period={normalizeOption(resolved.timeSpan, active === "usage" ? timeSpans : Object.keys(MCP_DISCOVERY_PERIODS)) ?? (active === "usage" ? "30d" : "24h")} />
    <Link className="inline-flex text-sm font-semibold text-sky-700 hover:underline" href="/app/admin/mcp/marketplace">Marketplace agreement and buyer activity →</Link>
    <McpPanelBoundary key={key} label="MCP activity">
      <Suspense key={key} fallback={<McpPanelLoading label="MCP activity" />}>
        <AdminMcpContent searchParams={Promise.resolve(resolved)} />
      </Suspense>
    </McpPanelBoundary>
  </div>;
}

async function WorkflowFunnel({ input, followUpMinutes, params }: {
  input: Parameters<typeof loadAdminMcpWorkflowEvents>[0]; followUpMinutes: number; params: Record<string, string | null>;
}) {
  const funnel = await withServerTiming("app.admin.mcp_workflows.funnel", () => loadAdminMcpFunnel({ ...input, followUpMinutes }));
  return <McpSessionFunnel data={funnel} followUpMinutes={followUpMinutes} params={params} />;
}

async function WorkflowRows({ input, view }: {
  input: Parameters<typeof loadAdminMcpWorkflowEvents>[0];
  view: Omit<Parameters<typeof McpWorkflowView>[0], "events" | "totalEvents">;
}) {
  const data = await withServerTiming("app.admin.mcp_workflows.rows", () => loadAdminMcpWorkflowEvents(input));
  return <McpWorkflowView {...data} {...view} />;
}

async function AdminMcpContent({ searchParams }: AdminMcpPageProps) {
  const resolved = searchParams ? await searchParams : {};
  const page = normalizePage(resolved.page);
  const pageSize = normalizePageSize(resolved.perPage, 20);
  const activeQuery = resolved.q?.trim().slice(0, 160) ?? "";
  const trafficScope = resolveAdminTrafficScope(resolved);
  const { includeInternalQa: includeCanary, includeMacMini } = adminTrafficScopeVisibility(trafficScope);
  const excludeMacMiniScanBot = !includeMacMini;
  const activeSurface = normalizeOption(resolved.surface, surfaces);
  const activeSource = normalizeOption(resolved.source, sources);
  const activeProduct = normalizeOption(resolved.product, products);
  const activeConfidence = normalizeOption(resolved.confidence, confidenceLevels);
  const activeClient = resolved.client?.trim().slice(0, 100) || null;
  if (resolved.tab === "workflows") {
    const period = normalizeOption(resolved.timeSpan, Object.keys(MCP_DISCOVERY_PERIODS) as McpDiscoveryPeriod[]) ?? "24h";
    const followUpMinutes = (MCP_FUNNEL_FOLLOW_UP_MINUTES as readonly number[]).includes(Number(resolved.followUp)) ? Number(resolved.followUp) : 30;
    const input = { period, client: activeClient, surface: activeSurface, source: activeSource,
      includeInternalQa: includeCanary, excludeMacMini: excludeMacMiniScanBot };
    const params = { tab: "workflows", traffic: trafficScope, timeSpan: period, client: activeClient, surface: activeSurface, source: activeSource, followUp: String(followUpMinutes) };
    return <div className="min-w-0 space-y-4">
      <McpPanelBoundary label="Workflows"><Suspense fallback={<McpPanelLoading label="Workflows" />}>
        <WorkflowRows input={input} view={{ followUpMinutes, period, traffic: trafficScope, client: activeClient, surface: activeSurface, source: activeSource, search: activeQuery, purpose: resolved.purpose?.slice(0, 40) ?? "", page, pageSize }} />
      </Suspense></McpPanelBoundary>
      <section className="rounded-xl border bg-white p-4">
        <Link className="font-semibold text-sky-700 hover:underline" prefetch={false} scroll={false}
          href={`/app/admin/mcp?${new URLSearchParams({ ...Object.fromEntries(Object.entries(resolved).filter((entry): entry is [string, string] => typeof entry[1] === "string")), analysis: resolved.analysis === "funnel" ? "none" : "funnel" })}`}>
          {resolved.analysis === "funnel" ? "Hide" : "Show"} session funnel and conversion analysis
        </Link>
        {resolved.analysis === "funnel" ? <McpPanelBoundary label="Session funnel"><Suspense fallback={<McpPanelLoading label="Session funnel" />}>
          <WorkflowFunnel input={input} followUpMinutes={followUpMinutes} params={{ ...params, analysis: "funnel" }} />
        </Suspense></McpPanelBoundary> : null}
      </section>
    </div>;
  }
  if (resolved.tab === "discovery") {
    const period = normalizeOption(resolved.timeSpan, Object.keys(MCP_DISCOVERY_PERIODS) as McpDiscoveryPeriod[]) ?? "24h";
    const data = await withServerTiming("app.admin.mcp_discovery", () => loadAdminMcpDiscovery({
      period, search: activeQuery, surface: activeSurface, client: activeClient, source: activeSource,
      limit: pageSize, offset: (page - 1) * pageSize, includeInternalQa: includeCanary, excludeMacMini: excludeMacMiniScanBot,
    }));
    return <McpDiscoveryView data={data} period={period} search={activeQuery} client={activeClient} surface={activeSurface} source={activeSource} traffic={trafficScope} page={page} pageSize={pageSize} />;
  }
  const activeResponseCategory = normalizeOption(resolved.responseCategory, Object.keys(MCP_RESPONSE_CATEGORIES) as (keyof typeof MCP_RESPONSE_CATEGORIES)[]);
  const activeAgentNextStep = normalizeOption(resolved.agentNextStep, Object.keys(MCP_AGENT_NEXT_STEPS) as (keyof typeof MCP_AGENT_NEXT_STEPS)[]);
  const activeFailureSource = normalizeOption(resolved.failureSource, Object.keys(MCP_FAILURE_SOURCES) as (keyof typeof MCP_FAILURE_SOURCES)[]);
  const activeResponseCapture = normalizeOption(resolved.responseCapture, Object.keys(MCP_RESPONSE_CAPTURE_OPTIONS) as (keyof typeof MCP_RESPONSE_CAPTURE_OPTIONS)[]);
  const responseFilters = { responseCategory: activeResponseCategory, agentNextStep: activeAgentNextStep, failureSource: activeFailureSource, responseCapture: activeResponseCapture };
  const activeOutcome = normalizeOption(resolved.outcome, outcomes);
  const activeDecision = normalizeOption(resolved.decision, scanDecisions);
  const activeTimeSpan = normalizeOption(resolved.timeSpan, timeSpans) ?? "30d";
  const activeSnapshotPeriod = normalizeOption(resolved.snapshot, snapshotPeriods) ?? "24h";
  const activeToolPeriod = normalizeOption(resolved.toolPeriod, snapshotPeriods) ?? "24h";
  const activeSourcePeriod = normalizeOption(resolved.sourcePeriod, snapshotPeriods) ?? "24h";
  const activeTool = resolved.tool?.trim().slice(0, 100) ?? "";
  const hasFilters = Boolean(activeResponseCategory || activeAgentNextStep || activeFailureSource || activeResponseCapture || activeClient || activeQuery || activeSurface || activeSource || activeProduct || activeConfidence || activeOutcome || activeDecision || activeTool || activeTimeSpan !== "30d");
  const dashboardPromise = withServerTiming("app.admin.mcp_telemetry", () => loadAdminMcpTelemetryDashboard(
      activeSnapshotPeriod as AdminMcpSnapshotPeriod,
      activeToolPeriod as AdminMcpSnapshotPeriod,
      activeSourcePeriod as AdminMcpSnapshotPeriod,
      includeCanary,
      excludeMacMiniScanBot,
    ));
  const eventPagePromise = withServerTiming("app.admin.mcp_telemetry.rows", () => listAdminMcpTelemetryEventsPage(pageSize, (page - 1) * pageSize, {
      clientName: activeClient,
      confidence: activeConfidence,
      outcome: activeOutcome,
      ...responseFilters,
      product: activeProduct,
      query: activeQuery || null,
      scanDecision: activeDecision,
      source: activeSource,
      surface: activeSurface,
      timeSpan: activeTimeSpan,
      toolName: activeTool || null,
      includeCanary,
      excludeMacMiniScanBot,
    }));

  async function UsageSummary({ details = false }: { details?: boolean }) {
    const dashboard = await dashboardPromise;
    const hasActivity = dashboard.retention.totalEvents > 0 || dashboard.metrics.invocations > 0;
    const requestDelta = adminOperationalSnapshotDelta(dashboard.metrics.invocations, dashboard.comparison.invocations);
    const errorDelta = adminOperationalSnapshotDelta(dashboard.metrics.errors, dashboard.comparison.errors, "higher_is_bad");
    const latencyDelta = adminOperationalSnapshotDelta(dashboard.metrics.p95DurationMs ?? 0, dashboard.comparison.p95DurationMs ?? 0, "higher_is_bad");
    const snapshotHref = (values: Record<string, string | null | undefined>) => adminOperationalSnapshotHref("/app/admin/mcp", { snapshot: activeSnapshotPeriod, traffic: trafficScope, ...values });
    const summaryMetrics = [
      { label: "Requests", value: number(dashboard.metrics.invocations), detail: dashboard.snapshot.label, definition: "requests" as const, comparison: requestDelta.label, anomaly: requestDelta.anomaly, href: snapshotHref({}) },
      { label: "Sessions", value: number(dashboard.metrics.sessions), detail: "opaque", definition: "sessions" as const },
      { label: "Actors", value: number(dashboard.metrics.actors), detail: "opaque", definition: "actors" as const },
      { label: "Scans", value: number(dashboard.metrics.scans), detail: "tool calls", definition: "scans" as const, href: snapshotHref({ tool: "certscore_scan_site" }) },
      { label: "Successful", value: number(dashboard.metrics.successes), detail: "requests", definition: "successful" as const, href: snapshotHref({ outcome: "success" }) },
      { label: "Latency", value: `${duration(dashboard.metrics.p50DurationMs)} / ${duration(dashboard.metrics.p95DurationMs)}`, detail: "p50 / p95", definition: "latency" as const, comparison: latencyDelta.label, anomaly: latencyDelta.anomaly },
    ];
    const rateMetrics = [
      { label: "Scan limited", value: number(dashboard.metrics.scanLimited), href: snapshotHref({ outcome: "scan_limited" }) },
      { label: "Invalid requests", value: number(dashboard.metrics.invalidRequests), href: snapshotHref({ outcome: "invalid_request" }) },
      { label: "Reuse", value: percentage(dashboard.rates.scanReuseRate), href: snapshotHref({ decision: "reused" }) },
      { label: "Execution errors", value: percentage(dashboard.rates.errorRate), href: snapshotHref({ outcome: "error" }), anomaly: errorDelta.anomaly },
      { label: "Quota", value: percentage(dashboard.rates.quotaHitRate), href: snapshotHref({ outcome: "rate_limited" }) },
      { label: "Bundles / scan", value: dashboard.rates.bundlePerScanRatio?.toFixed(2) ?? "—", href: snapshotHref({ tool: "certscore_get_scan_bundle" }) },
      { label: "Polls / scan", value: dashboard.rates.statusPollsPerScanRatio?.toFixed(2) ?? "—", href: snapshotHref({ tool: "certscore_get_scan_status" }) },
      { label: "New scans", value: number(dashboard.metrics.newScans), href: snapshotHref({ decision: "new" }) },
    ];

    return details ? <><Card className="border-slate-200 bg-white">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><CardTitle>Tool distribution and latency</CardTitle><p className="mt-0.5 text-xs text-slate-500">{dashboard.toolAnalytics.label} · p50 / p95{activeToolPeriod === "1y" ? ` · ordinary events: ${dashboard.retention.days}d; Marketplace events: indefinite` : ""}</p></div>
                <form action="/app/admin/mcp" className="flex items-center gap-2" method="get">
                  {Object.entries(responseFilters).map(([name, value]) => value ? <input key={name} name={name} type="hidden" value={value} /> : null)}{activeQuery ? <input name="q" type="hidden" value={activeQuery} /> : null}{activeSurface ? <input name="surface" type="hidden" value={activeSurface} /> : null}{activeSource ? <input name="source" type="hidden" value={activeSource} /> : null}{activeProduct ? <input name="product" type="hidden" value={activeProduct} /> : null}{activeConfidence ? <input name="confidence" type="hidden" value={activeConfidence} /> : null}{activeTool ? <input name="tool" type="hidden" value={activeTool} /> : null}{activeOutcome ? <input name="outcome" type="hidden" value={activeOutcome} /> : null}{activeDecision ? <input name="decision" type="hidden" value={activeDecision} /> : null}
                  <input name="timeSpan" type="hidden" value={activeTimeSpan} /><input name="snapshot" type="hidden" value={activeSnapshotPeriod} /><input name="sourcePeriod" type="hidden" value={activeSourcePeriod} />
                  <input name="traffic" type="hidden" value={trafficScope} />
                  <label className="sr-only" htmlFor="mcp-tool-period">Tool analytics period</label>
                  <select className="h-9 rounded-full border border-slate-300 bg-white px-3 text-sm text-slate-700" defaultValue={activeToolPeriod} id="mcp-tool-period" name="toolPeriod"><option value="1h">Last hour</option><option value="24h">Last 24 hours</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="1y">Last year (retained data)</option></select>
                  <button className="app-raised-button inline-flex h-9 items-center rounded-full px-3 text-sm font-semibold text-slate-700" type="submit">Apply</button>
                </form>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto pt-0">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3">Entrypoint</th>
                    <th className="py-2 pr-3">Tool</th>
                    <th className="py-2 pr-3">Calls</th>
                    <th className="py-2 pr-3">Execution errors</th>
                    <th className="py-2 pr-3">Invalid requests</th>
                    <th className="py-2 pr-3">p50</th>
                    <th className="py-2">p95</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dashboard.tools.map((tool) => (
                    <tr key={`${tool.surface}:${tool.toolName}`}>
                      <td className="py-2 pr-3 text-slate-600">{surfaceLabels[tool.surface]}</td>
                      <td className="py-2 pr-3 font-mono text-xs text-slate-900">{tool.toolName}</td>
                      <td className="py-2 pr-3">{number(tool.calls)}</td>
                      <td className="py-2 pr-3">{number(tool.errors)}</td>
                      <td className="py-2 pr-3">{number(tool.invalidRequests)}</td>
                      <td className="py-2 pr-3">{duration(tool.p50DurationMs)}</td>
                      <td className="py-2">{duration(tool.p95DurationMs)}</td>
                    </tr>
                  ))}
                  {dashboard.tools.length === 0 ? <tr><td className="py-8 text-center text-sm text-slate-500" colSpan={7}>No tool activity retained during {dashboard.toolAnalytics.label.toLowerCase()}.</td></tr> : null}
                </tbody>
              </table>
            </CardContent>
      </Card>

      <Card className="border-slate-200 bg-white">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><CardTitle>Source and access signals</CardTitle><p className="mt-0.5 text-xs text-slate-500">{dashboard.sourceAnalytics.label}{activeSourcePeriod === "1y" ? ` · ordinary events: ${dashboard.retention.days}d; Marketplace events: indefinite` : ""}</p></div>
                <form action="/app/admin/mcp" className="flex items-center gap-2" method="get">
                  {Object.entries(responseFilters).map(([name, value]) => value ? <input key={name} name={name} type="hidden" value={value} /> : null)}{activeQuery ? <input name="q" type="hidden" value={activeQuery} /> : null}{activeSurface ? <input name="surface" type="hidden" value={activeSurface} /> : null}{activeSource ? <input name="source" type="hidden" value={activeSource} /> : null}{activeProduct ? <input name="product" type="hidden" value={activeProduct} /> : null}{activeConfidence ? <input name="confidence" type="hidden" value={activeConfidence} /> : null}{activeTool ? <input name="tool" type="hidden" value={activeTool} /> : null}{activeOutcome ? <input name="outcome" type="hidden" value={activeOutcome} /> : null}{activeDecision ? <input name="decision" type="hidden" value={activeDecision} /> : null}
                  <input name="timeSpan" type="hidden" value={activeTimeSpan} /><input name="snapshot" type="hidden" value={activeSnapshotPeriod} /><input name="toolPeriod" type="hidden" value={activeToolPeriod} />
                  <input name="traffic" type="hidden" value={trafficScope} />
                  <label className="sr-only" htmlFor="mcp-source-period">Source analytics period</label>
                  <select className="h-9 rounded-full border border-slate-300 bg-white px-3 text-sm text-slate-700" defaultValue={activeSourcePeriod} id="mcp-source-period" name="sourcePeriod"><option value="1h">Last hour</option><option value="24h">Last 24 hours</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="1y">Last year (retained data)</option></select>
                  <button className="app-raised-button inline-flex h-9 items-center rounded-full px-3 text-sm font-semibold text-slate-700" type="submit">Apply</button>
                </form>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              <div className="grid gap-2 lg:grid-cols-2">
                {dashboard.sources.map((source, index) => (
                  <div className="rounded-xl border border-slate-200 px-3 py-2.5" key={`${source.surface}:${source.source}:${source.sourceAttribution}:${source.clientFamily}:${index}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-slate-900">{sourceLabel(source.source, source.sourceAttribution)}</p>
                      <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600">{surfaceLabels[source.surface]}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{source.clientFamily.replaceAll("_", " ")} · {clientSignalReason(source.sourceAttribution, source.clientFamily)} · {source.authClass} · {number(source.calls)} calls · {number(source.sessions)} sessions · {number(source.actors)} actors</p>
                  </div>
                ))}
                {dashboard.sources.length === 0 ? <p className="text-sm text-slate-500">No source signals retained during {dashboard.sourceAnalytics.label.toLowerCase()}.</p> : null}
              </div>
              <p className="text-xs leading-5 text-slate-500">Self-declared headers and client names are useful routing signals but are not verified provider identity. Verified attribution currently applies only to recognized provider egress. Directory discovery is not distinguishable from a custom connector unless the provider supplies a verifiable origin marker.</p>
            </CardContent>
      </Card>

      {hasActivity ? (
        <>
          <details className="group rounded-xl border border-slate-200 bg-white">
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-slate-900 marker:hidden">Frequently requested hostnames <span className="float-right text-slate-400 group-open:rotate-180">⌄</span></summary>
            <div className="overflow-x-auto border-t border-slate-100 px-4 pb-4">
          <table className="w-full min-w-[620px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-slate-500"><th className="py-2 pr-4">Hostname</th><th className="py-2 pr-4">Scan requests</th><th className="py-2 pr-4">All calls</th><th className="py-2">Last requested</th></tr></thead><tbody className="divide-y divide-slate-100">{dashboard.topHostnames.map((host) => <tr key={host.hostname}><td className="py-2 pr-4 font-mono text-xs text-slate-900">{host.hostname}</td><td className="py-2 pr-4">{number(host.scanRequests)}</td><td className="py-2 pr-4">{number(host.calls)}</td><td className="py-2">{formatAdminDateTime(host.lastRequestedAt)}</td></tr>)}</tbody></table>
          {dashboard.topHostnames.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No requested hostnames retained yet.</p> : null}
            </div>
          </details>

        </>
      ) : null}

      <Card className="border-slate-200 bg-white">
        <CardHeader className="pb-2">
          <CardTitle>MCP growth funnel</CardTitle>
          <p className="mt-1 text-sm text-slate-500">Privacy-separated hosted activation stages for {dashboard.snapshot.label.toLowerCase()}. Marketplace Light omits activation identifiers and is summarized in its agreement activity view. Landing-page visits and setup clicks remain aggregate first-party analytics.</p>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {[
              { label: "Initialized", value: dashboard.activation.initialized, detail: "opaque sessions" },
              { label: "Tools listed", value: dashboard.activation.toolsListed, detail: "opaque sessions" },
              { label: "First tool", value: dashboard.activation.firstTool, detail: "opaque sessions" },
              { label: "Scan requested", value: dashboard.activation.scanRequested, detail: "opaque sessions" },
              { label: "Completed scans", value: dashboard.growth.completedScans, detail: "distinct scans" },
              { label: "Bundle retrieved", value: dashboard.growth.bundleRetrievals, detail: "activated identities" },
              { label: "Repeat use", value: dashboard.growth.repeatActors7d, detail: `7d actors · ${number(dashboard.growth.repeatActors30d)} in 30d` },
            ].map((stage) => (
              <div className="rounded-xl border border-slate-200 px-3 py-3" key={stage.label}>
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">{stage.label}</p>
                <p className="mt-1 text-2xl font-semibold text-slate-950">{number(stage.value)}</p>
                <p className="mt-1 text-xs text-slate-500">{stage.detail}</p>
              </div>
            ))}
          </div>
          <p className="text-xs leading-5 text-slate-500">Repeat use counts measurable opaque actors active on at least two distinct UTC days. It excludes known internal QA, canary, and Mac mini scan-bot traffic; it is not an installation count. Marketplace impressions and installs remain unavailable unless a provider supplies aggregate reporting.</p>
        </CardContent>
      </Card>
      <McpThrottleReminder /></> : <><AdminOperationalSnapshot
        ariaLabel={`MCP request trend: ${number(dashboard.metrics.invocations)} requests during ${dashboard.snapshot.label.toLowerCase()}`}
        basePath="/app/admin/mcp"
        breakdown={surfaces.map((surface) => { const row = dashboard.surfaces.find((item) => item.surface === surface); return { label: surfaceLabels[surface], value: number(row?.calls ?? 0), detail: `${number(row?.sessions ?? 0)} sessions · ${number(row?.actors ?? 0)} actors · ${number(row?.errors ?? 0)} execution errors · ${number(row?.invalidRequests ?? 0)} invalid requests · ${number(row?.scanLimited ?? 0)} scan limited`, href: snapshotHref({ surface }) }; })}
        breakdownColumns="md:grid-cols-3"
        health={adminOperationalSnapshotHealth(dashboard.newestAt, activeSnapshotPeriod as AdminMcpSnapshotPeriod)}
        metrics={summaryMetrics}
        period={activeSnapshotPeriod as AdminMcpSnapshotPeriod}
        rates={rateMetrics}
        searchParams={resolved}
        subtitle={`All hosted MCP entrypoints · ${dashboard.snapshot.label}${activeSnapshotPeriod === "1y" ? ` · ordinary events: ${dashboard.retention.days}d; Marketplace events: indefinite` : ""}`}
        trend={dashboard.trend.map((bucket, index) => ({ key: `${bucket.label}:${index}`, label: bucket.label, value: bucket.invocations, title: `${bucket.label}: ${bucket.invocations} requests, ${bucket.errors} execution errors, ${bucket.invalidRequests} invalid requests, ${bucket.scanLimited} scan limited, ${bucket.quotaLimited} quota limited`, className: bucket.errors > 0 ? "bg-rose-400 hover:bg-rose-500" : bucket.quotaLimited > 0 ? "bg-amber-400 hover:bg-amber-500" : undefined }))}
        trendTotal={dashboard.snapshot.label}
      /></>;
  }
  async function UsageLedger() {
    const eventPage = await eventPagePromise;
    const pageCount = Math.max(1, Math.ceil(eventPage.totalCount / pageSize));
    const toolOptions = Array.from(new Set([activeTool, ...certScoreMcpToolContracts.map(tool => tool.name), ...eventPage.items.map(event => event.tool_name)].filter(Boolean))).sort();
    return <><Card className="min-w-0 overflow-hidden border-slate-200 bg-white">
        <CardHeader className="pb-2">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <CardTitle>MCP request activity</CardTitle>
              <p className="mt-1 text-sm text-slate-500">Every retained tool request across hosted MCP entrypoints.</p>
            </div>
            <p className="text-sm text-slate-500">{number(eventPage.totalCount)} matching requests</p>
          </div>
        </CardHeader>
        <AdminTableRefreshBoundary basePath="/app/admin/mcp" label="Refreshing MCP requests">
        <CardContent className="min-w-0 space-y-3 pt-0">
          <AdminScansFilterForm basePath="/app/admin/mcp" clearHref="/app/admin/mcp" hasFilters={hasFilters} submitFirst>
            {activeClient ? <input name="client" type="hidden" value={activeClient} /> : null}
            <input name="snapshot" type="hidden" value={activeSnapshotPeriod} />
            <input name="toolPeriod" type="hidden" value={activeToolPeriod} />
            <input name="sourcePeriod" type="hidden" value={activeSourcePeriod} />
            <input name="traffic" type="hidden" value={trafficScope} />
            <input aria-label="Filter MCP requests by hostname, scan ID, request ID, opaque ID, tool, client, or error" className="h-10 min-w-[24rem] flex-[1_1_28rem] rounded-lg border border-slate-300 bg-white px-3 text-sm" defaultValue={activeQuery} name="q" placeholder="Hostname, scan ID, request ID, session, actor, client, error" />
            <select aria-label="Filter MCP requests by entrypoint" className="h-10 w-[10.5rem] shrink-0 rounded-lg border border-slate-300 bg-white px-2 text-xs" defaultValue={activeSurface ?? ""} name="surface"><option value="">Any entrypoint</option>{surfaces.map((surface) => <option key={surface} value={surface}>{surfaceLabels[surface]}</option>)}</select>
            <select aria-label="Filter MCP requests by caller provider" className="h-10 w-[9.5rem] shrink-0 rounded-lg border border-slate-300 bg-white px-2 text-xs" defaultValue={activeSource ?? ""} name="source"><option value="">Any provider</option>{sources.map((source) => <option key={source} value={source}>{source === "unknown" ? "Unattributed" : formatLabel(source)}</option>)}</select>
            <select aria-label="Filter MCP requests by caller product" className="h-10 w-[9.5rem] shrink-0 rounded-lg border border-slate-300 bg-white px-2 text-xs" defaultValue={activeProduct ?? ""} name="product"><option value="">Any product</option>{products.map((product) => <option key={product} value={product}>{formatLabel(product)}</option>)}</select>
            <select aria-label="Filter MCP requests by attribution confidence" className="h-10 w-[9.5rem] shrink-0 rounded-lg border border-slate-300 bg-white px-2 text-xs" defaultValue={activeConfidence ?? ""} name="confidence"><option value="">Any confidence</option>{confidenceLevels.map((confidence) => <option key={confidence} value={confidence}>{formatLabel(confidence)}</option>)}</select>
            <select aria-label="Filter MCP requests by tool" className="h-10 w-[13rem] shrink-0 rounded-lg border border-slate-300 bg-white px-2 text-xs" defaultValue={activeTool} name="tool"><option value="">Any tool</option>{toolOptions.map((tool) => <option key={tool} value={tool}>{tool}</option>)}</select>
            <select aria-label="Filter MCP requests by outcome" className="h-10 w-[8.5rem] shrink-0 rounded-lg border border-slate-300 bg-white px-2 text-xs" defaultValue={activeOutcome ?? ""} name="outcome"><option value="">Any outcome</option>{outcomes.map((outcome) => <option key={outcome} value={outcome}>{formatLabel(outcome)}</option>)}</select>
            {[
              { name: "responseCategory", label: "Response category", value: activeResponseCategory, options: MCP_RESPONSE_CATEGORIES },
              { name: "agentNextStep", label: "Agent next step", value: activeAgentNextStep, options: MCP_AGENT_NEXT_STEPS },
              { name: "failureSource", label: "Failure source", value: activeFailureSource, options: MCP_FAILURE_SOURCES },
              { name: "responseCapture", label: "Response capture", value: activeResponseCapture, options: MCP_RESPONSE_CAPTURE_OPTIONS },
            ].map(filter => <select key={filter.name} name={filter.name} aria-label={`Filter MCP requests by ${filter.label.toLowerCase()}`} className="h-10 w-[10rem] shrink-0 rounded-lg border border-slate-300 bg-white px-2 text-xs" defaultValue={filter.value ?? ""}><option value="">Any {filter.label.toLowerCase()}</option>{Object.entries(filter.options).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>)}
            <select aria-label="Filter MCP requests by scan decision" className="h-10 w-[9rem] shrink-0 rounded-lg border border-slate-300 bg-white px-2 text-xs" defaultValue={activeDecision ?? ""} name="decision"><option value="">Any decision</option>{scanDecisions.map((decision) => <option key={decision} value={decision}>{formatLabel(decision)}</option>)}</select>
            <select aria-label="Filter MCP requests by time span" className="h-10 w-[8.5rem] shrink-0 rounded-lg border border-slate-300 bg-white px-2 text-xs" defaultValue={activeTimeSpan} name="timeSpan">{timeSpans.map((timeSpan) => <option key={timeSpan} value={timeSpan}>{timeSpan === "all" ? "All retained" : timeSpan === "4h" ? "Past 4 hours" : timeSpan === "6h" ? "Past 6 hours" : timeSpan === "12h" ? "Past 12 hours" : timeSpan === "24h" ? "Past 24 hours" : timeSpan === "7d" ? "Past 7 days" : "Past 30 days"}</option>)}</select>
          </AdminScansFilterForm>

          {activeClient ? <p className="text-sm text-sky-800">Exact client: {activeClient}. <Link className="underline" href={mcpClientHref("discovery", { clientName: activeClient, surface: activeSurface, source: activeSource, traffic: trafficScope, period: activeTimeSpan })} prefetch={false}>View discovery</Link></p> : null}

          <p className="text-xs text-slate-500">Caller IDs are correlation hints, not verified unique agents. Counts cover the preceding 5/10/60 minutes and 24 hours as of each request, including that call, across all tools and outcomes in the selected traffic scope. Open Request details for tool arguments and any explicitly shared question. Original chat conversations are not received. Response columns summarize captured guidance from that request, not confirmed client receipt. Missing capture is shown as Not recorded; full safe text remains in Request details.</p>

          <McpCaptureDiagnostics />
          <PaginationControls basePath="/app/admin/mcp" itemLabel="MCP requests" page={page} pageCount={pageCount} pageSize={pageSize} searchParams={{ ...responseFilters, client: activeClient, q: activeQuery, surface: activeSurface, source: activeSource, product: activeProduct, confidence: activeConfidence, tool: activeTool, outcome: activeOutcome, decision: activeDecision, timeSpan: activeTimeSpan, snapshot: activeSnapshotPeriod, toolPeriod: activeToolPeriod, sourcePeriod: activeSourcePeriod, traffic: trafficScope }} showPageJump totalCount={eventPage.totalCount} visibleCount={eventPage.items.length} />

          <div className="w-full max-w-full overflow-x-auto overscroll-x-contain rounded-xl border border-slate-200">
            <table className="table-fixed text-left text-xs" style={{ width: "4450px", minWidth: "4450px" }}>
              <colgroup>
                <col style={{ width: "140px" }} /><col style={{ width: "105px" }} /><col style={{ width: "230px" }} /><col style={{ width: "150px" }} /><col style={{ width: "180px" }} />
                <col style={{ width: "140px" }} /><col style={{ width: "145px" }} /><col style={{ width: "150px" }} /><col style={{ width: "185px" }} /><col style={{ width: "155px" }} /><col style={{ width: "300px" }} />
                <col style={{ width: "70px" }} /><col style={{ width: "65px" }} /><col style={{ width: "55px" }} />
                <col style={{ width: "170px" }} /><col style={{ width: "80px" }} /><col style={{ width: "115px" }} />
                <col style={{ width: "205px" }} /><col style={{ width: "140px" }} /><col style={{ width: "150px" }} />
                <col style={{ width: "80px" }} /><col style={{ width: "140px" }} /><col style={{ width: "120px" }} /><col style={{ width: "65px" }} />
                <col style={{ width: "110px" }} /><col style={{ width: "75px" }} /><col style={{ width: "170px" }} />
                <col style={{ width: "120px" }} /><col style={{ width: "200px" }} /><col style={{ width: "180px" }} />
                <col style={{ width: "190px" }} /><col style={{ width: "70px" }} />
              </colgroup>
              <thead className="sticky top-0 z-20 bg-slate-50 text-[10px] uppercase tracking-[0.08em] text-slate-500">
                <tr>{[
                  { label: "Call result", className: "sticky left-0 z-30 bg-slate-50" }, { label: "Requested" }, { label: "Page" }, { label: "Requester / caller IP" }, { label: "Client / channel" },
                  { label: "Response at call time" }, { label: "Agent next step" }, { label: "Retry" }, { label: "Failure source" }, { label: "Entrypoint" }, { label: "Caller activity" }, { label: "Tranco" }, { label: "Score" }, { label: "Top" },
                  { label: "Privacy / CMP" }, { label: "A/R/O" }, { label: "Access" }, { label: "Transparency" }, { label: "Transport" }, { label: "Runtime" },
                  { label: "Time" }, { label: "Caller attribution" }, { label: "Current scan outcome" }, { label: "From" }, { label: "Freshness" }, { label: "Language" }, { label: "Industry" },
                  { label: "Mode" }, { label: "Usage" }, { label: "Scan ID" }, { label: "Scanner egress" },
                  { label: "Open", className: "sticky right-0 z-30 bg-slate-50" },
                ].map(({ label, className }) => <th className={`border-b border-slate-200 px-2.5 py-1.5 font-semibold ${className ?? ""}`} key={label}>{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
                {eventPage.items.map((event) => {
                  const limitationLabel = mcpScanLimitationLabel(event);
                  const validationLabel = mcpRequestValidationLabel(event);
                  const invalidRequest = validationLabel !== null;
                  const outcome = invalidRequest
                    ? { dot: "bg-amber-400", label: "Invalid request", text: "text-amber-700" }
                    : outcomePresentation(event.outcome);
                  const linkedScanId = invalidRequest ? null : event.scan_id;
                  const requested = formatRequestedDateTime(event.occurred_at);
                  const scanHref = getAdminAuthenticatedScanHref(linkedScanId);
                  const matrix = event.evidence_matrix;
                  const marker = event.scan_from ? getScanFromMarkerInput(event.scan_from) : null;
                  return (
                    <tr className="group h-[52px] leading-4 hover:bg-slate-50/70" key={event.event_id}>
                      <td className="sticky left-0 z-10 bg-white px-2.5 py-1.5 group-hover:bg-slate-50"><span className={`inline-flex max-w-full items-center gap-1.5 overflow-hidden whitespace-nowrap font-semibold ${outcome.text}`}><span aria-hidden="true" className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${outcome.dot}`} />{outcome.label}</span>{event.error_code ? <p className="mt-0.5 truncate text-[10px] text-slate-500" title={event.error_code}>{validationLabel ?? limitationLabel ?? event.error_code}</p> : null}</td>
                      <td className="px-2.5 py-1.5 text-[10px] leading-4" title={formatAdminDateTime(event.occurred_at)}><p>{requested.date}</p><p className="text-slate-500">{requested.time}</p></td>
                      <td className="px-2.5 py-1.5"><p className="truncate font-semibold leading-4 text-slate-900" title={requestedResourceLabel(event)}>{requestedResourceLabel(event)}</p><McpRequestDetails event={event} traffic={trafficScope} period={activeTimeSpan} /></td>
                      <td className="px-2.5 py-1.5"><p className="truncate font-mono text-[10px] font-medium text-slate-700" title={sourceIpLabel(event)}>{sourceIpLabel(event)}</p><p className="mt-0.5 truncate text-[10px] text-slate-400">{event.source_ip_source.replaceAll("_", " ")}</p></td>
                      <td className="px-2.5 py-1.5"><p className="truncate font-semibold text-slate-700" title={clientDetail(event)}>{event.client_name ? <Link className="hover:underline" href={mcpClientHref("discovery", { clientName: event.client_name, surface: event.surface, source: event.source, traffic: trafficScope, period: activeTimeSpan })} prefetch={false}>{clientDetail(event)}</Link> : clientDetail(event)}</p><McpCallerActivity event={event} traffic={trafficScope} period={activeTimeSpan}><p><strong>Client:</strong> {clientDetail(event)}</p><p><strong>Channel:</strong> {formatLabel(event.execution_channel)} · {formatLabel(event.client_family)}</p></McpCallerActivity></td>
                      <td className="px-2.5 py-1.5">{MCP_RESPONSE_CATEGORIES[event.response_category ?? "not_recorded"]}</td>
                      <td className="px-2.5 py-1.5">{MCP_AGENT_NEXT_STEPS[event.agent_next_step ?? "not_recorded"]}</td>
                      <td className="px-2.5 py-1.5">{event.response_retry ?? "Not recorded"}</td>
                      <td className="px-2.5 py-1.5">{MCP_FAILURE_SOURCES[event.failure_source ?? "not_recorded"]}</td>
                      <td className="px-2.5 py-1.5"><span className={`inline-flex max-w-full truncate whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-semibold ring-1 ${surfaceClass(event.surface)}`}>{surfaceLabels[event.surface]}</span><p className="mt-1 text-[10px] text-slate-500">{event.auth_class}</p></td>
                      <td className="px-2.5 py-1.5 text-[11px]"><McpContextOnDemand eventId={event.event_id} traffic={trafficScope} kind="caller" /></td>
                      <td className="px-2.5 py-1.5 font-medium text-slate-700">{event.tranco_rank ? `#${event.tranco_rank.toLocaleString()}` : "—"}</td>
                      <td className="px-2.5 py-1.5 font-semibold text-slate-900">{event.score !== null ? <><span>{event.score}</span><span className="text-[11px] font-normal text-slate-400">/100</span></> : "—"}</td>
                      <td className="px-2.5 py-1.5 font-semibold text-slate-900">{event.top_finding_count ?? "—"}</td>
                      <td className="px-2.5 py-1.5">{invalidRequest ? "—" : <><p className="flex gap-2 text-[10px]"><EvidenceCode code="Privacy" label="Privacy notice" result={matrix?.privacyConsent.privacyNotice ?? null} /><EvidenceCode code="CMP" label="CMP framework" result={matrix?.privacyConsent.cmp ?? null} /></p><p className="truncate text-[10px] text-slate-500" title={evidenceTitle("Consent mechanism", matrix?.privacyConsent.mechanism ?? null)}>Mechanism {matrix?.privacyConsent.cmpVendorName ?? (matrix?.privacyConsent.mechanism ? EVIDENCE_MARKS[matrix.privacyConsent.mechanism.status].mark : "·")}</p></>}</td>
                      <td className="px-2.5 py-1.5">{invalidRequest ? "—" : <><p className="flex gap-2 text-[10px]"><EvidenceCode code="A" label="Accept" result={matrix?.privacyConsent.accept ?? null} /><EvidenceCode code="R" label="Reject" result={matrix?.privacyConsent.reject ?? null} /><EvidenceCode code="O" label="Options" result={matrix?.privacyConsent.options ?? null} /></p><p className="truncate text-[10px] text-slate-400">Canonical controls</p></>}</td>
                      <td className="px-2.5 py-1.5 font-medium leading-4 text-slate-700"><span className="line-clamp-2 break-words">{accessLabel(event)}</span></td>
                      <td className="px-2.5 py-1.5">{invalidRequest ? "—" : <><EvidenceGroupCell aggregate={matrix?.transparency.aggregate ?? null} labels={TRANSPARENCY_LABELS} policyEvidence={matrix?.policyEvidence} results={matrix?.transparency.results ?? null} /></>}</td>
                      <td className="px-2.5 py-1.5">{invalidRequest ? "—" : <><EvidenceGroupCell aggregate={matrix?.transport.aggregate ?? null} labels={TRANSPORT_LABELS} results={matrix?.transport.results ?? null} /></>}</td>
                      <td className="px-2.5 py-1.5">{invalidRequest ? "—" : <><EvidenceGroupCell aggregate={matrix?.runtime.aggregate ?? null} labels={RUNTIME_LABELS} results={matrix?.runtime.results ?? null} /></>}</td>
                      <td className="px-2.5 py-1.5 font-medium text-slate-800">{invalidRequest ? null : <p>{scanElapsed(event.scan_elapsed_seconds)}</p>}<p className="text-[10px] text-slate-400">call {duration(event.duration_ms)}</p></td>
                      <td className="px-2.5 py-1.5"><span className={`inline-flex max-w-full truncate rounded-full px-1.5 py-0.5 text-[10px] font-semibold ring-1 ${sourceClass(event.source, event.source_attribution)}`}>{sourceLabel(event.source, event.source_attribution)}</span><McpDetailsPopup title="Caller attribution" trigger={formatLabel(event.caller_product)}><p>{sourceConfidenceLabel(event.source, event.attribution_confidence)}</p><p>Signals: {event.attribution_signals.join(", ") || "none"}</p><p>Ruleset: {event.attribution_ruleset_version}</p><p>Directory: {formatLabel(event.installation_origin)}</p></McpDetailsPopup></td>
                      <td className="px-2.5 py-1.5"><p className="truncate font-medium text-slate-700" title={invalidRequest ? "No scan started" : event.scan_outcome ?? "Not linked"}>{invalidRequest ? "No scan started" : formatLabel(event.scan_outcome ?? "Not linked")}</p><p className="mt-0.5 truncate text-[10px] text-slate-400">{invalidRequest ? "Invalid request" : `At call: ${formatLabel(event.scan_status ?? "not_recorded")}`}</p></td>
                      <td className="px-2.5 py-1.5" title={event.scan_from ? formatScanFromLabel(event.scan_from) : "Scan location not recorded"}>{marker ? <span aria-label={formatScanFromLabel(event.scan_from)} className="inline-flex items-center gap-1.5"><ScanFromMarker flag={"flag" in marker ? marker.flag : undefined} icon={"icon" in marker ? marker.icon : undefined} selected />{formatScanFromLabel(event.scan_from)}</span> : "—"}</td>
                      <td className="px-2.5 py-1.5"><span className="inline-flex max-w-full truncate whitespace-nowrap rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">{freshnessLabel(event.freshness)}</span></td>
                      <td className="px-2.5 py-1.5 font-medium uppercase text-slate-700">{event.primary_language ?? "—"}</td>
                      <td className="truncate px-2.5 py-1.5 text-slate-700" title={event.industry ?? undefined}>{event.industry ?? "—"}</td>
                      <td className="px-2.5 py-1.5"><span className={`inline-flex max-w-full truncate whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-semibold ring-1 ${decisionClass(event.scan_decision)}`}>{formatLabel(event.mode_detail ?? event.scan_decision)}</span><p className="mt-0.5 truncate text-[10px] text-slate-500">{event.mode_format ? formatLabel(event.mode_format) : provenanceLabel(event.target_provenance) ?? "MCP"}</p></td>
                      <td className="px-2.5 py-1.5" title={`request ${event.request_id} · event ${event.event_id}`}><p className="truncate font-mono text-[10px] font-semibold text-slate-900">{event.tool_name}</p><p className="mt-0.5 truncate text-[10px] text-slate-500">{invalidRequest ? "Invalid request" : formatLabel(event.transport_outcome)} · {event.quota_outcome === "allowed" ? "No rate limit reported" : formatLabel(event.quota_outcome)}</p></td>
                      <td className="px-2.5 py-1.5"><p className="truncate font-mono text-[10px]" title={linkedScanId ?? undefined}>{linkedScanId ?? "—"}</p><p className="mt-0.5 flex gap-1.5 text-[9px]">{linkedScanId ? <><Link className="text-sky-700 hover:underline" href={adminOperationalSnapshotHref("/app/admin/scans", { q: event.scan_id, traffic: trafficScope })} prefetch={false}>Scans</Link><Link className="text-sky-700 hover:underline" href={adminOperationalSnapshotHref("/app/admin/analytics", { q: event.scan_id, traffic: trafficScope })} prefetch={false}>Events</Link><Link className="text-sky-700 hover:underline" href={adminOperationalSnapshotHref("/app/admin/pulse", { q: event.scan_id, traffic: trafficScope })} prefetch={false}>API</Link></> : <Link className="text-sky-700 hover:underline" href={adminOperationalSnapshotHref("/app/admin/analytics", { q: event.request_id, traffic: trafficScope })} prefetch={false}>Events</Link>}</p></td>
                      <td className="px-2.5 py-1.5">{invalidRequest ? "—" : <><p className="truncate font-mono text-[10px] text-slate-700" title={event.scanner_egress_id ?? "Scanner egress not recorded"}>{event.scanner_egress_id ?? "Not recorded"}</p><p className="mt-0.5 truncate text-[10px] text-slate-400" title={event.scanner_egress_provider ?? undefined}>{event.scanner_egress_provider ?? "Outbound runtime"}</p></>}</td>
                      <td className="sticky right-0 z-10 border-l border-slate-100 bg-white px-2 py-1.5 text-center group-hover:bg-slate-50">{scanHref ? <Link aria-label={`Open scan ${event.scan_id}`} className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-white font-semibold text-sky-700" href={scanHref} prefetch={false}>→</Link> : <span className="text-slate-300">—</span>}</td>
                    </tr>
                  );
                })}
                {eventPage.items.length === 0 ? <tr><td className="px-4 py-10 text-center text-sm text-slate-500" colSpan={32}>No MCP requests match these filters.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </CardContent>
        </AdminTableRefreshBoundary>
      </Card></>;
  }
  return <div className="min-w-0 space-y-4">
    <McpPanelBoundary label="Operational snapshot"><Suspense fallback={<McpPanelLoading label="Operational snapshot" />}><UsageSummary /></Suspense></McpPanelBoundary>
    <McpPanelBoundary label="MCP request activity"><Suspense fallback={<McpPanelLoading label="MCP request activity" />}><UsageLedger /></Suspense></McpPanelBoundary>
    <details className="rounded-xl border bg-white p-4"><summary className="cursor-pointer font-semibold">Tool, source and growth analysis</summary>
      <McpPanelBoundary label="MCP analytics"><Suspense fallback={<McpPanelLoading label="MCP analytics" />}><UsageSummary details /></Suspense></McpPanelBoundary>
    </details>
  </div>;
}
