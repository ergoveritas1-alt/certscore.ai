import type { HistoricalPrivacyNoticeReportEvidence } from "../../server/scans/privacy-notice-report-evidence";
import type { ShadowEvidenceRow } from "../../components/scans/report-lab/shadow-report-data";
import type { CollectionSurfaceTableRow } from "./collection-surface-table-row";

export type CheckId = keyof HistoricalPrivacyNoticeReportEvidence["results"];
type Answer = NonNullable<HistoricalPrivacyNoticeReportEvidence["results"][CheckId]>[number];
type Passage = Answer["passages"][number];
export const NOTICE_ACTIVITY_TOPIC_LABELS = { purpose: "Purpose", legal_basis: "Legal basis", retention: "Retention", recipient: "Recipient", legitimate_interest: "Stated legitimate interest" };
const RECIPIENT_LABELS = { named: "Named recipient", category: "Recipient category", general: "General recipient disclosure" };

export function historicalNoticeRecipientLabel(passage: Passage) {
  return passage.recipient ? `${RECIPIENT_LABELS[passage.recipient.kind]}: ${passage.recipient.label}` : undefined;
}
type Topic = {
  ids: readonly string[];
  title: string;
  checks: readonly CheckId[];
  observed: string;
  limited: string;
  unconfirmed: string;
};

export const TOPICS = {
  source: {
    ids: ["privacy_notice_availability", "privacy-notice-surface"], title: "Privacy policy or link", checks: [],
    observed: "The scan retained the governing privacy notice and verified its text.",
    limited: "The governing notice was verified. Some notice coverage is limited.",
    unconfirmed: "The original governing notice text could not be verified for this scan.",
  },
  legalBasis: {
    ids: ["legal_basis_disclosure_observed"], title: "Legal basis", checks: ["legal_bases", "legitimate_interests"],
    observed: "The notice links legal bases to described activities.",
    limited: "Some activities have a stated basis. Other assignments or legitimate interests need review.",
    unconfirmed: "A legal basis could not be linked to an activity in the saved notice.",
  },
  retention: {
    ids: ["retention_disclosure_observed", "retention_disclosure", "retention_disclosure_present"], title: "Data retention", checks: ["retention"],
    observed: "The notice ties retention periods or criteria to described activities.",
    limited: "Some retention periods or criteria are linked to activities. Other wording is unresolved.",
    unconfirmed: "A retention period or criterion could not be linked to an activity in the saved notice.",
  },
  transfers: {
    ids: ["international_transfers_disclosure"], title: "International transfer disclosure", checks: ["international_transfers"],
    observed: "The governing privacy notice describes international transfers. See the quoted wording for destinations, safeguards, and conditions.",
    limited: "The governing privacy notice describes possible international transfers and refers to safeguards in general terms.",
    unconfirmed: "The original governing privacy notice text could not be verified for this scan.",
  },
  controller: {
    ids: ["controller_contact_disclosure"], title: "Controller and contact details", checks: ["controller_details"],
    observed: "The notice identifies the controller and gives contact details.",
    limited: "Some controller or contact details need clarification.",
    unconfirmed: "The controller and its contact details could not be confirmed from the saved notice.",
  },
  purposes: {
    ids: ["processing_purposes_disclosure"], title: "Data use purposes", checks: ["processing_purposes"],
    observed: "The notice ties purposes to described activities.",
    limited: "Some purposes are linked to activities. Other wording is unresolved.",
    unconfirmed: "A purpose could not be linked to an activity in the saved notice.",
  },
  recipients: {
    ids: ["recipients_vendor_categories_disclosure"], title: "Recipients and vendor categories", checks: ["recipients"],
    observed: "The notice identifies recipients or recipient categories for specific activities.",
    limited: "The notice describes recipients or recipient categories. Some activity links or roles need review.",
    unconfirmed: "Recipient disclosures could not be confirmed from the saved notice.",
  },
  rights: {
    ids: ["data_subject_rights_disclosure"], title: "Privacy rights", checks: ["individual_rights", "consent_withdrawal"],
    observed: "The notice describes individual rights over personal data.",
    limited: "Some rights wording was retained. Review the unresolved rights or withdrawal scope.",
    unconfirmed: "Individual rights could not be confirmed from the saved notice.",
  },
  dpo: {
    ids: ["dpo_contact_point_disclosure"], title: "DPO contact (if applicable)", checks: ["dpo_address"],
    observed: "The notice identifies a contact for the data protection officer.",
    limited: "A DPO contact was retained. Review the required address for this scan.",
    unconfirmed: "A DPO contact could not be confirmed from the saved notice.",
  },
  complaint: {
    ids: ["supervisory_authority_complaint_disclosure"], title: "Complaints to a regulator", checks: ["complaint_right"],
    observed: "The notice describes the right to complain to a supervisory authority.",
    limited: "Complaint wording needs further review.",
    unconfirmed: "The right to complain to a supervisory authority could not be confirmed.",
  },
  services: {
    ids: ["historical_notice_detected_services"], title: "Detected services in the notice", checks: ["detected_services"],
    observed: "The notice describes processing for the matched observed services.",
    limited: "Some observed services lack a verified match to processing in the notice.",
    unconfirmed: "Observed services could not be matched to processing in the saved notice.",
  },
  forms: {
    ids: ["historical_notice_detected_forms"], title: "Detected forms in the notice", checks: ["detected_forms"],
    observed: "The notice describes processing for the matched observed forms.",
    limited: "Some observed forms lack a verified match to processing in the notice.",
    unconfirmed: "Observed forms could not be matched to processing in the saved notice.",
  },
} as const satisfies Record<string, Topic>;

