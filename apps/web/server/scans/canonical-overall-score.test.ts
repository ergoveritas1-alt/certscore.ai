import { highRiskAfterRejectAssessment } from "../../lib/scans/test-fixtures/after-reject-scoring";
import assert from "node:assert/strict";
import test from "node:test";
import type { UnifiedFindingDisplayPacket } from "../../lib/scans/unified-findings";
import type { GdprEprivacyCoverageChecklistItem } from "../../lib/scans/gdpr-eprivacy-coverage-checklist";
import {
  CALIFORNIA_GPC_NO_SUPPRESSION_POLICY_KEY,
  CALIFORNIA_GPC_RESPONSE_POLICY_VERSION,
} from "../../lib/scans/california-gpc-response-policy";
import { deriveCanonicalOverallScoreForReport, deriveCanonicalOverallScoreExplanationForReport } from "./canonical-overall-score";
import { deriveCaliforniaFullSiteScore, deriveCaliforniaRegulatoryScore } from "../../lib/scans/california-regulatory-score";
import { withdrawalFinding, withdrawalScorePolicy } from "../../lib/scans/withdrawal-report";
import type { WithdrawalPage } from "@certscore/api-contracts";
import { californiaCoverageFixture, CA_FIXTURE_SOURCE, CA_FIXTURE_URL } from "./california-review-coverage.fixture";
import { projectCaliforniaPrivacyReview } from "./california-privacy-review-projection";

const checkedChecklist = [{
  assessmentStatus: "checked",
  criticalEvidence: { retainedEvidence: { consentSurfaceObserved: true } },
  evidenceState: "observed",
  id: "consent_surface_observed",
  status: "Observed",
}] as unknown as GdprEprivacyCoverageChecklistItem[];

test("confirmed withdrawal evidence is charged once by both canonical scorers per page or site", () => {
  const dirty: WithdrawalPage = {
    pageId: "699eb9d3-7aaa-4122-93a8-0d5aa095ac84", auditedUrl: CA_FIXTURE_URL, status: "completed",
    readback: { cookie: false, manager: null }, terminalReadback: { cookie: false, manager: null },
    readbackLabel: "Withdrawal read back as denied", windowMs: 8000, extended: false, itemCount: 2,
    requests: [1, 2].map(startedAtMs => ({ label: "Analytics", method: "POST", resource: "/collect",
      purpose: "analytics", httpStatus: 204, phase: "confirmed_withdrawal", awaitingResponseAtEnd: false, startedAtMs })),
  };
  const reversal: WithdrawalPage = { ...dirty, pageId: "b7bd29fe-150d-4c7b-897a-ac16fcc11aaa",
    status: "incomplete", reason: "withdrawal_changed", readbackLabel: "Accept read back after verified withdrawal",
    terminalReadback: { cookie: true, manager: null }, itemCount: null, requests: [] };
  const quiet: WithdrawalPage = { ...dirty, itemCount: 0, requests: [] };
  const eu = { scanRecord: { scan: { id: dirty.pageId, status: "completed" }, runtimeArtifacts: { withdrawalAfterAccept: dirty } },
    checklistRows: checkedChecklist, unifiedFindings: [] };
  const fixture = californiaCoverageFixture();
  const assessment = projectCaliforniaPrivacyReview(fixture.bundle, CA_FIXTURE_SOURCE, CA_FIXTURE_URL, fixture.policyEvidence);
  assert.ok(assessment);
  const california = { assessment, checklistRows: [], unifiedFindings: buildUnifiedFindingDisplayPackets({
    runtimeArtifacts: { consentControlAssessment: { californiaPrivacyReview: assessment } },
    reviewFindingCandidates: [], validationFindings: [], validationFindingLookup: new Map(),
  }) };
  const caBaseline = deriveCaliforniaRegulatoryScore(california).score;
  assert.notEqual(caBaseline, null);
  assert.equal(deriveCanonicalOverallScoreForReport(eu), 85);
  assert.equal(deriveCanonicalOverallScoreForReport({ ...eu, scanRecord: { ...eu.scanRecord,
    scan: { ...eu.scanRecord.scan, id: reversal.pageId } } }), 100);
  for (const withdrawalPages of [[dirty], [reversal], [dirty, reversal, dirty]]) {
    const european = deriveCanonicalOverallScoreExplanationForReport({ ...eu, withdrawalPages });
    assert.equal(european?.score, 85);
    assert.equal(european.deductions.filter(row => row.family === withdrawalScorePolicy).length, 1);
    assert.equal(deriveCaliforniaRegulatoryScore({ ...california, withdrawalPages }).score, caBaseline! - 7);
    assert.equal(deriveCaliforniaFullSiteScore({ ...california, withdrawalPages }, [])?.score, caBaseline! - 7);
  }
  assert.deepEqual(withdrawalFinding([dirty, reversal], 1)?.pages.map(page => page.id), [dirty.pageId, reversal.pageId]);
  for (const withdrawalPages of [[quiet], [{ ...dirty, status: "incomplete" as const }], [{ ...dirty, status: "unavailable" as const }]]) {
    assert.equal(deriveCanonicalOverallScoreForReport({ ...eu, withdrawalPages }), 100);
    assert.equal(deriveCaliforniaRegulatoryScore({ ...california, withdrawalPages }).score, caBaseline);
  }
  assert.equal(deriveCaliforniaRegulatoryScore({ ...california, assessment: null, withdrawalPages: [dirty] }).score, null);
});

