import "server-only";
import type { buildRetainedPrivacyNoticeReview } from "./local-v2-dag-report";

/** Project the report fields only. Filesystem paths and storage pointers remain in the CLI receipt. */
export function historicalPrivacyNoticeReportEvidence(
  replay: ReturnType<typeof buildRetainedPrivacyNoticeReview>,
) {
  return {
    scanId: replay.scanId,
    startingPageUrl: replay.startingPageUrl,
    governingDocumentId: replay.governingDocumentId,
    coverageIssues: replay.coverageIssues,
    unresolvedSupplementCandidates: replay.unresolvedSupplementCandidates.map(({ id, url, status }) => ({ id, url, status })),
    documents: replay.documents.map(({ id, applicable, artifact, textVerified, textCoverage, sourceUrl, finalUrl, retrievedAt, language }) => ({
      id, applicable, textVerified, textCoverage: textCoverage?.status ?? null, sourceUrl, finalUrl, retrievedAt, language,
      artifact: artifact ? { id: artifact.id, sha256: artifact.sha256, sizeBytes: artifact.sizeBytes } : null,
    })),
    results: {
      controller_details: replay.results["DSE-002"],
      individual_rights: replay.results["DSE-003"],
      processing_purposes: replay.results["DSE-004"],
      legal_bases: replay.results["DSE-005"],
      retention: replay.results["DSE-006"],
      detected_services: replay.results["DSE-008"],
      detected_forms: replay.results["DSE-009"],
      dpo_address: replay.results["DSE-013"],
      recipients: replay.results["DSE-014"],
      legitimate_interests: replay.results["DSE-015"],
      consent_withdrawal: replay.results["DSE-016"],
      complaint_right: replay.results["DSE-017"],
      ...(replay.transferDisclosure ? { international_transfers: replay.transferDisclosure } : {}),
    },
    dpoContacts: replay.contactContext.dpo,
    serviceComparisonScope: replay.serviceComparisonScope,
    recipientComparisonScope: replay.recipientComparisonScope,
    formCoverage: {
      passiveStatus: replay.formCoverage.passiveStatus,
      afterAcceptStatus: replay.formCoverage.afterAcceptStatus,
      afterAcceptRegistration: replay.formCoverage.afterAcceptRegistration,
    },
  };
}

export type HistoricalPrivacyNoticeReportEvidence = ReturnType<typeof historicalPrivacyNoticeReportEvidence>;

const MAX_NOTICE_REPORT_BYTES = 128 * 1024;

/** Keep one bounded set of exact passages for display and report persistence. */
export function boundMaterializedPrivacyNoticeEvidence(evidence: HistoricalPrivacyNoticeReportEvidence) {
  let omitted = false;
  const results = { ...evidence.results };
  for (const key of Object.keys(results) as Array<keyof typeof results>) {
    const answers = results[key];
    if (!answers) continue;
    results[key] = answers.map(answer => {
      const passages = answer.passages.filter(passage => passage.text.length <= 4000).slice(0, 8);
      if (passages.length === answer.passages.length) return answer;
      omitted = true;
      // An assertion remains displayable only if there is a complete passage to cite.
      return answer.status === "passage_supported" && !passages.length
        ? { ...answer, passages, status: "insufficient_retained_evidence", reason: "A supporting passage exceeded the report evidence limit." }
        : { ...answer, passages };
    });
  }
  const bounded = { ...evidence, results };
  if (omitted) bounded.coverageIssues = [...bounded.coverageIssues, "notice_report_excerpt_limit"];
  // This is an optional presentation projection. Its size cannot prevent a
  // canonical report from publishing. The baseline checklist remains available.
  return Buffer.byteLength(JSON.stringify(bounded)) <= MAX_NOTICE_REPORT_BYTES ? bounded : undefined;
}
