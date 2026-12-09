import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { HistoricalPrivacyNoticeReportEvidence } from "../../server/scans/local-historical-privacy-notice";
import { SHADOW_REPORT } from "./report-lab/shadow-report-data";
import { EvidenceDirectory, SignalSnapshot } from "./report-lab/shadow-scan-report";
import { historicalPrivacyNoticePassages } from "./historical-privacy-notice-evidence";
import { historicalFormNoticeDisclosure, historicalPrivacyNoticeEvidenceRefs, historicalPrivacyNoticeRows, historicalServiceNoticeDisclosure } from "../../lib/scans/historical-privacy-notice-rows";
import type { CollectionSurfaceTableRow } from "../../lib/scans/collection-surface-table-row";
import { describeCrawlService } from "../../lib/scans/full-site-resource-context";
import { PolicyDisclosure } from "./full-site-resource-context";
import { buildDetailedEvidenceExport } from "../../lib/scans/detailed-evidence-report";
import { buildReportDisplayExport } from "../../lib/api-v2/report-display-export";
import { selectReportEvidenceSection } from "../../lib/api-v2/report-evidence-selection";

const scanId = "retained-notice-fixture";
const documentId = "privacy-notice";
const artifact = { id: "policy_surface_text_fixture", sha256: "a".repeat(64), sizeBytes: 420 };
const unavailable = { subject: "Retained text", status: "insufficient_retained_evidence", reason: "Capture was limited.", passages: [] } as const;
const evidence: HistoricalPrivacyNoticeReportEvidence = {
  scanId, startingPageUrl: "https://fixture.test/", governingDocumentId: documentId,
  coverageIssues: ["document_coverage_limited:privacy-notice"], unresolvedSupplementCandidates: [],
  dpoContacts: [],
  documents: [{ id: documentId, applicable: true, artifact, textVerified: true, textCoverage: "truncated", language: "en",
    sourceUrl: "https://fixture.test/privacy", finalUrl: "https://fixture.test/privacy", retrievedAt: "2026-10-06T06:39:01.677Z" }],
  results: {
    "controller_details": [{ ...unavailable, passages: [] }],
    "individual_rights": [{ ...unavailable, passages: [] }],
    "processing_purposes": [{ ...unavailable, passages: [] }],
    "legal_bases": [{ ...unavailable, passages: [] }],
    "retention": [{ ...unavailable, passages: [] }],
    "detected_services": [{ subject: "Example service", status: "ambiguous_association", reason: "The vendor is named without a processing description.",
      passages: [], evidenceRefs: ["networkEvent:net_1"] }],
    "detected_forms": [{ ...unavailable, passages: [] }],
    "dpo_address": [{ ...unavailable, passages: [] }],
    "recipients": [{ ...unavailable, passages: [] }],
    "legitimate_interests": [{ ...unavailable, passages: [] }],
    "consent_withdrawal": [{ ...unavailable, passages: [] }],
    "complaint_right": [{ subject: "Complaint right", status: "passage_supported", reason: "The notice names the supervisory authority.",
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

test("a form notice uses the retained observation and source reference together", () => {
  const row = { id: "form-1", form: { pageUrl: evidence.startingPageUrl, evidenceRefs: [{ refId: "form-source-1" }] } } as CollectionSurfaceTableRow;
  const passage = { documentId, start: 2, end: 6, text: "test" };
  const projected: HistoricalPrivacyNoticeReportEvidence = { ...evidence, results: { ...evidence.results, detected_forms: [
    { subject: "Sign up", status: "passage_supported", reason: "Scoped signup wording.", passages: [passage], evidenceRefs: [row.id, "form-source-1"] },
  ] } };
  assert.deepEqual(historicalFormNoticeDisclosure(projected, row)?.sources.map(source => source.passage), [passage]);
  assert.equal(historicalFormNoticeDisclosure(projected, { ...row, id: "form-2" }), undefined);
  assert.equal(historicalFormNoticeDisclosure(projected, { ...row, form: {
    ...row.form, evidenceRefs: [{ ...row.form.evidenceRefs[0]!, refId: "form-source-2" }],
  } }), undefined);
  assert.ok(historicalPrivacyNoticeEvidenceRefs("forms", projected).some(ref =>
    ref.startsWith("Form observation (Sign up) · Explained in notice") && ref.includes("form-source-1")));
});

test("the existing policy details use one set of report rows backed by retained evidence", () => {
  const html = renderToStaticMarkup(<EvidenceDirectory report={report} />);
  assert.doesNotMatch(html + JSON.stringify(evidence), /\b(?:FORM|DSE|CM|CO|WSEC-HDR)-\d+\b/);
  assert.match(html, /Policies &amp; disclosures/);
  assert.match(html, /data-gdpr-eprivacy-review-details[^>]*>.*Evidence &amp; assessment details.*data-historical-notice="retained-notice-fixture"/);
  assert.equal((html.match(/data-historical-notice-check=/g) ?? []).length, 12);
  assert.match(html, /Review captured privacy policy for Complaints to a regulator/);
  assert.match(html, /policy_surface_text_fixture/);
  assert.match(html, /The vendor is named without a processing description/);
  assert.match(html, /networkEvent:net_1/);
  assert.doesNotMatch(html, /Historical privacy notice checks|Policy sources captured/);

  const legacy = (id: string) => ({
    id, title: id, summary: "Legacy assessment", status: "Observed" as const, evidenceJson: {}, correctionSteps: [],
  });
  const merged = historicalPrivacyNoticeRows([
    legacy("privacy-notice-surface"), legacy("legal_basis_disclosure_observed"),
    legacy("retention_disclosure"), legacy("retention_disclosure_present"),
    legacy("international_transfers_disclosure"), legacy("cookie_notice_policy_availability"),
    legacy("automated_decision_making_profiling_disclosure"),
  ], evidence);
  assert.equal(merged.filter(row => row.title === "Legal basis").length, 1);
  assert.equal(merged.find(row => row.title === "Legal basis")?.status, "Not confirmed");
  const retention = merged.filter(row => row.title === "Data retention");
  assert.equal(retention.length, 1);
  assert.ok(retention[0]?.aliases?.includes("retention_disclosure_present"));
  for (const id of ["international_transfers_disclosure", "cookie_notice_policy_availability", "automated_decision_making_profiling_disclosure"]) {
    assert.equal(merged.find(row => row.id === id)?.summary, "Legacy assessment");
  }
});

test("same-topic passages are shown once and keep their support and unresolved context", () => {
  const [positive] = evidence.results["complaint_right"];
  assert.ok(positive);
  const topicEvidence = { ...evidence, results: { ...evidence.results, "complaint_right": [positive, {
    ...positive, status: "ambiguous_association" as const, subject: "Other regulator wording",
  }] } };
  const passages = renderToStaticMarkup(historicalPrivacyNoticePassages("complaint", topicEvidence));
  assert.match(passages, /policy_surface_text_fixture/);
  assert.match(passages, /UTF-16 offsets 28–92/);
  assert.match(passages, /Supports Complaint right/);
  assert.match(passages, /Related wording for Other regulator wording/);
  assert.equal((passages.match(/You may complain to a supervisory authority\./g) ?? []).length, 1);
  assert.equal(historicalPrivacyNoticeRows([], topicEvidence).find(row => row.noticeTopic === "complaint")?.status, "Limited");
});

test("Privacy rights distinguishes a captured signup from use of the withdrawal route", () => {
  const passage = { documentId, start: 10, end: 100, activityTopic: "legal_basis" as const,
    text: "Our lawful basis for processing your data is your consent, which you can withdraw at any time." };
  const claim = { status: "passage_supported" as const, reason: "Scoped wording." };
  const projected: HistoricalPrivacyNoticeReportEvidence = { ...evidence, results: { ...evidence.results,
    consent_withdrawal: [
      { ...claim, subject: "Newsletter subscriptions", passages: [passage] },
      { ...claim, subject: "Other consent withdrawal wording", passages: [{ documentId, start: 101, end: 176,
        text: "You can revoke your consent here at any time: Insert link to cookie banner." }] },
    ],
    detected_forms: [{ ...claim, subject: "Sign up", evidenceRefs: ["signup", "signup-source"], passages: [passage] }],
  } };
  const rights = (notice: HistoricalPrivacyNoticeReportEvidence) => historicalPrivacyNoticeRows([], notice)
    .find(row => row.noticeTopic === "rights")?.summary ?? "";
  assert.match(rights(projected), /The scan captured newsletter signup forms\. Use of the newsletter withdrawal route was not observed\./);
  assert.match(rights(projected), /The notice contains a cookie-banner link placeholder\./);
  assert.doesNotMatch(rights({ ...projected, results: { ...projected.results, detected_forms: [] } }), /captured newsletter signup forms/);
});

test("the selected report export carries the same policy rows and verified quote provenance", () => {
  const detailed = buildDetailedEvidenceExport(report);
  const selected = selectReportEvidenceSection({ ...report, ...detailed }, "policy");
  const displayed = buildReportDisplayExport(selected.report, { scanId });
  const section = detailed.detailedEvidence.sections.find(section => section.id === "policy");
  assert.ok(section);
  const complaint = section.rows.find(row => row.id === "supervisory_authority_complaint_disclosure");
  assert.equal(complaint?.status, "Observed");
  assert.ok(complaint?.evidenceRefs.some(ref => ref.endsWith("You may complain to a supervisory authority.") &&
    ref.includes("policy_surface_text_fixture · UTF-16 offsets 28–92")));
  assert.deepEqual((displayed as typeof displayed & typeof detailed).detailedEvidence.sections, [section]);
  const california = buildDetailedEvidenceExport({ ...report, reviewFocus: "ccpa_cpra" });
  assert.doesNotMatch(JSON.stringify(california), /historical_notice_detected_forms|policy_surface_text_fixture/);
});

test("another scan, California review and unavailable artifacts cannot surface a verified quote", () => {
  const mismatched = renderToStaticMarkup(<EvidenceDirectory report={{ ...report, scan: { ...report.scan, id: "other-scan" } }} />);
  const california = renderToStaticMarkup(<EvidenceDirectory report={{ ...report, reviewFocus: "ccpa_cpra" }} />);
  assert.doesNotMatch(mismatched, /data-historical-notice=/);
  assert.doesNotMatch(california, /data-historical-notice=/);

  const missing = renderToStaticMarkup(<EvidenceDirectory report={{ ...report, historicalPrivacyNotice: {
    ...evidence, documents: evidence.documents.map(document => ({ ...document, textVerified: false })),
    results: { ...evidence.results, "complaint_right": [{ subject: "Complaint right", status: "artifact_unavailable",
      reason: "The original text artifact is unavailable.", passages: [] }] },
  } }} />);
  assert.match(missing, /Artifact unavailable/);
  assert.match(missing, /href="#historical-privacy-notice-source"[^>]*>View the notice capture limitation/);
  assert.doesNotMatch(missing, /You may complain to a supervisory authority\./);
  assert.doesNotMatch(missing, /Review captured privacy policy for Complaints to a regulator/);
});

test("a shared passage supports only the confirmed service in the popover and report evidence", () => {
  const passage = { documentId, start: 10, end: 82, text: "We use Example Analytics to measure how people use the website." };
  const serviceEvidence: HistoricalPrivacyNoticeReportEvidence = { ...evidence, results: { ...evidence.results, detected_services: [
    { subject: "Example Analytics", status: "passage_supported", reason: "The notice describes website measurement.", passages: [passage],
      evidenceRefs: ["normalizedVendorObservation:analytics", "networkEvent:net_1"] },
    { subject: "Example Tag Manager", status: "ambiguous_association", reason: "Processing for this service could not be confirmed.", passages: [passage],
      evidenceRefs: ["normalizedVendorObservation:tags", "networkEvent:net_2"] },
  ] } };
  const context = describeCrawlService(null, []);
  const analytics = historicalServiceNoticeDisclosure(serviceEvidence, "Example Analytics");
  const tagManager = historicalServiceNoticeDisclosure(serviceEvidence, "Example Tag Manager");
  assert.equal(analytics?.status, "supported");
  assert.equal(tagManager?.status, "unresolved");
  assert.equal(historicalServiceNoticeDisclosure(serviceEvidence, "Example"), undefined);
  const html = renderToStaticMarkup(<PolicyDisclosure context={context} label="Example Analytics" notice={analytics} />);
  assert.match(html, /Explained in notice/);
  assert.match(html, /measure how people use the website/);
  assert.match(html, /policy_surface_text_fixture/);
  const ambiguous = renderToStaticMarkup(<PolicyDisclosure context={context} label="Example Tag Manager" notice={tagManager} />);
  assert.match(ambiguous, /Unresolved/);
  assert.doesNotMatch(ambiguous, /Explained in notice/);
  const refs = historicalPrivacyNoticeEvidenceRefs("services", serviceEvidence);
  assert.ok(refs.some(ref => ref.startsWith("Supporting excerpt (Example Analytics).")));
  assert.ok(refs.some(ref => ref.startsWith("Related wording (Example Tag Manager).")));
  assert.ok(!refs.some(ref => ref.startsWith("Supporting excerpt") && ref.includes("Example Tag Manager")));
  assert.ok(refs.includes("networkEvent:net_1") && refs.includes("networkEvent:net_2"));
});

test("the policy overview counts verified wording once and opens the retained assessment", () => {
  const passage = { documentId, start: 100, end: 145, text: "You may correct or delete the data we hold." };
  const supported = { status: "passage_supported" as const, reason: "Supported wording.", passages: [passage] };
  const updated = { ...report, historicalPrivacyNotice: { ...evidence, results: {
    ...evidence.results,
    individual_rights: [
      { ...supported, subject: "rectification" },
      { ...supported, subject: "erasure" },
      { ...unavailable, subject: "access", passages: [] },
    ],
    processing_purposes: [{ ...supported, status: "ambiguous_association" as const, subject: "Related wording" }],
  } } };
  const recap = "Privacy notice verified · 2 topics with verified passages · Coverage needs review";
  const policy = buildDetailedEvidenceExport(updated).detailedEvidence.sections.find(section => section.id === "policy");
  assert.equal(policy?.recap, recap);
  assert.equal(policy?.rows.find(row => row.id === "data_subject_rights_disclosure")?.status, "Limited");
  const snapshot = renderToStaticMarkup(<SignalSnapshot report={updated} />);
  assert.ok(snapshot.includes(recap));
  assert.match(snapshot, /href="#gdpr-eprivacy-policy-assessment"/);

  const missingDocument = { ...updated, historicalPrivacyNotice: { ...updated.historicalPrivacyNotice,
    documents: evidence.documents.map(document => ({ ...document, textVerified: false })),
  }, policySurfaceLinkObserved: true };
  assert.equal(buildDetailedEvidenceExport(missingDocument).detailedEvidence.sections.find(section => section.id === "policy")?.recap,
    "Privacy notice unverified · 0 topics with verified passages · Coverage needs review");
});
