import React from "react";
import type { HistoricalPrivacyNoticeReportEvidence } from "../../server/scans/local-historical-privacy-notice";

const CHECKS = {
  "DSE-002": "Complete controller details",
  "DSE-003": "Data subject rights described",
  "DSE-004": "Purposes described",
  "DSE-005": "Legal bases described",
  "DSE-006": "Retention periods described",
  "DSE-008": "Detected services described",
  "DSE-009": "Detected forms described",
  "DSE-013": "DPO email address provided",
  "DSE-014": "Recipients described",
  "DSE-015": "Legitimate interests described",
  "DSE-016": "Right to withdraw consent described",
  "DSE-017": "Right to lodge a complaint described",
} satisfies Record<keyof HistoricalPrivacyNoticeReportEvidence["results"], string>;

type CheckId = keyof typeof CHECKS;
type Answer = HistoricalPrivacyNoticeReportEvidence["results"][CheckId][number];

const STATUS = {
  passage_supported: "Supporting passage",
  ambiguous_association: "Association unresolved",
  artifact_unavailable: "Artifact unavailable",
  insufficient_retained_evidence: "Retained evidence limited",
  not_observed_with_sufficient_coverage: "Wording not found in covered text",
  no_applicable_activity_established: "Applicability unresolved",
  reviewer_input_required: "Reviewer input required",
} satisfies Record<Answer["status"], string>;

function formCoverageLabel(status: string) {
  if (status === "not_observed") return "no forms observed";
  if (status === "observed") return "forms observed";
  return status.replaceAll("_", " ");
}

function coverageNotes(evidence: HistoricalPrivacyNoticeReportEvidence) {
  const issues = evidence.coverageIssues;
  return [
    ...(issues.includes("governing_scope_unverified") ? ["The governing notice could not be established for this capture."] : []),
    ...(issues.includes("policy_lane_coverage_unverified") ? ["Policy capture coverage could not be verified."] : []),
    ...(issues.some(issue => issue.startsWith("document_coverage_limited:"))
      ? ["Retained document coverage is limited. Exact passages can still support individual checks."] : []),
    ...(issues.some(issue => issue.startsWith("material_supplement_applicability_unverified:"))
      ? ["Applicability of a linked supplement needs review."] : []),
  ];
}

function checkSummary(answers: Answer[]) {
  const supported = answers.filter(answer => answer.status === "passage_supported").length;
  const open = answers.length - supported;
  if (!open) return "Passages retained";
  if (supported) return `${supported} supported · ${open} unresolved`;
  return answers.every(answer => answer.status === answers[0]?.status) && answers[0]
    ? STATUS[answers[0].status] : "Unresolved";
}

function documentAnchor(id: string) {
  return `historical-notice-${id}`;
}

