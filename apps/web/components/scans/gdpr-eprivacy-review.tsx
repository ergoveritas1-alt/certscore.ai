import { signalSnapshotValueClass } from "./signal-snapshot-styles";
import React, { type ReactNode } from "react";
import { EvidenceJumpLink } from "./evidence-jump-link";
import { DisclosureChevron } from "./report-finding-row";

import { capturedEvidence, retainedPolicyCoverage, type ReviewProps } from "../../lib/scans/gdpr-snapshot-evidence";

export function GdprEprivacyCoverageSummary(props: ReviewProps & {
  retained?: ReturnType<typeof retainedPolicyCoverage>;
}) {
  const evidence = capturedEvidence(props);
  const notAssessed = evidence.topicCount === 0 && evidence.urls.length === 0 &&
    (props.policySurfaceLinkObserved === true || props.policySurfaceCoverage === "limited" || props.policySurfaceCoverage === "unavailable");
  return <details suppressHydrationWarning className="group/signal border-b border-zinc-200 py-2" data-gdpr-eprivacy-coverage>
    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs leading-4 [&::-webkit-details-marker]:hidden">
      <span className="text-xs font-medium text-zinc-500">GDPR/ePrivacy coverage</span>
      <span className={`${signalSnapshotValueClass} min-w-0 !shrink text-right`}>{props.retained?.recap ?? (notAssessed ? "Not assessed" : `${evidence.topicCount} ${evidence.topicCount === 1 ? "topic" : "topics"} captured`)}<DisclosureChevron className="text-zinc-400 group-open/signal:rotate-180" /></span>
    </summary>
    <div className="mt-3 space-y-2 text-xs leading-5 text-zinc-600">
      {props.retained ? (props.retained.topics.length ? <p>{props.retained.topics.join(" · ")}</p> : null) : notAssessed ? <p>{props.policySurfaceLinkObserved ? "A policy link was found, but no verified policy document was available for disclosure analysis." : "Policy capture was incomplete or unavailable. Disclosure coverage could not be assessed."}</p> : <p>{evidence.urls.length} policy {evidence.urls.length === 1 ? "document" : "documents"} · {evidence.topicCount} disclosure {evidence.topicCount === 1 ? "topic" : "topics"} captured</p>}
      <EvidenceJumpLink targetId={props.retained ? "gdpr-eprivacy-policy-assessment" : "gdpr-eprivacy-evidence"} className="inline-block text-xs">View Policies &amp; disclosures ↓</EvidenceJumpLink>
    </div>
  </details>;
}

export function GdprEprivacyReview({ children, showCaptureSummary = true, ...props }: ReviewProps & { children: ReactNode; showCaptureSummary?: boolean }) {
  const evidence = showCaptureSummary ? capturedEvidence(props) : null;
  return <div className="mt-4 space-y-3 text-xs leading-5 text-zinc-700">
    {evidence ? <>
      <dl className="space-y-2" data-gdpr-eprivacy-review-summary>
        {evidence.sources.length ? <div><dt className="font-semibold text-zinc-800">Policy sources captured</dt><dd>{evidence.sources.join(" · ")}</dd></div> : null}
        {evidence.disclosures.length ? <div><dt className="font-semibold text-zinc-800">Disclosures captured</dt><dd>{evidence.disclosures.join(" · ")}</dd></div> : null}
        {evidence.rights.length ? <div><dt className="font-semibold text-zinc-800">Rights and contact wording</dt><dd>{evidence.rights.join(" · ")}</dd></div> : null}
      </dl>
      {!evidence.sources.length && !evidence.topicCount ? <p>Capture details are available below.</p> : null}
    </> : null}
    <details id="gdpr-eprivacy-policy-assessment" className="rounded-md border border-zinc-200" data-gdpr-eprivacy-review-details>
      <summary className="cursor-pointer rounded-md px-3 py-2 font-medium text-zinc-800 hover:bg-slate-50">Evidence &amp; assessment details</summary>
      <div className="px-3 pb-2">{children}</div>
    </details>
  </div>;
}
