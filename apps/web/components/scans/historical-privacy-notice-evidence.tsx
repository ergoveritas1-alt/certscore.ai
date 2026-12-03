import React from "react";
import type { HistoricalPrivacyNoticeReportEvidence } from "../../server/scans/local-historical-privacy-notice";
import type { ShadowEvidenceRow } from "./report-lab/shadow-report-data";
import { HISTORICAL_POLICY_SOURCE_ANCHOR } from "../../lib/scans/report-evidence-navigation";
import { EvidenceJumpLink } from "./evidence-jump-link";
import { EvidenceToolDisclosure } from "./report-finding-row";

type CheckId = keyof HistoricalPrivacyNoticeReportEvidence["results"];
type Answer = HistoricalPrivacyNoticeReportEvidence["results"][CheckId][number];
type Passage = Answer["passages"][number];
type Topic = {
  ids: readonly string[];
  title: string;
  checks: readonly CheckId[];
  observed: string;
  limited: string;
  unconfirmed: string;
};

const TOPICS = {
  source: {
    ids: ["privacy_notice_availability", "privacy-notice-surface"], title: "Privacy policy or link", checks: [],
    observed: "The scan retained the governing privacy notice and verified its text.",
    limited: "The governing notice was verified. Some notice coverage is limited.",
    unconfirmed: "The original governing notice text could not be verified for this scan.",
  },
  legalBasis: {
    ids: ["legal_basis_disclosure_observed"], title: "Legal basis", checks: ["DSE-005", "DSE-015"],
    observed: "The notice links legal bases to described activities.",
    limited: "Some activities have a stated basis. Other assignments or legitimate interests need review.",
    unconfirmed: "A legal basis could not be linked to an activity in the saved notice.",
  },
  retention: {
    ids: ["retention_disclosure_observed", "retention_disclosure", "retention_disclosure_present"], title: "Data retention", checks: ["DSE-006"],
    observed: "The notice ties retention periods or criteria to described activities.",
    limited: "Some retention periods or criteria are linked to activities. Other wording is unresolved.",
    unconfirmed: "A retention period or criterion could not be linked to an activity in the saved notice.",
  },
  controller: {
    ids: ["controller_contact_disclosure"], title: "Controller and contact details", checks: ["DSE-002"],
    observed: "The notice identifies the controller and gives contact details.",
    limited: "Some controller or contact details need clarification.",
    unconfirmed: "The controller and its contact details could not be confirmed from the saved notice.",
  },
  purposes: {
    ids: ["processing_purposes_disclosure"], title: "Data use purposes", checks: ["DSE-004"],
    observed: "The notice ties purposes to described activities.",
    limited: "Some purposes are linked to activities. Other wording is unresolved.",
    unconfirmed: "A purpose could not be linked to an activity in the saved notice.",
  },
  recipients: {
    ids: ["recipients_vendor_categories_disclosure"], title: "Recipients and vendor categories", checks: ["DSE-014"],
    observed: "The notice names recipients or categories and explains their role.",
    limited: "The notice names some recipients. Other roles or activities remain unresolved.",
    unconfirmed: "Recipient roles could not be confirmed from the saved notice.",
  },
  rights: {
    ids: ["data_subject_rights_disclosure"], title: "Privacy rights", checks: ["DSE-003", "DSE-016"],
    observed: "The notice describes individual rights over personal data.",
    limited: "Some rights wording was retained. Review the unresolved rights or withdrawal scope.",
    unconfirmed: "Individual rights could not be confirmed from the saved notice.",
  },
  dpo: {
    ids: ["dpo_contact_point_disclosure"], title: "DPO contact (if applicable)", checks: ["DSE-013"],
    observed: "The notice identifies a contact for the data protection officer.",
    limited: "A DPO contact was retained. Review the required address for this scan.",
    unconfirmed: "A DPO contact could not be confirmed from the saved notice.",
  },
  complaint: {
    ids: ["supervisory_authority_complaint_disclosure"], title: "Complaints to a regulator", checks: ["DSE-017"],
    observed: "The notice describes the right to complain to a supervisory authority.",
    limited: "Complaint wording needs further review.",
    unconfirmed: "The right to complain to a supervisory authority could not be confirmed.",
  },
  services: {
    ids: ["historical_notice_detected_services"], title: "Detected services in the notice", checks: ["DSE-008"],
    observed: "The notice describes processing for the matched observed services.",
    limited: "Some observed services lack a verified match to processing in the notice.",
    unconfirmed: "Observed services could not be matched to processing in the saved notice.",
  },
  forms: {
    ids: ["historical_notice_detected_forms"], title: "Detected forms in the notice", checks: ["DSE-009"],
    observed: "The notice describes processing for the matched observed forms.",
    limited: "Some observed forms lack a verified match to processing in the notice.",
    unconfirmed: "Observed forms could not be matched to processing in the saved notice.",
  },
} as const satisfies Record<string, Topic>;