export const CHECK_LABELS = {
  "controller_details": "Controller details",
  "individual_rights": "Individual rights",
  "processing_purposes": "Processing purposes",
  "legal_bases": "Legal bases",
  "retention": "Retention",
  "detected_services": "Detected services",
  "detected_forms": "Detected forms",
  "dpo_address": "Required DPO address",
  "recipients": "Recipients",
  "legitimate_interests": "Legitimate interests",
  "consent_withdrawal": "Consent withdrawal",
  "complaint_right": "Complaint right",
  "international_transfers": "International transfers",
} satisfies Record<CheckId, string>;

export type TopicId = keyof typeof TOPICS;
type PolicyRow = ShadowEvidenceRow & { noticeTopic?: TopicId; aliases?: string[] };
const topicIds = Object.keys(TOPICS) as TopicId[];

export function verifiedDocument(evidence: HistoricalPrivacyNoticeReportEvidence, documentId: string) {
  return evidence.documents.find(document => document.id === documentId && document.textVerified && document.applicable);
}

export function historicalFormNoticeDisclosure(evidence: HistoricalPrivacyNoticeReportEvidence | undefined, row: CollectionSurfaceTableRow) {
  if (!evidence || row.form.pageUrl !== evidence.startingPageUrl) return undefined;
  const answers = evidence.results.detected_forms.filter(answer => answer.evidenceRefs?.[0] === row.id &&
    row.form.evidenceRefs.some(ref => answer.evidenceRefs?.slice(1).includes(ref.refId)));
  if (answers.length !== 1) return undefined;
  const answer = answers[0]!;
  const sources = answer.status === "passage_supported" ? answer.passages.flatMap(passage => {
    const document = verifiedDocument(evidence, passage.documentId);
    return document?.artifact ? [{ passage, sourceUrl: document.finalUrl ?? document.sourceUrl, artifactId: document.artifact.id }] : [];
  }) : [];
  return {
    sources,
    label: sources.length ? "Explained in notice" : answer.status === "artifact_unavailable" ? "Notice unavailable" : "Form-to-notice match unresolved",
    reason: answer.status === "passage_supported" && !sources.length ? "The supporting passage could not be verified in the saved notice." : answer.reason,
  };
}

type ServiceNoticeDisclosure =
  | { status: "supported"; passage: Passage; sourceUrl: string; artifactId: string }
  | { status: "unresolved" | "unavailable"; reason: string };

/** Reuse the notice assessment for this exact canonical product. */
export function historicalServiceNoticeDisclosure(
  evidence: HistoricalPrivacyNoticeReportEvidence | undefined,
  product: string,
): ServiceNoticeDisclosure | undefined {
  const answers = evidence?.results.detected_services.filter(answer => answer.subject === product);
  if (!evidence || !answers?.length) return undefined;
  for (const answer of answers) {
    if (answer.status !== "passage_supported") continue;
    for (const passage of answer.passages) {
      const document = verifiedDocument(evidence, passage.documentId);
      if (document?.artifact) return { status: "supported", passage,
        sourceUrl: document.finalUrl ?? document.sourceUrl, artifactId: document.artifact.id };
    }
  }
  const answer = answers.find(answer => answer.status === "ambiguous_association") ?? answers[0]!;
  return answer.status === "artifact_unavailable" ? { status: "unavailable", reason: answer.reason }
    : { status: "unresolved", reason: answer.status === "passage_supported"
      ? "The supporting passage could not be verified in the saved notice." : answer.reason };
}

