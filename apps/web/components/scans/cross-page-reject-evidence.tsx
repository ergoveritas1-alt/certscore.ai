import { UnclassifiedJsonRequests } from "./unclassified-json-requests";
import { JourneyEvidenceTable } from "./journey-evidence-table";
import React from "react";
import { crossPageRejectEvidenceForScan, fullSiteCrossPageRejectForScan, isErgoVeritasHomepageRejectPair, type CrossPageRejectEvidence, type CrossPageRejectTermination } from "@certscore/contracts";
import { completedAnalyticsResponses, rejectJourneyReturnItems, rejectReturnVerifiedWithoutCount, successfulReplayResponses, summarizeRejectJourneys, type RejectJourneyReport } from "../../lib/scans/cross-page-reject-summary";
import { rejectReturnReadbackLabels as consent, rejectReturnCookieHeading, formatRejectReturnItemDetail, projectRejectReturnItemDetail, type RejectReturnReviewCookie } from "../../lib/scans/cross-page-reject-summary";
import type { ReportReviewFocus } from "@certscore/api-contracts";
import { formatReportSeconds } from "../../lib/scans/report-time";
import { ConsentEvidenceChips, IdentifiedServiceChips, RejectPathSummary } from "./reject-path-summary";
import { ConsentPageList } from "./consent-page-list";
import { RuntimeObservationTimeline, type RuntimeObservationTimelineEvent } from "./runtime-observation-sections";

const incomplete = {
  baseline_incomplete: "The initial visit to this page could not be verified.",
  link_unavailable: "The approved link to the other page was unavailable on this visit.",
  reject_unverified: "The other page’s Reject choice could not be verified.",
  return_incomplete: "The other page recorded Reject, but the return observation was incomplete.",
};

const cookie = { sent: "Sent", not_sent: "Absent from the return request", unknown: "Could not verify" };
const prompt = { visible: "Visible", hidden: "Hidden", unknown: "Could not verify" };
const storedChoice = { denied: "Reject", accepted: "Accept", absent: "Absent", unknown: "Could not verify" };
const storage = { present: "Present", absent: "Absent", unknown: "Could not verify" };
const noReturnServices = "None identified in the saved return evidence.";
const sameOriginGetScope = "Counts cover classified non-essential GET requests completed by the main page on the same origin.";
const stageLabels: Record<CrossPageRejectTermination["stage"], string> = {
  baseline: "Initial visit to the audited page",
  select_b: "Selection of another page",
  open_b: "Navigation to the other page",
  verify_b: "Reject on the other page",
  observe_b: "Observation on the other page",
  return_a: "Return to the audited page",
};
const reasonLabels: Record<CrossPageRejectTermination["reason"], string> = {
  no_eligible_second_page: "No eligible second page found.",
  link_inspection_incomplete: "The approved link could not be verified.",
  existing_decision: "A consent decision was already present before the planned Reject.",
  no_reject_control: "No Reject control was present in the completed first-layer inspection.",
  reject_control_unverified: "The Reject control could not be verified.",
  reject_confirmation_unverified: "The Reject decision could not be confirmed.",
  navigation_redirected: "The requested page redirected.",
  navigation_http_error: "The page returned an HTTP error.",
  navigation_timeout: "The page navigation timed out.",
  navigation_failed: "The page could not be opened.",
  document_changed: "The expected document changed or could not be verified.",
  capture_incomplete: "The evidence capture could not be completed.",
  deadline_elapsed: "The journey reached its time limit.",
  cancelled: "The journey was cancelled.",
};
const deliveryNotes = {
  cookie_sent_undecided: "The return request carried the Reject cookie, and the consent manager reported an undecided state.",
  cookie_sent_accepted: "The return request carried the Reject cookie, and the consent manager reported Accept.",
  cookie_sent_readback_unknown: "The return request carried the Reject cookie. The consent manager’s state could not be verified.",
};
const networkScope = { cross_origin: "Cross-origin", iframe: "Iframe", worker: "Worker", unresolved: "Unresolved context" };
const scopedEvidence = {
  blocked_attempt: "blocked attempt",
  attributed_request: "document-attributed request",
  unattributed_request: "request with unknown document attribution",
  unattributed_response: "response with unknown document attribution",
  context_started: "worker context started",
};

