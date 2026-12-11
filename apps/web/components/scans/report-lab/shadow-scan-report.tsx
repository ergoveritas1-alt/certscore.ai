import { isServerScanFrom, normalizeScanFrom } from "@website-signal-risk-scanner/shared/scan-location";
import type { FullSiteJourneyInventory } from "../full-site-journey-inventory";
import { summarizeWithdrawalPages } from "../../../lib/scans/withdrawal-report";
import { projectPolicySurfaceStatus } from "../../../lib/scans/verified-policy-document-urls";
import { AdTechRequestDetails } from "../adtech-request-details";
import { projectAdTechRequestDetails } from "../../../lib/scans/adtech-request-details";
import { formatReportSeconds, formatReportSecondsRange, formatRetainedReportTiming } from "../../../lib/scans/report-time";
import { NoGoBrowserExtensionRecovery } from "../no-go-browser-extension-recovery";
import { signalSnapshotValueClass } from "../signal-snapshot-styles";
import { GpcProductEvidence } from "../gpc-product-evidence";
import { GpcVisitInventory } from "./gpc-visit-inventory";
import { retainedPolicyCoverage } from "../../../lib/scans/gdpr-snapshot-evidence";
import { consentChoicesRecap } from "../../../lib/scans/consent-choices-recap";
import { GdprEprivacyCoverageSummary, GdprEprivacyReview } from "../gdpr-eprivacy-review";
import { historicalPrivacyNoticePassages, HistoricalPrivacyNoticeRowDetails } from "../historical-privacy-notice-evidence";
import { GPC_CUSTOMER_RESULTS_ENABLED } from "../../../lib/scans/gpc-customer-policy";
import { EVIDENCE_SECTION_TITLES } from "../../../lib/scans/detailed-evidence-presentation";
import { AssessmentHighlightsText } from "../assessment-highlights-text";
import { EvidenceColumns } from "../evidence-columns";
import { detailedEvidenceLayout, type SharedEvidenceLink } from "./detailed-evidence-layout";
import { reportStatusLabel } from "../../../lib/scans/report-status-presentation";
import { scopeReportPresentation, reportSectionInFocus } from "../../../lib/scans/report-framework-scope";
import { DetailedEvidenceFinding } from "../detailed-evidence-finding";
import { policyFindingSummary } from "../detailed-evidence-copy";
import { AccessibilityEvidence, AccessibilitySnapshotContent } from "../accessibility-evidence";
import { ACCESSIBILITY_REPORT_LABEL, accessibilityIssueCountLabel } from "../../../lib/scans/accessibility-report";
import { EvidenceHeaderStatus, evidenceSectionRecap } from "../evidence-header-status";
import { EvidenceSectionHeader } from "../evidence-section-header";
import { ScanCompletedEvent } from "../../analytics/data-layer-events";
import { ScanProgressReportVisible } from "../scan-progress-report-visible";
import { ViewerTimestamp } from "../../time/viewer-timestamp";
import { FormDestinationEvidence } from "../form-destination-evidence";
import { CmsSecurityEvidence } from "../cms-security-evidence";
import { CmpDetails } from "../cmp-details";
import { cmpDetailsExperience } from "../../../lib/scans/cmp-audit-projection";
import { EvidenceJumpLink, ReportEvidenceHashNavigation } from "../evidence-jump-link";
import { SiteIntegrityEvidence } from "../site-integrity-evidence";
import { choicePathExecutionLabel, GPC_REQUEST_FINDINGS, gpcRequestFindingEvidence } from "@certscore/contracts";
import React, { Suspense } from "react";
import { RegulatoryReviewFocus, CaliforniaPrivacyWorkpaper, CaliforniaCoverageSummary, CaliforniaNoticeEvidence, CaliforniaVerifiedPrivacyControls } from "../regulatory-review-focus";
import { californiaPrivacyEvidence } from "../../../lib/scans/california-privacy-evidence";
import { resolveReportReviewFocus, reportUrlWithFocus, reviewFocusMismatchNote } from "../../../lib/scans/report-review-focus";
import { ReportCoverageTiming } from "../report-coverage-timing";
import { ReportPhaseEvidence } from "../report-phase-evidence";
import { SitewideEvidenceCard } from "../sitewide-evidence-card";
import { FullSiteIdentity } from "../full-site-identity";
import { FullSiteExecutiveSummary } from "../full-site-executive-summary";
import { ReportInventoryNavigation } from "../report-inventory-navigation";
import { GpcActivityComparison } from "../gpc-activity-comparison";
import { GpcObservedFacts } from "../gpc-observed-facts";
import { QUALIFYING_GPC_COLLECTION } from "../../../lib/scans/gpc-observed-facts";
import { getGpcReportSignal } from "../../../lib/scans/gpc-report-observations";
import { GpcSignalEvidence } from "../gpc-report-observations";
import { ConsentTrackingSummary, GpcInventoryContributors, GpcInventoryProvider, GpcInventoryRecap } from "../consent-tracking-summary";
import { buildConsentTrackingOverview, buildCrawlPageGpcTile, buildGpcTile } from "../../../lib/scans/consent-tracking-overview";
import { ReportPageEventTimeline } from "../report-page-event-timeline";
import { isAfterAcceptForm } from "../../../lib/scans/collection-surface-table-row";
import { SitePriorityReview } from "../site-priority-review";
import { CollectionSurfacesTable } from "../collection-surfaces-table";
import type { FullSiteScanNoticeData } from "../../dashboard/full-site-scan-notice";
import { afterClickCoverageLabel } from "../after-action-summary";
import { DisclosureChevron, StatusBadge, FindingRow, EvidenceTools } from "../report-finding-row";
import { describeSiteTechnology } from "@certscore/contracts";
import { FullSiteWorkspace, FullSiteReviewFocus, FullSiteTiming, FullSiteRegion, FullSiteScanDuration } from "../full-site-workspace";
import type { ReactNode } from "react";
import { reportEyebrow, reportSectionTitle } from "../report-typography";
import { InventorySortProvider, InventorySortHeader, InventorySortedBody } from "../inventory-sorting";
import { consolidateInventoryServices } from "./inventory-service-groups";
import { InventoryEvidenceLegend } from "../inventory-evidence-icon";
import { InventoryConfidenceDots, InventoryPurposeChip } from "../inventory-cell-formatting";
import { InventoryResourceProvider, InventoryResourceRow } from "../inventory-resource-details";
import { InventoryRowSummary as InventoryRowDetails } from "./inventory-row-summary";
import { SiteFooter } from "../../layout/site-footer";
import { SiteHeader } from "../../layout/site-header";
import { DomainScanForm } from "../../marketing/domain-scan-form";
import { AgentSummaryActions, ShareReportActions } from "../share-report-actions";
import { getScanFromMarkerInput, ScanFromMarker } from "../scan-from-icons";
import type { ServerScanFrom } from "../scan-from-select";
import { VendorBrandChip, VendorBrandLogo } from "../vendor-brand-chip";
import { CopyJsonButton } from "../copy-json-button";
import { InventoryNameDisclosure } from "../inventory-name-disclosure";
import { CompactRejectPathCard } from "../executive-summary-card";
import {
  buildRuntimeInventoryPurposeCounts,
  RuntimeInventorySummaryCard,
  RuntimeObservationTimeline,
} from "../runtime-observation-sections";
import { getGdprEprivacyPostureTone } from "../../../lib/scans/regulatory-coverage-score";
import { ReportPdfAccessProvider, ShadowReportShareMenu } from "./shadow-report-actions";
import { ExpandableExecutiveGrid } from "./expandable-executive-grid";
import { buildRuntimeInventoryCopyPayload } from "./inventory-table-copy";
import {
  describeIndustryBenchmarkDifference,
  getIndustryBenchmark,
} from "./industry-benchmark-data";
import { ShadowPolicyEvidenceViewer } from "./shadow-policy-evidence-viewer";
import { evidenceRowAnchor } from "../../../lib/scans/report-evidence-navigation";
import { gpcCollectionRecipients, gpcCardActivity } from "./gpc-report-projection";
import { getConsentControlSummaryLabel } from "./timeline-report-model";
import {
  SHADOW_PRIVACY_NOTICE_EVIDENCE,
  SHADOW_REPORT,
  SHADOW_REPORT_SOURCE_URL,
  type GpcResponseReportProjection,
  type ReportPhaseInventories,
  type ShadowEvidenceRow,
  type ShadowEvidenceStatus,
  type ShadowReportData,
  type TimelineReportData,
  type ShadowReportVariant
} from "./shadow-report-data";

type ShadowScanReportProps = {
  individualSelectionEvidence?: ReactNode;
  crawlPageId?: string;
  journeyInventory?: FullSiteJourneyInventory;
  afterDetailedEvidence?: ReactNode;
  header?: ReactNode;
  canExportPdf?: boolean;
  reviewFocus?: unknown;
  fullSiteNotice?: FullSiteScanNoticeData | null;
  allowRestrictedScanOptions?: boolean;
  defaultScanFrom?: ServerScanFrom;
  mode?: "authenticated" | "public";
  report?: TimelineReportData;
  phaseInventories?: Promise<ReportPhaseInventories>;
  variant: ShadowReportVariant;
};

const monoClass = "font-mono tabular-nums";

export function getGpcSnapshotLabel(status: GpcResponseReportProjection["assessment"]["status"]) {
  return status === "responsive" ? "Response observed" : status === "no_observable_response" ? "No response seen" : "Indeterminate";
}

function getGpcStatusPresentation(status: GpcResponseReportProjection["assessment"]["status"]) {
  if (status === "responsive") {
    return {
      label: "Response observed",
      tone: "border-sky-200 bg-sky-50 text-sky-800",
    };
  }
  if (status === "no_observable_response") {
    return {
      label: "No observable response",
      tone: "border-amber-200 bg-amber-50 text-amber-900",
    };
  }
  return {
    label: "Indeterminate · limited comparison coverage",
    tone: "border-zinc-300 bg-zinc-100 text-zinc-700",
  };
}

