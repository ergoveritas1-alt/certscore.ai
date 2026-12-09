import { gpcReaderSummary } from "./gpc-reader-summary";
import { formatReportSeconds } from "./report-time";
export const TOP_FINDING_READER_SUMMARY_VERSION = "certscore.top-finding-reader-summary.v1";

type ProjectedFindingCopy = {
  id: string;
  title: string;
  summary: string;
  evidenceJson?: Record<string, unknown>;
};

const PRIVACY_NOTICE_ID = "regulatory_gap__gdpr_eprivacy__privacy_notice_availability";
const PRE_CONSENT_STORAGE_ID = "regulatory_gap__gdpr_eprivacy__pre_consent_cookies_storage";
const PARTIAL_PREFIX = "Partial support from scan evidence; ";
const POTENTIAL_PREFIX = "Potential issue based on scan evidence; ";
const LIMITED_POLICY_PREFIX = "Coverage was limited by policy-surface evidence; ";
const NOT_CONFIRMED_PREFIX = "Not confirmed by scan evidence; ";

function normalize(value: string) {
  return value.trim().replace(/\s+/g, " ").replace(/(?<!\.)\.\.$/, ".");
}

function factFirstWithQualification(copy: string, qualification: string) {
  const firstSentenceEnd = copy.search(/[.!?](?:\s|$)/);
  if (firstSentenceEnd < 0) return `${copy.replace(/[.!?]$/, "")}. ${qualification}`;
  const end = firstSentenceEnd + 1;
  return `${copy.slice(0, end)} ${qualification} ${copy.slice(end).trim()}`.trim();
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function preConsentStorageSummary(evidenceJson: ProjectedFindingCopy["evidenceJson"]) {
  const critical = Array.isArray(evidenceJson?.criticalEvidence)
    ? evidenceJson.criticalEvidence.map(asRecord).find(row => row?.rowId === "pre_consent_cookies_storage")
    : undefined;
  const evidence = asRecord(critical?.retainedEvidence ?? evidenceJson?.retainedEvidence);
  const rows = evidence?.eligiblePreconsentCookieStorageRows;
  if (!Array.isArray(rows)) return;
  const items = rows.flatMap(value => {
    const row = asRecord(value);
    return typeof row?.name === "string" && row.name.trim() ? [row] : [];
  });
  if (!items.length) return;
  const examples = items.slice(0, 4);
  const snapshotOnly = evidence?.preConsentStorageAssessmentStatus === "snapshot_presence_only";
  const allCookies = examples.every(row => row.storageType === "cookie");
  const entries = examples.map(row => {
    const time = typeof row.firstObservedMs === "number" && Number.isFinite(row.firstObservedMs) && row.firstObservedMs >= 0
      ? formatReportSeconds(row.firstObservedMs) : null;
    return time ? `${row.name} (${time})` : String(row.name);
  });
  const remaining = items.length - examples.length;
  const names = entries.join(", ") + (remaining ? `, and ${remaining} more` : "");
  return `The scan saw non-essential ${allCookies ? "cookies" : "storage items"} before consent, including ${names}. Times show when the scan first saw each item after page visit start.${snapshotOnly ? " The scan captured snapshots, so the write times are unknown." : ""}`;
}

/** Reader copy for an already-projected top finding; never derives eligibility or evidence. */
export function topFindingReaderSummary(finding: ProjectedFindingCopy) {
  if (finding.id === PRE_CONSENT_STORAGE_ID) {
    const storage = preConsentStorageSummary(finding.evidenceJson);
    if (storage) return storage;
  }
  const summary = normalize(finding.id === "gpc_response" ? gpcReaderSummary(finding.summary) : finding.summary);
  if (!summary) return `Review the supporting evidence for “${normalize(finding.title)}”.`;

  // This exact projected policy summary carries internal extraction diagnostics
  // after the observed, scope-bound finding. Keep the limitation, and leave the
  // complete canonical wording in the expanded card.
  if (finding.id === PRIVACY_NOTICE_ID && summary.startsWith(LIMITED_POLICY_PREFIX)) {
    const detail = summary.slice(LIMITED_POLICY_PREFIX.length);
    const observation = detail.split(";")[0]?.trim();
    if (observation?.startsWith("The completed policy-surface inspection did not observe a reachable privacy notice or privacy policy in the tested context")) {
      return `${observation.replace(/[.!?]$/, "")}. Policy-surface evidence was limited; verify the result manually.`;
    }
  }

  if (summary.startsWith(PARTIAL_PREFIX)) {
    const detail = summary.slice(PARTIAL_PREFIX.length).trim();
    return detail ? factFirstWithQualification(detail, "Scan evidence only partially supports this finding.") : summary;
  }
  if (summary.startsWith(LIMITED_POLICY_PREFIX)) {
    const detail = summary.slice(LIMITED_POLICY_PREFIX.length).trim();
    return detail ? factFirstWithQualification(detail, "Policy-surface evidence was limited.") : summary;
  }
  if (summary.startsWith(POTENTIAL_PREFIX)) {
    const detail = summary.slice(POTENTIAL_PREFIX.length).trim();
    return detail || summary;
  }
  if (summary.startsWith(NOT_CONFIRMED_PREFIX)) {
    const detail = summary.slice(NOT_CONFIRMED_PREFIX.length).trim();
    if (finding.id === "regulatory_gap__gdpr_eprivacy__consent_surface_observed" &&
        detail === "The canonical pre-interaction consent assessment was limited, so consent-surface presence was not confirmed from retained evidence.") {
      return "The scan could not confirm whether a consent surface was present because the pre-interaction assessment was limited.";
    }
    const policyDisclosure = detail.match(/^(.+?) was not observed in a verified, complete, target-owned policy retained with sufficient row-specific absence coverage\.$/);
    if (policyDisclosure) {
      return `The scan could not confirm ${policyDisclosure[1]!.toLowerCase()} from retained policy evidence; it did not establish that the disclosure is absent.`;
    }
    return detail ? factFirstWithQualification(detail, "The scan did not confirm this finding.") : summary;
  }
  if (summary === "Potential issue based on scan evidence.") {
    return `Review the supporting evidence for “${normalize(finding.title)}”.`;
  }
  return summary;
}

/** Context only for already-selected findings; never creates or ranks findings. */
export function topFindingWhyItMatters(finding: ProjectedFindingCopy): string {
  if (finding.id === "nonessential_activity_after_withdrawal") return "When someone turns off optional tracking, the site should keep it off. If the choice switches back on, their data can be collected after they withdrew permission.";
  if (/accessibility|wcag/i.test(finding.id)) return "Missing labels, low contrast and other accessibility barriers can prevent people using assistive technology from reading content or completing tasks. Review the retained WCAG examples and test the affected journeys.";
  if (/integrity|security|transport/i.test(finding.id)) return "Security and transport weaknesses can expose visitors’ information or disrupt access to the site. Review the affected requests and pages.";
  return "This finding identifies a potential barrier to clear information or effective visitor choices. Review the retained evidence and recommended fixes for the affected pages.";
}
