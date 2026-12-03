import "server-only";
import { buildTimelineReportModel } from "../../components/scans/report-lab/timeline-report-model";
import type { ScanDetailResponse } from "./get-scan-by-id";
import { buildMaterializedLocalV2Detail } from "./local-v2-dag-report";
import { historicalPrivacyNoticeReportEvidence, loadConfiguredHistoricalPrivacyNotice } from "./local-historical-privacy-notice";
import { deriveScanReportProjection } from "./scan-report-projection";
import {
  buildPersistedScanReportProjection, readPersistedScanReportProjection, SCAN_REPORT_PROJECTION_VERSION,
} from "./scan-report-projection-contract";


/** In-memory report projection over a verified local archive. */
export async function loadLocalHistoricalPrivacyNoticePreview(scanId: string, host: string | null) {
  const replay = await loadConfiguredHistoricalPrivacyNotice(scanId, host).catch(() => null);
  if (!replay) return null;

  const { bundle, policyTextEvidenceContext, review } = replay;
  const record = {
    scan: {
      id: review.scanId, status: "completed", scanType: "full", domainHostname: new URL(review.startingPageUrl).hostname,
      scanFromLabel: "Local retained scan", scanFromValue: "local", scanConfigJson: { normalizedUrl: review.startingPageUrl },
      createdAt: bundle.startedAt, startedAt: bundle.startedAt, completedAt: bundle.completedAt, pagesRequested: 1, pagesScanned: 1,
    },
    events: [], pageEvidence: [], policyEnrichment: [], policyReviewQueue: [], preconsentViolations: [],
    primaryPolicyEnrichment: null, runtimeArtifacts: {}, signals: [], snapshot: {}, trackerVendors: [], validationFindings: [],
  } as unknown as ScanDetailResponse;
  const materialized = buildMaterializedLocalV2Detail(record, bundle, { policyTextEvidenceContext });
  const { canonicalInputRecord, canonicalReportProjection } = await deriveScanReportProjection(materialized, { skipDomainRankLookup: true });
  const persisted = buildPersistedScanReportProjection(canonicalInputRecord, { canonicalReportProjection });
  const reloaded = readPersistedScanReportProjection({ scan: record.scan, snapshot: {
    report_projection_status: "ready", report_projection_version: SCAN_REPORT_PROJECTION_VERSION,
    report_projection_computed_at: bundle.completedAt, report_projection_source_hash: review.sourceBundle.sha256,
    report_projection_payload: JSON.parse(persisted.serialized), report_projection_payload_sha256: persisted.sha256,
    report_projection_payload_size_bytes: persisted.sizeBytes,
  } });
  if (!reloaded) return null;
  const report = buildTimelineReportModel(reloaded);
  report.scan.reportUrl = `/dev-fixtures/historical-privacy-notice/${encodeURIComponent(scanId)}`;
  if (report.resultDisposition === "no_go") return { report, record: reloaded };
  return { record: reloaded, report: { ...report, historicalPrivacyNotice: historicalPrivacyNoticeReportEvidence(review) } };
}
