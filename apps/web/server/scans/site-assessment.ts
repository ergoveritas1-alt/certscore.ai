import { projectSiteAssessment } from "../../lib/api-v2/site-assessment";
import { loadFullSiteReportPreview } from "./full-site-report";
import type { ScanDetailResponse } from "./get-scan-by-id";

export async function loadScanSiteAssessment(record: Pick<ScanDetailResponse, "scan">) {
  if (record.scan.status !== "completed" || record.scan.scanConfigJson?.fullSite !== true) return undefined;
  const preview = await loadFullSiteReportPreview(record.scan.id);
  if (!preview || ["waiting_homepage", "running"].includes(preview.summary.state.status)) return undefined;
  return projectSiteAssessment(preview);
}
