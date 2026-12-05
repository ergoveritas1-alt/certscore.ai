import React from "react";
import type { HistoricalPrivacyNoticeReportEvidence } from "../../server/scans/privacy-notice-report-evidence";
import { HISTORICAL_POLICY_SOURCE_ANCHOR } from "../../lib/scans/report-evidence-navigation";
import { EvidenceJumpLink } from "./evidence-jump-link";
import { EvidenceToolDisclosure } from "./report-finding-row";

import { CHECK_LABELS, TOPICS, historicalNoticeRecipientLabel, historicalPrivacyNoticePassageMap, verifiedDocument, type CheckId, type TopicId } from "../../lib/scans/historical-privacy-notice-rows";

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
    {evidence.coverageIssues.includes("notice_report_excerpt_limit") ? <p>Some excerpts exceeded the report evidence limit.</p> : null}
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
  const rows = checks.flatMap(check => evidence.results[check] ?? []);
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
      const answers = evidence.results[check] ?? [];
      const supported = answers.filter(answer => answer.status === "passage_supported").map(answer => answer.subject);
      const notes = new Map<string, string[]>();
      for (const answer of answers) {
        if (answer.status === "passage_supported" || answer.status === "artifact_unavailable") continue;
        notes.set(answer.reason, [...(notes.get(answer.reason) ?? []), answer.subject]);
      }
      const showSubjects = check === "individual_rights" || check === "legal_bases" || check === "retention" ||
        check === "detected_services" || check === "detected_forms" || check === "legitimate_interests" || check === "consent_withdrawal";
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
  const passages = historicalPrivacyNoticePassageMap(topic, evidence);
  if (!passages.size) return null;
  const documents = [...new Set([...passages.values()].map(entry => entry.passage.documentId))];
  return <>
    {documents.map(id => {
      const document = verifiedDocument(evidence, id)!;
      const sourceUrl = document.finalUrl ?? document.sourceUrl;
      return <section key={id} className="space-y-3" aria-label="Verified notice source">
        <p className="break-all text-sm font-medium text-zinc-900">{(topic === "transfers" || topic === "recipients" || topic === "legalBasis" || topic === "rights") && /^https?:\/\//i.test(sourceUrl)
          ? <a className="text-sky-700 underline" href={sourceUrl} target="_blank" rel="noopener noreferrer">{sourceUrl}</a>
          : sourceUrl}</p>
        <p className="break-all text-xs text-zinc-600">
          {document.retrievedAt ? <>Captured <time dateTime={document.retrievedAt}>{document.retrievedAt}</time> · </> : null}
          {document.artifact?.id ?? id}
        </p>
        {[...passages.entries()].filter(([, entry]) => entry.passage.documentId === id)
          .sort(([, left], [, right]) => Number(Boolean(right.supported.size)) - Number(Boolean(left.supported.size)) || left.passage.start - right.passage.start)
          .map(([key, { passage, supported, related, statedInterest }]) => <figure key={key} className="space-y-2 border-t border-zinc-200 py-3">
            <figcaption className="break-words text-xs text-zinc-600">
              {passage.section ? <p className="font-semibold text-zinc-900">{passage.section}</p> : null}
              {supported.size ? <p>{statedInterest ? "Legal basis and stated legitimate interest for " : "Supports "}{[...supported].join(", ")}</p> : null}
              {supported.size && passage.recipient ? <p>{historicalNoticeRecipientLabel(passage)}</p> : null}
              {related.size ? <p>Related wording for {[...related].join(", ")}</p> : null}
              <p>UTF-16 offsets {passage.start}–{passage.end} (end exclusive)</p>
            </figcaption>
            <blockquote className="whitespace-pre-wrap break-words text-sm leading-6 text-zinc-900">{passage.text}</blockquote>
          </figure>)}
      </section>;
    })}
  </>;
}
