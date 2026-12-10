import "server-only";
import { buildTimelineReportModel } from "../../../components/scans/report-lab/timeline-report-model";
import type { ScanDetailResponse } from "../../../server/scans/get-scan-by-id";

export function buildLegacyPrivateAuditReport(record: ScanDetailResponse) {
  try {
    return buildTimelineReportModel(record);
  } catch {
    // Older reports may lack the canonical evidence needed by the current report model.
    return undefined;
  }
}
