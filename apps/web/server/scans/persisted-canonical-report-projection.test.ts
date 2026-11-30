import assert from "node:assert/strict";
import test from "node:test";
import { getPersistedCanonicalReportProjection } from "./persisted-canonical-report-projection";
import { observedControlAssessment } from "../../lib/scans/test-fixtures/observed-control-assessment";
import { deriveGdprEprivacyCoverageChecklist, type GdprEprivacyCoverageChecklistItem } from "../../lib/scans/gdpr-eprivacy-coverage-checklist";
import { buildGdprEprivacyChecklistPresentation } from "../../lib/scans/gdpr-eprivacy-checklist-presentation";
import { projectReportPriorityFindings } from "../../lib/scans/report-priority-projection";
import { mapChecklistRow } from "../../components/scans/report-lab/timeline-report-model";
import type { ScanDetailResponse } from "./get-scan-by-id";

test("saved CinderLab report keeps cookie disclosure in evidence when storage and tracking are explicitly negative", () => {
  // The saved report showed a cookie-notice gap despite a reconciled storage
  // count of zero and no qualifying pre-consent request (EU-IE, November 29).
  const scanId = "18857d0a-3f87-485c-98a6-4f5f9b4543f1";
  const row = (
    id: string, label: string, status: "Gap observed" | "Not observed", limitation: string,
    retainedEvidence: Record<string, unknown>,
  ): GdprEprivacyCoverageChecklistItem => ({
    id, label, status, limitation, explanation: label, note: label, evidenceRefs: [],
    assessmentStatus: status === "Gap observed" ? "gap_observed" : "checked",
    evidenceState: "not_observed",
    tone: status === "Gap observed" ? "warning" : "neutral",
    criticalEvidence: {
      retainedEvidence, projectedFindings: [], missingOrIncompleteSourceSignals: [], statusBasis: limitation,
      pipeline: { projectionStage: "coverage_policy", concernPolicyKey: id, wc01NormalizedConcernKey: id, ws01EvidenceRole: "retained evidence" },
    },
  });
  const noticeId = "cookie_notice_policy_availability";
  const rows = [
    row(noticeId, "Cookie notice / cookie policy availability", "Gap observed",
      "Pre-consent cookie/tracking evidence was retained, but no cookie disclosure surface was retained.",
      { preConsentRuntimeEvidence: true, cookieNoticeObserved: false, cookiePolicyPresent: false }),
    row("pre_consent_cookies_storage", "Non-essential pre-consent cookies/storage", "Not observed",
      "No eligible cookie or browser-storage write was observed before a recorded consent action.",
      { preConsentStorageAssessment: { aggregateObservedCount: 0, reconciliationStatus: "reconciled" } }),
    row("pre_consent_third_party_tracking", "Pre-consent non-essential tracking", "Not observed",
      "No request met the tracking-classified threshold before a recorded consent action.", {}),
  ];
  const saved = {
    artifactVersion: "persisted-canonical-report-projection-v6", evidenceIndex: {}, ownerUnifiedFindingIds: [],
    checklistRows: rows, checklistPresentation: buildGdprEprivacyChecklistPresentation(rows), derivedContext: {},
    legacyScoreAssessmentInput: { scanId }, normalizedConcerns: [], globalUnifiedFindings: [],
    ownerUnifiedFindings: [], topFindingIds: [`regulatory_gap__gdpr_eprivacy__${noticeId}`, "visual_contrast_accessibility_issue"],
  };
  function read(checklistRows = rows) {
    return getPersistedCanonicalReportProjection({
      scan: { id: scanId }, canonicalReportProjection: { ...saved, checklistRows },
    } as unknown as ScanDetailResponse);
  }
  assert.ok(projectReportPriorityFindings(rows, []).some(finding => finding.id.endsWith(noticeId)));

  const projected = read();
  assert.ok(projected);
  const notice = projected.checklistRows.find(item => item.id === noticeId);
  assert.ok(notice);
  assert.equal(notice.status, "Not observed");
  assert.match(mapChecklistRow(notice, "").summary, /no request met the pre-consent tracking threshold/);
  assert.ok(!projectReportPriorityFindings(projected.checklistRows, []).some(finding => finding.id.endsWith(noticeId)));
  assert.deepEqual(projected.topFindingIds, ["visual_contrast_accessibility_issue"]);
  assert.equal(projected.checklistPresentation?.rows.find(item => item.id === noticeId)?.status, "Not observed");
  assert.deepEqual(projected.checklistPresentation?.checklistScore, saved.checklistPresentation.checklistScore);
  assert.equal(saved.checklistRows[0]?.status, "Gap observed");
  const materialized = deriveGdprEprivacyCoverageChecklist({
    coverageLimited: false, scanCompleted: true, unifiedFindings: [],
    coverageOutcomes: Object.fromEntries(rows.map(item => [item.id, {
      rowId: item.id, status: item.status === "Gap observed" ? "Gap observed" : "Not observed",
      limitation: item.limitation ?? "", evidenceRefs: item.evidenceRefs, criticalEvidence: item.criticalEvidence,
    }])),
  });
  assert.equal(materialized.find(item => item.id === noticeId)?.status, "Not observed");

  for (const sibling of rows.slice(1)) {
    const positive = read(rows.map(item => item === sibling ? { ...item, status: "Gap observed" } : item));
    assert.equal(positive?.checklistRows[0]?.status, "Gap observed");
  }
});