export const crossPageRejectUnavailableReasons = {
  no_approved_route: "No eligible second page was available for this Reject journey.",
  baseline_unverified: "The scan could not verify the starting page for this journey.",
  crawl_policy: "The crawl could not confirm that both pages were eligible for the journey.",
  deadline: "The available scan time was too short to verify the journey.",
  worker_unavailable: "The scan could not verify an observation from the journey worker.",
};

function CrossPageRejectTimeline({ evidence }: { evidence: CrossPageRejectEvidence }) {
  const { before, reject, rejectAttempt, returned, termination, outcome } = evidence;
  const events: RuntimeObservationTimelineEvent[] = [];
  const add = (atMs: number, label: string, detail: string, tone: RuntimeObservationTimelineEvent["tone"] = "neutral") =>
    events.push({ atMs, at: formatReportSeconds(atMs), label, detail, tone });
  if (before) add(before.navigationStartedAtMs, "Initial visit", "Navigation to the audited page began.");
  if (reject) add(reject.confirmedAtMs, "Reject confirmed", "The choice was verified on the other page.", "positive");
  else if (rejectAttempt) add(rejectAttempt.dispatchedAtMs, "Reject dispatched", "The choice could not be confirmed.");
  if (returned) add(returned.navigationStartedAtMs, "Return visit", "Navigation back to the audited page began.");
  for (const item of rejectJourneyReturnItems(evidence).items) {
    if (item.kind === "request") add(item.request.startedAtMs, item.label, `HTTP ${item.request.status} on the return visit.`, "concern");
  }
  if (returned && outcome === "completed") {
    const { decisionReadback, decisionCookie, observedUntilMs } = returned;
    const tone = decisionReadback === "denied" ? "positive"
      : decisionCookie === "sent" && decisionReadback !== "unknown" ? "concern" : "neutral";
    add(observedUntilMs, consent[decisionReadback], "Consent manager state at the end of the return observation.", tone);
    add(observedUntilMs, "Observation end", "The return observation closed.");
  }
  if (termination) add(termination.atMs, "Observation stopped", reasonLabels[termination.reason]);
  if (!events.length) return null;
  return <>
    <p className="text-[11px] text-zinc-500">Times from the start of this cross-page check</p>
    <RuntimeObservationTimeline dominant compact responsive events={events.sort((a, b) => a.atMs - b.atMs)} />
  </>;
}