function gpcFinding(deductionPoints: number): UnifiedFindingDisplayPacket {
  return {
    unifiedFindingId: "gpc_response",
    scoreEffects: [{
      appliesTo: "certscore_overall",
      deductionPoints,
      evidenceRefs: ["s3://evidence/baseline.json", "s3://evidence/gpc.json"],
      framework: "california",
      observedActivity: ["Example Ads|pixel|advertising"],
      policyKey: CALIFORNIA_GPC_NO_SUPPRESSION_POLICY_KEY,
      policyVersion: CALIFORNIA_GPC_RESPONSE_POLICY_VERSION,
      reasonCode: "comparable_gpc_no_qualifying_suppression",
    }],
  } as unknown as UnifiedFindingDisplayPacket;
}

test("canonical overall score suspends California GPC deductions including retained historical effects", () => {
  const baseline = deriveCanonicalOverallScoreForReport({ scanRecord: { runtimeArtifacts: null },
    checklistRows: checkedChecklist,
    unifiedFindings: [],
  });
  const withGpcGap = deriveCanonicalOverallScoreForReport({ scanRecord: { runtimeArtifacts: null },
    checklistRows: checkedChecklist,
    unifiedFindings: [gpcFinding(15), gpcFinding(15)],
  });

  assert.equal(baseline, 100);
  assert.equal(withGpcGap, 100);
});

test("canonical overall score rejects malformed or differently valued GPC score effects", () => {
  assert.equal(deriveCanonicalOverallScoreForReport({ scanRecord: { runtimeArtifacts: null },
    checklistRows: checkedChecklist,
    unifiedFindings: [gpcFinding(5)],
  }), 100);
});

test("canonical explanations preserve family caps and independently approved overall deductions", () => {
  const postReject = { id: "post_reject_tracking_reduction", assessmentStatus: "gap_observed", status: "Gap observed",
    evidenceState: "observed", criticalEvidence: { retainedEvidence: { afterRejectScoringAssessment: highRiskAfterRejectAssessment(), rejectInteractionConfirmed: true } } } as unknown as GdprEprivacyCoverageChecklistItem;
  const explanation = deriveCanonicalOverallScoreExplanationForReport({ scanRecord: { runtimeArtifacts: null },
    checklistRows: [...checkedChecklist, postReject, postReject], unifiedFindings: [gpcFinding(15), gpcFinding(15)] })!;
  assert.equal(explanation.score, 85);
  assert.equal(explanation.totalPolicyDeductionPoints, 15);
  assert.equal(explanation.deductions.find(row => row.family === "post_refusal_enforcement")?.deductionPoints, 15);
  assert.equal(explanation.deductions.find(row => row.family === "gpc"), undefined);
  assert.equal(explanation.deductions.find(row => row.family === "post_refusal_enforcement")?.rules[0]?.decisionVerification, "confirmed");
});

test("missing-policy attribution uses nine points once within the transparency cap", () => {
  const privacy = { id: "privacy_notice_availability", assessmentStatus: "gap_observed", evidenceState: "observed",
    status: "Gap observed" } as GdprEprivacyCoverageChecklistItem;
  const otherPolicyGap = { ...privacy, id: "cookie_notice_policy_availability" };
  const explanation = deriveCanonicalOverallScoreExplanationForReport({ scanRecord: { runtimeArtifacts: null },
    checklistRows: [...checkedChecklist, privacy, otherPolicyGap], unifiedFindings: [] })!;
  assert.equal(explanation.score, 91);
  assert.equal(explanation.totalPolicyDeductionPoints, 9);
  assert.deepEqual(explanation.deductions[0]?.rules.map(rule => [rule.ruleId, rule.label, rule.policyDeductionPoints]),
    [["privacy_notice_availability", "Privacy policy not found", 9]]);
});