const CHECK_LABELS = {
  "DSE-002": "Controller details",
  "DSE-003": "Individual rights",
  "DSE-004": "Processing purposes",
  "DSE-005": "Legal bases",
  "DSE-006": "Retention",
  "DSE-008": "Detected services",
  "DSE-009": "Detected forms",
  "DSE-013": "Required DPO address",
  "DSE-014": "Recipients",
  "DSE-015": "Legitimate interests",
  "DSE-016": "Consent withdrawal",
  "DSE-017": "Complaint right",
} satisfies Record<CheckId, string>;

type TopicId = keyof typeof TOPICS;
type PolicyRow = ShadowEvidenceRow & { noticeTopic?: TopicId; aliases?: string[] };
const topicIds = Object.keys(TOPICS) as TopicId[];

function verifiedDocument(evidence: HistoricalPrivacyNoticeReportEvidence, documentId: string) {
  return evidence.documents.find(document => document.id === documentId && document.textVerified && document.applicable);
}

function replayRow(topicId: TopicId, evidence: HistoricalPrivacyNoticeReportEvidence, legacyId: string | undefined): PolicyRow {
  const topic: Topic = TOPICS[topicId];
  const id = topicId === "source" ? TOPICS.source.ids[0] : legacyId ?? topic.ids[0]!;
  const governing = verifiedDocument(evidence, evidence.governingDocumentId ?? "");
  const answers = topic.checks.flatMap(check => evidence.results[check]);
  let status: ShadowEvidenceRow["status"];
  let summary: string;
  if (topicId === "source") {
    status = governing ? "Observed" : "Not confirmed";
    summary = governing ? evidence.coverageIssues.length ? topic.limited : topic.observed : topic.unconfirmed;
  } else {
    const dpo = topicId === "dpo" && evidence.dpoContacts.some(contact => verifiedDocument(evidence, contact.passage.documentId));
    const supported = dpo || answers.some(answer => answer.status === "passage_supported" &&
      answer.passages.some(passage => verifiedDocument(evidence, passage.documentId)));
    // Customer-specific requirements that were never enabled and activities
    // without established applicability do not lower a positive disclosure.
    const unresolved = answers.some(answer => !["passage_supported", "no_applicable_activity_established", "reviewer_input_required"].includes(answer.status));
    status = supported ? unresolved ? "Limited" : "Observed"
      : answers.length && answers.every(answer => answer.status === "not_observed_with_sufficient_coverage") ? "Not observed"
      : "Not confirmed";
    summary = status === "Observed" ? topic.observed : status === "Limited" ? topic.limited
      : status === "Not observed" ? "No matching wording was found within the covered notice text."
      : answers.length && answers.every(answer => answer.status === "artifact_unavailable") ? "" : topic.unconfirmed;
    if ((topicId === "services" || topicId === "forms") && answers.length &&
        answers.every(answer => answer.status === "no_applicable_activity_established")) {
      summary = topicId === "services" ? "No applicable service could be established from the retained inventory."
        : "No applicable form could be established within the retained capture.";
    }
  }
  return { id, title: topic.title, status, summary, evidenceJson: {}, correctionSteps: [], noticeTopic: topicId,
    aliases: topic.ids.filter(alias => alias !== id) };
}

/** The replay owns overlapping display rows. Preserve unmatched canonical rows
 * and all navigation anchors for older saved reports. */
export function historicalPrivacyNoticeRows(
  original: readonly ShadowEvidenceRow[],
  evidence?: HistoricalPrivacyNoticeReportEvidence | null,
): PolicyRow[] {
  if (!evidence) return [...original];
  const byLegacyId = new Map<string, TopicId>(topicIds.flatMap(topic => TOPICS[topic].ids.map(id => [id, topic] as const)));
  const seen = new Set<TopicId>(["source"]);
  const rows = [replayRow("source", evidence, undefined)];
  for (const row of original) {
    const topic = byLegacyId.get(row.id);
    if (!topic) rows.push(row);
    else if (!seen.has(topic)) {
      seen.add(topic);
      rows.push(replayRow(topic, evidence, row.id));
    }
  }
  return [...rows, ...topicIds.filter(topic => !seen.has(topic)).map(topic => replayRow(topic, evidence, undefined))];
}

