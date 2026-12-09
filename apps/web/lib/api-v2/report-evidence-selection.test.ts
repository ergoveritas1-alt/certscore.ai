import assert from "node:assert/strict";
import test from "node:test";
import { apiV2ScanResourceSchema, REPORT_EVIDENCE_SECTIONS, reportEvidencePageSchema } from "@certscore/api-contracts";
import { selectReportEvidenceSection } from "./report-evidence-selection";
import { buildReportDisplayExport } from "./report-display-export";
import { buildReportEvidencePage, ReportPageCursorError } from "./report-evidence-page";

const scanId = "9ba99a8c-b1ad-44c1-985f-92cef760ab40";
test("historical GPC report sections stay hidden in focused and complete customer exports", () => {
  const section = { id: "gpc", title: "Historical GPC result", recap: "Retained internally", displayStatus: "Review", counts: { checks: 1, review: 1, limited: 0, observed: 0, unsupported: 0 }, rows: [] };
  const report = { scan: { id: scanId }, gpcResponse: { status: "no_observable_response" }, gpcLaneStatus: "completed",
    detailedEvidence: { version: "certscore.detailed-evidence.v1", scanId, interpretation: "Retained evidence", sections: [section] } };
  const original = structuredClone(report);
  for (const input of [report, selectReportEvidenceSection(report, "gpc").report]) {
    const output = buildReportDisplayExport(input) as Record<string, any>;
    assert.equal(output.gpcResponse, undefined);
    assert.equal(output.gpcLaneStatus, undefined);
    assert.deepEqual(output.detailedEvidence.sections, []);
  }
  assert.deepEqual(report, original, "original retained evidence must remain intact");
});
test("accessibility evidence survives focused selection, display export and pagination", () => {
  const audit = { status: "limited", failedRuleCount: 1 };
  const evidence = { violations: [{ ruleId: "image-alt", representativeNodes: [{ selectors: ["#logo"] }] }] };
  const selected = selectReportEvidenceSection({ scan: { id: scanId }, accessibilityAudit: audit, accessibilityEvidence: evidence, unrelated: true }, "accessibility");
  const exported = buildReportDisplayExport(selected.report) as Record<string, unknown>;
  assert.deepEqual(exported.accessibilityAudit, audit);
  assert.deepEqual(exported.accessibilityEvidence, evidence);
  const page = buildReportEvidencePage({ scanId, report: exported, section: "accessibility" });
  assert.equal(reportEvidencePageSchema.parse(page).section, "accessibility");
  assert.match(JSON.stringify(page.entries), /image-alt|accessibilityEvidence/);
});
test("each focused section preserves canonical context without inventing missing evidence", () => {
  const postureScores = { contractVersion: "certscore.posture-scores.v1", gdprEprivacy: { posture: "gdpr_eprivacy", score: 72, policyVersion: "gdpr-eprivacy-posture.v20", coverage: "scored", scope: "starting_page" },
    ccpaCpra: { posture: "ccpa_cpra", score: null, policyVersion: "california-regulatory-posture.v1", coverage: "unavailable", scope: "starting_page" } };
  const report = { scan: { id: scanId, scanFrom: "eu_ie", completedAt: "2026-09-12T20:26:00Z" }, score: { value: 72 }, postureScores,
    findings: [{ id: "canonical-finding", confidence: "review" }], coverage: { limitations: ["Partial capture"] },
    controls: { reject: "unknown" }, gpcResponse: { status: "indeterminate", scoreEffect: "none" },
    gdprTransparencyRows: [{ id: "retained-topic" }], transportRows: [], collectionStatus: "Unavailable", inventory: [],
    diagnostic: "private", unrelatedHugeData: "x".repeat(100000),
  };
  const original = structuredClone(report);
  for (const section of REPORT_EVIDENCE_SECTIONS) {
    const selected = selectReportEvidenceSection(report, section);
    assert.deepEqual(selected.report.scan, report.scan);
    assert.equal(selected.report.score, report.score);
    assert.equal(selected.report.postureScores, postureScores);
    assert.equal(selected.report.findings, report.findings);
    assert.equal(selected.report.coverage, report.coverage);
    assert.equal(selected.report.diagnostic, undefined);
    assert.equal(selected.report.unrelatedHugeData, undefined);
    const page = buildReportEvidencePage({ scanId, report: buildReportDisplayExport(selected.report), section });
    reportEvidencePageSchema.parse({ ...page, selection: selected.selection });
    assert.ok(page.coverage.exclusions.includes("unselected_report_sections"));
    assert.match(page.reconstruction, /selected report sections/);
    assert.ok(Buffer.byteLength(JSON.stringify(selected.report)) < 10000);
  }
  assert.deepEqual(report, original);
  const consent = selectReportEvidenceSection(report, "consent");
  assert.deepEqual(consent.report.controls, { reject: "unknown" });
  assert.ok(consent.selection.notReturnedFields.includes("rejectPath"));
  assert.equal(consent.report.rejectPath, undefined);
  assert.equal(consent.report.gpcResponse, undefined);
  assert.equal(selectReportEvidenceSection(report, "transport").report.transportRows, report.transportRows);
  assert.deepEqual((buildReportDisplayExport(report) as Record<string, unknown>).postureScores, postureScores);
});

