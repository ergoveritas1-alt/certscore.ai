import assert from "node:assert/strict";
import test from "node:test";
import {
  CALIFORNIA_POLICY_DATE_FINDING as id, CALIFORNIA_POLICY_DATE_VERSION, CALIFORNIA_POLICY_DATE_SCORE_VERSION,
  classifyGdprTransparencyTopics, inspectCaliforniaPolicyDate, locateCaliforniaReviewTopics, californiaPrivacyReviewFindingIds,
  californiaPrivacyReviewSchema, deriveConsentControlAssessment,
} from "@certscore/contracts";
import { californiaCoverageFixture, CA_FIXTURE_POLICY, CA_FIXTURE_SOURCE, CA_FIXTURE_URL } from "./california-review-coverage.fixture";
import { projectCaliforniaPrivacyReview } from "./california-privacy-review-projection";
import { buildUnifiedFindingDisplayPackets } from "../../lib/scans/unified-findings";
import { deriveCaliforniaRegulatoryScore } from "../../lib/scans/california-regulatory-score";
import { projectCaliforniaRegulatoryPriorities } from "../../lib/scans/california-regulatory-priorities";
import { buildApiV2PostureScores } from "../../lib/api-v2/posture-scores";
import { regulatoryReviewContext } from "../../lib/scans/regulatory-review-catalog";

function fixture(prefix: string) {
  const data = californiaCoverageFixture(prefix + " " + CA_FIXTURE_POLICY);
  data.bundle.policySurfaceInspection!.californiaReviewPolicy = "california-privacy-review.v10";
  data.bundle.policySurfaceInspection!.californiaPolicyDate = CALIFORNIA_POLICY_DATE_VERSION;
  for (const surface of data.bundle.policySurfaceObservations) {
    surface.documentLanguage = "en";
    if (surface.surfaceType === "privacy_policy") surface.governingPolicySelection = {
      contractVersion:"governing_policy_selection.v1",state:"primary",rank:1,score:100,reasonCodes:[],
    };
  }
  return data;
}

function project(data: ReturnType<typeof fixture>) {
  const review = projectCaliforniaPrivacyReview(data.bundle, CA_FIXTURE_SOURCE, CA_FIXTURE_URL, data.policyEvidence);
  assert.ok(review?.contractVersion === "certscore.california-privacy-review.v10");
  return review;
}

test("the governing policy date produces one reportable, California-only two-point effect", () => {
  for (const [text, status, points] of [
    ["Last revised: October 16, 2025.", "older_than_12_months", 2],
    ["© 2026", "missing", 2],
    ["Last updated: October 17, 2025.", "current", 0],
    ["Effective date: January 1, 2015.", "undetermined", 0],
  ] as const) {
    const data = fixture(text);
    const review = project(data);
    assert.equal(review.policyDateAssessment?.result.status, status);
    const parent = deriveConsentControlAssessment({scan:{scanId:review.scanId,finalUrl:review.documentUrl}});
    parent.californiaPrivacyReview = review;
    const packets = buildUnifiedFindingDisplayPackets({runtimeArtifacts:{consentControlAssessment:parent},
      reviewFindingCandidates:[],validationFindings:[],validationFindingLookup:new Map()});
    const row = packets.find(packet => packet.unifiedFindingId === id);
    assert.equal(Boolean(row), points > 0);
    if (row) {
      assert.equal(row.severity, "low");
      assert.match(row.title, status === "missing" ? /date not found/ : /exceeds 12 months/);
      assert.equal(row.scoreEffects?.length, 1);
      assert.equal(row.scoreEffects?.[0]?.appliesTo, "california_posture");
      assert.ok(projectCaliforniaRegulatoryPriorities([row]).some(item => item.id === id && item.severity === "low"));
      assert.ok(regulatoryReviewContext(id, "ccpa_cpra"));
      assert.ok(!regulatoryReviewContext(id, "gdpr_eprivacy"));
    }
    const score = deriveCaliforniaRegulatoryScore({assessment:review, unifiedFindings:[...packets,...packets], checklistRows:[]});
    assert.equal(score.policyVersion,CALIFORNIA_POLICY_DATE_SCORE_VERSION);
    const exported = buildApiV2PostureScores({score:100, californiaScore:score});
    assert.equal(exported.ccpaCpra.privacyPolicyRevision?.status, status);
    assert.ok(!JSON.stringify(exported).includes("deductions"));
    assert.equal(score.deductions.filter(d => d.findingId === id).reduce((sum,d) => sum + d.points,0),points);
  }
});

