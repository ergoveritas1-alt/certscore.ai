import { projectWithdrawalPage } from "./withdrawal-assessment";
import { projectCrossPageRejectCaliforniaEvidence } from "./cross-page-reject-california";
import { createHash } from "node:crypto";
import { canonicalEvidenceBundleSchema, localRejectReturnSchema } from "@certscore/contracts";
import { readChoicePathExecution } from "../../lib/scans/choice-path-execution";
import type { CrawlObservation } from "@website-signal-risk-scanner/shared";
import { readFullSiteChoiceEvidence } from "@website-signal-risk-scanner/shared/dist/full-site-privacy-artifact";
import { deriveCaliforniaRegulatoryScore } from "../../lib/scans/california-regulatory-score";
import type { GdprEprivacyCoverageChecklistItem } from "../../lib/scans/gdpr-eprivacy-coverage-checklist";
import { buildUnifiedFindingDisplayPackets } from "../../lib/scans/unified-findings";
import { deriveCanonicalOverallScoreForReport } from "./canonical-overall-score";
import { projectCrawlObservedScoreBasis } from "./california-observed-score-basis";
import { projectCaliforniaPrivacyReview } from "./california-privacy-review-projection";

export function projectCrawlPageAssessment(input: {
  pagePrivacy: unknown;
  visit: CrawlObservation;
  rows: GdprEprivacyCoverageChecklistItem[];
  choice: Record<string, unknown> | null;
  accessibilityAudit: unknown;
  siteIntegrity: unknown;
  fullSiteCrossPageReject?: unknown;
}) {
  const { visit, choice, rows } = input;
  const raw = choice ? readFullSiteChoiceEvidence(input.pagePrivacy) as { baseline?: unknown; gpc?: unknown } : null;
  const baseline = canonicalEvidenceBundleSchema.safeParse(raw?.baseline).data;
  if (baseline?.scanNoGoAssessment?.decision === "no_go") return null;
  const assessment = baseline ? projectCaliforniaPrivacyReview(baseline, {
    sha256: createHash("sha256").update(JSON.stringify(raw!.baseline)).digest("hex"), verificationStatus: "verified",
  }, visit.finalUrl ?? visit.requestedUrl) : null;
  if (choice && baseline && assessment?.contractVersion === "certscore.california-privacy-review.v10" && !assessment.observedScoreBasis) {
    const basis = projectCrawlObservedScoreBasis(baseline, visit, assessment.sourceHash);
    if (basis) assessment.observedScoreBasis = basis;
  }
  const runtimeArtifacts = { ...choice, accessibilityAudit: input.accessibilityAudit, siteIntegrity: input.siteIntegrity };
  const packets = buildUnifiedFindingDisplayPackets({ runtimeArtifacts, reviewFindingCandidates: [], validationFindings: [], validationFindingLookup: new Map() });
  const crossPageReject = { receipt: input.fullSiteCrossPageReject, url: visit.finalUrl ?? visit.requestedUrl };
  const { findings: crossPageFindings, reviewCookies: crossPageReviewCookies } =
    projectCrossPageRejectCaliforniaEvidence(crossPageReject.receipt, visit.attemptId, crossPageReject.url, visit.completedAt);
  const crossPageChoiceVisit = crossPageReject.receipt ? { scanId: visit.attemptId, findings: crossPageFindings, crossPageReject } : undefined;
  const withdrawal = projectWithdrawalPage(input.pagePrivacy, visit, choice?.postAcceptEvidenceProjection);
  const withdrawalPages = withdrawal ? [withdrawal] : [];
  const california = deriveCaliforniaRegulatoryScore({ assessment, checklistRows: rows, unifiedFindings: packets, withdrawalPages },
    crossPageChoiceVisit ? [crossPageChoiceVisit] : []);
  const score = deriveCanonicalOverallScoreForReport({ scanRecord: { scan: { status: visit.status }, runtimeArtifacts },
    checklistRows: rows, unifiedFindings: packets, withdrawalPages });
  const privacy = (raw ?? readFullSiteChoiceEvidence(input.pagePrivacy)) as Record<string, unknown> | null;
  const bound = privacy?.parentScanId === visit.parentScanId && privacy?.pageId === visit.pageJobId &&
    privacy?.attemptId === visit.attemptId && privacy?.configurationHash === visit.configurationHash;
  const readReturn = (value: unknown, confirmed: boolean | undefined) => {
    const receipt = localRejectReturnSchema.safeParse(value).data;
    if (bound && receipt?.url === visit.requestedUrl &&
        (receipt.status === "unavailable" || confirmed && receipt.url === visit.finalUrl)) return receipt;
  };
  const laterRejectReturn = readReturn(privacy?.laterRejectReturn,
    readChoicePathExecution(choice?.postRefusalEvidenceProjection, "reject")?.consentConfirmed);
  const withdrawalReturn = readReturn(privacy?.laterWithdrawalReturn, withdrawal?.status === "completed");
  const laterWithdrawalReturn = withdrawalReturn?.version === "local_klaro_reject_return.v1" ? withdrawalReturn : undefined;
  return { raw, baseline, assessment, packets, crossPageFindings, crossPageReviewCookies, crossPageChoiceVisit, california,
    score, withdrawal, laterRejectReturn, laterWithdrawalReturn };
}
