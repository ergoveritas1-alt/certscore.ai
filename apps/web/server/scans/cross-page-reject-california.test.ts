import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { KLARO_LOOPBACK_CANARY_PATH, fullSiteCrossPageRejectSchema } from "@certscore/contracts";
import { captureCaliforniaRejectRequest } from "../../../../packages/certscore-scan-core/src/california-reject-request";
import { afterRejectClickProjection, afterRejectProjection } from "../../lib/scans/test-fixtures/after-reject-scoring";
import { verifiedCaliforniaPostRejectFinding } from "../../lib/scans/california-post-reject-policy";
import { projectCrossPageRejectServices } from "../../lib/scans/cross-page-reject-inventory";
import { deriveCaliforniaRegulatoryScore } from "../../lib/scans/california-regulatory-score";
import { californiaCoverageFixture, CA_FIXTURE_SOURCE, CA_FIXTURE_URL } from "./california-review-coverage.fixture";
import { projectCaliforniaPrivacyReview } from "./california-privacy-review-projection";
import { crossPageRejectCaliforniaFindings } from "./cross-page-reject-california";

const scanId = "36db94cc-09fb-4634-887f-ede6a0a2d3db";
const loopbackCanaryRoot = "http://127.0.0.1:3486" + KLARO_LOOPBACK_CANARY_PATH;
const auditedUrl = loopbackCanaryRoot + "clean.html";
const completedAt = "2026-12-05T18:00:00.000Z";
const rejectUrl = loopbackCanaryRoot + "reject.html";

function fixture() {
  const sample = { documentId: "a".repeat(16), navigationStartedAtMs: 0, observedUntilMs: 50,
    requestedWindowMs: 50, observedWindowMs: 50, networkCapture: "complete" as const,
    requests: [], fixtureAnalyticsStorage: "absent" as const, storageWrites: [], storageCapture: "sampled_setter_calls" as const };
  const decisionEvidence = afterRejectProjection().decisionEvidence!;
  const control = { ...afterRejectProjection().actionControlProof!,
    authorizedTargetSha256: createHash("sha256").update(rejectUrl).digest("hex") };
  const target = "https://px.ads.linkedin.com/collect?pid=publisher&li_adsId=visitor-fixture";
  const request = { ...afterRejectProjection("advertising").scoringEvidence!.requests[0]!,
    requestId: "return-1", sanitizedUrl: target.split("?")[0], hostname: "px.ads.linkedin.com", vendor: "LinkedIn",
    method: "GET", startedAtMs: 200, rootStartedAtMs: 200, completedAtMs: 230, httpStatus: 204,
    googleConsentMode: undefined, measurementEvidence: undefined,
    californiaCollection: captureCaliforniaRejectRequest({ url: target, method: "GET", requestId: "return-1",
      startedAtMs: 200, httpStatus: 204, hasBody: false }),
  };
  const returned = { ...sample, documentId: "c".repeat(16), navigationStartedAtMs: 180, observedUntilMs: 680,
    requestedWindowMs: 500, observedWindowMs: 500, decisionCookie: "sent", decisionReadback: "denied",
    prompt: { start: "hidden", end: "hidden" }, deliveryAssessment: "cookie_sent_denied", earlierDocumentRequestsExcluded: 1 };
  const evidence = {
    contractVersion: "certscore.cross-page-reject-evidence.v1", synthetic: true, scanId, auditedUrl, rejectUrl,
    outcome: "completed", elapsedMs: 680, before: sample,
    reject: { documentId: "b".repeat(16), confirmedAtMs: 120, observedUntilMs: 170, observedWindowMs: 50, label: "Reject all" },
    rejectAttempt: { status: "completed", dispatchedAtMs: 110 },
    returned, returnScoringEvidence: { policyVersion: "cross_page_reject_return_collection.v1", action: {
      actionControlProof: control, decisionEvidence, interactionDiagnostics: afterRejectClickProjection().interactionDiagnostics,
    }, documentId: returned.documentId, cookies: [], requests: [request] },
  };
  return { scanId, auditedUrl, result: { status: "observed", evidence } };
}

test("qualified collection in the fresh return document passes the canonical California Reject policy", () => {
  const receipt = fullSiteCrossPageRejectSchema.parse(fixture());
  assert.deepEqual(projectCrossPageRejectServices(receipt), ["LinkedIn Ads Pixel"]);
  const assessments = crossPageRejectCaliforniaFindings(receipt, scanId, auditedUrl, completedAt).flatMap(finding => {
    const qualified = verifiedCaliforniaPostRejectFinding(finding);
    return qualified ? [qualified] : [];
  });
  assert.equal(assessments.length, 1);
  assert.equal(assessments[0]?.requests[0]?.reason, "qualified_collection");
});