export function RejectJourneyDetails({ report, headingId, showTimeline = false, timelineOnly = false, siteOverview = false }: {
  report: RejectJourneyReport; headingId: string; showTimeline?: boolean; timelineOnly?: boolean; siteOverview?: boolean;
}) {
  const { count, incomplete, measured, completedWithoutCount } = summarizeRejectJourneys(report);
  const verified = report.results.filter(({ result }) => result.status === "observed" && result.evidence.reject).length;
  const returnedWithReject = report.results.filter(({ result }) => result.status === "observed" &&
    result.evidence.outcome === "completed" && result.evidence.returned?.decisionReadback === "denied").length;
  const scopedCount = report.results.some(({ result }) => result.status === "observed" && result.evidence.returned?.sameOriginActivityScope);
  const stopReasons = new Set(report.results.flatMap(({ result }) => {
    if (result.status === "unavailable") return [crossPageRejectUnavailableReasons[result.reason]];
    const stop = result.evidence.termination;
    return stop ? [reasonLabels[stop.reason]] : [];
  }));
  return <section id={showTimeline && !timelineOnly && !report.inventory ? "report-resource-inventory" : undefined} aria-labelledby={headingId}
    className={showTimeline ? "space-y-3" : "space-y-3 border-t border-slate-200 pt-3"}>
    <h4 id={headingId} className={showTimeline ? "sr-only" : "text-sm font-semibold text-slate-900"}>After rejecting on another page</h4>
    {!showTimeline && (siteOverview || report.results.length > 1) ? <>
      <p>{verified} verified {verified === 1 ? "click" : "clicks"} · {measured} {measured === 1 ? "page" : "pages"} measured</p>
      {[...stopReasons].map(reason => <p key={reason}>{reason}</p>)}
      {returnedWithReject > 0 && <p>Reject was still saved on {returnedWithReject} verified {returnedWithReject === 1 ? "return" : "returns"}.</p>}
      <UnclassifiedJsonRequests observations={report.results.flatMap(({ result }) => result.status === "observed" && result.evidence.returned ? [result.evidence.returned] : [])} when="on return" />
      {count !== null && <p>{count} {count === 1 ? "item" : "items"} after Reject</p>}
      {count !== null && scopedCount && <p>{sameOriginGetScope}</p>}
      {completedWithoutCount > 0 && <p>{completedWithoutCount} {completedWithoutCount === 1 ? "verified return has" : "verified returns have"} limited tracking coverage.</p>}
    </> : null}
    {incomplete > 0 ? <p>{incomplete} {incomplete === 1 ? "observation was" : "observations were"} incomplete.</p> : null}
    {siteOverview ? <>
      <IdentifiedServiceChips services={[...new Set(report.results.flatMap(({ scanId }) => report.servicesByScan?.[scanId] ?? []))]
        .sort((a, b) => a.localeCompare(b))} emptyMessage={noReturnServices} />
      <CrossPageRejectActivityChips items={report.results.flatMap(({ result }) =>
        result.status === "observed" ? rejectJourneyReturnItems(result.evidence).items : [])} />
    </>
      : <ConsentPageList count={report.results.length} label="Pages tested after rejecting on another page">
    {report.results.map(({ scanId, auditedUrl, result }) => {
      const details = result.status === "observed" ? <>
        {showTimeline && <CrossPageRejectTimeline evidence={result.evidence} />}
        {!timelineOnly && (!showTimeline || !report.inventory) &&
          <CrossPageRejectEvidenceDetails evidence={result.evidence} services={report.servicesByScan?.[scanId]} />}
      </>
        : <>
          <p>{crossPageRejectUnavailableReasons[result.reason]}</p>
          {!showTimeline && <IdentifiedServiceChips emptyMessage={noReturnServices} />}
        </>;
      if (report.results.length === 1) return <div key={auditedUrl}>{details}</div>;
      const name = new URL(auditedUrl).pathname.split("/").filter(Boolean).at(-1) ?? "Starting page";
      let resultLabel = "Unavailable";
      if (result.status === "observed") {
        const { count, complete } = rejectJourneyReturnItems(result.evidence);
        if (complete || count > 0) {
          resultLabel = `${count} ${count === 1 ? "item" : "items"} after Reject`;
        } else {
          resultLabel = rejectReturnVerifiedWithoutCount(result.evidence) ? "Completed"
              : result.evidence.outcome === "completed" ? "Limited capture" : "Incomplete";
        }
      }
      return <details key={auditedUrl} className="rounded-lg border border-slate-200 px-3">
        <summary title={name} className="h-9 cursor-pointer truncate rounded font-medium leading-9 text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-700">
          <span className="ml-1">{name}</span><span className="ml-2 font-normal text-slate-600">· {resultLabel}</span>
        </summary>
        <div className="border-t border-slate-100 py-2">{details}</div>
      </details>;
    })}
    </ConsentPageList>}
  </section>;
}

export function FullSiteCrossPageRejectCard({ value, scanId, auditedUrl, headingId = "cross-page-reject" }: {
  value: unknown; scanId: string; auditedUrl: string; headingId?: string;
}) {
  const pilot = fullSiteCrossPageRejectForScan(value, scanId, auditedUrl);
  if (!pilot) return null;
  return <div className="mx-auto max-w-5xl px-5 py-5">
    {pilot.result.status === "observed"
      ? <CrossPageRejectEvidenceCard value={pilot.result.evidence} scanId={scanId} auditedUrl={auditedUrl} headingId={headingId} />
      : <section aria-labelledby={headingId} className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-600">Synthetic canary</p>
          <h2 id={headingId} className="mt-1 text-lg font-semibold text-slate-950">Return to this page after rejecting on another page</h2>
          <p className="mt-2 text-sm text-slate-700">{crossPageRejectUnavailableReasons[pilot.result.reason]}</p>
        </section>}
  </div>;
}

