import "server-only";
import { loadFullSiteRejectAssessment } from "./full-site-reject-evidence";

type ReportScan = Parameters<typeof loadFullSiteRejectAssessment>[0];
type ScopePages = Parameters<typeof loadFullSiteRejectAssessment>[1];

export async function loadFullSiteConsentEvidence(record: ReportScan, pages: ScopePages) {
  const crossPageReject = await loadFullSiteRejectAssessment(record, pages);
  return {
    ...(crossPageReject ? { crossPageReject } : {}),
  };
}