test("qualified cross-page collection affects the California score and shares the Reject recipient cap", () => {
  const fixtureSource = californiaCoverageFixture();
  fixtureSource.bundle.scanId = scanId;
  fixtureSource.policyEvidence.projection.scanId = scanId;
  fixtureSource.bundle.policySurfaceInspection!.californiaReviewPolicy = "california-privacy-review.v10";
  const assessment = projectCaliforniaPrivacyReview(fixtureSource.bundle, CA_FIXTURE_SOURCE, CA_FIXTURE_URL, fixtureSource.policyEvidence);
  assert(assessment);
  const findings = crossPageRejectCaliforniaFindings(fixture(), scanId, auditedUrl, completedAt);
  const base = { assessment, checklistRows: [], unifiedFindings: [] };
  const unscored = deriveCaliforniaRegulatoryScore(base);
  const scored = deriveCaliforniaRegulatoryScore(base, [{ scanId, findings }]);
  const repeated = deriveCaliforniaRegulatoryScore(base, [{ scanId, findings }, { scanId, findings }]);
  assert.equal(scored.deductions.find(row => row.findingId === "california_post_reject_collection")?.points, 15);
  assert.equal(scored.score, unscored.score! - 15);
  assert.equal(repeated.score, scored.score);
});

test("a verified change in choice does not exclude qualifying activity on return", () => {
  const changed = fixture();
  changed.result.evidence.returned.decisionReadback = "accepted";
  changed.result.evidence.returned.deliveryAssessment = "cookie_sent_accepted";
  assert(crossPageRejectCaliforniaFindings(changed, scanId, auditedUrl, completedAt).some(verifiedCaliforniaPostRejectFinding));
  changed.result.evidence.returnScoringEvidence.requests = [];
  assert.deepEqual(crossPageRejectCaliforniaFindings(changed, scanId, auditedUrl, completedAt), []);
});

test("legacy fixture activity and unattributed, incomplete or conflicting return evidence stay score-neutral", () => {
  const old = fixture();
  const { returnScoringEvidence: _scoring, ...oldEvidence } = old.result.evidence;
  const wrongDocument = fixture();
  wrongDocument.result.evidence.returnScoringEvidence.documentId = wrongDocument.result.evidence.before.documentId;
  const late = fixture();
  late.result.evidence.returnScoringEvidence.requests[0]!.completedAtMs = 681;
  const changed = fixture();
  changed.result.evidence.returned.decisionReadback = "accepted";
  for (const receipt of [{ ...old, result: { ...old.result, evidence: oldEvidence } }, wrongDocument, late, changed]) {
    assert.deepEqual(crossPageRejectCaliforniaFindings(receipt, scanId, auditedUrl, completedAt), []);
    assert.deepEqual(projectCrossPageRejectServices(fullSiteCrossPageRejectSchema.parse(receipt)), []);
  }
});

test("a delivered Reject cookie with verified Accept or undecided readback incurs one independent California deduction", () => {
  const source = californiaCoverageFixture();
  source.bundle.scanId = scanId;
  source.policyEvidence.projection.scanId = scanId;
  source.bundle.policySurfaceInspection!.californiaReviewPolicy = "california-privacy-review.v10";
  const assessment = projectCaliforniaPrivacyReview(source.bundle, CA_FIXTURE_SOURCE, CA_FIXTURE_URL, source.policyEvidence);
  assert(assessment);
  const input = { assessment, checklistRows: [], unifiedFindings: [] };
  const baseline = deriveCaliforniaRegulatoryScore(input);
  const mismatchId = "california_cross_page_reject_return_mismatch";
  for (const readback of ["accepted", "undecided", "denied", "unknown"] as const) {
    const receipt = fixture();
    const returned = receipt.result.evidence.returned;
    returned.decisionReadback = readback;
    returned.deliveryAssessment = `cookie_sent_${readback === "unknown" ? "readback_unknown" : readback}`;
    receipt.result.evidence.returnScoringEvidence.requests = [];
    const visit = { scanId, findings: [], crossPageReject: { receipt, url: auditedUrl } };
    const score = deriveCaliforniaRegulatoryScore(input, [visit, visit]);
    const expected = readback === "accepted" || readback === "undecided" ? 11 : 0;
    assert.equal(score.score, baseline.score! - expected);
    assert.equal(score.deductions.filter(row => row.findingId === mismatchId).length, expected ? 1 : 0);
    returned.decisionCookie = "not_sent";
    returned.deliveryAssessment = "not_applicable";
    assert.equal(deriveCaliforniaRegulatoryScore(input, [visit]).score, baseline.score);
  }
});