test("legacy, unbound, incomplete and non-governing policy evidence cannot create a date finding", () => {
  const data = fixture("");
  const review = project(data);
  assert.ok(review.policyDateAssessment?.document);
  assert.equal(californiaPrivacyReviewSchema.safeParse({...review, policyDateAssessment:{
    ...review.policyDateAssessment, document:{...review.policyDateAssessment.document,sha256:"f".repeat(64)}}}).success,false);
  for (const mutate of [
    (d: typeof data) => {delete d.bundle.policySurfaceInspection!.californiaPolicyDate;},
    (d: typeof data) => {d.bundle.policySurfaceObservations[0]!.documentLanguage = "de";},
    (d: typeof data) => {delete d.bundle.policySurfaceObservations[0]!.governingPolicySelection;},
    (d: typeof data) => {d.policyEvidence.texts[0]!.text += "tamper";},
    (d: typeof data) => {d.policyEvidence.projection.documents[0]!.extractionStatus = "partial";},
  ]) {
    const fresh = fixture("");
    mutate(fresh);
    assert.ok(!californiaPrivacyReviewFindingIds(project(fresh)).includes(id));
  }
});

test("revision age is calendar based and uncertain dates stay unscored", () => {
  const inspect = (text:string, at="2026-12-01") => inspectCaliforniaPolicyDate(text, at+"T23:59:00Z").status;
  assert.equal(inspect("Last revised: November 30, 2026"),"current");
  assert.equal(inspect("Last revised: February 29, 2024","2025-02-28"),"current");
  assert.equal(inspect("Last revised: February 29, 2024","2025-03-01"),"older_than_12_months");
  for (const input of ["Last revised: December 2, 2026","Last updated: 02/03/2020","Last updated: February 30, 2024",
    "Last revised: 2020-01-01. Last updated: 2026-11-30.","Version date: July 2026", "Billing terms last updated: May 1, 2020.", "The vendor list was last updated on November 30, 2020."]) {
    assert.equal(inspect(input),"undetermined",input);
  }
});

test("privacy-request instructions distinguish personal data from billing or subscription service", () => {
  const recognized = (text:string) => locateCaliforniaReviewTopics(text).topics.some(topic=>topic.topic==="request_method");
  for (const text of ["To request access to your paid subscription, email billing@example.com.",
    "For billing requests, contact privacy@example.com.", "To exercise your membership rights, submit our online form.",
    "You have privacy rights; for billing requests contact billing@example.com.",
    "Manage your cookie preferences in the footer."]) assert.equal(recognized(text),false,text);
  for (const text of ["To exercise your privacy rights, submit our online form.",
    "To request access to your personal information, email support@example.com.",
    "To exercise your rights, email privacy@example.com.",
    "To exercise your privacy rights, complete the request form. For billing requests, email billing@example.com.",
    "To request deletion of your personal data, including billing records, email billing@example.com."]) assert.equal(recognized(text),true,text);
});

test("California request-method coverage uses the scoped instruction in new captures", () => {
  const commerce = californiaCoverageFixture("To request access to your paid subscription, email billing@example.com.");
  commerce.bundle.policySurfaceInspection!.californiaReviewPolicy = "california-privacy-review.v10";
  commerce.bundle.policySurfaceInspection!.californiaPolicyDate = CALIFORNIA_POLICY_DATE_VERSION;
  assert.ok(!project(commerce).reviewCoverage.topics.some(row => row.topic === "request_method"));
  delete commerce.bundle.policySurfaceInspection!.californiaPolicyDate;
  assert.ok(project(commerce).reviewCoverage.topics.some(row => row.topic === "request_method"));
});


test("EU rights disclosure requires evidence beyond a billing or subscription request", () => {
  const hasRights = (text: string) => classifyGdprTransparencyTopics({text, localeHints:["en"]})
    .matches.some(row => row.topic === "data_subject_rights");
  assert.equal(hasRights("To request access to your paid subscription, email billing@example.com."),false);
  assert.equal(hasRights("Email billing@example.com for subscription cancellation or a refund."),false);
  assert.equal(hasRights("You have the right to request the deletion of your personal data."),true);
});