export function CrossPageRejectEvidenceCard({ value, scanId, auditedUrl, headingId = "cross-page-reject" }: {
  value: unknown;
  scanId: string;
  auditedUrl: string;
  headingId?: string;
}) {
  const evidence = crossPageRejectEvidenceForScan(value, scanId, auditedUrl);
  if (!evidence) return null;
  return <section aria-labelledby={headingId} className="rounded-2xl border border-slate-200 bg-white p-5">
    <p className="text-xs font-medium text-slate-600">Synthetic canary</p>
    <h2 id={headingId} className="mt-1 text-lg font-semibold text-slate-950">
      Return to this page after rejecting on another page
    </h2>
    <div className="mt-3"><CrossPageRejectEvidenceDetails evidence={evidence} /></div>
  </section>;
}

function CrossPageRejectActivityChips({ items }: { items: ReturnType<typeof rejectJourneyReturnItems>["items"] }) {
  const chips = new Map(items.map(item => {
    const detail = formatRejectReturnItemDetail(projectRejectReturnItemDetail(item));
    const key = JSON.stringify([item.label, detail]);
    return [key, { key, label: item.label, detail }];
  }));
  return <ConsentEvidenceChips label="Items observed after Reject" items={[...chips.values()]} />;
}

export function CrossPageRejectActivitySummary({ evidence, services }: { evidence: CrossPageRejectEvidence; services?: readonly string[] }) {
  const { count, complete, items } = rejectJourneyReturnItems(evidence);
  const returned = evidence.returned;
  const homepage = isErgoVeritasHomepageRejectPair(evidence.auditedUrl, evidence.rejectUrl);
  return <div className="space-y-3 text-xs leading-5 text-slate-600">
    <RejectPathSummary caption={evidence.reject ? "Verified click" : undefined}
      count={complete || count > 0 ? count : null} breakdown={{ nonEssential: count }}
      showUnavailable={!homepage}
      facts={returned ? [
        { label: "Choice", value: evidence.reject ? "Confirmed" : "Unconfirmed" },
        ...(returned.localStorageDecision ? [{ label: "Saved on other page", value: "Reject in local storage" }] : []),
        { label: "Observed duration", value: formatReportSeconds(returned.observedWindowMs) },
        { label: "On return", value: consent[returned.decisionReadback] },
        ...(returned.iframeAnalytics ? [
          { label: returned.crossOriginIframeAnalytics ? "Same-origin iframe analytics requests" : "Iframe analytics requests",
            value: returned.iframeAnalytics.capture === "complete"
            ? String(returned.iframeAnalytics.requests.length) : "Unavailable" },
          { label: returned.crossOriginIframeAnalytics ? "Earlier same-origin iframe requests excluded" : "Earlier iframe requests excluded",
            value: String(returned.iframeAnalytics.earlierDocumentRequestsExcluded) },
        ] : []),
        ...(returned.workerAnalytics ? [
          { label: "Dedicated-worker analytics requests", value: returned.workerAnalytics.capture === "complete"
            ? String(returned.workerAnalytics.requests.length) : "Unavailable" },
          { label: "Earlier worker requests excluded", value: String(returned.workerAnalytics.earlierDocumentRequestsExcluded) },
        ] : []),
        ...(returned.crossOriginIframeAnalytics ? [
          { label: returned.crossOriginIframeAnalytics.attribution === "nested" ? "Nested cross-origin iframe requests" : "Cross-origin iframe requests",
            value: returned.crossOriginIframeAnalytics.capture === "complete"
            ? String(returned.crossOriginIframeAnalytics.requests.length) : "Unavailable" },
          ...(returned.crossOriginIframeAnalytics.requests.length ? [{
            label: returned.crossOriginIframeAnalytics.attribution === "nested" ? "Nested cross-origin iframe resources" : "Cross-origin iframe resources",
            value: returned.crossOriginIframeAnalytics.requests.map(request => `${request.path.split("/").at(-1)} (HTTP ${request.status})`).join(", ") }] : []),
          { label: returned.crossOriginIframeAnalytics.attribution === "nested"
            ? "Earlier nested iframe requests excluded" : "Earlier cross-origin iframe requests excluded",
            value: String(returned.crossOriginIframeAnalytics.earlierDocumentRequestsExcluded) },
        ] : []),
        ...(returned.crossOriginAnalytics ? [
          { label: "Same-origin items", value: complete ? String(count) : "Unavailable" },
          { label: returned.iframeAnalytics || returned.workerAnalytics || returned.crossOriginIframeAnalytics
            ? "Main-document cross-origin analytics requests" : "Cross-origin analytics requests",
            value: returned.crossOriginAnalytics.capture === "complete"
            ? String(returned.crossOriginAnalytics.requests.length) : "Unavailable" },
          { label: "Earlier-document cross-origin requests excluded", value: String(returned.crossOriginAnalytics.earlierDocumentRequestsExcluded) },
        ] : []),
      ] : undefined} />
    {homepage && returned && <p>{complete
      ? "This count covers non-essential requests completed within the permitted same-origin capture."
      : "A tracking item count could not be verified on the homepage return."}</p>}
    {returned && <UnclassifiedJsonRequests observations={[returned]} when="on return" />}
    {evidence.routePolicy && returned && <p>{returned.sameOriginActivityScope ? sameOriginGetScope
      : "The request evidence covers successful reads to this site during the return."}</p>}
    <IdentifiedServiceChips services={services} emptyMessage={noReturnServices} />
    <CrossPageRejectActivityChips items={items} />
  </div>;
}