function formCoverageLabel(status: string) {
  return status === "not_observed" ? "no forms observed" : status === "observed" ? "forms observed" : status.replaceAll("_", " ");
}

function NoticeSources({ evidence }: { evidence: HistoricalPrivacyNoticeReportEvidence }) {
  return <div id={HISTORICAL_POLICY_SOURCE_ANCHOR} className="space-y-2">
    {!evidence.documents.length ? <p>No applicable governing document could be established from the retained capture.</p> : null}
    <ul className="space-y-2">
      {evidence.documents.map(document => <li key={document.id} className="min-w-0 break-all">
        <p className="font-medium text-zinc-900">{document.finalUrl ?? document.sourceUrl}</p>
        <p>{document.id === evidence.governingDocumentId ? "Governing document" : "Supporting document"} · {document.textVerified ? "Verified text artifact" : "Artifact unavailable"}
          {document.textVerified && document.textCoverage === "truncated" ? " · Text truncated" : ""}</p>
        {document.retrievedAt ? <p>Retrieved <time dateTime={document.retrievedAt}>{document.retrievedAt}</time></p> : null}
        {document.artifact ? <EvidenceToolDisclosure label="Artifact provenance">
          {document.sourceUrl !== document.finalUrl ? <p>Requested URL {document.sourceUrl}</p> : null}
          <p>Scan <code>{evidence.scanId}</code></p>
          <p>Artifact <code>{document.artifact.id}</code> · {document.artifact.sizeBytes} bytes</p>
          <p>{document.textVerified ? "SHA-256" : "Expected SHA-256"} <code>{document.artifact.sha256}</code></p>
        </EvidenceToolDisclosure> : null}
      </li>)}
    </ul>
    {evidence.coverageIssues.includes("policy_lane_coverage_unverified") ? <p>Policy capture coverage could not be verified.</p> : null}
    {evidence.unresolvedSupplementCandidates.length ? <details>
      <summary className="cursor-pointer font-medium text-zinc-900">{evidence.unresolvedSupplementCandidates.length} linked supplement candidates need review</summary>
      <ul className="mt-2 space-y-1 break-all">
        {evidence.unresolvedSupplementCandidates.map(supplement => <li key={supplement.id}>{supplement.url} · {supplement.status.replaceAll("_", " ")}</li>)}
      </ul>
    </details> : null}
  </div>;
}

export function HistoricalPrivacyNoticeRowDetails({ topic, evidence }: { topic: TopicId; evidence: HistoricalPrivacyNoticeReportEvidence }) {
  if (topic === "source") return <NoticeSources evidence={evidence} />;
  const checks: readonly CheckId[] = TOPICS[topic].checks;
  const rows = checks.flatMap(check => evidence.results[check]);
  const unavailable = rows.some(answer => answer.status === "artifact_unavailable");
  const hasPassages = rows.some(answer => answer.passages.some(passage => verifiedDocument(evidence, passage.documentId)));
  const refs = [...new Set(rows.flatMap(answer => answer.evidenceRefs ?? []))];
  const dpoAddresses = topic === "dpo" ? [...new Set(evidence.dpoContacts
    .filter(contact => verifiedDocument(evidence, contact.passage.documentId)).map(contact => contact.address))] : [];
  return <>
    {topic === "services" ? <p>{evidence.serviceComparisonScope}</p> : null}
    {topic === "forms" ? <p>Form inventory · Starting page ({formCoverageLabel(evidence.formCoverage.passiveStatus)}) · After Accept click ({formCoverageLabel(evidence.formCoverage.afterAcceptStatus)})
      {evidence.formCoverage.afterAcceptRegistration ? ` · Acceptance registration ${evidence.formCoverage.afterAcceptRegistration}` : ""}</p> : null}
    {topic === "recipients" ? <p>{evidence.recipientComparisonScope}</p> : null}
    {dpoAddresses.length ? <p>DPO contact in the notice <span className="font-medium">{dpoAddresses.join(", ")}</span></p> : null}
    {checks.map(check => {
      const answers = evidence.results[check];
      const supported = answers.filter(answer => answer.status === "passage_supported").map(answer => answer.subject);
      const notes = new Map<string, string[]>();
      for (const answer of answers) {
        if (answer.status === "passage_supported" || answer.status === "artifact_unavailable") continue;
        notes.set(answer.reason, [...(notes.get(answer.reason) ?? []), answer.subject]);
      }
      const showSubjects = check === "DSE-003" || check === "DSE-005" || check === "DSE-006" ||
        check === "DSE-008" || check === "DSE-009" || check === "DSE-015" || check === "DSE-016";
      return <div key={check} data-historical-notice-check={check} className="space-y-1">
        {(checks.length > 1 && (notes.size > 0 || supported.length > 0)) ? <p className="font-semibold text-zinc-900">{CHECK_LABELS[check]}</p> : null}
        {showSubjects && supported.length ? <p><span className="font-medium text-zinc-900">Wording retained</span> · {Array.from(new Set(supported)).join(", ")}</p> : null}
        {[...notes].map(([reason, subjects]) => <p key={reason} className="break-words">
          <span className="font-medium text-zinc-900">{Array.from(new Set(subjects)).join(", ")}</span>{" · "}{reason}
        </p>)}
      </div>;
    })}
    {unavailable || hasPassages || dpoAddresses.length ? <EvidenceJumpLink targetId={HISTORICAL_POLICY_SOURCE_ANCHOR} className="text-xs">
      {unavailable ? "View the notice capture limitation" : "View notice capture details"}
    </EvidenceJumpLink> : null}
    {refs.length ? <EvidenceToolDisclosure label="Retained evidence references">
      <ul className="break-all">{refs.map(ref => <li key={ref}><code>{ref}</code></li>)}</ul>
    </EvidenceToolDisclosure> : null}
  </>;
}