test("selection precedes deduplication so retained references never point to excluded fields", () => {
  const repeated = { retained: "evidence ".repeat(150) };
  const selected = selectReportEvidenceSection({ unrelated: repeated, controls: repeated, consentRows: [repeated] }, "consent");
  const projected = buildReportDisplayExport(selected.report) as Record<string, unknown>;
  assert.deepEqual(projected.controls, repeated);
  assert.deepEqual(projected.consentRows, [{ reportContentRef: "/controls" }]);
  assert.equal((projected as any).unrelated, undefined);
});

test("section identity binds cursors even when section payloads happen to be identical", () => {
  const report = { rows: Array.from({ length: 100 }, (_, i) => ({ i, evidence: "x".repeat(1000) })) };
  const first = buildReportEvidencePage({ scanId, report, section: "gpc" });
  const cursor = first.pagination.nextCursor!;
  assert.ok(cursor);
  assert.ok(buildReportEvidencePage({ scanId, report, section: "gpc", cursor }).pagination.offset > 0);
  assert.throws(() => buildReportEvidencePage({ scanId, report, section: "transport", cursor }), ReportPageCursorError);
  assert.throws(() => buildReportEvidencePage({ scanId, report, cursor }), ReportPageCursorError);
  assert.equal(buildReportEvidencePage({ scanId, report }).section, undefined);
});

test("consent evidence preserves the typed cross-page Reject coverage and keeps unavailable counts null", () => {
  const crossPageReject = { lowerBound: true, itemCount: 3, measuredPages: 1, incompletePages: 0, completedWithoutCount: 1,
    verifiedClicks: 2, pages: [
      { auditedUrl: "https://example.com/", rejectUrl: "https://example.com/privacy/", status: "completed", verifiedClick: true,
        itemCount: null, observedItems: [], returned: { observedWindowMs: 5006, decisionCookie: "sent",
          decisionReadback: "denied", prompt: { start: "hidden", end: "hidden" } } },
      { auditedUrl: "https://example.com/dirty", status: "completed", verifiedClick: true, itemCount: 3, observedItems: ["analytics", "replay", "storage"],
        observedItemDetails: [
          { id: "analytics", kind: "request", label: "Simulated analytics request", method: "GET", resource: "analytics.json", httpStatus: 200 },
          { id: "replay", kind: "request", label: "Synthetic session replay request", method: "GET", resource: "dirty-replay.json", httpStatus: 200 },
          { id: "storage", kind: "storage", label: "Simulated analytics storage key", storageKey: "optional-analytics", state: "present" },
        ],
        returned: { observedWindowMs: 5006, decisionCookie: "sent", decisionReadback: "accepted", decisionReadbackLabel: "Accept read back on return",
          reviewCookies: [{ name: "fs_uid", entity: "FullStory, Inc.", purpose: "session_replay" }], prompt: { start: "hidden", end: "hidden" } } },
    ] };
  const siteAssessment = { scope: "full_site", gdprEprivacyScore: 75, ccpaCpraScore: 81, scoredPages: 2, limitedPages: 0, crossPageReject };
  const result = buildReportDisplayExport(selectReportEvidenceSection({ scan: { id: scanId }, siteAssessment }, "consent").report);
  assert.deepEqual((result as Record<string, unknown>).siteAssessment, siteAssessment);
  assert.deepEqual(apiV2ScanResourceSchema.shape.siteAssessment.parse(siteAssessment), siteAssessment);
});
