import { createHash } from "node:crypto";
import { canonicalEvidenceBundleSchema } from "@certscore/contracts";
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
  const california = deriveCaliforniaRegulatoryScore({ assessment, checklistRows: rows, unifiedFindings: packets });
  const score = deriveCanonicalOverallScoreForReport({ scanRecord: { scan: { status: visit.status }, runtimeArtifacts }, checklistRows: rows, unifiedFindings: packets });
  return { raw, assessment, packets, california, score };
}
