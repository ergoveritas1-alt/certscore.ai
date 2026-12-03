import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ShadowScanReport } from "../../../../components/scans/report-lab/shadow-scan-report";
import { buildTimelineReportModel } from "../../../../components/scans/report-lab/timeline-report-model";
import type { ScanDetailResponse } from "../../../../server/scans/get-scan-by-id";
import { buildMaterializedLocalV2Detail } from "../../../../server/scans/local-v2-dag-report";
import { historicalPrivacyNoticeReportEvidence, loadConfiguredHistoricalPrivacyNotice } from "../../../../server/scans/local-historical-privacy-notice";
import { deriveScanReportProjection } from "../../../../server/scans/scan-report-projection";
import {
  buildPersistedScanReportProjection, readPersistedScanReportProjection, SCAN_REPORT_PROJECTION_VERSION,
} from "../../../../server/scans/scan-report-projection-contract";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Local historical privacy notice review", robots: { index: false, follow: false } };

export default async function HistoricalPrivacyNoticePreview({ params }: { params: Promise<{ scanId: string }> }) {
  const { scanId } = await params;
  const replay = await loadConfiguredHistoricalPrivacyNotice(scanId, (await headers()).get("host")).catch(() => null);
  if (!replay) notFound();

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
  if (!reloaded) notFound();
  const report = buildTimelineReportModel(reloaded);
  report.scan.reportUrl = `/dev-fixtures/historical-privacy-notice/${encodeURIComponent(scanId)}`;
  return <ShadowScanReport
    report={report.resultDisposition === "no_go" ? report : { ...report, historicalPrivacyNotice: historicalPrivacyNoticeReportEvidence(review) }}
    reviewFocus="gdpr_eprivacy"
    variant="timeline"
  />;
}