export function HistoricalPrivacyNoticeEvidence({ evidence }: { evidence: HistoricalPrivacyNoticeReportEvidence }) {
  const documents = new Map(evidence.documents.map(document => [document.id, document]));
  const notes = coverageNotes(evidence);
  return <section aria-label="Historical privacy notice checks" className="mb-4 mt-3 space-y-3 text-xs leading-5 text-zinc-700" data-historical-notice={evidence.scanId}>
    <div>
      <h3 className="font-semibold text-zinc-950">Historical privacy notice checks</h3>
      <p className="break-words">Workbook evidence for <span className="font-medium">{evidence.startingPageUrl}</span></p>
    </div>
    {notes.length ? <ul className="list-disc space-y-1 pl-4 text-zinc-700">{notes.map(note => <li key={note}>{note}</li>)}</ul> : null}
    {evidence.unresolvedSupplementCandidates.length ? <details className="rounded-md bg-slate-50 px-3 py-2">
      <summary className="cursor-pointer font-medium text-zinc-900">{evidence.unresolvedSupplementCandidates.length} linked supplement candidates need review</summary>
      <ul className="mt-2 space-y-1">{evidence.unresolvedSupplementCandidates.map(supplement => <li key={supplement.id} className="break-all">
        {supplement.url} <span className="text-zinc-600">· {supplement.status.replaceAll("_", " ")}</span>
      </li>)}</ul>
    </details> : null}
    <div className="divide-y divide-zinc-200 rounded-md border border-zinc-200">
      {(Object.keys(CHECKS) as CheckId[]).map(id => {
        const answers = evidence.results[id];
        return <details key={id} data-historical-notice-check={id}>
          <summary className="cursor-pointer px-3 py-2 text-zinc-900 hover:bg-slate-50">
            <span className="font-medium">{CHECKS[id]}</span>
            <span className="ml-2 text-zinc-600">{id} · {checkSummary(answers)}</span>
          </summary>
          <div className="space-y-3 px-3 pb-3">
            {id === "DSE-008" ? <p>{evidence.serviceComparisonScope}</p> : null}
            {id === "DSE-009" ? <p>Form inventory · Starting page ({formCoverageLabel(evidence.formCoverage.passiveStatus)}) · After Accept click ({formCoverageLabel(evidence.formCoverage.afterAcceptStatus)})
              {evidence.formCoverage.afterAcceptRegistration ? ` · Acceptance registration ${evidence.formCoverage.afterAcceptRegistration}` : ""}</p> : null}
            {id === "DSE-014" ? <p>{evidence.recipientComparisonScope}</p> : null}
            {answers.map((answer, index) => <div key={`${answer.subject}-${index}`} className="space-y-1" data-notice-answer-status={answer.status}>
              <p><span className="font-semibold text-zinc-900">{answer.subject}</span> · {STATUS[answer.status]}</p>
              <p>{answer.reason}</p>
              {answer.evidenceRefs?.length ? <details>
                <summary className="cursor-pointer font-medium text-zinc-800">Retained evidence references</summary>
                <ul className="break-all pl-3">{answer.evidenceRefs.map((ref, index) => <li key={`${ref}-${index}`}><code>{ref}</code></li>)}</ul>
              </details> : null}
              {answer.passages.map(passage => {
                const document = documents.get(passage.documentId);
                if (!document?.textVerified || !document.applicable) return null;
                return <figure className="mt-2 border-l-2 border-slate-300 pl-3" key={`${passage.documentId}:${passage.start}:${passage.end}`}>
                  {answer.status !== "passage_supported" ? <p className="font-medium text-zinc-600">Related notice wording</p> : null}
                  <blockquote className="break-words whitespace-pre-wrap text-zinc-950">{passage.text}</blockquote>
                  <figcaption className="break-words text-zinc-600">
                    <a className="font-medium text-sky-800 underline" href={`#${documentAnchor(document.id)}`}>{passage.section || "Notice source"}</a>
                    {" · "}Offsets {passage.start}–{passage.end}
                  </figcaption>
                </figure>;
              })}
            </div>)}
          </div>
        </details>;
      })}
    </div>
    <div className="space-y-2">
      <h4 className="font-semibold text-zinc-900">Notice sources</h4>
      <p>Scan <code className="break-all">{evidence.scanId}</code>. Offsets use UTF-16 and exclude the end position.</p>
      {evidence.documents.map(document => <div id={documentAnchor(document.id)} key={document.id} className="scroll-mt-6 rounded-md bg-slate-50 p-3">
        <p className="break-all font-medium text-zinc-900">{document.finalUrl ?? document.sourceUrl}</p>
        <p>{document.id === evidence.governingDocumentId ? "Governing document" : "Supporting document"} · {document.textVerified ? "Verified text artifact" : "Verified text unavailable"}
          {document.textVerified && document.textCoverage === "truncated" ? " · Text truncated" : ""}</p>
        <dl className="mt-2 break-all">
          {document.sourceUrl !== document.finalUrl ? <div><dt className="inline font-medium">Requested URL</dt>{" "}<dd className="inline">{document.sourceUrl}</dd></div> : null}
          {document.retrievedAt ? <div><dt className="inline font-medium">Retrieved</dt>{" "}<dd className="inline"><time dateTime={document.retrievedAt}>{document.retrievedAt}</time></dd></div> : null}
          {document.language ? <div><dt className="inline font-medium">Document language</dt>{" "}<dd className="inline">{document.language}</dd></div> : null}
          {document.artifact ? <>
            <div><dt className="inline font-medium">Artifact</dt>{" "}<dd className="inline"><code>{document.artifact.id}</code> · {document.artifact.sizeBytes} bytes</dd></div>
            <div><dt className="inline font-medium">{document.textVerified ? "SHA-256" : "Expected SHA-256"}</dt>{" "}<dd className="inline"><code>{document.artifact.sha256}</code></dd></div>
          </> : null}
        </dl>
      </div>)}
      {!evidence.documents.length ? <p>An applicable governing text artifact was unavailable for this scan.</p> : null}
    </div>
  </section>;
}