test("limited critical coverage preserves the canonical score from supported findings", () => {
  assert.equal(deriveCanonicalOverallScoreForReport({
    scanRecord: { runtimeArtifacts: { scoreConfidence: "withheld_incomplete_critical_coverage" } },
    checklistRows: checkedChecklist,
    unifiedFindings: []
  }), 100);
});

import { siteIntegrityProjectionFixture } from "../../../../packages/certscore-contracts/src/site-integrity.fixture";
import { buildUnifiedFindingDisplayPackets } from "../../lib/scans/unified-findings";

function integrityFindings(count: number, page?: string) {
  const base = siteIntegrityProjectionFixture;
  const observation = { ...base.observation, links: Array.from({length: count}, (_, index) => ({ evidenceRef: `site_integrity:link:${index}`, destinationDomain: "external.example", concealment: "offscreen_position" })) };
  const projection = page ? { ...base, contractVersion: "certscore.site-integrity-projection.v2", pageId: page, attemptId: "10000000-0000-4000-8000-000000000001", configurationHash: "c".repeat(64), evidenceRef: `full-site:${page}:10000000-0000-4000-8000-000000000001:evidence.json#siteIntegrityObservation`, observation: {...observation, contractVersion: "certscore.site-integrity-observation.v2", scope: "additional_page_main_document"} } : {...base, observation};
  return buildUnifiedFindingDisplayPackets({runtimeArtifacts: {siteIntegrity: projection}, reviewFindingCandidates: [], validationFindings: [], validationFindingLookup: new Map()});
}
const scoreIntegrity = (unifiedFindings: UnifiedFindingDisplayPacket[]) => deriveCanonicalOverallScoreForReport({scanRecord: {runtimeArtifacts: null}, checklistRows: checkedChecklist, unifiedFindings});

test("verified hidden links use 13 then 5 with a 37-point site cap", () => {
  for (const [count, expected] of [[0,100],[1,87],[2,82],[3,77],[4,72],[5,67],[6,63],[7,63],[12,63]]) assert.equal(scoreIntegrity(integrityFindings(count!)), expected);
});
test("transfer-framework review retains the canonical consent, embed, and hidden-link deductions", () => {
  const checklistRows = [
    ...checkedChecklist,
    ...["reject_all_path_availability", "embedded_content_pre_consent", "social_media_embed_pre_consent", "third_party_iframe_pre_consent"].map(id => ({
      id, assessmentStatus: "gap_observed", evidenceState: "observed", status: "Gap observed",
    })),
    { id: "outdated_transfer_framework_reference", assessmentStatus: "review_signal", evidenceState: "observed", status: "Review signal" },
  ] as GdprEprivacyCoverageChecklistItem[];
  assert.equal(deriveCanonicalOverallScoreForReport({ scanRecord: { runtimeArtifacts: null }, checklistRows, unifiedFindings: integrityFindings(8) }), 36);
});
test("site-wide link identities union across pages and duplicate projections do not multiply deductions", () => {
  const home = integrityFindings(1);
  const page = integrityFindings(2, "20000000-0000-4000-8000-000000000001");
  assert.equal(scoreIntegrity([...home, ...home]), 87);
  assert.equal(scoreIntegrity([...home, ...page, ...page]), 77);
  assert.equal(scoreIntegrity([...integrityFindings(6), ...page]), 63);
  assert.equal(scoreIntegrity([...integrityFindings(12),gpcFinding(15)]),63);
});
test("missing, stale, and malformed integrity score effects fail closed", () => {
  const finding = integrityFindings(1)[0]!;
  assert.equal(scoreIntegrity([{...finding, scoreEffects: []}]),100);
  for (const change of [{policyVersion: "certscore.site-integrity-policy.v2"}, {deductionPoints: 40}, {observedActivity: ["guessed"]}, {evidenceRefs: []}]) {
    assert.equal(scoreIntegrity([{...finding, scoreEffects: finding.scoreEffects!.map(effect => ({...effect,...change}))}]),100);
  }
});