function GpcStatusBadge({ projection }: { projection: GpcResponseReportProjection }) {
  const presentation = getGpcStatusPresentation(projection.assessment.status);
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-1 text-[0.68rem] font-semibold uppercase ${presentation.tone}`}>
      {presentation.label}
    </span>
  );
}

function reportScanFrom(value: string): ServerScanFrom {
  const origin = normalizeScanFrom(value);
  return isServerScanFrom(origin) ? origin : "eu_ie";
}

function ReportCreatedAt({ scan }: { scan: ShadowReportData["scan"] }) {
  return scan.createdAtIso
    ? <ViewerTimestamp value={scan.createdAtIso} fallback={scan.createdAt} includeSeconds />
    : <>{scan.createdAt}</>;
}

function ReviewFocusCoverageNote({ report }: { report: Pick<ShadowReportData, "scan" | "reviewFocus"> }) {
  const focus = report.reviewFocus ?? resolveReportReviewFocus(undefined, report.scan.originCode);
  const note = reviewFocusMismatchNote(focus, report.scan.originCode,
    report.scan.execution?.egressVerification === "unverified",
    report.scan.execution?.egressVerification === "verified_starting_page");
  if (!note) return null;
  return <span className="mb-1 block max-w-3xl text-xs font-normal leading-5 text-amber-800">
    {note}
  </span>;
}

function ReportIdentity({
  allowRestrictedScanOptions = false,
  compact = false,
  defaultScanFrom,
  enhancedActions = false,
  workspaceIdentity = false,
  hideShare = false,
  mode = "public",
  report,
}: {
  allowRestrictedScanOptions?: boolean;
  compact?: boolean;
  defaultScanFrom?: ServerScanFrom;
  enhancedActions?: boolean;
  workspaceIdentity?: boolean;
  hideShare?: boolean;
  mode?: "authenticated" | "public";
  report: TimelineReportData;
}) {
  if (report.fullSite && !workspaceIdentity) return null;
  const visualEvidence = report.scan.visualEvidenceHref ?? null;
  if (workspaceIdentity) return <FullSiteIdentity
    scanId={report.scan.id} host={report.scan.host} url={report.scan.url}
    coverageNote={<ReviewFocusCoverageNote report={report} />} createdAt={<ReportCreatedAt scan={report.scan} />} duration={<FullSiteScanDuration />} visualEvidenceHref={visualEvidence}
    region={<span className="inline-flex items-center gap-2 rounded-md border border-zinc-300 bg-white px-2 py-1">{!report.scan.execution && <ScanFromMarker {...getScanFromMarkerInput(report.scan.originCode)} selected />}{report.scan.execution ? report.scan.origin : `Scanned from ${report.scan.origin}`}</span>}
    reviewFocusControl={<FullSiteReviewFocus />}
    actions={hideShare ? null : <ShadowReportShareMenu fullSite reportUrl={report.scan.reportUrl ?? SHADOW_REPORT_SOURCE_URL} scanId={report.scan.id} siteLabel={report.scan.host} />}
  />;
  return (
    <header className={compact ? "space-y-2" : "space-y-4"}>
      <div className={`flex flex-col gap-3 ${enhancedActions ? "sm:grid sm:grid-cols-2 sm:items-center sm:gap-x-4" : ""}`}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-medium text-zinc-500">
          {enhancedActions ? (
            <div className="[&_.app-raised-button]:!h-[1.625rem] [&_.app-raised-button]:!rounded-md [&_.app-raised-button]:!border [&_.app-raised-button]:!border-zinc-300 [&_.app-raised-button]:!bg-white [&_.app-raised-button]:!text-zinc-600 [&_.app-raised-button]:!shadow-none [&_.app-raised-button]:hover:!border-zinc-500 [&_.app-raised-button]:hover:!text-zinc-950">
              <ShareReportActions
                domainLabel={report.scan.host}
                scanId={report.scan.id}
                visualEvidenceHref={visualEvidence}
                visualEvidenceOnly
              />
            </div>
          ) : null}
          <FullSiteRegion><span className="inline-flex items-center gap-2 rounded-md border border-zinc-300 bg-white px-2 py-1">
            {!report.scan.execution && <ScanFromMarker {...getScanFromMarkerInput(report.scan.originCode)} selected />}
            {report.scan.execution ? report.scan.origin : `Scanned from ${report.scan.origin}`}
          </span></FullSiteRegion>
          {report.resultDisposition !== "no_go" && <ReportPostureSelector report={report} />}
          {workspaceIdentity ? <FullSiteTiming /> : null}
        </div>
        {enhancedActions && !workspaceIdentity ? (
          <ReportScanNext allowRestrictedScanOptions={allowRestrictedScanOptions} defaultScanFrom={defaultScanFrom} mode={mode} report={report} />
        ) : null}
      </div>
      <div className="min-w-0">
        <ReviewFocusCoverageNote report={report} />
        <p className="text-xs font-medium text-zinc-500"><ReportCreatedAt scan={report.scan} />{report.scan.duration !== "Unavailable" ? <span className="ml-2 tabular-nums">({report.scan.duration} scan)</span> : null}</p>
        <div className={`${compact ? "mt-1" : "mt-2"} flex items-center justify-between gap-3`}>
          <div className="flex min-w-0 items-center gap-2">
            <VendorBrandLogo
              className="!h-7 !w-7 translate-y-0.5 !rounded-md !border-zinc-200 !bg-zinc-50 !p-1 !shadow-sm"
              label={report.scan.host}
            />
            <h1 className={`${compact ? "text-2xl" : "text-3xl"} max-w-5xl break-words font-semibold text-zinc-950`}>
              {report.scan.host}
            </h1>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
          {!hideShare && (enhancedActions ? (
            <ShadowReportShareMenu
              fullSite={Boolean(report.fullSite)}
              reportUrl={report.scan.reportUrl ?? SHADOW_REPORT_SOURCE_URL}
              scanId={report.scan.id}
              siteLabel={report.scan.host}
            />
          ) : (
            <a
              className="inline-flex h-10 items-center gap-2 rounded-md bg-zinc-950 px-3 text-sm font-semibold text-white hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              href={SHADOW_REPORT_SOURCE_URL}
              rel="noreferrer"
              target="_blank"
            >
              Exact report <span aria-hidden="true">↗</span>
            </a>
          ))}
          </div>
        </div>
        <p className={`${monoClass} mt-2 hidden break-all text-xs text-zinc-500 sm:block`}>{report.scan.url}</p>
      </div>
    </header>
  );
}

export function ReportScanNext({ allowRestrictedScanOptions = false, defaultScanFrom, mode = "public", report }: { allowRestrictedScanOptions?: boolean; defaultScanFrom?: ServerScanFrom; mode?: "authenticated" | "public"; report: Pick<ShadowReportData, "scan" | "fullSite"> }) {
  return (
    <div className="shadow-scan-next w-full sm:max-w-[31rem] sm:justify-self-end [&_.scan-report-button]:!rounded-md [&_.scan-report-button]:!border-zinc-300 [&_.scan-report-button]:!bg-white [&_.scan-report-button]:!text-zinc-700 [&_.scan-report-button]:!shadow-none [&_.ui-button]:!rounded-md [&_.ui-button]:!border-sky-700 [&_.ui-button]:!bg-none [&_.ui-button]:!bg-sky-600 [&_.ui-button]:!text-white [&_.ui-button]:!shadow-[0_4px_12px_rgba(2,132,199,0.22)] [&_.ui-button]:disabled:!border-sky-300 [&_.ui-button]:disabled:!bg-sky-100 [&_.ui-button]:disabled:!text-sky-700 [&_.ui-button]:disabled:!opacity-100 [&_input]:!h-10 [&_input]:!rounded-md [&_input]:!border [&_input]:!border-zinc-300 [&_input]:!bg-white [&_input]:!pl-3 [&_input]:!text-sm [&_input]:!shadow-none [&_input]:focus:!border-zinc-500 [&_input]:focus:!ring-1 [&_input]:focus:!ring-zinc-200">
      <DomainScanForm
        allowLocalExtensionScan={mode === "authenticated"}
        allowRestrictedScanOptions={allowRestrictedScanOptions}
        buttonLabel="Scan"
        compact
        defaultScanFrom={defaultScanFrom ?? reportScanFrom(report.scan.originCode)}
        inputLabel="Scan another website"
        inputPlaceholder="Scan next website"
        mode="full"
        scanSource={mode === "authenticated" ? "dashboard" : "homepage"}
      />
    </div>
  );
}

function ReportPostureSelector({ report }: { report: Pick<ShadowReportData, "reviewFocus" | "scan" | "score" | "californiaScore"> }) {
  return <RegulatoryReviewFocus focus={report.reviewFocus ?? resolveReportReviewFocus(undefined, report.scan.originCode)}
    scores={{ gdpr_eprivacy: report.score.value, ccpa_cpra: report.californiaScore?.score }} />;
}

function ScoreScale({ compact = false, report }: { compact?: boolean; report: ShadowReportData }) {
  const californiaReview = report.reviewFocus === "ccpa_cpra";
  const score = californiaReview ? report.californiaScore?.score ?? null : report.score.value;
  const scoreColor = getGdprEprivacyPostureTone(score).ringColor;
  const priorityCount = report.findings.length;
  const assessment = priorityCount === 0
    ? "No priority issues"
    : priorityCount <= 2
      ? "Narrow review"
      : priorityCount <= 4
        ? "Targeted review"
        : "Broader review";
  const focusAreas = [...new Set(report.findings.map((finding) => finding.focus))].slice(0, 2);
  const focus = priorityCount === 0
    ? "No projected top findings in the retained evidence."
    : `${priorityCount} priority item${priorityCount === 1 ? "" : "s"}${focusAreas.length > 0 ? ` across ${focusAreas.join(" and ").toLowerCase()}` : ""}.`;
  return (
    <div className="flex items-center gap-4">
      <div
        aria-label={californiaReview ? score === null ? "California page score unavailable" : `California page score ${score} out of 100` : `${report.fullSite ? "Diagnostic score" : "Overall score"} ${score} out of 100`}
        className={`${compact ? "h-24 w-24" : "h-28 w-28"} relative flex shrink-0 items-center justify-center rounded-full p-2`}
        role="img"
        style={{ background: score === null ? "#e4e4e7" : `conic-gradient(${scoreColor} 0 ${score}%, #e4e4e7 ${score}% 100%)` }}
      >
        <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-white">
          <strong className={`${monoClass} text-3xl font-semibold leading-none text-zinc-950`}>{score ?? "—"}</strong>
          {score !== null ? <span className={`${monoClass} mt-1 text-[0.65rem] text-zinc-500`}>/100</span> : null}
        </div>
      </div>
      <div className="min-w-0 flex-1 border-l border-zinc-200 pl-4">
        {report.fullSite ? <p className="text-[0.68rem] font-semibold uppercase text-zinc-500">Site score</p> : null}
        <p className="mt-1 text-lg font-semibold leading-tight text-zinc-950">{assessment}</p>
        <p className="mt-2 text-xs leading-5 text-zinc-500">{californiaReview ? score === null ? "Verified California review coverage is unavailable." : `Bounded California risk signal${report.californiaScore?.coverage === "limited" ? " · limited coverage" : ""}; not a compliance grade.` : focus}</p>
      </div>
    </div>
  );
}

