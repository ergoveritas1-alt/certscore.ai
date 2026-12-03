import "server-only";
import { buildTimelineReportModel } from "../../components/scans/report-lab/timeline-report-model";
import { buildDetailedEvidenceExport } from "../../lib/scans/detailed-evidence-report";
import type { ScanDetailResponse } from "./get-scan-by-id";
import { historicalPrivacyNoticeReportEvidence, loadConfiguredHistoricalPrivacyNotice } from "./local-historical-privacy-notice";

export async function localHistoricalNoticeEvidence(scanId: string, host: string | null) {
  const replay = await loadConfiguredHistoricalPrivacyNotice(scanId, host).catch(() => null);
  return replay ? historicalPrivacyNoticeReportEvidence(replay.review) : undefined;
}

export async function localHistoricalNoticeDocumentSection(record: ScanDetailResponse, host: string | null, focus: string) {
  if (focus !== "gdpr_eprivacy") return undefined;
  const historicalPrivacyNotice = await localHistoricalNoticeEvidence(record.scan.id, host);
  if (!historicalPrivacyNotice) return undefined;
  const report = buildTimelineReportModel(record);
  if (report.resultDisposition === "no_go") return undefined;
  return buildDetailedEvidenceExport({ ...report, reviewFocus: "gdpr_eprivacy", historicalPrivacyNotice })
    .detailedEvidence.sections.find(section => section.id === "policy");
}
