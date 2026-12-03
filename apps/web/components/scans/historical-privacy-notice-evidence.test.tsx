import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { HistoricalPrivacyNoticeReportEvidence } from "../../server/scans/local-historical-privacy-notice";
import { SHADOW_REPORT } from "./report-lab/shadow-report-data";
import { EvidenceDirectory } from "./report-lab/shadow-scan-report";

const scanId = "retained-notice-fixture";
const documentId = "privacy-notice";
const artifact = { id: "policy_surface_text_fixture", sha256: "a".repeat(64), sizeBytes: 420 };
const unavailable = { subject: "Retained text", status: "insufficient_retained_evidence", reason: "Capture was limited.", passages: [] } as const;
const evidence: HistoricalPrivacyNoticeReportEvidence = {
  scanId, startingPageUrl: "https://fixture.test/", governingDocumentId: documentId,
  coverageIssues: ["document_coverage_limited:privacy-notice"], unresolvedSupplementCandidates: [],
  documents: [{ id: documentId, applicable: true, artifact, textVerified: true, textCoverage: "truncated", language: "en",
    sourceUrl: "https://fixture.test/privacy", finalUrl: "https://fixture.test/privacy", retrievedAt: "2026-10-06T06:39:01.677Z" }],
  results: {
    "DSE-002": [{ ...unavailable, passages: [] }],
    "DSE-003": [{ ...unavailable, passages: [] }],
    "DSE-004": [{ ...unavailable, passages: [] }],
    "DSE-005": [{ ...unavailable, passages: [] }],
    "DSE-006": [{ ...unavailable, passages: [] }],
    "DSE-008": [{ subject: "Example service", status: "ambiguous_association", reason: "The vendor is named without a processing description.",
      passages: [], evidenceRefs: ["networkEvent:net_1"] }],
    "DSE-009": [{ ...unavailable, passages: [] }],
    "DSE-013": [{ ...unavailable, passages: [] }],
    "DSE-014": [{ ...unavailable, passages: [] }],
    "DSE-015": [{ ...unavailable, passages: [] }],
    "DSE-016": [{ ...unavailable, passages: [] }],
    "DSE-017": [{ subject: "Complaint right", status: "passage_supported", reason: "The notice names the supervisory authority.",
      passages: [{ documentId, start: 28, end: 92, text: "You may complain to a supervisory authority.", section: "Your rights" }] }],
  },
  serviceComparisonScope: "Starting-page baseline requests only.",
  recipientComparisonScope: "Notice wording and runtime attribution are separate.",
  formCoverage: { passiveStatus: "limited", afterAcceptStatus: "unavailable", afterAcceptRegistration: null },
};

const report = {
  ...SHADOW_REPORT,
  reviewFocus: "gdpr_eprivacy" as const,
  scan: { ...SHADOW_REPORT.scan, id: scanId },
  historicalPrivacyNotice: evidence,
};

test("the existing policy details display workbook checks alongside the existing assessment", () => {
  const baseline = renderToStaticMarkup(<EvidenceDirectory report={{ ...report, historicalPrivacyNotice: undefined }} />);
  const html = renderToStaticMarkup(<EvidenceDirectory report={report} />);
  assert.match(html, /Policies &amp; disclosures/);
  assert.match(html, /data-gdpr-eprivacy-review-details[^>]*>.*Evidence &amp; assessment details.*data-historical-notice="retained-notice-fixture"/);
  assert.equal((html.match(/data-historical-notice-check=/g) ?? []).length, 12);
  assert.match(html, /You may complain to a supervisory authority\./);
  assert.match(html, /href="#historical-notice-privacy-notice"/);
  assert.match(html, /Offsets 28–92/);
  assert.match(html, /policy_surface_text_fixture/);
  assert.match(html, /Association unresolved/);
  assert.match(html, /networkEvent:net_1/);
  const policyHeader = /<summary[^>]*>(?:(?!<\/summary>).)*Policies &amp; disclosures(?:(?!<\/summary>).)*<\/summary>/;
  assert.ok(baseline.match(policyHeader));
  assert.equal(html.match(policyHeader)?.[0], baseline.match(policyHeader)?.[0]);
});

test("another scan, California review and unavailable artifacts cannot surface a verified quote", () => {
  const mismatched = renderToStaticMarkup(<EvidenceDirectory report={{ ...report, scan: { ...report.scan, id: "other-scan" } }} />);
  const california = renderToStaticMarkup(<EvidenceDirectory report={{ ...report, reviewFocus: "ccpa_cpra" }} />);
  assert.doesNotMatch(mismatched, /data-historical-notice=/);
  assert.doesNotMatch(california, /data-historical-notice=/);

  const missing = renderToStaticMarkup(<EvidenceDirectory report={{ ...report, historicalPrivacyNotice: {
    ...evidence, documents: evidence.documents.map(document => ({ ...document, textVerified: false })),
    results: { ...evidence.results, "DSE-017": [{ subject: "Complaint right", status: "artifact_unavailable",
      reason: "The original text artifact is unavailable.", passages: [] }] },
  } }} />);
  assert.match(missing, /Artifact unavailable/);
  assert.match(missing, /Verified text unavailable/);
  assert.doesNotMatch(missing, /You may complain to a supervisory authority\./);
});
