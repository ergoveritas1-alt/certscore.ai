import type { ShadowEvidenceRow } from "../../components/scans/report-lab/shadow-report-data";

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