const reviewPurposeLabels: Record<string, string> = {
  analytics: "Analytics", advertising: "Advertising", marketing: "Marketing", session_replay: "Session replay",
};

export function CrossPageRejectCookieTable({ cookies, reviewFocus }: {
  cookies?: readonly RejectReturnReviewCookie[];
  reviewFocus?: ReportReviewFocus;
}) {
  if (!cookies?.length) return null;
  return <section className="mt-4 space-y-2 border-t border-zinc-200 pt-4" data-cross-page-review-cookies>
    <h3 className="text-sm font-semibold text-slate-900">{rejectReturnCookieHeading(reviewFocus)}</h3>
    <JourneyEvidenceTable label="Cookies observed on return" rows={cookies.length}>
      <table className="w-full text-left text-xs text-slate-700">
        <thead className="bg-slate-50"><tr>
          <th scope="col" className="px-3 py-2">Cookie</th>
          <th scope="col" className="px-3 py-2">Provider</th>
          <th scope="col" className="px-3 py-2">Purpose</th>
        </tr></thead>
        <tbody>{cookies.map(({ name, entity, purpose }) =>
          <tr key={JSON.stringify([name, entity, purpose])} className="border-t border-slate-200">
            <td className="break-all px-3 py-2 font-mono">{name}</td>
            <td className="px-3 py-2">{entity}</td>
            <td className="px-3 py-2">{reviewPurposeLabels[purpose] ?? purpose}</td>
          </tr>)}</tbody>
      </table>
    </JourneyEvidenceTable>
  </section>;
}

