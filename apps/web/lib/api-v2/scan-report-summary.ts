import { collectionSurfaceAssessmentSchema, postAcceptReportProjectionSchema } from "@certscore/contracts";
import { formCountStatus, scanFormsSummarySchema, scanScoreExplanationSchema } from "@certscore/api-contracts";
import type { ScanDetailResponse } from "../../server/scans/get-scan-by-id";
import { getPersistedCanonicalReportProjection } from "../../server/scans/persisted-canonical-report-projection";
import { deriveCanonicalOverallScoreExplanationForReport, CANONICAL_OVERALL_SCORE_VERSION } from "../../server/scans/canonical-overall-score";
import { withdrawalFindingId } from "../scans/withdrawal-report";
import { projectPostAcceptForms } from "../scans/post-accept-form-projection";
import { isAfterActionReportEligible, retainedConsentAssessment } from "../scans/after-action-report-eligibility";
import { buildChecklistConcernTopFindings } from "../scans/checklist-concern-top-findings";
import { projectScanReportNoGo } from "../scans/scan-report-disposition";

/** Summarizes canonical persisted outputs only; never recovers missing observations or findings. */
export function projectScanFormsSummary(scan: ScanDetailResponse) {
  if (scan.scan.status !== "completed" || projectScanReportNoGo(scan)) return null;
  const canonical = getPersistedCanonicalReportProjection(scan);
  if (!canonical) return null;
  const parsedAssessment = collectionSurfaceAssessmentSchema.safeParse(canonical.collectionSurfaceAssessment);
  const assessment = parsedAssessment.success && parsedAssessment.data.scanId === scan.scan.id ? parsedAssessment.data : null;
  const preConsentCapture = !assessment || assessment.assessmentStatus === "not_testable" ? "unavailable"
    : assessment.assessmentStatus === "limited" ? "limited" : "complete";
  const preConsentObserved = preConsentCapture === "unavailable" ? null : assessment!.forms.length;
  const runtime = scan.runtimeArtifacts;
  const packet = postAcceptReportProjectionSchema.safeParse(runtime?.postAcceptEvidenceProjection ?? runtime?.post_accept_evidence_projection);
  const afterAccept = projectPostAcceptForms(scan);
  const retained = isAfterActionReportEligible(retainedConsentAssessment(scan), "accept") && packet.success &&
    Boolean(packet.data.formSnapshotCapture || packet.data.formCapture);
  const afterAcceptObserved = retained ? afterAccept.rows.length : null;
  if (preConsentObserved === null && afterAcceptObserved === null) return null;
  const totalObserved = (preConsentObserved ?? 0) + (afterAcceptObserved ?? 0);
  const afterAcceptExpected = isAfterActionReportEligible(retainedConsentAssessment(scan), "accept") && packet.success &&
    packet.data.interactionDiagnostics?.click.outcome === "completed";
  const incomplete = preConsentCapture !== "complete" || afterAcceptExpected && (!retained || afterAccept.limited);
  return scanFormsSummarySchema.parse({ contractVersion: "certscore.forms-summary.v1",
    scope: "starting_page_reportable_observations", totalObserved,
    countStatus: formCountStatus(totalObserved, incomplete),
    preConsentObserved, afterAcceptObserved, preConsentCapture,
    afterAcceptCapture: !retained ? "unavailable" : afterAccept.limited ? "limited" : "retained" });
}

export function projectScanScoreExplanation(scan: ScanDetailResponse, score: number | null) {
  const persistedScoreVersion = scan.snapshot?.score_version;
  if (score === null || scan.scan.status !== "completed" || projectScanReportNoGo(scan) ||
    typeof persistedScoreVersion !== "string" || ![CANONICAL_OVERALL_SCORE_VERSION, "overall-posture.v13", "overall-posture.v12", "overall-posture.v11", "overall-posture.v10", "overall-posture.v9", "overall-posture.v8"].includes(persistedScoreVersion)) return null;
  const canonical = getPersistedCanonicalReportProjection(scan);
  if (!canonical) return null;
  const explanation = deriveCanonicalOverallScoreExplanationForReport({ scanRecord: scan,
    checklistRows: canonical.checklistRows, unifiedFindings: canonical.globalUnifiedFindings,
    ...(persistedScoreVersion === "overall-posture.v8" ? { scorePolicyVersion: "gdpr-eprivacy-posture.v18" as const }
      : persistedScoreVersion === "overall-posture.v9" ? { scorePolicyVersion: "gdpr-eprivacy-posture.v19" as const }
      : ["overall-posture.v10", "overall-posture.v11"].includes(persistedScoreVersion) ? { scorePolicyVersion: "gdpr-eprivacy-posture.v20" as const } : persistedScoreVersion === "overall-posture.v12" ? { scorePolicyVersion: "gdpr-eprivacy-posture.v21" as const } : {}) });
  // Never reinterpret a historical score with a different current policy.
  if (!explanation || explanation.score !== score) return null;
  const checklistFindings = buildChecklistConcernTopFindings(canonical.checklistRows);
  const parsed = scanScoreExplanationSchema.safeParse({ ...explanation, contractVersion: "certscore.score-explanation.v1",
    scope: "starting_page_canonical_score", deductions: explanation.deductions.map(family => ({ ...family,
      rules: family.rules.map(rule => ({ ...rule, findingIds: [
        ...(rule.ruleId === withdrawalFindingId ? [withdrawalFindingId] : []),
        ...checklistFindings.filter(finding => finding.id === `regulatory_gap__gdpr_eprivacy__${rule.ruleId}`).map(finding => finding.id),
        ...canonical.ownerUnifiedFindings.filter(finding => finding.unifiedFindingId === rule.ruleId ||
          (rule.ruleId === "post_reject_tracking_reduction" && rule.decisionVerification === "unconfirmed" && finding.unifiedFindingId === "post_reject_click_tracking"))
          .map(finding => finding.unifiedFindingId),
      ].slice(0, 4) })),
    })) });
  return parsed.success ? parsed.data : null;
}