test("canonical report read omits unobserved Reject results without mutating persisted diagnostics", () => {
  for (const state of ["observed", "not_observed", "unknown"]) {
    const row = { id: "post_reject_tracking_reduction", criticalEvidence: { retainedEvidence: {} } };
    const record = { scan: { id: "scan-1" }, runtimeArtifacts: { consentControlAssessment: {
      ...observedControlAssessment, controls: { ...observedControlAssessment.controls,
        reject: { ...observedControlAssessment.controls.reject, state } },
    } }, canonicalReportProjection: { artifactVersion: "persisted-canonical-report-projection-v2",
      checklistRows: [row], derivedContext: {}, globalUnifiedFindings: [], legacyScoreAssessmentInput: { scanId: "scan-1" },
      normalizedConcerns: [], ownerUnifiedFindings: [], topFindingIds: [],
    } } as any;
    const projected = getPersistedCanonicalReportProjection(record);
    assert.ok(projected);
    assert.equal(projected.checklistRows.length, state === "observed" ? 1 : 0);
    assert.equal(record.canonicalReportProjection.checklistRows.length, 1);
  }
});

test("canonical report reads describe retained Accept and Reject overlap without changing stored evidence", () => {
  const id = "accept_reject_outcomes_indistinguishable";
  const oldLabel = "Accept and Reject produced indistinguishable retained activity";
  const finding = { unifiedFindingId: id, title: oldLabel,
    summary: "Some sanitized request identities appeared after both confirmed choices.",
    presentation: { findingName: oldLabel } };
  const record = { scan: { id: "scan-1" }, canonicalReportProjection: {
    artifactVersion: "persisted-canonical-report-projection-v2", checklistRows: [], derivedContext: {},
    legacyScoreAssessmentInput: { scanId: "scan-1" }, normalizedConcerns: [],
    globalUnifiedFindings: [finding], ownerUnifiedFindings: [finding], topFindingIds: [id],
  } } as any;
  const projection = getPersistedCanonicalReportProjection(record);
  const label = "Shared observed activity after Accept and Reject";
  assert.equal(projection?.ownerUnifiedFindings[0]?.title, label);
  assert.equal(projection?.globalUnifiedFindings[0]?.presentation.findingName, label);
  assert.equal(projection?.globalUnifiedFindings[0]?.summary, finding.summary);
  assert.deepEqual(projection?.topFindingIds, [id]);
  assert.equal(finding.title, oldLabel);
  assert.equal(finding.presentation.findingName, oldLabel);
});