export function CrossPageRejectEvidenceDetails({ evidence, services, observationOnly = false }: {
  evidence: NonNullable<ReturnType<typeof crossPageRejectEvidenceForScan>>;
  services?: readonly string[];
  observationOnly?: boolean;
}) {
  const returned = evidence.returned;
  const homepage = isErgoVeritasHomepageRejectPair(evidence.auditedUrl, evidence.rejectUrl);
  const termination = evidence.termination;
  const timeline = returned?.consentTimeline;
  const delivery = returned?.deliveryAssessment;
  const mismatch = delivery === "cookie_sent_undecided" || delivery === "cookie_sent_accepted" ||
    delivery === "cookie_sent_readback_unknown" ? deliveryNotes[delivery] : null;

  return (
    <div>
      {!observationOnly && <CrossPageRejectActivitySummary evidence={evidence} services={services} />}
      <details className="mt-3 text-xs leading-5 text-slate-600" open={termination || mismatch ? true : undefined}>
        <summary className="w-fit cursor-pointer rounded font-medium text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-700">Observation details</summary>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="font-medium text-slate-950">Audited page</dt><dd className="break-all text-slate-700">{evidence.auditedUrl}</dd></div>
          <div><dt className="font-medium text-slate-950">{evidence.reject ? "Page used for Reject" : "Planned Reject page"}</dt><dd className="break-all text-slate-700">{evidence.rejectUrl}</dd></div>
          {evidence.reject ? (
            <div><dt className="font-medium text-slate-950">Control clicked</dt><dd className="text-slate-700">{evidence.reject.label} <span>· Reject confirmed</span></dd></div>
          ) : evidence.rejectAttempt ? (
            <div><dt className="font-medium text-slate-950">Reject attempt</dt><dd className="text-slate-700">
              {evidence.rejectAttempt.status === "completed" ? "Click completed, choice unconfirmed" :
                evidence.rejectAttempt.status === "failed" ? "Click failed after dispatch" : "Click dispatched, choice unconfirmed"}
            </dd></div>
          ) : null}
          {returned ? <>
            <div><dt className="font-medium text-slate-950">Decision cookie</dt><dd className="text-slate-700">{cookie[returned.decisionCookie]}</dd></div>
            {returned.localStorageDecision && <>
              <div><dt className="font-medium text-slate-950">Decision saved on other page</dt><dd className="text-slate-700">Reject in local storage</dd></div>
              <div><dt className="font-medium text-slate-950">Local storage at start / end</dt><dd className="text-slate-700">
                {storedChoice[returned.localStorageDecision.onReturn.start]} / {storedChoice[returned.localStorageDecision.onReturn.end]}
              </dd></div>
            </>}
            <div><dt className="font-medium text-slate-950">Consent manager readback</dt><dd className="text-slate-700">{consent[returned.decisionReadback]}</dd></div>
            <div><dt className="font-medium text-slate-950">Prompt at start / end</dt><dd className="text-slate-700">{prompt[returned.prompt.start]} / {prompt[returned.prompt.end]}</dd></div>
            <div><dt className="font-medium text-slate-950">Return observation</dt><dd className="text-slate-700">
              {formatReportSeconds(returned.observedWindowMs)} after the initial page readback
              {returned.observedWindowMs < returned.requestedWindowMs ? ` of ${formatReportSeconds(returned.requestedWindowMs)} scheduled` : ""}
            </dd></div>
          </> : null}
        </dl>
        {termination ? <div className="mt-4 text-sm text-slate-700">
          <p className="font-medium text-slate-950">{stageLabels[termination.stage]}</p>
          <p>{reasonLabels[termination.reason]} {termination.httpStatus ? `HTTP ${termination.httpStatus}.` : ""}
            {termination.existingDecision ? ` Readback: ${termination.existingDecision}.` : ""}</p>
        </div> : evidence.outcome !== "completed" ? <p className="mt-4 text-sm text-slate-700">{incomplete[evidence.outcome]}</p> : null}
        {mismatch ? <p className="mt-4 text-sm font-medium text-slate-900">{mismatch}</p> : null}
        {timeline && (timeline.transitions.length > 1 || timeline.truncated) ? (
          <details className="mt-3 text-sm text-slate-700">
            <summary className="cursor-pointer font-medium text-slate-950">Consent changes on the return visit</summary>
            <ul className="ml-5 mt-2 list-disc">
              {timeline.transitions.map((row, index) => (
                <li key={index}>{(row.offsetMs / 1000).toFixed(2)} s from document start · {row.decision} · Prompt {prompt[row.prompt].toLowerCase()}</li>
              ))}
            </ul>
            {timeline.truncated ? <p className="mt-1">The consent timeline reached its capture limit.</p> : null}
          </details>
        ) : null}
        {returned && evidence.before ? (
          <div className="mt-4 border-t border-slate-200 pt-4 text-sm">
            {!homepage && <><h3 className="font-medium text-slate-950">Activity on the audited page</h3>
            <table className="mt-2 w-full text-left text-slate-700">
              <thead><tr><th scope="col" className="py-1">Signal</th><th scope="col">Before Reject</th><th scope="col">After return</th></tr></thead>
              <tbody>
                <tr><th scope="row" className="py-1 font-normal">Completed simulated analytics responses</th>
                  <td>{completedAnalyticsResponses(evidence.auditedUrl, evidence.before)}{evidence.before.networkCapture === "limited" ? " observed · limited" : ""}</td>
                  <td>{completedAnalyticsResponses(evidence.auditedUrl, returned)}{returned.networkCapture === "limited" ? " observed · limited" : ""}</td></tr>
                <tr><th scope="row" className="py-1 font-normal">Simulated analytics storage key</th>
                  <td>{storage[evidence.before.fixtureAnalyticsStorage]}</td>
                  <td>{storage[returned.fixtureAnalyticsStorage]}</td></tr>
                {successfulReplayResponses(evidence.auditedUrl, evidence.before) > 0 ||
                  successfulReplayResponses(evidence.auditedUrl, returned) > 0 ? (
                  <tr><th scope="row" className="py-1 font-normal">Successful synthetic replay responses</th>
                    <td>{successfulReplayResponses(evidence.auditedUrl, evidence.before)}</td>
                    <td>{successfulReplayResponses(evidence.auditedUrl, returned)}</td>
                  </tr>
                ) : null}
              </tbody>
            </table></>}
            <h3 className="mt-3 font-medium text-slate-950">Return observation details</h3>
            <p className="mt-1 text-slate-700">
              {returned.requests.length} observed response{returned.requests.length === 1 ? "" : "s"} and{" "}
              {returned.storageWrites.length} storage {returned.storageWrites.length === 1 ? "key written" : "keys written"} in the sampled document.
              {" "}{returned.earlierDocumentRequestsExcluded} request{returned.earlierDocumentRequestsExcluded === 1 ? "" : "s"} from earlier documents excluded.
            </p>
            {evidence.before.networkCapture === "limited" || returned.networkCapture === "limited" || returned.storageCapture === "limited" ? (
              <p className="mt-1 text-slate-700">Some activity could not be captured within the observation window.</p>
            ) : null}
            {returned.requests.length || returned.storageWrites.length ? (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700">
                {returned.requests.map((row, index) => (
                  <li key={`request-${index}`} className="break-all">
                    {row.method} {row.path} · HTTP {row.status}
                    {row.completion === "finished" ? "" : row.completion === "canceled_after_response" ? " · canceled after response" : " · completion unverified"}
                  </li>
                ))}
                {returned.storageWrites.map(row => (
                  <li key={row.type + ":" + row.name} className="break-all">{row.type.replaceAll("_", " ")} · {row.name}</li>
                ))}
              </ul>
            ) : null}
            {returned.extendedCoverage ? (
              <details className="mt-3 text-sm text-slate-700">
                <summary className="cursor-pointer font-medium text-slate-950">Additional capture scope</summary>
                <ul className="ml-5 mt-2 list-disc">
                  {returned.extendedCoverage.network.map(row => (
                    <li key={row.scope + row.evidence}>{networkScope[row.scope]} · {row.observations} {scopedEvidence[row.evidence]}{row.observations === 1 ? "" : "s"}</li>
                  ))}
                  <li>Worker-owned requests without document proof remain unattributed.</li>
                  {returned.extendedCoverage.dedicatedWorkerNetwork === "unavailable" ? <li>Dedicated worker network sampling was unavailable.</li> : null}
                  <li>Service workers were blocked for this visit.</li>
                  <li>Additional main-document storage sampling {returned.extendedCoverage.storage.coverage === "limited" ? "was limited" : "was available"}.</li>
                  {returned.extendedCoverage.storage.changes.map((row, index) => (
                    <li key={index}>{row.type.replaceAll("_", " ")} · {row.operation}{row.name ? ` · ${row.name}` : ""}</li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        ) : null}
      </details>
    </div>
  );
}
