import { projectSiteAssessment } from "../../lib/api-v2/site-assessment";
import { loadFullSiteReportPreview } from "./full-site-report";
import { loadFullSiteRejectAssessment } from "./full-site-reject-evidence";

export async function loadScanSiteAssessment(record: Parameters<typeof loadFullSiteRejectAssessment>[0]) {
  if (record.scan.status !== "completed" || record.scan.scanConfigJson?.fullSite !== true) return undefined;
  const preview = await loadFullSiteReportPreview(record.scan.id);
  if (!preview || ["waiting_homepage", "running"].includes(preview.summary.state.status)) return undefined;
  return projectSiteAssessment({ ...preview, crossPageReject: await loadFullSiteRejectAssessment(record, preview.completedPages) });
}