export function historicalPrivacyNoticePassages(topic: TopicId, evidence: HistoricalPrivacyNoticeReportEvidence) {
  const checks: readonly CheckId[] = TOPICS[topic].checks;
  const answers = checks.flatMap(check => evidence.results[check]);
  const passages = new Map<string, { passage: Passage; supported: Set<string>; related: Set<string> }>();
  const add = (passage: Passage, subject: string, positive: boolean) => {
    if (!verifiedDocument(evidence, passage.documentId)) return;
    const key = `${passage.documentId}:${passage.start}:${passage.end}`;
    const entry = passages.get(key) ?? { passage, supported: new Set<string>(), related: new Set<string>() };
    (positive ? entry.supported : entry.related).add(subject);
    passages.set(key, entry);
  };
  for (const answer of answers) for (const passage of answer.passages) {
    add(passage, answer.subject, answer.status === "passage_supported");
  }
  if (topic === "dpo") for (const contact of evidence.dpoContacts) {
    add(contact.passage, "DPO contact in the notice", true);
  }
  if (!passages.size) return null;
  const documents = [...new Set([...passages.values()].map(entry => entry.passage.documentId))];
  return <>
    {documents.map(id => {
      const document = verifiedDocument(evidence, id)!;
      return <section key={id} className="space-y-3" aria-label="Verified notice source">
        <p className="break-all text-sm font-medium text-zinc-900">{document.finalUrl ?? document.sourceUrl}</p>
        <p className="break-all text-xs text-zinc-600">
          {document.retrievedAt ? <>Captured <time dateTime={document.retrievedAt}>{document.retrievedAt}</time> · </> : null}
          {document.artifact?.id ?? id}
        </p>
        {[...passages.entries()].filter(([, entry]) => entry.passage.documentId === id)
          .sort(([, left], [, right]) => Number(Boolean(right.supported.size)) - Number(Boolean(left.supported.size)) || left.passage.start - right.passage.start)
          .map(([key, { passage, supported, related }]) => <figure key={key} className="space-y-2 border-t border-zinc-200 py-3">
            <figcaption className="break-words text-xs text-zinc-600">
              {passage.section ? <p className="font-semibold text-zinc-900">{passage.section}</p> : null}
              {supported.size ? <p>Supports {[...supported].join(", ")}</p> : null}
              {related.size ? <p>Related wording for {[...related].join(", ")}</p> : null}
              <p>UTF-16 offsets {passage.start}–{passage.end} (end exclusive)</p>
            </figcaption>
            <blockquote className="whitespace-pre-wrap break-words text-sm leading-6 text-zinc-900">{passage.text}</blockquote>
          </figure>)}
      </section>;
    })}
  </>;
}
