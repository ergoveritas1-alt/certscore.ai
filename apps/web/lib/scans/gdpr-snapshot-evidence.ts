import type { ShadowEvidenceRow } from "../../components/scans/report-lab/shadow-report-data";

import {
  historicalPrivacyNoticePassageMap,
  verifiedDocument,
  type TopicId,
} from "./historical-privacy-notice-rows";
import type { HistoricalPrivacyNoticeReportEvidence } from "../../server/scans/privacy-notice-report-evidence";

const DISCLOSURE_LABELS: Record<string, string> = {
  controller_contact_disclosure: "Controller/contact",
  processing_purposes_disclosure: "Processing purposes",
  legal_basis_disclosure_observed: "Legal basis",
  recipients_vendor_categories_disclosure: "Recipients",
  retention_disclosure: "Retention",
  retention_disclosure_observed: "Retention",
  retention_disclosure_present: "Retention",
  international_transfers_disclosure: "International transfers",
  automated_decision_making_profiling_disclosure: "Profiling / automated decisions",
};
const RIGHTS_LABELS: Record<string, string> = {
  data_subject_rights_disclosure: "Data subject rights",
  dpo_contact_point_disclosure: "DPO contact",
  supervisory_authority_complaint_disclosure: "Complaint route",
};
export type ReviewProps = {
  rows: readonly Pick<ShadowEvidenceRow, "id" | "status">[];
  policyUrls?: readonly string[];
  policySurfaceCoverage?: "complete" | "limited" | "unavailable";
  policySurfaceLinkObserved?: boolean;
};

/** Summarize the same replay rows and verified passages as Policies & disclosures. */
export function retainedPolicyCoverage(
  rows: readonly (ShadowEvidenceRow & { noticeTopic?: TopicId })[],
  evidence: HistoricalPrivacyNoticeReportEvidence | null,
  verifiedUrls?: readonly string[] | null,
) {
  if (!evidence) return null;
  const governing = verifiedDocument(evidence, evidence.governingDocumentId ?? "");
  const sources = new Set([...(verifiedUrls ?? []), ...evidence.documents
    .filter(document => document.applicable && document.textVerified)
    .map(document => document.finalUrl ?? document.sourceUrl)]);
  const topics = new Map<string, string>();
  for (const row of rows) {
    if (row.status !== "Observed" && row.status !== "Limited") continue;
    if (row.noticeTopic) {
      if (row.noticeTopic !== "source" && [...historicalPrivacyNoticePassageMap(row.noticeTopic, evidence).values()]
        .some(entry => entry.supported.size > 0)) topics.set(row.noticeTopic, row.title);
      continue;
    }
    const topic = DISCLOSURE_LABELS[row.id] ?? RIGHTS_LABELS[row.id];
    if (topic && row.status === "Observed" && row.policyEvidence?.sections.some(section => section.excerpt.trim())
      && sources.has(row.policyEvidence.sourceUrl)) topics.set(topic, row.title);
  }
  const needsReview = !governing || evidence.coverageIssues.length > 0 || evidence.unresolvedSupplementCandidates.length > 0
    || rows.some(row => ["Limited", "Not confirmed", "Not assessed"].includes(row.status));
  const notice = governing ? "Privacy notice verified" : "Privacy notice unverified";
  const support = `${topics.size} ${topics.size === 1 ? "topic" : "topics"} with verified passages`;
  return { recap: `${notice} · ${support}${needsReview ? " · Coverage needs review" : ""}`, topics: [...topics.values()] };
}

/** Summarize already-projected positive evidence only; never infer disclosure
 * presence from raw text, missing rows, or a review/limited assessment. */
export function capturedEvidence({ rows, policyUrls = [] }: ReviewProps) {
  const observed = rows.filter(row => row.status === "Observed");
  const disclosures = [...new Set(observed.flatMap(row => Object.hasOwn(DISCLOSURE_LABELS, row.id) ? [DISCLOSURE_LABELS[row.id]!] : []))];
  const rights = [...new Set(observed.flatMap(row => Object.hasOwn(RIGHTS_LABELS, row.id) ? [RIGHTS_LABELS[row.id]!] : []))];
  const urls = [...new Set(policyUrls)];
  const sources = [...new Set(urls.flatMap(url => {
    try { return [new URL(url).hostname]; } catch { return []; }
  }))];
  return { disclosures, rights, urls, sources, topicCount: disclosures.length + rights.length };
}
