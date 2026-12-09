import { ERGOVERITAS_KLARO_CANARY_ROOT, isErgoVeritasHomepageRejectPair, isKlaroLoopbackCanaryPage, type CrossPageRejectEvidence, type FullSiteCrossPageReject } from "@certscore/contracts";
import type { SinglePageResourceInventory } from "./single-page-resource-inventory";
import type { CrossPageRejectAssessment, CrossPageRejectItemDetail, ReportReviewFocus } from "@certscore/api-contracts";

export const rejectReturnReadbackLabels = {
  denied: "Reject read back on return",
  accepted: "Accept read back on return",
  undecided: "Undecided on return",
  unknown: "Could not verify on return",
} as const;

export function rejectReturnCookieHeading(focus?: ReportReviewFocus) {
  return focus === "gdpr_eprivacy" ? "Cookies observed on return" : "Return cookies used in California collection review";
}

export type RejectReturnReviewCookie = NonNullable<NonNullable<CrossPageRejectAssessment["pages"][number]["returned"]>["reviewCookies"]>[number];
export type RejectJourneyReport = {
  results: readonly FullSiteCrossPageReject[];
  missing: number;
  servicesByScan?: Readonly<Record<string, readonly string[]>>;
  inventory?: SinglePageResourceInventory;
  reviewCookies?: readonly RejectReturnReviewCookie[];
};

type RequestSample = CrossPageRejectEvidence["before"];
type ObservedRequest = NonNullable<RequestSample>["requests"][number];

export type RejectReturnItem =
  | { id: "analytics" | "replay" | "nonessential_request"; label: string; kind: "request"; request: ObservedRequest }
  | { id: "storage"; label: string; kind: "storage"; name: string };

export function projectRejectReturnItemDetail(item: RejectReturnItem): CrossPageRejectItemDetail {
  const { label } = item;
  return item.kind === "request"
    ? { id: item.id, kind: "request", label, method: item.request.method,
      resource: item.request.path.split("/").at(-1)!, httpStatus: item.request.status }
    : { id: item.id, kind: "storage", label, storageKey: item.name, state: "present" };
}

export function formatRejectReturnItemDetail(item: CrossPageRejectItemDetail) {
  return item.kind === "request"
    ? `${item.method} ${item.resource} · HTTP ${item.httpStatus}`
    : `${item.storageKey} · Present on return`;
}

function successfulRequests(auditedUrl: string, sample: RequestSample, file: string, method: "GET" | "POST") {
  const endpoint = new URL(file, auditedUrl).pathname;
  return (sample?.requests ?? []).filter(request => request.path === endpoint && request.method === method &&
    request.status >= 200 && request.status < 300);
}

function analyticsRequests(auditedUrl: string, sample: RequestSample) {
  return successfulRequests(auditedUrl, sample, "analytics.json", "GET");
}

function replayRequests(auditedUrl: string, sample: RequestSample) {
  if (isKlaroLoopbackCanaryPage(auditedUrl)) {
    const stressReplay = successfulRequests(auditedUrl, sample, "replay.json", "POST");
    return auditedUrl.endsWith("/dirty.html")
      ? [...stressReplay, ...successfulRequests(auditedUrl, sample, "dirty-replay.json", "GET")]
      : stressReplay;
  }
  if (auditedUrl === ERGOVERITAS_KLARO_CANARY_ROOT + "dirty.html") {
    return successfulRequests(auditedUrl, sample, "dirty-replay.json", "GET");
  }
  return [];
}

export function completedAnalyticsResponses(auditedUrl: string, sample: RequestSample) {
  return analyticsRequests(auditedUrl, sample).filter(request => request.completion === "finished").length;
}

export function successfulReplayResponses(auditedUrl: string, sample: RequestSample) {
  return replayRequests(auditedUrl, sample).filter(request => request.completion !== "canceled_after_response").length;
}

export function rejectJourneyReturnItems({ auditedUrl, outcome, returned, routePolicy }: CrossPageRejectEvidence) {
  if (routePolicy) {
    const fixtureLabels = { analytics: "Simulated analytics", session_replay: "Simulated session replay", advertising: "Simulated advertising" };
    const items = (returned?.sameOriginActivity ?? []).map((request): RejectReturnItem =>
      ({ id: "nonessential_request", label: request.fixturePurpose ? fixtureLabels[request.fixturePurpose] : "Non-essential request",
        kind: "request", request }));
    return { count: items.length, items, complete: returned?.sameOriginActivityScope === "main_document_same_origin_get" };
  }
  if (returned?.homepageActivity) {
    const items = returned.homepageActivity.requests.map((request): RejectReturnItem =>
      ({ id: "nonessential_request", label: "Non-essential request", kind: "request", request }));
    return { count: items.length, items, complete: outcome === "completed" && returned.observedWindowMs >= returned.requestedWindowMs };
  }
  const requests = analyticsRequests(auditedUrl, returned);
  const analytics = requests.find(request => request.completion === "finished");
  const replay = replayRequests(auditedUrl, returned).find(request => request.completion !== "canceled_after_response");
  const items: RejectReturnItem[] = [];
  if (analytics) items.push({ id: "analytics", label: "Simulated analytics request", kind: "request", request: analytics });
  if (replay) items.push({ id: "replay", label: "Synthetic session replay request", kind: "request", request: replay });
  if (returned?.fixtureAnalyticsStorage === "present") {
    items.push({ id: "storage", label: "Simulated analytics storage key", kind: "storage", name: "optional-analytics" });
  }
  const complete = outcome === "completed" && returned?.networkCapture === "complete" &&
    returned.storageCapture === "sampled_setter_calls" && returned.fixtureAnalyticsStorage !== "unknown" &&
    (Boolean(analytics) || !requests.some(request => request.completion === "response_only"));
  return { count: items.length, items, complete };
}

export function rejectReturnVerifiedWithoutCount(evidence: CrossPageRejectEvidence) {
  return evidence.outcome === "completed" && (evidence.routePolicy
    ? evidence.returned?.decisionCookie === "sent" && evidence.returned.decisionReadback !== "unknown" ||
      evidence.returned?.localStorageDecision?.onReturn.end === "denied" && evidence.returned.decisionReadback === "denied"
    : isErgoVeritasHomepageRejectPair(evidence.auditedUrl, evidence.rejectUrl));
}

export function summarizeRejectJourneys(report: RejectJourneyReport) {
  let items = 0;
  let measured = 0;
  let incomplete = report.missing;
  let completedWithoutCount = 0;
  let noEligibleRoute = false;
  for (const { result } of report.results) {
    if (result.status === "unavailable") {
      if (result.reason === "no_approved_route") noEligibleRoute = true;
      else incomplete++;
      continue;
    }
    const { count, complete } = rejectJourneyReturnItems(result.evidence);
    items += count;
    if (complete) measured++;
    else if (rejectReturnVerifiedWithoutCount(result.evidence)) {
      completedWithoutCount++;
    }
    else incomplete++;
  }
  const partialCoverage = noEligibleRoute || incomplete > 0 || completedWithoutCount > 0;
  const lowerBound = partialCoverage && items > 0;
  return { count: lowerBound || !partialCoverage && measured ? items : null, lowerBound, measured, incomplete, completedWithoutCount };
}