function replayRow(topicId: TopicId, evidence: HistoricalPrivacyNoticeReportEvidence, legacyId: string | undefined): PolicyRow {
  const topic: Topic = TOPICS[topicId];
  const id = topicId === "source" ? TOPICS.source.ids[0] : legacyId ?? topic.ids[0]!;
  const governing = verifiedDocument(evidence, evidence.governingDocumentId ?? "");
  const answers = topic.checks.flatMap(check => evidence.results[check] ?? []);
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
    const unresolved = answers.some(answer => !["passage_supported", "no_applicable_activity_established", "reviewer_input_required"].includes(answer.status) ||
      (topicId === "recipients" && answer.passages.some(passage => passage.recipient?.kind === "general")));
    status = supported ? unresolved ? "Limited" : "Observed"
      : answers.length && answers.every(answer => answer.status === "not_observed_with_sufficient_coverage") ? "Not observed"
      : "Not confirmed";
    summary = status === "Observed" ? topic.observed : status === "Limited" ? topic.limited
      : status === "Not observed" ? "No matching wording was found within the covered notice text."
      : topicId !== "transfers" && answers.length && answers.every(answer => answer.status === "artifact_unavailable") ? "" : topic.unconfirmed;
    if (topicId === "rights") {
      const rights = evidence.results.individual_rights;
      const supportedRights = rights.filter(answer => answer.status === "passage_supported" &&
        answer.passages.some(passage => verifiedDocument(evidence, passage.documentId)));
      const route = supportedRights.flatMap(answer => answer.passages).find(passage =>
        passage.rightsRequest && verifiedDocument(evidence, passage.documentId))?.rightsRequest;
      if (route?.handling === "phone_call_forwarded_to_business") {
        summary = `The notice directs access, correction, and deletion requests to ${route.email}. For phone-call requests, it asks for the number called and the approximate date and time, and says it forwards the request to the business that made or received the call.`;
      } else if (status === "Limited" && supportedRights.length > 0 && supportedRights.length < rights.length) {
        summary = `Retained wording supports ${supportedRights.length} of ${rights.length} individual rights. The other rights could not be confirmed from the retained notice.`;
      }
      const withdrawalPassages = evidence.results.consent_withdrawal.filter(answer => answer.status === "passage_supported")
        .flatMap(answer => answer.passages).filter(passage => verifiedDocument(evidence, passage.documentId));
      const signupPassages = evidence.results.detected_forms.filter(answer => answer.status === "passage_supported" && answer.evidenceRefs?.length)
        .flatMap(answer => answer.passages).filter(passage => passage.activityTopic === "legal_basis");
      if (withdrawalPassages.some(passage => passage.activityTopic === "legal_basis" &&
          signupPassages.some(signup => signup.documentId === passage.documentId && signup.start === passage.start && signup.end === passage.end))) {
        summary += " The scan captured newsletter signup forms. Use of the newsletter withdrawal route was not observed.";
      }
      if (withdrawalPassages.some(passage => /\bInsert link to cookie banner\b/i.test(passage.text))) {
        summary += " The notice contains a cookie-banner link placeholder.";
      }
    }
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
  if (!evidence.results.international_transfers?.length) {
    byLegacyId.delete(TOPICS.transfers.ids[0]);
    seen.add("transfers");
  }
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

export function historicalPrivacyNoticePassageMap(topic: TopicId, evidence: HistoricalPrivacyNoticeReportEvidence) {
  const checks: readonly CheckId[] = TOPICS[topic].checks;
  const passages = new Map<string, { passage: Passage; supported: Set<string>; related: Set<string>; withdrawal: boolean; statedInterest: boolean }>();
  const add = (passage: Passage, subject: string, positive: boolean, withdrawal = false) => {
    if (!verifiedDocument(evidence, passage.documentId)) return;
    const key = `${passage.documentId}:${passage.start}:${passage.end}`;
    const entry = passages.get(key) ?? { passage, supported: new Set<string>(), related: new Set<string>(), withdrawal: false, statedInterest: false };
    (positive ? entry.supported : entry.related).add(subject);
    entry.withdrawal ||= positive && withdrawal;
    entry.statedInterest ||= positive && passage.activityTopic === "legitimate_interest";
    passages.set(key, entry);
  };
  for (const check of checks) for (const answer of evidence.results[check] ?? []) for (const passage of answer.passages) {
    add(passage, answer.subject, answer.status === "passage_supported", check === "consent_withdrawal");
  }
  if (topic === "dpo") for (const contact of evidence.dpoContacts) {
    add(contact.passage, "DPO contact in the notice", true);
  }
  if (topic === "legalBasis") for (const entry of passages.values()) {
    if (entry.passage.activityTopic === "legal_basis") {
      for (const subject of entry.supported) entry.related.delete(subject);
    }
  }
  return passages;
}

/** Report evidence keeps the original excerpt and document/offset binding. */
export function historicalPrivacyNoticeEvidenceRefs(topic: TopicId, evidence: HistoricalPrivacyNoticeReportEvidence) {
  if (topic === "source") {
    return [...evidence.documents.flatMap(doc => [
      `${doc.finalUrl ?? doc.sourceUrl} · ${doc.textVerified ? "Verified text artifact" : "Artifact unavailable"}`,
      ...(doc.id === evidence.governingDocumentId ? [`Governing notice: ${doc.finalUrl ?? doc.sourceUrl}`] : []),
      ...(doc.artifact ? [`Artifact: ${doc.artifact.id} · SHA-256 ${doc.artifact.sha256}`] : []),
      ...(doc.retrievedAt ? [`Retrieved: ${doc.retrievedAt}`] : []),
      ...(doc.textCoverage === "truncated" ? ["Retained notice text was truncated."] : []),
    ]), ...evidence.coverageIssues.map(issue => `Coverage limitation: ${issue}`),
    ...evidence.unresolvedSupplementCandidates.map(candidate => `Linked supplement candidate: ${candidate.url} · ${candidate.status.replaceAll("_", " ")}`)];
  }
  const checks: readonly CheckId[] = TOPICS[topic].checks;
  const refs = new Set<string>();
  const mapped = [...historicalPrivacyNoticePassageMap(topic, evidence).values()];
  if (topic === "recipients") mapped.sort((a, b) => Number(Boolean(b.passage.recipient)) - Number(Boolean(a.passage.recipient)));
  for (const { passage, supported, related, withdrawal, statedInterest } of mapped) {
    const document = verifiedDocument(evidence, passage.documentId)!;
    const binding = document.artifact?.id ?? document.id;
    const source = `${document.finalUrl ?? document.sourceUrl} · ${binding} · UTF-16 offsets ${passage.start}–${passage.end}: ${passage.text}`;
    if (supported.size) {
      const label = historicalNoticeRecipientLabel(passage) ??
        (withdrawal ? CHECK_LABELS.consent_withdrawal
          : statedInterest && passage.activityTopic === "legal_basis" ? "Legal basis and stated legitimate interest"
          : passage.activityTopic && NOTICE_ACTIVITY_TOPIC_LABELS[passage.activityTopic]);
      const activity = label ? `${label} · ` : "";
      refs.add(`Supporting excerpt (${[...supported].join(", ")}). ${activity}${source}`);
    }
    if (related.size) refs.add(`Related wording (${[...related].join(", ")}). ${source}`);
  }
  for (const check of checks) for (const answer of evidence.results[check] ?? []) {
    if (check === "detected_forms" && answer.evidenceRefs?.length) {
      const status = answer.status === "passage_supported" ? "Explained in notice" :
        answer.status === "artifact_unavailable" ? "Notice unavailable" : "Form-to-notice match unresolved";
      refs.add(`Form observation (${answer.subject}) · ${status} · ${evidence.startingPageUrl} · ${answer.evidenceRefs.join(" · ")} · ${answer.reason}`);
    } else if (check === "legitimate_interests" && answer.status === "ambiguous_association" &&
      answer.passages.some(passage => passage.activityTopic === "legal_basis" && verifiedDocument(evidence, passage.documentId))) {
      refs.add(`Legitimate interest unresolved (${answer.subject}). ${answer.reason}`);
    } else if (answer.status !== "passage_supported") refs.add(`${answer.subject}: ${answer.reason}`);
    for (const reference of answer.evidenceRefs ?? []) refs.add(reference);
  }
  return [...refs];
}