function CoverageBar({ detailed = false, report }: { detailed?: boolean; report: ShadowReportData }) {
  const coverage = report.coverage;
  const rowCount = Math.max(coverage.rows, 1);
  const segments = [
    { label: "Concern", value: coverage.concern, className: "bg-rose-500" },
    { label: "Partial", value: coverage.partial, className: "bg-amber-500" },
    { label: "Review", value: coverage.review, className: "bg-orange-400" },
    { label: "Context", value: coverage.contextual, className: "bg-sky-400" },
    { label: "Limited", value: coverage.limited, className: "bg-zinc-400" },
    { label: "Positive", value: coverage.positive, className: "bg-emerald-600" }
  ];

  return (
    <div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-100" role="img" aria-label="Checklist rating mix">
        {segments.map((segment) => (
          <span
            className={segment.className}
            key={segment.label}
            style={{ width: `${(segment.value / rowCount) * 100}%` }}
          />
        ))}
      </div>
      <div className={`mt-3 grid ${detailed ? "grid-cols-2 gap-3 sm:grid-cols-6" : "grid-cols-6 gap-1"}`}>
        {segments.map((segment) => (
          <div className={detailed ? "border-l-2 border-zinc-200 pl-3" : "min-w-0"} key={segment.label}>
            <p className={`${monoClass} text-sm font-semibold text-zinc-950`}>{segment.value}</p>
            <p className="truncate text-[0.65rem] font-medium text-zinc-500">{segment.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function RatingMix({ report, homepage = false }: { report: ShadowReportData; homepage?: boolean }) {
  const coverage = report.coverage;
  const segments = [
    { label: "concern", value: coverage.concern, color: "#e11d48" },
    { label: "partial", value: coverage.partial, color: "#d97706" },
    { label: reportStatusLabel("Needs review"), value: coverage.review, color: "#f59e0b" },
    { label: "positive", value: coverage.positive, color: "#10b981" },
    { label: "contextual", value: coverage.contextual, color: "#0ea5e9" },
    { label: "limited", value: coverage.limited, color: "#94a3b8" }
  ].filter((segment) => segment.value > 0);
  const summary = segments.map((segment) => `${segment.value} ${segment.label}`).join(", ");

  return (
    <div
      aria-label={`Checklist rating mix: ${summary}`}
      className="w-full max-w-[43rem] border-y border-zinc-200 py-3 lg:ml-auto"
    >
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-[0.68rem] font-semibold uppercase text-zinc-500">{report.accessibilityAudit ? "Privacy & security ratings" : homepage ? "Evidence Ratings" : "Rating mix"}{homepage ? <span className="ml-2 font-normal normal-case text-zinc-400">Starting page</span> : null}</p>
        <p className={`${monoClass} text-xs font-semibold text-zinc-800`}>{coverage.rows} rows</p>
      </div>
      <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-zinc-100" role="img">
        {segments.map((segment) => (
          <span
            aria-label={`${segment.value} ${segment.label}`}
            key={segment.label}
            style={{ backgroundColor: segment.color, width: `${(segment.value / coverage.rows) * 100}%` }}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-end gap-x-4 gap-y-1.5">
        {segments.map((segment) => (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[0.68rem] text-zinc-500" key={segment.label}>
            <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: segment.color }} />
            <span className={`${monoClass} font-semibold text-zinc-950`}>{segment.value}</span>
            <span>{segment.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function CompactMetrics({ report }: { report: ShadowReportData }) {
  const metrics = [
    { label: "Non-essential requests", value: report.metrics.nonEssentialRequests, note: "Pre-consent" },
    { label: "Non-essential cookies/storage", value: report.metrics.nonEssentialCookiesStorage, note: "Pre-consent" },
    { label: "Detected integrations", value: report.metrics.vendors, note: `${report.metrics.domains} domains` },
    { label: "Usable evidence", value: report.coverage.usableEvidence, note: `of ${report.coverage.rows} rows` }
  ];

  return (
    <dl className="grid grid-cols-2 border-y border-zinc-200 sm:grid-cols-4">
      {metrics.map((metric, index) => (
        <div className={`py-4 ${index % 2 === 0 ? "pr-4" : "border-l border-zinc-200 pl-4"} sm:border-l sm:px-5 sm:first:border-l-0 sm:first:pl-0`} key={metric.label}>
          <dt className="text-xs font-medium text-zinc-500">{metric.label}</dt>
          <dd className="mt-1 flex items-baseline gap-2">
            <span className={`${monoClass} text-2xl font-semibold text-zinc-950`}>{metric.value}</span>
            <span className="text-xs text-zinc-500">{metric.note}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ControlStatusGrid({ compact = false, report }: { compact?: boolean; report: ShadowReportData }) {
  const controls = [
    { label: "Accept", value: report.controls.accept },
    { label: "Reject", value: report.controls.reject },
    { label: "Options", value: report.controls.options }
  ].filter(control => report.crawlControlEvidence || control.value === "Observed" || control.value === "Not observed");
  if (report.consentControlsAvailable === false) return null;

  return (
    <div>
      {report.consentControlBehavior ? <p className="mb-3 text-xs leading-5 text-zinc-600">{report.consentControlBehavior}</p> : null}
      {controls.length > 0 ?
    <div className="grid grid-flow-col auto-cols-fr divide-x divide-zinc-200 overflow-hidden rounded-md border border-zinc-200 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
      {controls.map((control) => {
        const observed = control.value === "Observed";
        return (
        <div className={`${compact ? "px-2 py-2.5" : "px-4 py-4"} relative ${observed ? "bg-emerald-50/70" : "bg-white"}`} key={control.label}>
          <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${observed ? "bg-emerald-500" : "bg-zinc-200"}`} />
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className={`inline-flex ${compact ? "h-5 w-5" : "h-7 w-7"} shrink-0 items-center justify-center rounded-full text-xs font-bold ring-1 ring-inset ${observed ? "bg-emerald-600 text-white ring-emerald-600" : "bg-zinc-100 text-zinc-500 ring-zinc-200"}`}>
              {observed ? "✓" : "—"}
            </span>
            <span className={`${compact ? "text-[0.68rem]" : "text-sm"} font-semibold text-zinc-900`}>{control.label}</span>
          </div>
          <p className={`${compact ? "mt-2 text-[10px]" : "mt-3 text-xs"} font-medium ${observed ? "text-emerald-700" : "text-zinc-500"}`}>{control.value === "Unknown" ? "Unconfirmed" : control.value}</p>
        </div>
      )})}
    </div> : null}
    <p className="mt-1 text-[10px] text-slate-500">{report.crawlControlEvidence?.verifiedActions.length
      ? `Verified on this page during the ${report.crawlControlEvidence.verifiedActions.map(action => action === "accept" ? "Accept" : "Reject").join(" and ")} ${report.crawlControlEvidence.verifiedActions.length === 1 ? "test" : "tests"}.`
      : "Initial visit · first layer"}</p>
    </div>
  );
}

export function SignalSnapshot({ report, siteOverview = false }: { report: ShadowReportData; siteOverview?: boolean }) {
  const { policyRows, historicalNotice } = detailedEvidenceLayout(report);
  const policyCoverage = retainedPolicyCoverage(policyRows, historicalNotice, report.verifiedPolicyDocumentUrls);
  const visitRecap = consentChoicesRecap(report.cmpAudit, report.rejectVisitObservation);
  const consentControlSummary = report.crawlControlEvidence && Object.values(report.controls).every(value => value === "Unknown")
    ? "Unconfirmed" : getConsentControlSummaryLabel(report.controls);
  const consentCoverageLimited = Object.values(report.controls).some((value) => value === "Unknown");
  const consentVendor = report.consentVendor ?? (Object.values(report.controls).some(value => value === "Observed") ? "Mechanism observed; provider unidentified" : consentCoverageLimited ? "Not determined" : "Not identified");
  const consentPlatformDetail = report.consentVendor
    ? null
    : consentCoverageLimited
      ? "Consent inspection was incomplete or not representative, so platform identity was not determined."
      : "No consent-platform identity was retained in the completed scan context.";
  const privacyUrls = report.verifiedPolicyDocumentUrls ??
    [...new Set(report.gdprTransparencyRows.flatMap((row) => row.policyEvidence?.sourceUrl ? [row.policyEvidence.sourceUrl] : []))];
  const policySurfaceStatus = projectPolicySurfaceStatus(
    privacyUrls, report.policySurfaceLinkObserved, report.policySurfaceCoverage, report.retrievedUnconfirmedPolicyUrls,
  );
  const observedTransportRows = report.transportRows.filter((row) => row.status === "Observed").length;
  // Native disclosures can be toggled before hydration. Preserve the browser-owned open state.
  const signalRowClass = "group/signal border-b border-zinc-200 py-2";
  const signalSummaryClass = "flex cursor-pointer list-none items-center justify-between gap-3 text-xs leading-4 [&::-webkit-details-marker]:hidden";
  return (
    <div id="signal-snapshot" className="scroll-mt-6 border-t border-zinc-950" data-testid="executive-signal-snapshot">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h3 className="py-2 text-xs font-semibold uppercase text-zinc-500">Signal Snapshot{siteOverview ? <span className="ml-2 text-[10px] font-normal normal-case text-zinc-400">Homepage only</span> : null}</h3>
      </div>
      <div className="border-t border-zinc-200">
        <details suppressHydrationWarning className={signalRowClass}>
          <summary className={signalSummaryClass}>
            <span className="shrink-0 whitespace-nowrap text-xs font-medium text-zinc-500">Consent platform</span>
            <span className={`${signalSnapshotValueClass} min-w-0 flex-1`}>
              <VendorBrandLogo label={consentVendor} />
              <span className="truncate" title={consentVendor}>{consentVendor}</span>
              <DisclosureChevron className="text-zinc-400 group-open/signal:rotate-180" />
            </span>
          </summary>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <VendorBrandChip className="max-w-[13rem]" label={consentVendor} showMeta={false} />
            {consentPlatformDetail ? <p className="text-xs leading-5 text-zinc-600">{consentPlatformDetail}</p> : null}
            <EvidenceJumpLink targetId="cmp-details" className="basis-full text-xs">View {cmpDetailsExperience(report.cmpAudit, report.consentVendor).title} ↓</EvidenceJumpLink>
          </div>
        </details>
        {report.consentControlsAvailable !== false || visitRecap ? <details suppressHydrationWarning className={signalRowClass}>
          <summary className={signalSummaryClass}>
            <span className="text-xs font-medium text-zinc-500">Consent controls</span>
            <span className={`${signalSnapshotValueClass} min-w-0 !shrink text-right`}>{visitRecap?.text ?? consentControlSummary} <DisclosureChevron className="text-zinc-400 group-open/signal:rotate-180" /></span>
          </summary>
          {report.consentControlsAvailable !== false && <div className="mt-3"><p className="mb-2 text-xs font-semibold text-zinc-600">Consent choices</p><ControlStatusGrid compact report={report} /></div>}
          {visitRecap && <EvidenceJumpLink targetId={visitRecap.targetId} className="mt-3 inline-block text-xs">View consent evidence ↓</EvidenceJumpLink>}
          {report.acceptPath ? (
            <div className="mt-3" data-testid="timeline-accept-path-card">
              <CompactAcceptPathCard projection={report.acceptPath} />
            </div>
          ) : null}
          {report.rejectPath ? (
            <div className="mt-3" data-testid="timeline-reject-path-card">
              <CompactRejectPathCard projection={report.rejectPath} />
            </div>
          ) : null}
        </details> : null}
        <details suppressHydrationWarning className={signalRowClass}>
          <summary className={signalSummaryClass}>
            <span className="text-xs font-medium text-zinc-500">Policy surfaces</span>
            <span className={signalSnapshotValueClass}><span>{policySurfaceStatus.label}</span><DisclosureChevron className="text-zinc-400 group-open/signal:rotate-180" /></span>
          </summary>
          <ul className={`${monoClass} mt-3 space-y-2 break-all text-[0.68rem] leading-5 text-zinc-600`}>
            {privacyUrls.length > 0 ? privacyUrls.map((url) => <li key={url}>{url}</li>) : (
              <li>
                {policySurfaceStatus.detail}
                {report.retrievedUnconfirmedPolicyUrls?.map(url => <span className="block" key={url}>{url}</span>)}
              </li>
            )}
          </ul>
        </details>
        {(report.reviewFocus ?? resolveReportReviewFocus(undefined, report.scan.originCode)) === "ccpa_cpra" ? <CaliforniaCoverageSummary optOutSurfaces={report.optOutSurfaces} optOutPresence={report.californiaOptOutPresence} frictionlessGpcException={report.californiaFrictionlessGpcException?.assessment.scanId === report.scan.id ? report.californiaFrictionlessGpcException : null} policyChoiceMethods={report.californiaPolicyChoiceMethods?.scanId === report.scan.id ? report.californiaPolicyChoiceMethods : null} coverage={report.californiaScore?.reviewCoverage} choicePresence={report.californiaChoicePresence?.scanId === report.scan.id ? report.californiaChoicePresence : null} /> : <GdprEprivacyCoverageSummary rows={report.gdprTransparencyRows} policyUrls={privacyUrls} retained={policyCoverage} policySurfaceCoverage={report.policySurfaceCoverage} policySurfaceLinkObserved={report.policySurfaceLinkObserved} />}
        <details suppressHydrationWarning className={signalRowClass}>
          <summary className={signalSummaryClass}>
            <span className="text-xs font-medium text-zinc-500">Transport security</span>
            <span className={signalSnapshotValueClass}><span>{observedTransportRows} of {report.transportRows.length} observed</span><DisclosureChevron className="text-zinc-400 group-open/signal:rotate-180" /></span>
          </summary>
          <ul className="mt-3 space-y-2 text-xs leading-5 text-zinc-600">
            {report.transportRows.map((row) => (
              <li className="flex items-center gap-2" key={row.id}>
                <span aria-hidden="true" className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[0.65rem] font-bold ring-1 ring-inset ${row.status === "Observed" ? "bg-emerald-600 text-white ring-emerald-600" : "bg-zinc-100 text-zinc-500 ring-zinc-200"}`}>{row.status === "Observed" ? "✓" : "—"}</span>
                <span>{row.title}</span>
              </li>
            ))}
          </ul>
        </details>
        {report.accessibilityAudit ? (
          <details suppressHydrationWarning className={signalRowClass} data-testid="accessibility-audit-status">
            <summary className={signalSummaryClass}>
              <span className="text-xs font-medium text-zinc-500">{ACCESSIBILITY_REPORT_LABEL}</span>
              <span className={signalSnapshotValueClass}>
                {accessibilityIssueCountLabel(report.accessibilityAudit)}
                <DisclosureChevron className="text-zinc-400 group-open/signal:rotate-180" />
              </span>
            </summary>
            <AccessibilitySnapshotContent audit={report.accessibilityAudit} observation={report.accessibilityEvidence} />
          </details>
        ) : null}
      </div>
    </div>
  );
}

function BenchmarkComparison({ report, compact = false }: { report: ShadowReportData; compact?: boolean }) {
  const benchmarkLabel = report.scan.benchmark.replace(/\s+\(likely [^)]+\)\s*$/i, "");
  const benchmark = getIndustryBenchmark(report.scan.benchmark);
  const rows = [
    {
      average: benchmark?.averageNonEssentialRequests ?? null,
      label: "Non-essential requests",
      site: report.metrics.nonEssentialRequests,
    },
    {
      average: benchmark?.averageNonEssentialCookiesStorage ?? null,
      label: "Non-essential cookies/storage",
      site: report.metrics.nonEssentialCookiesStorage,
    },
  ];

  if (compact) return <div data-testid="compact-homepage-benchmark">
    <p className="text-[10px] font-semibold uppercase tracking-wide text-sky-800" title={benchmarkLabel}>Homepage benchmark <span className="font-normal normal-case text-zinc-500">· non-essential</span></p>
    <div className="mt-2 grid grid-cols-2 gap-3">{rows.map(row => <div key={row.label}>
      <div className="flex items-baseline justify-between gap-2 text-[11px]"><span className="text-zinc-600">{row.label === "Non-essential requests" ? "Requests" : "Storage"}</span><span className="shrink-0 tabular-nums text-zinc-900"><strong>{row.site}</strong><span className="text-zinc-500"> / {row.average?.toFixed(1) ?? "—"} avg</span></span></div>
      <div className="relative mt-1 h-1 rounded-full bg-zinc-100" aria-hidden="true"><span className="absolute inset-y-0 left-0 rounded-full bg-sky-500" style={{width: `${row.site / (Math.max(row.site, row.average ?? 0, 1) * 1.1) * 100}%`}} />{row.average !== null ? <span className="absolute -top-0.5 h-2 w-px bg-zinc-700" style={{left:`${row.average / (Math.max(row.site,row.average,1)*1.1)*100}%`}} /> : null}</div>
    </div>)}</div>
  </div>;

  return (
    <div className="border-l-4 border-sky-500 pl-4" data-testid="industry-benchmark-comparison">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <p className="text-xs font-semibold uppercase leading-4 text-zinc-500">Industry benchmark</p>
        <p className="text-sm font-semibold leading-4 text-zinc-800">{benchmarkLabel}</p>
      </div>
      <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
        {rows.map((row) => {
          if (row.average === null) return (
            <div className="rounded-md border border-zinc-200 bg-white p-2" key={row.label}>
              <p className="min-h-8 text-xs font-medium leading-4 text-zinc-700">{row.label}</p>
              <p className="mt-1 text-[0.68rem] leading-4 text-zinc-500">Site <strong className={`${monoClass} ml-1 text-sm text-zinc-950`}>{row.site}</strong></p>
              <p className="mt-2 text-[0.65rem] leading-4 text-zinc-500">Benchmark unavailable</p>
            </div>
          );
          const scaleMax = Math.max(row.site, row.average ?? 0, 1) * 1.1;
          const siteWidth = row.site === 0 ? 0 : Math.max(6, Math.min(100, (row.site / scaleMax) * 100));
          const averageLeft = row.average === null ? null : Math.max(0, Math.min(100, (row.average / scaleMax) * 100));
          return (
            <div className="rounded-md border border-zinc-200 bg-white p-2" key={row.label}>
              <p className="min-h-8 text-xs font-medium leading-4 text-zinc-700">{row.label}</p>
              <div className="mt-1 flex items-end justify-between gap-3 text-[0.68rem] leading-4 text-zinc-500">
                <span>Site <strong className={`${monoClass} ml-1 text-sm text-zinc-950`}>{row.site}</strong></span>
                <span>Industry avg <strong className={`${monoClass} ml-1 text-sm text-zinc-800`}>{row.average?.toFixed(1) ?? "N/A"}</strong></span>
              </div>
              <div
                aria-label={`${row.label}: site ${row.site}; industry average ${row.average?.toFixed(1) ?? "unavailable"}`}
                className="relative mt-1.5 h-2 rounded-full bg-zinc-200"
                role="img"
              >
                <span className="absolute inset-y-0 left-0 rounded-full bg-sky-500" style={{ width: `${siteWidth}%` }} />
                {averageLeft === null ? null : (
                  <span className="absolute -inset-y-1 w-0.5 rounded-full bg-zinc-800" style={{ left: `${averageLeft}%` }} title={`Industry average ${row.average?.toFixed(1)}`} />
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[0.65rem] leading-4">
                <span className="inline-flex items-center gap-1 text-zinc-500"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-sky-500" />Site</span>
                <span className="inline-flex items-center gap-1 text-zinc-500"><span aria-hidden="true" className="h-3 w-0.5 bg-zinc-800" />Industry avg</span>
                <span className="font-semibold text-zinc-700">{row.average === null ? "Benchmark unavailable" : describeIndustryBenchmarkDifference(row.site, row.average)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EvidenceIndexRows({ rows, sharedEvidence = {} }: { rows: readonly ShadowEvidenceRow[]; sharedEvidence?: Record<string, SharedEvidenceLink> }) {
  if (!rows.length) return null;
  return (
    <div className="mt-3 divide-y divide-zinc-200 border-t border-zinc-200">
      {rows.map((row) => sharedEvidence[row.id] ? (
        <div id={evidenceRowAnchor(row.id)} key={row.id} data-shared-evidence-target={sharedEvidence[row.id]!.targetId} className={sharedEvidence[row.id]!.showLink === false ? "scroll-mt-6 !border-0" : "scroll-mt-6 py-2"}>
          {sharedEvidence[row.id]!.showLink !== false ? <EvidenceJumpLink targetId={sharedEvidence[row.id]!.targetId} className="text-xs">{sharedEvidence[row.id]!.label} ↓</EvidenceJumpLink> : null}
        </div>
      ) : (
        <DetailedEvidenceFinding key={row.id} id={evidenceRowAnchor(row.id)} title={row.title} summary={row.summary} assessmentStatus={row.status}
          badge={<StatusBadge status={row.status} />} canonicalEvidenceJson={row.canonicalEvidenceJson}
          correctionSteps={row.correctionSteps} evidenceJson={row.evidenceJson} evidenceRefs={row.evidenceRefs} />
      ))}
    </div>
  );
}

function EvidenceCoverageNote({ children }: { children: ReactNode }) {
  return <div className="mt-3 space-y-1 rounded-md bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-700">{children}</div>;
}

function FindingsList({ dense = false, priority = false, report }: { dense?: boolean; priority?: boolean; report: ShadowReportData }) {
  report = scopeReportPresentation(report);
  return (
    <div className="border-t border-zinc-950">
      {report.findings.map((finding) => <FindingRow dense={dense} finding={finding} key={finding.id} priority={priority} reviewFocus={report.reviewFocus ?? resolveReportReviewFocus(undefined, report.scan.originCode)} />)}
    </div>
  );
}

function HorizontalTimeline({ dominant = false, report }: { dominant?: boolean; report: ShadowReportData }) {
  return <RuntimeObservationTimeline dominant={dominant} events={report.timeline} />;
}

function CompactAcceptPathCard({ projection }: { projection: NonNullable<ShadowReportData["acceptPath"]> }) {
  const presentation = projection.state === "review_signal"
    ? {
        badge: "Review signal",
        badgeTone: "border-amber-300 bg-amber-50 text-amber-900",
        cardTone: "border-amber-200 bg-gradient-to-b from-white to-amber-50/70",
      }
    : projection.state === "activity_observed"
      ? {
          badge: "Activity observed",
          badgeTone: "border-sky-300 bg-sky-50 text-sky-800",
          cardTone: "border-sky-200 bg-gradient-to-b from-white to-sky-50/70",
        }
      : projection.state === "no_activity_observed"
        ? {
            badge: "No activity observed",
            badgeTone: "border-zinc-300 bg-zinc-50 text-zinc-700",
            cardTone: "border-zinc-200 bg-gradient-to-b from-white to-zinc-50/90",
          }
        : {
            badge: afterClickCoverageLabel(projection.afterClickCoverage),
            badgeTone: "border-zinc-300 bg-zinc-100 text-zinc-700",
            cardTone: "border-zinc-200 bg-gradient-to-b from-white to-zinc-50/90",
          };
  const context = [
    projection.observationWindowMs !== null ? `${formatReportSeconds(projection.observationWindowMs)} maximum` : null,
    projection.resolverMethod === "tcf_api_cmp_registry_recipe"
      ? "TCF + CMP registry resolver"
      : projection.resolverMethod
        ? "Deterministic resolver"
        : null,
  ].filter((value): value is string => Boolean(value));

  return (
    <div
      className={`rounded-[1rem] border px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_7px_rgba(15,23,42,0.06)] ${presentation.cardTone}`}
      data-accept-path-state={projection.state}
      data-testid="executive-accept-path-card"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase leading-[10px] tracking-[0.16em] text-slate-500">After Accept</p>
        {projection.execution?.status !== "succeeded" ? (
          <span className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] ${presentation.badgeTone}`}>{projection.execution ? choicePathExecutionLabel(projection.execution) : presentation.badge}</span>
        ) : null}
      </div>
      <p className="mt-1 text-xs font-semibold leading-4 text-slate-950">{projection.label}</p>
      {projection.note ? <p className="mt-1 text-[11px] leading-4 text-slate-600">{projection.note}</p> : null}
      {context.length > 0 ? <p className="mt-1 text-[10px] font-medium leading-4 text-slate-500">{context.join(" · ")}</p> : null}
      {projection.evidenceRows.length > 0 ? (
        <ul className="mt-1.5 space-y-1" aria-label="Retained Accept-path evidence">
          {projection.evidenceRows.map((row, index) => (
            <li className="rounded-lg border border-white/80 bg-white/75 px-2 py-1 text-[10px] leading-4 text-slate-700" key={`${row.label}:${index}`}>
              <span className="font-semibold text-slate-900">{row.label}</span>{row.detail ? <span> · {formatRetainedReportTiming(row.detail)}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ChoicePathCard({ path, report }: { path: "accept" | "reject"; report: ShadowReportData }) {
  const projection = path === "accept" ? report.acceptPath : report.rejectPath;
  if (!projection) return null;

  const isAccept = path === "accept";
  const badge = projection.execution ? choicePathExecutionLabel(projection.execution) : isAccept
    ? projection.state === "activity_observed"
      ? "Activity observed"
      : projection.state === "review_signal"
        ? "Review signal"
        : projection.state === "no_activity_observed"
          ? "No activity observed"
          : afterClickCoverageLabel(projection.afterClickCoverage)
    : projection.state === "issue_observed"
      ? "Issue observed"
      : projection.state === "review_signal"
        ? "Review signal"
        : projection.state === "no_issue_observed"
          ? "No issue observed"
          : afterClickCoverageLabel(projection.afterClickCoverage);
  const toneClasses = projection.state === "issue_observed"
    ? "border-rose-300 bg-rose-50 text-rose-800"
    : projection.state === "review_signal"
      ? "border-amber-300 bg-amber-50 text-amber-900"
      : isAccept && projection.state === "activity_observed"
        ? "border-sky-300 bg-sky-50 text-sky-800"
        : projection.state === "incomplete"
          ? "border-zinc-300 bg-zinc-100 text-zinc-700"
          : "border-emerald-300 bg-emerald-50 text-emerald-800";
  const events = projection.timelineEvents ?? [];
  const retainedEvidence = events.length > 0
    ? events.slice(0, 3).map((event) => ({ ...event }))
    : projection.evidenceRows.slice(0, 3).map((row) => ({ atMs: null, ...row }));
  const evidence = retainedEvidence.length > 0
    ? retainedEvidence
    : !isAccept && projection.state === "no_issue_observed" && projection.observationWindowMs !== null
      ? [
          { atMs: 0, detail: "A deterministic resolver registered a confirmed refusal state.", label: "Reject confirmed" },
          { atMs: projection.observationWindowMs, detail: "No qualifying post-Reject request or storage write was retained.", label: "Observation window complete" },
        ]
      : [];

  return (
    <details
      className="group/path min-w-0 rounded-xl border border-zinc-300 bg-white px-3 py-2.5 shadow-[0_1px_0_rgba(24,24,27,0.04)]"
      data-accept-path-state={isAccept ? projection.state : undefined}
      data-reject-path-state={isAccept ? undefined : projection.state}
      data-path-execution-status={projection.execution?.status}
      data-testid={isAccept ? "post-accept-path-result" : "post-reject-timeline"}
    >
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[0.68rem] font-semibold uppercase tracking-wide text-sky-700">{isAccept ? "Accept path" : "Reject path"}</p>
          <span className="flex shrink-0 items-center gap-2">
            {projection.execution?.status !== "succeeded" ? (
              <span className={`rounded-md border px-2 py-1 text-[0.64rem] font-semibold uppercase ${toneClasses}`}>{badge}</span>
            ) : null}
            <DisclosureChevron className="text-zinc-400 group-open/path:rotate-180" />
          </span>
        </div>
      </summary>
      <div className="mt-2.5 border-t border-zinc-200 pt-2.5">
        <h4 className="text-sm font-semibold leading-5 text-zinc-950">{projection.label}</h4>
        <p className="text-xs leading-5 text-zinc-600">{projection.note}</p>
        <div className="mt-3 flex flex-wrap gap-1.5 text-[0.68rem] text-zinc-600">
          {projection.observationWindowMs !== null ? <span className="rounded-md bg-zinc-100 px-2 py-1">{formatReportSeconds(projection.observationWindowMs)} window</span> : null}
          {events.length > 0 ? <span className="rounded-md bg-zinc-100 px-2 py-1">{events.length} retained event{events.length === 1 ? "" : "s"}</span> : null}
        </div>
        {projection.registrationConfirmed !== undefined ? (
          <p className="mt-2 text-[0.68rem] text-zinc-500">Consent-state confirmation: {projection.registrationConfirmed ? "recorded" : "not recorded"}.</p>
        ) : null}
        {evidence.length > 0 ? (
          <div className="mt-3 border-t border-zinc-200 pt-2">
            <p className="text-xs font-semibold text-sky-700">Retained evidence</p>
            <ul className="mt-2 space-y-2 text-xs leading-5 text-zinc-600">
              {evidence.map((event, index) => (
                <li className="flex gap-2" key={`${event.label}:${index}`}>
                  <span className={`${monoClass} min-w-10 text-zinc-500`}>{event.atMs === null ? "—" : formatReportSeconds(event.atMs)}</span>
                  <span><strong className="font-semibold text-zinc-800">{event.label}</strong>{event.detail ? ` · ${formatRetainedReportTiming(event.detail)}` : ""}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </details>
  );
}

export function ChoicePathResults({ report }: { report: ShadowReportData }) {
  const acceptPathAvailable = Boolean(report.acceptPath && (report.acceptPath.state !== "incomplete" || report.acceptPath.afterClickCoverage || report.acceptPath.execution?.clickCompleted));
  const rejectPathAvailable = Boolean(report.rejectPath && (report.rejectPath.state !== "incomplete" || report.rejectPath.afterClickCoverage || report.rejectPath.execution?.clickCompleted));
  if (!acceptPathAvailable && !rejectPathAvailable) return null;
  const comparison = acceptPathAvailable && rejectPathAvailable && report.acceptPath?.state !== "incomplete" && report.rejectPath?.state !== "incomplete" ? report.choicePathComparison : null;
  const comparisonClasses = comparison?.state === "indistinguishable"
    ? "border-amber-300 bg-amber-50 text-amber-900"
    : "border-sky-300 bg-sky-50 text-sky-800";

  return (
    <div className="mt-3 border-t border-zinc-300 pt-2.5" data-testid="choice-path-results">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className={reportSectionTitle}>Choice path results</h2>
        {comparison ? <span className={`rounded-md border px-2.5 py-1 text-[0.68rem] font-semibold ${comparisonClasses}`} title={comparison.note}>{comparison.label}</span> : null}
      </div>
      <div className="mt-1.5 grid items-start gap-2 sm:grid-cols-2">
        {acceptPathAvailable ? <ChoicePathCard path="accept" report={report} /> : null}
        {rejectPathAvailable ? <ChoicePathCard path="reject" report={report} /> : null}
      </div>
    </div>
  );
}

type InventoryMixItem = {
  color: string;
  label: string;
  value: number;
};

function CompactInventoryMixPanel({
  collapsibleOverflow = false,
  items,
  legendColumns = 2,
  title,
}: {
  collapsibleOverflow?: boolean;
  items: InventoryMixItem[];
  legendColumns?: 1 | 2;
  title: string;
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const hasOverflow = collapsibleOverflow && items.length > 4;
  const visibleItems = hasOverflow
    ? items.filter((item) => item.label.toLowerCase() !== "unknown").slice(0, 3)
    : items;
  const visibleLabels = new Set(visibleItems.map((item) => item.label));
  const overflowItems = hasOverflow ? items.filter((item) => !visibleLabels.has(item.label)) : [];
  let cursor = 0;
  const segments = items
    .filter((item) => item.value > 0)
    .map((item) => {
      const start = cursor;
      cursor += (item.value / Math.max(total, 1)) * 100;
      return `${item.color} ${start}% ${cursor}%`;
    });

  return (
    <div className="min-w-0 px-2 first:pl-0 last:pr-0 sm:px-3">
      <p className="text-center text-[0.62rem] font-semibold uppercase leading-4 text-zinc-500 md:text-left">{title}</p>
      <div className="mt-2 flex items-start justify-center gap-3 md:justify-start">
        <span
          aria-label={`${title}: ${items.map((item) => `${item.label} ${item.value}`).join(", ")}`}
          className="relative inline-flex h-[60px] w-[60px] shrink-0 self-start items-center justify-center rounded-full"
          role="img"
          style={{ background: segments.length > 0 ? `conic-gradient(${segments.join(", ")})` : "#e4e4e7" }}
        >
          <span className={`${monoClass} inline-flex h-[35px] w-[35px] items-center justify-center rounded-full bg-white text-xs font-semibold text-zinc-900`}>{total}</span>
        </span>
        <div className={`hidden min-w-0 flex-1 gap-x-3 gap-y-1 md:grid ${legendColumns === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
          {visibleItems.map((item) => (
            <div className="flex min-w-0 items-center justify-between gap-2" key={item.label}>
              <span className="flex min-w-0 items-center gap-1.5 text-[0.65rem] text-zinc-500">
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="truncate">{item.label}</span>
              </span>
              <span className={`${monoClass} text-[0.65rem] font-semibold text-zinc-800`}>{item.value}</span>
            </div>
          ))}
          {hasOverflow ? (
            <details className="group/mix col-span-full text-[0.65rem] text-zinc-500">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-medium [&::-webkit-details-marker]:hidden">
                <span>More…</span>
                <DisclosureChevron className="text-zinc-400 group-open/mix:rotate-180" />
              </summary>
              <div className="mt-1 grid gap-1">
                {overflowItems.map((item) => (
                  <div className="flex min-w-0 items-center justify-between gap-2" key={item.label}>
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className={`${monoClass} font-semibold text-zinc-800`}>{item.value}</span>
                  </div>
                ))}
              </div>
            </details>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function CompactInventoryMix({ report }: { report: ShadowReportData }) {
  const countBy = (key: "evidence" | "purpose" | "relationship", value: string) =>
    report.inventory.reduce((total, row) =>
      total + (row[key].toLowerCase() === value.toLowerCase() ? row.recordCount : 0), 0
    );
  const purposeCounts = buildRuntimeInventoryPurposeCounts(report.inventory);
  return (
    <div className="mt-4 grid grid-cols-3 divide-x divide-zinc-200 border-t border-zinc-200 pt-3">
      <CompactInventoryMixPanel
        items={[
          { color: "#f43f5e", label: "Non-essential", value: countBy("evidence", "Non-essential") },
          { color: "#f59e0b", label: "Review", value: countBy("evidence", "Review") },
          { color: "#3b82f6", label: "Essential", value: countBy("evidence", "Essential") },
          { color: "#0ea5e9", label: "Contextual", value: countBy("evidence", "Contextual") }
        ]}
        title="Evidence mix"
      />
      <CompactInventoryMixPanel
        collapsibleOverflow
        items={purposeCounts.map((purpose, index) => ({
          color: ["#d97706", "#f59e0b", "#fbbf24", "#0ea5e9", "#94a3b8", "#8b5cf6"][index] ?? "#64748b",
          label: purpose.label,
          value: purpose.value,
        }))}
        legendColumns={1}
        title="Purpose mix"
      />
      <CompactInventoryMixPanel
        items={[
          { color: "#3b82f6", label: "Same-site", value: countBy("relationship", "Same-site") },
          { color: "#8b5cf6", label: "Cross-site", value: countBy("relationship", "Cross-site") },
          { color: "#f59e0b", label: "Mixed", value: countBy("relationship", "Mixed") },
          { color: "#94a3b8", label: "Unknown", value: countBy("relationship", "Unknown") }
        ]}
        title="Site relationship"
      />
    </div>
  );
}

type InventoryRow = ShadowReportData["inventory"][number];

function InventoryTypeIcon({ type }: { type: string }) {
  if (type === "Embed / iframe") return (
    <span aria-label="Embed or iframe" title="Embed or iframe" className="inline-flex h-5 w-5 items-center justify-center text-violet-500">
      <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7">
        <rect x="3" y="4" width="18" height="16" rx="2" /><path d="m9 9-3 3 3 3m6-6 3 3-3 3" />
      </svg>
    </span>
  );
  const isCookie = type.toLowerCase().includes("cookie") || type.toLowerCase().includes("storage");
  return (
    <span
      aria-label={isCookie ? "Cookie or storage" : "Tracker or request"}
      className={`inline-flex h-5 w-5 items-center justify-center ${isCookie ? "text-sky-600" : "text-violet-500"}`}
      title={isCookie ? "Cookie or storage" : "Tracker or request"}
    >
      {isCookie ? (
        <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24">
          <path d="M20 13.2A8 8 0 1 1 10.8 4a3.1 3.1 0 0 0 3 4 3.2 3.2 0 0 0 4.1 4.1c.6.2 1.2.5 2.1 1.1Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
          <path d="M8.5 9.5h.01M7.5 15h.01M12.5 14h.01" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />
        </svg>
      ) : (
        <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24">
          <path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
        </svg>
      )}
    </span>
  );
}



function SingleLineCell({ children, title }: { children: ReactNode; title?: string }) {
  return <span className="block min-w-0 truncate whitespace-nowrap leading-5" title={title}>{children}</span>;
}


const INVENTORY_VISIBLE_ROW_LIMIT = 6;

function inventoryResourceIdentity(value: unknown, product: string) {
  const record = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const cookieRefs = (Array.isArray(record.cookieDetails) ? record.cookieDetails : []).flatMap(item => item && typeof item === "object" && Array.isArray(item.evidenceRefs) ? item.evidenceRefs.filter((ref: unknown): ref is string => typeof ref === "string") : []);
  const requests = (Array.isArray(record.requestDetails) ? record.requestDetails : []).filter(item => item && typeof item === "object").map(item => ({ hostname: typeof item.hostname === "string" ? item.hostname : null, path: typeof item.path === "string" ? item.path : null, method: typeof item.method === "string" ? item.method : null }));
  const nodeRefs = Array.isArray(record.retainedGraphNodeIds) ? record.retainedGraphNodeIds.filter((id): id is string => typeof id === "string") : [];
  return { cookieRefs, products: [product], requests, nodeRefs };
}

export function RuntimeInventoryTable({ report, initiallyOpen = true, heading = "Cookies, storage, requests, and embeds" }: { report: ShadowReportData; initiallyOpen?: boolean; heading?: string }) {
  const inventoryRows = consolidateInventoryServices(report.inventory);
  const hasRelationshipEvidence = Boolean(report.runtimeEvidenceGraph?.details || report.runtimeEvidenceGraph?.graphs.some(graph => graph.scenario === "pre_consent" && graph.edges.length > 0));
  const inventoryIsScrollable = report.inventory.length > INVENTORY_VISIBLE_ROW_LIMIT;
  const inventoryScrollClasses = inventoryIsScrollable
    ? "max-h-[17rem] overflow-auto"
    : "overflow-x-auto";
  const copyPayload = buildRuntimeInventoryCopyPayload(report.inventory);

  return (
    <RuntimeInventorySummaryCard
      initiallyOpen={initiallyOpen}
      action={(
        <CopyJsonButton
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 shadow-sm transition hover:border-zinc-300 hover:text-zinc-950"
          label="Copy entire cookies and trackers table"
          payload={copyPayload}
        />
      )}
      detailsHint={<InventoryEvidenceLegend />}
      detailsLabel="Resource details"
      eyebrow="Resource inventory"
      heading={heading}
      inventory={report.inventory}
    >
        <InventoryResourceProvider projection={report.runtimeEvidenceGraph}>
        <InventorySortProvider>
        <div
          className={`${inventoryScrollClasses} border border-zinc-200 bg-white`}
          data-inventory-scroll={inventoryIsScrollable ? "bounded" : "unbounded"}
        >
        <table className={`compact-resource-inventory w-full ${hasRelationshipEvidence ? "min-w-[90rem]" : "min-w-[86rem]"} table-fixed border-collapse text-left text-xs`}>
          <thead className="sticky top-0 z-20 bg-zinc-50 text-[0.65rem] font-semibold uppercase tracking-[0.06em] text-zinc-500 shadow-[0_2px_8px_-6px_rgba(24,24,27,0.55)]">
            <tr>
              {[
                ["Priority", "w-[4.5rem]"], ["Type", "w-[3rem]"], ["Vendor", hasRelationshipEvidence ? "w-[14rem]" : "w-[10rem]"], ["Name", "w-[12rem]"], ["Purpose", "w-[10rem]"],
                ["First seen", "w-[7rem]"], ["Domains", "w-[14rem]"],
                ["Relationship", "w-[12rem]"], ["Confidence", "w-[6rem]"], ["Review priority", "w-[8rem]"],
              ].map(([label, width], index) => (
                <InventorySortHeader label={label!}
                  className={`border-b border-zinc-200 px-3 py-2 ${width} ${
                    index === 0
                      ? "md:sticky md:left-0 md:z-30 md:bg-zinc-50"
                      : index === 1
                        ? "md:sticky md:left-[4.5rem] md:z-30 md:bg-zinc-50"
                        : index === 2
                          ? "md:sticky md:left-[7.5rem] md:z-30 md:bg-zinc-50"
                          : index === 3
                            ? ""
                            : ""
                  }`}
                  key={label}
                />
              ))}
            </tr>
          </thead>
          <InventorySortedBody rows={inventoryRows.map(row => ({ evidence: row.evidence, type: row.type, vendor: row.vendor, name: row.name, purpose: row.purpose, firstSeenMs: typeof row.evidenceJson?.firstSeenMs === "number" && Number.isFinite(row.evidenceJson.firstSeenMs) ? row.evidenceJson.firstSeenMs : null }))}>
            {inventoryRows.map((row, index) => (
              <InventoryResourceRow inspect existingDetails={<InventoryRowDetails row={row} />} evidence={row.evidenceJson} key={`${row.vendor}:${row.purpose}:${index}`} identity={inventoryResourceIdentity(row.evidenceJson, row.name)} facts={{ vendor: row.vendor, name: row.name, type: row.type, purpose: row.purpose, evidence: row.evidence, category: row.category, observed: row.observed, recordCount: row.recordCount, requestCount: row.requestCount, domains: row.domains, relationship: row.relationship, entityRelationship: row.entityRelationship, confidence: row.confidence, priority: row.priority, serverLocation: row.serverLocation, controllingEntity: row.controllingEntity, transferMechanism: row.transferMechanism }}>
              <tr className="group/inventory-row border-b border-zinc-100 align-middle transition-colors hover:bg-zinc-50/80 last:border-0" key={`${row.vendor}:${row.purpose}:${index}`}>
                <td className="bg-white px-3 py-2 transition-colors group-hover/inventory-row:bg-zinc-50 md:sticky md:left-0 md:z-10">
                  <details className="group/vendor relative">
                    <summary className="cursor-pointer list-none whitespace-nowrap font-semibold text-sky-700 hover:text-sky-900 [&::-webkit-details-marker]:hidden">
                      <span className="inline-flex items-center gap-1">Inspect <DisclosureChevron className="h-3 w-3 group-open/vendor:rotate-180" /></span>
                    </summary>
                    <InventoryRowDetails row={row} />
                  </details>
                </td>
                <td className="bg-white px-3 py-2 text-zinc-600 transition-colors group-hover/inventory-row:bg-zinc-50 md:sticky md:left-[4.5rem] md:z-10"><InventoryTypeIcon type={row.type} /></td>
                <td className="bg-white px-3 py-2 transition-colors group-hover/inventory-row:bg-zinc-50 md:sticky md:left-[7.5rem] md:z-10"><VendorBrandChip label={row.vendor} showMeta={false} /></td>
                <td className="bg-white px-3 py-2 text-zinc-600 transition-colors group-hover/inventory-row:bg-zinc-50"><InventoryNameDisclosure compact className="leading-5" fullName={row.name} /></td>
                <td className="px-3 py-2 text-zinc-600"><InventoryPurposeChip purpose={row.purpose} /></td>
                <td className={`${monoClass} px-3 py-2 text-zinc-600`}><SingleLineCell title={row.observed}>{row.observed}</SingleLineCell></td>
                <td className={`${monoClass} px-3 py-2 text-zinc-600`}><SingleLineCell title={row.domains}>{row.domains}</SingleLineCell></td>
                <td className="px-3 py-2 text-zinc-600"><SingleLineCell title={`${row.relationship} · entity ${row.entityRelationship.toLowerCase()}`}>{row.relationship} · entity {row.entityRelationship.toLowerCase()}</SingleLineCell></td>
                <td className="px-3 py-2 text-zinc-600"><InventoryConfidenceDots confidence={row.confidence} /></td>
                <td className="px-3 py-2 text-zinc-600"><SingleLineCell title={row.priority}>{row.priority}</SingleLineCell></td>
              </tr>
              </InventoryResourceRow>
            ))}
          </InventorySortedBody>
        </table>
        </div>
        </InventorySortProvider>
        </InventoryResourceProvider>
    </RuntimeInventorySummaryCard>
  );
}

function priorityIssueCountLabel(count: number) {
  return `${count} priority ${count === 1 ? "issue" : "issues"}`;
}

function VerdictBlock({ compact = false, report, showNextStep = true }: { compact?: boolean; report: ShadowReportData; showNextStep?: boolean }) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={reportEyebrow}>Scan assessment</span>
        <span className="text-xs font-medium text-zinc-500">{priorityIssueCountLabel(report.findings.length)}</span>
      </div>
      <h2 className={`mt-2 max-w-4xl ${reportSectionTitle}`}>
        Executive overview
      </h2>
      <p className={`${compact ? "mt-3 text-[0.95rem] leading-7" : "mt-4 text-base leading-7"} max-w-4xl text-zinc-600`}><AssessmentHighlightsText text={report.verdict} links={report.assessmentHighlightLinks} expanded={report.assessmentHighlightExpansion} /></p>
      {showNextStep ? (
        <div className="mt-5 border-l-4 border-sky-500 pl-4">
          <p className="text-xs font-semibold uppercase text-zinc-500">First review step</p>
          <p className="mt-1 text-sm font-medium leading-6 text-zinc-900">{report.nextStep}</p>
        </div>
      ) : null}
    </div>
  );
}

function MobileVerdict({ report }: { report: ShadowReportData }) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={reportEyebrow}>Scan assessment</span>
        <span className="text-xs font-medium text-zinc-500">{priorityIssueCountLabel(report.findings.length)}</span>
      </div>
      <h2 className={`mt-2 ${reportSectionTitle}`}>Executive overview</h2>
      <p className="mt-3 text-[0.95rem] leading-7 text-zinc-600"><AssessmentHighlightsText text={report.verdict} links={report.assessmentHighlightLinks} expanded={report.assessmentHighlightExpansion} /></p>
    </div>
  );
}

function BriefingVariant({ report }: { report: ShadowReportData }) {
  return (
    <>
      <section className="mx-auto max-w-[86rem] px-5 pb-10 pt-8 lg:px-10 lg:pt-12">
        <ReportIdentity report={report} />
        <div className="mt-10 grid gap-8 border-y border-zinc-200 py-8 lg:grid-cols-[15rem_minmax(0,1fr)_18rem] lg:gap-10">
          <div>
            <p className="mb-4 text-xs font-semibold uppercase text-zinc-500">{report.fullSite ? "Diagnostic score" : "Overall score"}</p>
            <ScoreScale report={report} />
          </div>
          <div className="border-zinc-200 lg:border-x lg:px-10">
            <VerdictBlock compact report={report} />
          </div>
          <div>
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs font-semibold uppercase text-zinc-500">Evidence coverage</p>
                <p className="mt-2 text-sm text-zinc-600"><span className={`${monoClass} font-semibold text-zinc-950`}>{report.coverage.usableEvidence}/{report.coverage.rows}</span> rows usable</p>
              </div>
              <span className="text-xs text-zinc-500">{report.coverage.limited} limited</span>
            </div>
            <div className="mt-5"><CoverageBar report={report} /></div>
          </div>
        </div>
        <div className="mt-8"><CompactMetrics report={report} /></div>
      </section>
      <section className="border-y border-zinc-200 bg-[#f7faf9]">
        <div className="mx-auto max-w-[86rem] px-5 py-10 lg:px-10">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-emerald-800">Observed sequence</p>
              <h2 className="mt-2 text-2xl font-semibold text-zinc-950">What happened during the scan</h2>
            </div>
            <p className={`${monoClass} text-xs text-zinc-500`}>0s → {report.scan.observedWindow}</p>
          </div>
          <div className="mt-3"><HorizontalTimeline report={report} /></div>
        </div>
      </section>
      <section className="mx-auto max-w-[86rem] px-5 py-12 lg:px-10">
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-zinc-500">Review order</p>
            <h2 className="mt-2 text-2xl font-semibold text-zinc-950">{report.findings.length} findings to review</h2>
          </div>
          <p className="text-sm text-zinc-500">Open any row for retained evidence context.</p>
        </div>
        <FindingsList report={report} />
      </section>
    </>
  );
}

function TriageVariant({ report }: { report: ShadowReportData }) {
  return (
    <main className="mx-auto max-w-[90rem] px-4 py-6 lg:px-8 lg:py-8">
      <ReportIdentity compact report={report} />
      <div className="mt-7 grid gap-6 xl:grid-cols-[19rem_minmax(0,1fr)]">
        <aside className="order-2 space-y-7 border-y border-zinc-200 py-6 xl:order-1 xl:border-y-0 xl:border-r xl:py-0 xl:pr-6">
          <div>
            <p className="text-xs font-semibold uppercase text-zinc-500">Posture</p>
            <div className="mt-3"><ScoreScale compact report={report} /></div>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
            {[
              ["Concerns", report.coverage.concern], ["Partial", report.coverage.partial], ["Positive", report.coverage.positive], ["Limited", report.coverage.limited],
              ["Non-essential requests", report.metrics.nonEssentialRequests], ["Non-essential cookies/storage", report.metrics.nonEssentialCookiesStorage]
            ].map(([label, value]) => (
              <div className="border-t border-zinc-200 pt-3" key={label}>
                <dt className="text-xs text-zinc-500">{label}</dt>
                <dd className={`${monoClass} mt-1 text-xl font-semibold text-zinc-950`}>{value}</dd>
              </div>
            ))}
          </dl>
          <div>
            <p className="text-xs font-semibold uppercase text-zinc-500">First review step</p>
            <p className="mt-2 text-sm leading-6 text-zinc-700">{report.nextStep}</p>
          </div>
        </aside>
        <div className="order-1 min-w-0 xl:order-2">
          <div className="border-b border-zinc-950 pb-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase text-zinc-500">Action queue</p>
                <h2 className="mt-1 text-2xl font-semibold text-zinc-950">Review these findings first</h2>
              </div>
              <div className="flex items-center gap-2">
                <span className={`${monoClass} rounded-md border border-zinc-300 px-2 py-1 text-xs font-semibold text-zinc-700 xl:hidden`}>{report.reviewFocus === "ccpa_cpra" ? report.californiaScore?.score === null || report.californiaScore?.score === undefined ? "CA unavailable" : `${report.californiaScore.score}/100` : `${report.score.value}/100`}</span>
                <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs font-semibold text-zinc-600">{report.findings.length} {report.findings.length === 1 ? "finding" : "findings"} to review</span>
              </div>
            </div>
            <p className="mt-3 max-w-4xl text-sm leading-6 text-zinc-600"><AssessmentHighlightsText text={report.verdict} links={report.assessmentHighlightLinks} expanded={report.assessmentHighlightExpansion} /></p>
          </div>
          <FindingsList dense report={report} />
          <div className="mt-9 grid gap-6 border-t border-zinc-200 pt-7 lg:grid-cols-2">
            {report.consentControlsAvailable !== false ? <div>
              <h3 className="text-sm font-semibold text-zinc-950">Consent controls</h3>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {Object.entries(report.controls).filter(([, value]) => value === "Observed" || value === "Not observed").map(([label, value]) => (
                  <div className="border-l-2 border-zinc-200 pl-3" key={label}>
                    <p className="text-xs capitalize text-zinc-500">{label}</p>
                    <p className={`mt-1 text-xs font-semibold ${value === "Observed" ? "text-emerald-700" : "text-zinc-600"}`}>{value}</p>
                  </div>
                ))}
              </div>
            </div> : null}
            <div>
              <h3 className="text-sm font-semibold text-zinc-950">Coverage mix</h3>
              <div className="mt-4"><CoverageBar report={report} /></div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

async function ReportPhaseEvidenceWithPolicyDisclosure({ report, phaseInventories }: {
  report: ShadowReportData;
  phaseInventories: Promise<ReportPhaseInventories>;
}) {
  return <ReportPhaseEvidence report={{ ...report, ...await phaseInventories }}
    initialFallback={<RuntimeInventoryTable report={report} heading="Services & Resources" />} />;
}

function IndividualSelectionEvidenceLink() {
  return <a href="#individual-selection" className="report-evidence-link">View Individual selection evidence</a>;
}

function TimelineVariant({ report, phaseInventories, allowRestrictedScanOptions, crawlPageId, defaultScanFrom, mode, individualSelectionEvidence, afterDetailedEvidence }: Pick<ShadowScanReportProps, "allowRestrictedScanOptions" | "crawlPageId" | "defaultScanFrom" | "mode" | "phaseInventories" | "individualSelectionEvidence" | "afterDetailedEvidence"> & { report: ShadowReportData }) {
  if (report.fullSite) return <HomepageTimelineVariant report={report} allowRestrictedScanOptions={allowRestrictedScanOptions} defaultScanFrom={defaultScanFrom} mode={mode} />;
  const priorityReview = report.findings.map(finding => ({ ...finding, pages: [{ id: crawlPageId ?? report.scan.id, url: report.scan.url, homepage: true }] }));
  return <ReportInventoryNavigation><div className="mx-auto max-w-[1500px] px-4 py-4 text-zinc-900 sm:px-6" data-single-page-report>
    <header className="pb-1">
      <div className="mt-1 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center sm:gap-x-4 lg:gap-x-6 sm:[&>div:first-child]:contents sm:[&>div:first-child>header]:contents sm:[&>div:first-child>header>div:last-child]:col-span-full">
        <div><FullSiteIdentity scanId={report.scan.id} host={report.scan.host} url={report.scan.url}
          coverageNote={<ReviewFocusCoverageNote report={report} />} createdAt={<ReportCreatedAt scan={report.scan} />}
          duration={<span className="ml-2 tabular-nums">({report.scan.duration} scan)</span>} visualEvidenceHref={report.scan.visualEvidenceHref}
          region={<span className="rounded-md border border-zinc-300 bg-white px-2 py-1">{report.scan.execution ? report.scan.origin : `Scanned from ${report.scan.origin}`}</span>}
          reviewFocusControl={<ReportPostureSelector report={report} />}
          timing={<ReportCoverageTiming scanId={report.scan.id} duration={report.scan.duration} showDurationInSummary={false}
            groups={[
              { title: "Coverage", rows: [["Scan scope", "Single page"], ["Scan region", report.scan.origin]] },
              { title: "Timing", rows: [["Observation window", report.scan.duration]] },
            ]}
            started={report.scan.startedAt ?? "Not available"} completed={report.scan.completedAt ?? "Not available"} />} /></div>
        <div className="mt-3 flex justify-end sm:col-start-2 sm:row-start-1 sm:mt-0 sm:w-full sm:max-w-xl sm:justify-self-end"><ReportScanNext allowRestrictedScanOptions={allowRestrictedScanOptions} defaultScanFrom={defaultScanFrom} mode={mode} report={report} /></div>
      </div>
    </header>
    <FullSiteExecutiveSummary reportIdentity={{scanId: report.scan.id, documentUrl: report.scan.url, sourceHash: report.californiaPrivacyReview?.sourceHash}} reviewFocus={report.reviewFocus ?? resolveReportReviewFocus(undefined, report.scan.originCode)} californiaScore={report.californiaScore} inventorySummary={<ConsentTrackingSummary requestDetails={report.adTechDetails} rejectJourneys={report.rejectJourneys} withdrawal={report.withdrawal ? summarizeWithdrawalPages([report.withdrawal]) : undefined} tiles={buildConsentTrackingOverview(report, report.reviewFocus ?? resolveReportReviewFocus(undefined, report.scan.originCode))} />} score={{ value: report.score.value, priorityReview, scoredPages: 1, deductions: report.scoreExplanation?.score === report.score.value ? report.scoreExplanation.deductions : undefined }} pending={false} scannedPages={1}
      actions={<ShadowReportShareMenu key="share-report" reportUrl={report.scan.reportUrl ?? SHADOW_REPORT_SOURCE_URL} scanId={report.scan.id} siteLabel={report.scan.host} />}
      snapshot={<SignalSnapshot siteOverview={Boolean(report.fullSite)} report={report} />} homepageVerdict={report.verdict} homepageHighlightLinks={report.assessmentHighlightLinks} homepageHighlightExpansion={report.assessmentHighlightExpansion} />
    <SitePriorityReview carousel reportIdentity={{scanId: report.scan.id, documentUrl: report.scan.url, sourceHash: report.californiaPrivacyReview?.sourceHash}} californiaAssessment={report.californiaPrivacyReview} reviewFocus={report.reviewFocus ?? resolveReportReviewFocus(undefined, report.scan.originCode)} findings={priorityReview} pending={false} sitewideAvailable scannedPages={1} />
    {phaseInventories ? <Suspense fallback={
      <section id="report-resource-inventory" className="my-5 rounded-xl border border-zinc-200 bg-white p-4 lg:p-5">
        <h2 className="text-xl font-semibold">Services &amp; Resources</h2>
        <p className="mt-2 text-sm text-zinc-600" role="status">Loading retained resource evidence…</p>
      </section>
    }>
      <ReportPhaseEvidenceWithPolicyDisclosure report={report} phaseInventories={phaseInventories} />
    </Suspense> : <ReportPhaseEvidence report={report} relatedEvidence={individualSelectionEvidence && <IndividualSelectionEvidenceLink />} initialFallback={<RuntimeInventoryTable report={report} heading="Services & Resources" />} />}
    <CollectionSurfacesTable afterAcceptLimited={report.afterAcceptFormsLimited} rows={report.collectionTableRows ?? []} historicalNotice={report.historicalPrivacyNotice} loading={false} pagesWithoutInventory={report.collectionCoverage?.pagesWithoutInventory ?? 1} limitedPages={report.collectionCoverage?.limitedPages ?? 0} />
    <FormDestinationEvidence projection={report.formDestinations} warning={report.formDestinationWarning} />
    <EvidenceDirectory compact report={report} individualSelectionEvidence={individualSelectionEvidence} hasResourceInventory={Boolean(phaseInventories || report.resourceInventory || report.inventory.length)} />
    {afterDetailedEvidence}
  </div></ReportInventoryNavigation>;
}

function HomepageTimelineVariant({
  allowRestrictedScanOptions,
  defaultScanFrom,
  mode,
  report,
}: Pick<ShadowScanReportProps, "allowRestrictedScanOptions" | "defaultScanFrom" | "mode"> & {
  report: ShadowReportData;
}) {
  return (
    <>
      <section className="mx-auto max-w-[90rem] px-5 pb-8 pt-8 lg:px-10">
        <ReportIdentity
          allowRestrictedScanOptions={allowRestrictedScanOptions}
          compact
          defaultScanFrom={defaultScanFrom}
          enhancedActions
          mode={mode}
          report={report}
        />
        <ExpandableExecutiveGrid>
          <div className="lg:flex lg:flex-col" data-testid="executive-score-column">
            <ScoreScale compact report={report} />
            <div className="mt-4 lg:mt-auto lg:pt-6">
              <SignalSnapshot report={report} />
            </div>
          </div>
          <div className="lg:flex lg:flex-col" data-testid="executive-overview-column">
            <div className="lg:hidden"><MobileVerdict report={report} /></div>
            <div className="hidden lg:block"><VerdictBlock compact report={report} showNextStep={false} /></div>
            <div className="mt-8 lg:mt-auto lg:pt-6" data-testid="executive-industry-benchmark">
              <BenchmarkComparison report={report} />
            </div>
          </div>
        </ExpandableExecutiveGrid>
      </section>
      <section className="mx-auto max-w-[90rem] px-5 py-8 lg:px-10 lg:py-9">
        <div className="flex items-start justify-between gap-3 sm:items-center">
          <div className="flex min-w-0 items-center gap-3">
            <div className="min-w-0">
              <p className={reportEyebrow}>Priority review</p>
              <h2 className={`mt-2 ${reportSectionTitle}`}>Top issues needing attention</h2>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className={`${monoClass} shrink-0 rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-semibold text-zinc-600`}>{report.findings.length} issues</span>
            <p className="hidden text-xs text-zinc-500 md:block">Open for evidence, JSON, and correction steps.</p>
          </div>
        </div>
        <div className="mt-4"><FindingsList priority report={report} /></div>
      </section>
      <section className="border-y border-zinc-200 bg-white">
        <div className="mx-auto max-w-[90rem] px-5 py-6 lg:px-10 lg:py-7">
          <h2 className={reportSectionTitle}>Cookies and trackers timeline</h2>
          <div className="mt-3"><HorizontalTimeline dominant report={report} /></div>
          <RuntimeInventoryTable report={report} />
          <ChoicePathResults report={report} />
        </div>
      </section>
    </>
  );
}

const scorecardDomains = [
  {
    label: "Consent",
    score: "Review",
    tone: "concern" as const,
    summary: "Consent surface observed; first-layer Reject and Options not observed.",
    metric: "1 observed · 2 not observed"
  },
  {
    label: "Runtime",
    score: "Review",
    tone: "concern" as const,
    summary: "Tracking-classified requests and embeds were retained before a recorded consent action.",
    metric: "8 third-party requests"
  },
  {
    label: "Policy",
    score: "Mixed",
    tone: "context" as const,
    summary: "Public policy surfaces were retained; several disclosure topics were not confirmed.",
    metric: "2 policy surfaces"
  },
  {
    label: "Transport",
    score: "Positive",
    tone: "positive" as const,
    summary: "HTTPS, certificate validity, redirect behavior, mixed content, and form transport were observed positively.",
    metric: "5 positive signals"
  }
];

function ScorecardVariant({ report }: { report: ShadowReportData }) {
  return (
    <main className="mx-auto max-w-[90rem] px-5 py-8 lg:px-10">
      <ReportIdentity compact report={report} />
      <div className="mt-8 grid gap-6 border-y border-zinc-200 py-7 lg:grid-cols-[14rem_minmax(0,1fr)_21rem]">
        <ScoreScale compact report={report} />
        <div className="border-zinc-200 lg:hidden"><MobileVerdict report={report} /></div>
        <div className="hidden border-zinc-200 lg:block lg:border-x lg:px-8"><VerdictBlock compact report={report} /></div>
        <div>
          <p className="text-xs font-semibold uppercase text-zinc-500">Checklist coverage</p>
          <p className="mt-2 text-sm text-zinc-600"><span className={`${monoClass} font-semibold text-zinc-950`}>{report.coverage.rows}</span> in-scope rows</p>
          <div className="mt-5"><CoverageBar report={report} /></div>
        </div>
      </div>
      <section className="py-10">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-zinc-500">Domain scorecard</p>
            <h2 className="mt-2 text-2xl font-semibold text-zinc-950">Four views of the same retained evidence</h2>
          </div>
          <p className="text-sm text-zinc-500">Status is observational, not a compliance determination.</p>
        </div>
        <div className="mt-6 grid border-l border-t border-zinc-200 md:grid-cols-2 xl:grid-cols-4">
          {scorecardDomains.map((domain) => (
            <article className="min-h-[15rem] border-b border-r border-zinc-200 bg-white p-5" key={domain.label}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-zinc-950">{domain.label}</h3>
                <span className={`h-2.5 w-2.5 rounded-full ${domain.tone === "concern" ? "bg-rose-500" : domain.tone === "positive" ? "bg-emerald-600" : "bg-sky-400"}`} />
              </div>
              <p className="mt-8 text-2xl font-semibold text-zinc-950">{domain.score}</p>
              <p className="mt-3 text-sm leading-6 text-zinc-600">{domain.summary}</p>
              <p className={`${monoClass} mt-5 border-t border-zinc-200 pt-3 text-xs text-zinc-500`}>{domain.metric}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="grid gap-10 border-t border-zinc-950 py-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.6fr)]">
        <div>
          <h2 className="text-xl font-semibold text-zinc-950">Priority findings</h2>
          <div className="mt-4"><FindingsList dense report={report} /></div>
        </div>
        <div>
          <h2 className="text-xl font-semibold text-zinc-950">Coverage detail</h2>
          <div className="mt-5"><CoverageBar detailed report={report} /></div>
          <p className="mt-6 text-sm leading-6 text-zinc-600">Contextual and limited rows stay separate from confirmed concerns and positive evidence. Missing evidence is not converted into an observed gap.</p>
        </div>
      </section>
    </main>
  );
}

function MinimalVariant({ report }: { report: ShadowReportData }) {
  return (
    <main className="mx-auto max-w-5xl px-5 py-10 lg:py-14">
      <ReportIdentity compact report={report} />
      <div className="mt-16 grid gap-8 sm:grid-cols-[10rem_minmax(0,1fr)]">
        <ScoreScale compact report={report} />
        <div>
          <p className="text-xs font-semibold uppercase text-amber-900">Review recommended</p>
          <h2 className="mt-3 text-3xl font-semibold leading-tight text-zinc-950">Consent controls and pre-consent third-party activity need review.</h2>
          <p className="mt-5 text-base leading-7 text-zinc-600"><AssessmentHighlightsText text={report.verdict} links={report.assessmentHighlightLinks} expanded={report.assessmentHighlightExpansion} /></p>
          <p className="mt-5 text-sm font-medium leading-6 text-zinc-950">{report.nextStep}</p>
        </div>
      </div>
      <div className="mt-16 divide-y divide-zinc-200 border-y border-zinc-200">
        <details className="group/minimal py-6" open>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
            <div><p className="text-xs font-semibold uppercase text-zinc-500">01</p><h2 className="mt-2 text-xl font-semibold text-zinc-950">What needs attention?</h2></div>
            <DisclosureChevron className="text-zinc-400 group-open/minimal:rotate-180" />
          </summary>
          <div className="mt-5"><FindingsList dense report={report} /></div>
        </details>
        <details className="group/minimal py-6">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
            <div><p className="text-xs font-semibold uppercase text-sky-700">02</p><h2 className="mt-2 text-xl font-semibold text-zinc-950">What did the scan observe?</h2></div>
            <DisclosureChevron className="text-zinc-400 group-open/minimal:rotate-180" />
          </summary>
          <div className="mt-7"><HorizontalTimeline report={report} /></div>
          <div className="mt-8"><CompactMetrics report={report} /></div>
        </details>
        <details className="group/minimal py-6">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
            <div><p className="text-xs font-semibold uppercase text-zinc-500">03</p><h2 className="mt-2 text-xl font-semibold text-zinc-950">How complete is the evidence?</h2></div>
            <DisclosureChevron className="text-zinc-400 group-open/minimal:rotate-180" />
          </summary>
          <div className="mt-7"><CoverageBar detailed report={report} /></div>
          <p className="mt-6 max-w-3xl text-sm leading-6 text-zinc-600">{report.coverage.usableEvidence} of {report.coverage.rows} in-scope rows had usable automated evidence. {report.coverage.limited} technical limits were recorded. Context and limitations remain distinct from positive evidence and observed concerns.</p>
        </details>
      </div>
    </main>
  );
}

export function GpcEvidenceIndexCard({ projection, california = false, requestDetails }: { requestDetails?: ShadowReportData["adTechDetails"]; projection: GpcResponseReportProjection; california?: boolean }) {
  if(!reportSectionInFocus("gpc",california?"ccpa_cpra":"gdpr_eprivacy"))return null;
  const activity = gpcCardActivity(projection, false);
  const recipients = gpcCollectionRecipients(projection);
  const scoredRisk = california && projection.californiaDeductionPoints > 0;
  const signal = getGpcReportSignal(projection.assessment);
  const observation = projection.assessment.contractVersion === "certscore.gpc-response-assessment.v3" ? projection.assessment.observation : undefined;
  const findings = observation?.requests.requestLevelProof ? gpcRequestFindingEvidence(observation) : undefined;
  const supportedChecks = (Object.keys(GPC_REQUEST_FINDINGS) as Array<keyof typeof GPC_REQUEST_FINDINGS>)
    .map(id => ({ title: GPC_REQUEST_FINDINGS[id], count: findings?.[id].length ?? 0 }))
    .filter(check => check.count > 0);
  const requests = observation?.requests;
  const matchedRequests = signal ? requests?.requestLevelProof?.rows.filter(row => row.sourceMatches.length > 0) ?? [] : [];
  const requestRecipients = new Map([
    ...(requests?.collectionReview?.rows.map(row => [row.evidenceId, row.label] as const) ?? []),
    ...(requests?.advertisingCollectionRecipients?.rows.map(row => [row.evidenceId, row.label] as const) ?? []),
  ]);
  const outcomeFacts = projection.observedFacts.filter(row => row.label === QUALIFYING_GPC_COLLECTION && row.value.startsWith("Observed with GPC"));
  const evidenceJson = projection.assessment.comparison.comparable
    ? { assessment: projection.assessment, evidenceRefs: projection.evidenceRefs }
    : { observedFacts: projection.observedFacts, evidenceRefs: projection.evidenceRefs };
  return (
    <details className="group/gpc border-b border-r border-zinc-200 p-5" id="gpc-evidence" data-testid="gpc-evidence-index-card">
      <EvidenceSectionHeader title={EVIDENCE_SECTION_TITLES.gpc}
        recap={<GpcInventoryRecap fallback={signal ? null : scoredRisk ? "Risk observed" : projection.activityComparison ? "Matched visits" : "Observed activity"} />}
        badge={scoredRisk ? <EvidenceHeaderStatus rows={[{status: "Partial concern"}]} /> : undefined} />
      <div className="mt-4 space-y-3 text-xs leading-5 text-zinc-600">
        {signal && <GpcSignalEvidence signal={signal} />}
        {(supportedChecks.length > 0 || matchedRequests.length > 0) && <details className="rounded-md border border-zinc-200 px-3 py-2">
          <summary className="cursor-pointer font-medium text-zinc-900">Request-level observations</summary>
          {supportedChecks.length > 0 && <dl className="mt-2 space-y-1">
            {supportedChecks.map(({ title, count }) => <div key={title} className="flex flex-wrap justify-between gap-x-3">
              <dt>{title}</dt><dd className="font-semibold text-zinc-900">{count} observed</dd>
            </div>)}
          </dl>}
          {matchedRequests.length > 0 && <div className="mt-2">
            <p className="font-medium text-zinc-900">Identifier matches on GPC requests</p>
            <ul className="space-y-1">
              {matchedRequests.map(row => <li key={row.evidenceId}>
                {requestRecipients.get(row.evidenceId) && <>{requestRecipients.get(row.evidenceId)} · </>}
                <code>{row.evidenceId}</code> · HTTP {row.httpStatus} · {formatReportSeconds(row.observedAtMs)} after GPC visit start
                <ul className="pl-3">
                  {row.sourceMatches.map(match => <li key={`${match.evidenceId}:${match.cookie}:${match.via}:${match.kind}`}>
                    {match.cookie ?? "Identifier"}{match.kind === "reddit_cookie_component" ? " component" : ""} matched in the {match.via} · source <code className="break-all">{match.evidenceId}</code>
                  </li>)}
                </ul>
              </li>)}
            </ul>
          </div>}
        </details>}
        <GpcObservedFacts facts={outcomeFacts} />
        <AdTechRequestDetails rows={signal ? requestDetails?.filter(row => row.kind !== "gpc_signal") : requestDetails} />
        <GpcActivityComparison comparison={projection.activityComparison} verifiedOnly />
        <section className="space-y-2 empty:hidden" aria-label="GPC visit evidence">
          {recipients.length ? <ul className="space-y-1" aria-label="Advertising collection recipients">{recipients.map(recipient => <li key={recipient.entityId} className="flex items-start gap-1.5">
            <VendorBrandLogo label={recipient.label} bundledOnly className="mt-0.5 !h-4 !w-4" />
            <div className="min-w-0"><strong>{recipient.label}</strong> · {recipient.count} advertising collection request{recipient.count === 1 ? "" : "s"}
              {recipient.firstMs !== undefined ? ` · ${formatReportSecondsRange(recipient.firstMs, recipient.lastMs ?? recipient.firstMs)} after GPC visit start` : ""}
              {recipient.identifiedCount > 0 ? <span className="block">{recipient.identifiedCount} identified advertising, audience or synchronization request{recipient.identifiedCount === 1 ? "" : "s"} with GPC enabled</span> : null}
            </div>
          </li>)}</ul> : null}
          <GpcInventoryContributors />
          <GpcVisitInventory assessment={projection.assessment} />
          {activity ? <details className="rounded-md border border-zinc-200 px-3 py-2">
            <summary className="cursor-pointer text-zinc-800">Request sample</summary>
            <p className="mt-2">{activity}</p>
          </details> : null}
        </section>
        {projection.cmpStateComparison && <GpcProductEvidence comparison={projection.cmpStateComparison} observationsOnly />}
        <EvidenceTools evidenceJson={evidenceJson} evidenceRefs={projection.evidenceRefs} correctionSteps={[]} />
      </div>
    </details>
  );
}

export function EvidenceDirectory({ report, compact = false, additionalEvidence, individualSelectionEvidence, hasResourceInventory = false }: { report: ShadowReportData; compact?: boolean; additionalEvidence?: ReactNode; individualSelectionEvidence?: ReactNode; hasResourceInventory?: boolean }) {
  report = scopeReportPresentation(report);
  const focus = report.reviewFocus ?? resolveReportReviewFocus(undefined, report.scan.originCode);
  const technology = describeSiteTechnology(report.siteMetadata?.observation);
  const metadataFields = [
    ["Platform", technology.platform],
    ["Version", technology.version],
    ["Industry (estimated)", report.scan.benchmark],
    ["Language", report.siteMetadata?.observation.language],
    ["Page title", report.siteMetadata?.observation.title],
  ].filter(([, value]) => value && !/^(unknown|not identified|not captured|not determined)$/i.test(value.trim()));
  const { cookieRows, policyRows, consentRows, consentLinks, cmpLinks, historicalNotice } = detailedEvidenceLayout(report);
  const trackingRows = [...report.trackingExternalRows, ...report.preConsentRuntimeRows];
  const connectionRows = report.hstsEvidenceRow ? [...report.transportRows, report.hstsEvidenceRow] : report.transportRows;
  const controlCount = Object.values(report.controls).filter(status => status === "Observed").length;
  const privacy = focus === "ccpa_cpra" ? californiaPrivacyEvidence(report.privacyAuditEvidence, report.scan.id) : null;
  const verifiedPrivacyControls = privacy?.evidence?.controls ?? [];
  const notices = privacy?.evidence?.notices ?? [];
  const rightsAssessment = privacy ? report.californiaScore?.rightsAssessment : undefined;
  const hasRightsWording = rightsAssessment?.topics.some(topic => topic.status === "disclosed" && topic.passages.length);
  const visitRecap = consentChoicesRecap(report.cmpAudit, report.rejectVisitObservation);
  const controlRecap = visitRecap?.text ?? (report.consentControlsAvailable !== false ? `${controlCount} of 3 consent controls observed` : "Consent control evidence unavailable");
  const policyCoverage = retainedPolicyCoverage(policyRows, historicalNotice, report.verifiedPolicyDocumentUrls);
  const policyRecap = policyCoverage?.recap ?? ([policyRows.length ? evidenceSectionRecap(policyRows) : null,
    notices.length ? `${notices.length} ${notices.length === 1 ? "notice" : "notices"} retained` : null].filter(Boolean).join(" · ") ||
    (hasRightsWording ? "Rights wording retained" : evidenceSectionRecap(policyRows)));
  const sameSiteMeasurement = report.adTechDetails?.filter(row => row.kind === "same_site_measurement");
  const inventoryLink = hasResourceInventory ? <EvidenceJumpLink targetId="report-resource-inventory">View Services &amp; Resources</EvidenceJumpLink> : null;
  const policyUrls = report.verifiedPolicyDocumentUrls ?? [...new Set(policyRows.flatMap(row => row.policyEvidence?.sourceUrl ? [row.policyEvidence.sourceUrl] : []))];
  const policyEvidence = policyRows.length ? (
    <div className="mt-3 divide-y divide-zinc-200 border-t border-zinc-200" data-historical-notice={historicalNotice?.scanId}>
      {policyRows.map(row => {
        const topic = row.noticeTopic;
        const retainedPassages = topic && historicalNotice ? historicalPrivacyNoticePassages(topic, historicalNotice) : null;
        const legacyPassages = row.policyEvidence ?? (row.id === "privacy-notice-surface" && report.scan.id === SHADOW_REPORT.scan.id ? SHADOW_PRIVACY_NOTICE_EVIDENCE : null);
        return <DetailedEvidenceFinding key={row.id} id={evidenceRowAnchor(row.id)} title={row.title}
          summary={topic ? row.summary : policyFindingSummary({ ...row, hasSupportingEvidence: Boolean(row.policyEvidence?.sections.length) })} assessmentStatus={row.status}
          badge={<StatusBadge status={row.status} />}
          headerActions={retainedPassages ? <ShadowPolicyEvidenceViewer findingLabel={row.title}>{retainedPassages}</ShadowPolicyEvidenceViewer>
            : !topic && legacyPassages ? <ShadowPolicyEvidenceViewer evidence={legacyPassages} findingLabel={row.title} /> : null}
          showEvidenceTools={!topic}
          canonicalEvidenceJson={row.canonicalEvidenceJson} correctionSteps={row.correctionSteps}
          evidenceJson={row.evidenceJson} evidenceRefs={row.evidenceRefs}>
          {row.aliases?.map(alias => <span key={alias} hidden id={evidenceRowAnchor(alias)} data-shared-evidence-target={evidenceRowAnchor(row.id)} />)}
          {topic && historicalNotice ? <HistoricalPrivacyNoticeRowDetails topic={topic} evidence={historicalNotice} /> : null}
        </DetailedEvidenceFinding>;
      })}
    </div>
  ) : !notices.length && !hasRightsWording ? <EvidenceCoverageNote>Detailed policy and disclosure checks are unavailable for this visit.</EvidenceCoverageNote> : null;
  return (
    <section className={`scroll-mt-6 border-t border-zinc-200 bg-white [&_:target]:scroll-mt-6 [&_[data-evidence-target]]:scroll-mt-6 ${compact ? "[&_.p-5]:!px-3 [&_.p-5]:!py-2 [&_.mt-5]:!mt-2.5 [&_.py-3]:!py-1.5 [&_h3]:!text-sm [&_summary]:min-h-8" : ""}`} id="evidence">
      <div className={compact ? "py-4" : "mx-auto max-w-[90rem] px-5 py-8 lg:px-10 lg:py-10"}>
        <div className="grid gap-4 lg:grid-cols-[minmax(18rem,0.8fr)_minmax(32rem,1.2fr)] lg:items-center">
          <div>
            <h2 className={compact ? "text-xl font-semibold" : reportSectionTitle}>Detailed evidence</h2>
          </div>
          <RatingMix report={report} homepage={compact && Boolean(report.fullSite)} />
        </div>
        <div className={`${compact ? "mt-3 gap-3" : "mt-6 gap-6"} evidence-directory-grid grid items-start sm:grid-cols-2`}>
          <EvidenceColumns siteIntegrity={<SiteIntegrityEvidence finding={report.siteIntegrity} />} hasSiteIntegrity={Boolean(report.siteIntegrity)}>
            {additionalEvidence}
            <CmpDetails audit={report.cmpAudit} vendor={report.consentVendor} compact={compact} sharedEvidence={cmpLinks}
              relatedEvidence={[
                ...(report.preConsentRuntimeRows[0] ? [{ label: "View cookies and storage", targetId: evidenceRowAnchor(report.preConsentRuntimeRows[0].id) }] : []),
                ...(report.trackingExternalRows[0] ? [{ label: "View tracking evidence", targetId: evidenceRowAnchor(report.trackingExternalRows[0].id) }] : []),
                ...(policyRows[0] ? [{ label: "View policy evidence", targetId: evidenceRowAnchor(policyRows[0].id) }] : []),
              ]}
              bannerPreview={report.scan.consentBannerPreview}
              rejectPreview={report.scan.consentRejectPreview}
              prominencePreview={report.scan.consentProminencePreview}
              cookieEvidenceAnchor={cookieRows[0] ? evidenceRowAnchor(cookieRows[0].id) : undefined} rejectActionAvailable={Boolean(report.rejectPath)}
              evidenceRows={[...report.consentRows, ...report.gdprTransparencyRows, ...report.preConsentRuntimeRows, ...report.trackingExternalRows]} />
            <details id="consent-review-evidence" className="group/consent border-b border-r border-zinc-200 p-5">
              <EvidenceSectionHeader title={EVIDENCE_SECTION_TITLES.consent}
                recap={verifiedPrivacyControls.length ? `${controlRecap} · ${verifiedPrivacyControls.length} verified privacy ${verifiedPrivacyControls.length === 1 ? "control" : "controls"}` : controlRecap}
                badge={<EvidenceHeaderStatus rows={consentRows.filter(row => row.id !== "reject_all_path_availability")} />} />
              {report.consentControlsAvailable !== false ? <div id="consent-choice-controls" className="mt-3 scroll-mt-6"><ControlStatusGrid compact report={report} /></div> :
                !consentRows.length && !report.acceptPath && !report.rejectPath ? <EvidenceCoverageNote>Consent control evidence is unavailable for this visit.</EvidenceCoverageNote> : null}
              {visitRecap && <EvidenceJumpLink targetId={visitRecap.targetId} className="mt-3 inline-block text-xs">View consent evidence ↓</EvidenceJumpLink>}
              <CaliforniaVerifiedPrivacyControls controls={verifiedPrivacyControls} />
              {report.acceptPath || report.rejectPath ? (
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {report.acceptPath ? <CompactAcceptPathCard projection={report.acceptPath} /> : null}
                  {report.rejectPath ? <div id="post-reject-action-evidence" className="scroll-mt-6"><CompactRejectPathCard projection={report.rejectPath}
                    sharedEvidenceTarget={consentLinks.post_reject_tracking_reduction?.targetId} /></div> : null}
                </div>
              ) : null}
              <EvidenceIndexRows rows={consentRows} sharedEvidence={consentLinks} />
            </details>
            {individualSelectionEvidence}
            {compact && report.fullSite ? <SitewideEvidenceCard /> : <details className="group/tracking border-b border-r border-zinc-200 p-5">
              <EvidenceSectionHeader title={EVIDENCE_SECTION_TITLES.tracking} recap={evidenceSectionRecap(trackingRows)} badge={<EvidenceHeaderStatus rows={trackingRows} />} />
              <AdTechRequestDetails rows={sameSiteMeasurement} />
              <EvidenceIndexRows rows={trackingRows} />
              {!trackingRows.length && !sameSiteMeasurement?.length ? <EvidenceCoverageNote>
                <p>Detailed tracking, embed, and browser storage checks are unavailable for this visit.</p>{inventoryLink}
              </EvidenceCoverageNote> : null}
            </details>}
            <details id={focus === "gdpr_eprivacy" ? "gdpr-eprivacy-evidence" : undefined} className="group/policy border-b border-r border-zinc-200 p-5">
              <EvidenceSectionHeader title={EVIDENCE_SECTION_TITLES.policy} recap={policyRecap} badge={<EvidenceHeaderStatus rows={policyRows} />} />
              {privacy ? <>
                <CaliforniaNoticeEvidence notices={notices} rightsAssessment={rightsAssessment} />
                {policyEvidence}
                <CaliforniaPrivacyWorkpaper privacy={privacy} scanId={report.scan.id} assessment={report.californiaPrivacyReview}
                  homepage={Boolean(report.fullSite)} gpcAvailable={Boolean(report.gpcResponse)}
                  coverage={report.californiaScore?.reviewCoverage} rightsAssessment={rightsAssessment}
                  collectionNoticeAssessment={report.californiaScore?.collectionNoticeAssessment} saleSharingAssessment={report.californiaScore?.saleSharingAssessment} />
              </> : <GdprEprivacyReview rows={policyRows} policyUrls={policyUrls} showCaptureSummary={!historicalNotice}>
                {policyEvidence}
              </GdprEprivacyReview>}
            </details>

            {report.accessibilityAudit ? <AccessibilityEvidence audit={report.accessibilityAudit} observation={report.accessibilityEvidence} /> : null}
            {!compact ? <details aria-label="Site metadata" className="group/metadata border-b border-r border-zinc-200 p-5">
              <EvidenceSectionHeader title="Page information" recap={`${metadataFields.length} details`} />
              {metadataFields.length ? <dl className="mt-3 grid gap-2 min-[360px]:grid-cols-2">
                {metadataFields.map(([label, value]) => <div key={label} className="min-w-0 rounded-md bg-slate-50 px-3 py-2"><dt className="text-xs text-slate-600">{label}</dt><dd className="mt-0.5 break-words text-sm font-medium">{value}</dd></div>)}
              </dl> : <EvidenceCoverageNote>Page details are unavailable for this visit.</EvidenceCoverageNote>}
            </details> : null}
            <details className="group/transport border-b border-r border-zinc-200 p-5">
              <EvidenceSectionHeader title={EVIDENCE_SECTION_TITLES.transport} recap={evidenceSectionRecap(connectionRows)} badge={<EvidenceHeaderStatus rows={connectionRows} />} />
              {connectionRows.length ? <EvidenceIndexRows rows={connectionRows} /> : <EvidenceCoverageNote>Connection security checks are unavailable for this visit.</EvidenceCoverageNote>}
            </details>
            {!compact && report.metrics.forms > 0 ? (
              <details className="group/collection border-b border-r border-zinc-200 p-5">
                <EvidenceSectionHeader title="Forms & fields" recap={`${report.metrics.forms} ${report.metrics.forms === 1 ? "form" : "forms"} · ${report.metrics.fields} ${report.metrics.fields === 1 ? "field" : "fields"}`} />
                <p className="mt-5 text-sm leading-6 text-zinc-600">Read-only main-document inventory. Field values were not retained. Assessment: {report.collectionStatus ?? "Unavailable"}.</p>
                {(report.collectionLimitations?.length ?? 0) > 0 ? (
                  <p className="mt-2 text-xs leading-5 text-amber-800">Coverage limits: {report.collectionLimitations?.join(", ")}.</p>
                ) : null}
                <div className="mt-4 divide-y divide-zinc-200 border-t border-zinc-200">
                  {(report.collectionSurfaces ?? []).map((surface, formIndex) => (
                    <details className="group/form py-3" key={`${surface.pageUrl}:${surface.title}:${formIndex}`}>
                      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 [&::-webkit-details-marker]:hidden">
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-zinc-950">{surface.title}</span>
                          <span className={`${monoClass} mt-1 block break-all text-[0.68rem] leading-5 text-zinc-500`}>{surface.pageUrl}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-xs text-zinc-500">{surface.method} · {surface.actionRelationship} · {surface.fields.length} {surface.fields.length === 1 ? "field" : "fields"} <DisclosureChevron className="h-3 w-3 group-open/form:rotate-180" /></span>
                      </summary>
                      <dl className="mt-3 grid grid-cols-2 gap-3 text-xs text-zinc-600">
                        <div><dt className="uppercase text-zinc-400">Action host</dt><dd className="mt-1">{surface.actionHostname ?? "Current page action"}</dd></div>
                        <div><dt className="uppercase text-zinc-400">Confidence</dt><dd className="mt-1">{surface.confidence}</dd></div>
                      </dl>
                      {surface.fieldsTruncated ? <p className="mt-3 text-xs text-amber-800">Additional candidate fields were not retained.</p> : null}
                      <div className="mt-4 overflow-x-auto border border-zinc-200">
                        <table className="w-full min-w-[42rem] border-collapse text-left text-xs">
                          <thead className="bg-zinc-50 text-zinc-500"><tr>{["Field", "Type", "Category", "Required", "State", "Confidence", "Evidence refs"].map((label) => <th className="border-b border-zinc-200 px-3 py-2 font-medium" key={label}>{label}</th>)}</tr></thead>
                          <tbody>{surface.fields.map((field, fieldIndex) => (
                            <tr className="border-b border-zinc-100 last:border-0" key={`${field.label}:${fieldIndex}`}>
                              <td className="px-3 py-2 font-medium text-zinc-900">{field.label}</td>
                              <td className={`${monoClass} px-3 py-2 text-zinc-600`}>{field.inputType}</td>
                              <td className="px-3 py-2 text-zinc-600">{field.semanticCategory}</td>
                              <td className="px-3 py-2 text-zinc-600">{field.required ? "Yes" : "No"}</td>
                              <td className="px-3 py-2 text-zinc-600">{field.state}</td>
                              <td className="px-3 py-2 text-zinc-600">{field.confidence}</td>
                              <td className={`${monoClass} max-w-48 break-all px-3 py-2 text-zinc-500`}>{field.evidenceRefs.join(", ") || "Not retained"}</td>
                            </tr>
                          ))}</tbody>
                        </table>
                      </div>
                    </details>
                  ))}
                </div>
              </details>
            ) : null}
            {GPC_CUSTOMER_RESULTS_ENABLED && reportSectionInFocus("gpc", report.reviewFocus ?? resolveReportReviewFocus(undefined, report.scan.originCode)) && report.gpcResponse &&
              <GpcEvidenceIndexCard projection={report.gpcResponse} requestDetails={report.adTechDetails?.filter(row => row.phase === "gpc_visit")} california />}
            <CmsSecurityEvidence projection={report.cmsSecurity} />
          </EvidenceColumns>
        </div>
        {!compact ? <>
        <div className="mt-10 [&_section]:!rounded-md [&_section]:!border-zinc-200 [&_section]:!bg-zinc-50/70 [&_.scan-report-button]:!h-9 [&_.scan-report-button]:!w-9 [&_.scan-report-button]:!rounded-md [&_.scan-report-button]:!border-zinc-300 [&_.scan-report-button]:!bg-white [&_.scan-report-button]:!text-zinc-600 [&_.scan-report-button]:!shadow-none [&_.scan-report-button]:hover:!border-zinc-500 [&_.scan-report-button]:hover:!text-zinc-950">
          <AgentSummaryActions domainLabel={report.scan.host} scanId={report.scan.id} />
        </div>
        <footer className="mt-10 flex flex-col gap-3 border-t border-zinc-200 pt-5 text-xs leading-5 text-zinc-500 sm:flex-row sm:items-start sm:justify-between">
          <p className="max-w-3xl">CertScore.ai can make mistakes. Automated observations can contain errors; verify findings before relying on them. Findings describe retained scan evidence and are not legal certification or legal advice.</p>
          <p className={`${monoClass} shrink-0`}>scan_id: {report.scan.id}</p>
        </footer>
        </> : null}
      </div>
    </section>
  );
}

function VariantBody({
  individualSelectionEvidence,
  allowRestrictedScanOptions,
  crawlPageId,
  defaultScanFrom,
  mode,
  phaseInventories,
  afterDetailedEvidence,
  report = SHADOW_REPORT,
  variant,
}: Omit<ShadowScanReportProps, "report"> & { report?: ShadowReportData }) {
  if (variant === "triage") return <TriageVariant report={report} />;
  if (variant === "timeline") return (
    <TimelineVariant
      individualSelectionEvidence={individualSelectionEvidence}
      allowRestrictedScanOptions={allowRestrictedScanOptions}
      crawlPageId={crawlPageId}
      defaultScanFrom={defaultScanFrom}
      mode={mode}
      phaseInventories={phaseInventories}
      afterDetailedEvidence={afterDetailedEvidence}
      report={report}
    />
  );
  if (variant === "scorecard") return <ScorecardVariant report={report} />;
  if (variant === "minimal") return <MinimalVariant report={report} />;
  return <BriefingVariant report={report} />;
}

export function ShadowScanReport({
  individualSelectionEvidence,
  header,
  canExportPdf = false,
  crawlPageId,
  journeyInventory,
  afterDetailedEvidence,
  reviewFocus,
  fullSiteNotice,
  allowRestrictedScanOptions,
  defaultScanFrom,
  mode = "public",
  phaseInventories,
  report: sourceReport = SHADOW_REPORT,
  variant,
}: ShadowScanReportProps) {
  const focus = resolveReportReviewFocus(reviewFocus ?? ("reviewFocus" in sourceReport ? sourceReport.reviewFocus : undefined), sourceReport.scan.originCode);
  const report = sourceReport.resultDisposition === "no_go" ? sourceReport : scopeReportPresentation({ ...sourceReport, reviewFocus: focus, adTechDetails: projectAdTechRequestDetails(sourceReport, focus),
    scan: { ...sourceReport.scan, reportUrl: reportUrlWithFocus(sourceReport.scan.reportUrl ?? `/scan/${sourceReport.scan.id}`, focus) } });
  const homepageContent = report.resultDisposition === "no_go" ? (
    <main className="mx-auto max-w-7xl space-y-8 px-5 py-10 lg:px-10">
      <ReportIdentity enhancedActions hideShare allowRestrictedScanOptions={allowRestrictedScanOptions} defaultScanFrom={defaultScanFrom} mode={mode} report={report} />
      <section aria-label="Scan access limitation" className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <p className={reportEyebrow}>Scan not representative · Not scored</p>
        <h2 className={`mt-3 ${reportSectionTitle}`}>{report.noGo.title}</h2>
        <p className="mt-4 text-zinc-700">{report.noGo.explanation}</p>
        <p className="mt-3 text-zinc-700">{report.noGo.summary}</p>
        {report.noGo.evidenceExcerpt ? <blockquote className="mt-4 border-l-2 border-amber-400 pl-4 text-sm text-zinc-600">{report.noGo.evidenceExcerpt}</blockquote> : null}
        {report.browserGuidance
          ? <NoGoBrowserExtensionRecovery guidance={report.browserGuidance} />
          : <p className="mt-5 font-medium">{report.noGo.recommendedNextAction}</p>}
      </section>
    </main>
  ) : (
    <>
      <VariantBody
        individualSelectionEvidence={individualSelectionEvidence}
        allowRestrictedScanOptions={allowRestrictedScanOptions}
        crawlPageId={crawlPageId}
        defaultScanFrom={defaultScanFrom}
        mode={mode}
        phaseInventories={phaseInventories}
        afterDetailedEvidence={afterDetailedEvidence}
        report={report}
        variant={variant}
      />
      {!report.fullSite && variant !== "timeline" ? <><EvidenceDirectory report={report} />{afterDetailedEvidence}</> : null}
    </>
  );

  const homepageRejectJourney = report.resultDisposition !== "no_go"
    ? report.rejectJourneys?.results.find(journey => journey.auditedUrl === report.scan.url) : undefined;
  const body = report.resultDisposition !== "no_go" && report.fullSite ? <FullSiteWorkspace localScanOrigin={report.scan.execution ? report.scan.origin : undefined} journeyInventory={journeyInventory} rejectJourneys={report.rejectJourneys} homepageOptOut={focus === "ccpa_cpra" ? buildConsentTrackingOverview(report, focus).find(tile => tile.id === "opt-out") : undefined} californiaAssessment={report.californiaPrivacyReview} californiaScore={report.californiaScore} reviewFocus={focus} afterAcceptForms={report.collectionTableRows?.filter(isAfterAcceptForm)} afterAcceptFormsLimited={report.afterAcceptFormsLimited} formDestinationEvidence={<FormDestinationEvidence projection={report.formDestinations} warning={report.formDestinationWarning} />} homepageRuntimeCards={report.executiveRuntimeCards} executiveActions={<ShadowReportShareMenu key="report-actions" fullSite reportUrl={report.scan.reportUrl ?? SHADOW_REPORT_SOURCE_URL} scanId={report.scan.id} siteLabel={report.scan.host} />} homepageTimeline={<ReportPageEventTimeline key="homepage-timeline" relatedEvidence={individualSelectionEvidence && <IndividualSelectionEvidenceLink />} siteJourney={journeyInventory?.journey} journeyControls={journeyInventory?.links} withdrawal={report.withdrawal} events={report.timeline} accept={report.actionTimelines?.accept} reject={report.actionTimelines?.reject} gpc={report.gpcTimeline} rejectJourneys={homepageRejectJourney ? { results: [homepageRejectJourney], missing: 0, inventory: journeyInventory ? undefined : report.rejectJourneys?.inventory } : undefined} />} executiveSnapshot={<SignalSnapshot key="homepage-snapshot" siteOverview report={report} />} evidenceDirectory={<><EvidenceDirectory compact report={report} individualSelectionEvidence={individualSelectionEvidence} />{afterDetailedEvidence}</>} homepageVerdict={report.verdict} homepageHighlightLinks={report.assessmentHighlightLinks} homepageHighlightExpansion={report.assessmentHighlightExpansion} initialNotice={fullSiteNotice} scanId={report.scan.id} requested={report.fullSite} homepageGraph={report.runtimeEvidenceGraph} homepageFindings={report.findings} homepageUrl={report.scan.url} siteMetadata={report.siteMetadata} identity={<ReportIdentity compact enhancedActions workspaceIdentity report={report} />} identityWithoutSharing={<ReportIdentity compact enhancedActions workspaceIdentity hideShare report={report} />} scanNext={<ReportScanNext allowRestrictedScanOptions={allowRestrictedScanOptions} defaultScanFrom={defaultScanFrom} mode={mode} report={report} />}>{homepageContent}</FullSiteWorkspace> : homepageContent;

  const reportContent = focus === "ccpa_cpra" && report.resultDisposition !== "no_go" && report.gpcResponse
    ? <GpcInventoryProvider summaryTile={crawlPageId ? buildCrawlPageGpcTile(report.gpcResponse.assessment) : undefined} tile={buildGpcTile(report)}>{body}</GpcInventoryProvider> : body;

  const completionEvent = !crawlPageId && report.resultDisposition !== "no_go" && !report.fullSite
    ? <ScanCompletedEvent scanId={report.scan.id} scanSource={mode === "authenticated" ? "dashboard" : "homepage"} domain={report.scan.host} /> : null;

  const reportDisclaimer = <p className="mx-auto mt-6 px-5 pb-6 text-center text-xs text-zinc-500">CertScore.ai can make mistakes. Verify all findings.</p>;

  if (mode === "authenticated") {
    return (
      <ReportPdfAccessProvider allowed={canExportPdf}>
      <div className="-mx-5 min-h-screen overflow-x-hidden bg-[#fcfcfb] text-zinc-950 lg:-mx-10">
        {completionEvent}
        {reportContent}
        {report.resultDisposition !== "no_go" ? <ReportEvidenceHashNavigation /> : null}
        {reportDisclaimer}
      </div>
      </ReportPdfAccessProvider>
    );
  }

  return (
    <ReportPdfAccessProvider allowed={canExportPdf}>
    {header}
    <div className="min-h-screen overflow-x-hidden bg-[#fcfcfb] text-zinc-950">
      <ScanProgressReportVisible scanId={report.scan.id} trackTiming={report.resultDisposition !== "no_go"} />
      {completionEvent}
      {!header && <SiteHeader mobilePrimaryAction="sign-in" wide />}
      {reportContent}
      {report.resultDisposition !== "no_go" ? <ReportEvidenceHashNavigation /> : null}
      {reportDisclaimer}
      <SiteFooter hideDisclaimer wide />
    </div>
    </ReportPdfAccessProvider>
  );
}
