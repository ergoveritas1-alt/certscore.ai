import type { CrossPageRejectAssessment } from "@certscore/api-contracts";
import { projectRejectReturnItemDetail, rejectJourneyReturnItems, rejectReturnReadbackLabels, summarizeRejectJourneys, type RejectJourneyReport, type RejectReturnReviewCookie } from "../scans/cross-page-reject-summary";

function publicPageUrl(value: string) {
  const url = new URL(value);
  return url.origin + url.pathname;
}

function projectAnalyticsCounts(capture: { capture: "complete" | "limited"; requests: unknown[]; earlierDocumentRequestsExcluded: number }) {
  return {
    requestCount: capture.capture === "complete" ? capture.requests.length : null,
    earlierDocumentRequestsExcluded: capture.earlierDocumentRequestsExcluded,
  };
}

export function projectCrossPageRejectAssessment(report: RejectJourneyReport,
  reviewCookiesByScan?: ReadonlyMap<string, RejectReturnReviewCookie[]>): CrossPageRejectAssessment {
  const summary = summarizeRejectJourneys(report);
  const pages: CrossPageRejectAssessment["pages"] = report.results.map(({ scanId, auditedUrl, result }) => {
    const page = publicPageUrl(auditedUrl);
    if (result.status === "unavailable") {
      return { auditedUrl: page, status: result.status, reason: result.reason, verifiedClick: false, itemCount: null, observedItems: [] };
    }
    const { rejectUrl, reject, outcome, returned, termination } = result.evidence;
    const { items, count, complete } = rejectJourneyReturnItems(result.evidence);
    const reviewCookies = reviewCookiesByScan?.get(scanId);
    const crossOriginAnalytics = returned?.crossOriginAnalytics;
    const iframeAnalytics = returned?.iframeAnalytics;
    const crossOriginIframeAnalytics = returned?.crossOriginIframeAnalytics;
    const workerAnalytics = returned?.workerAnalytics;
    return {
      auditedUrl: page,
      rejectUrl: publicPageUrl(rejectUrl),
      status: outcome,
      ...(termination ? { reason: termination.reason } : {}),
      verifiedClick: Boolean(reject),
      itemCount: complete || count ? count : null,
      observedItems: items.map(item => item.id),
      observedItemDetails: items.map(projectRejectReturnItemDetail),
      ...(returned ? { returned: {
        observedWindowMs: returned.observedWindowMs,
        ...(returned.homepageActivity || returned.sameOriginActivityScope
          ? { itemCountScope: "permitted_same_origin_requests" as const } : {}),
        ...(crossOriginAnalytics || iframeAnalytics || workerAnalytics || crossOriginIframeAnalytics
          ? { itemCountScope: "same_origin_items" as const } : {}),
        ...(crossOriginAnalytics ? { crossOriginAnalytics: projectAnalyticsCounts(crossOriginAnalytics) } : {}),
        ...(iframeAnalytics ? { iframeAnalytics: projectAnalyticsCounts(iframeAnalytics) } : {}),
        ...(crossOriginIframeAnalytics ? { crossOriginIframeAnalytics: {
          ...projectAnalyticsCounts(crossOriginIframeAnalytics),
          ...(crossOriginIframeAnalytics.attribution ? { attribution: crossOriginIframeAnalytics.attribution } : {}),
        } } : {}),
        ...(workerAnalytics ? { workerAnalytics: projectAnalyticsCounts(workerAnalytics) } : {}),
        ...(returned.localStorageDecision ? { localStorageDecision: returned.localStorageDecision } : {}),
        decisionCookie: returned.decisionCookie,
        decisionReadback: returned.decisionReadback,
        decisionReadbackLabel: rejectReturnReadbackLabels[returned.decisionReadback],
        ...(reviewCookies?.length ? { reviewCookies } : {}),
        prompt: { start: returned.prompt.start, end: returned.prompt.end },
      } } : {}),
    };
  });
  return {
    itemCount: summary.count,
    lowerBound: summary.lowerBound,
    measuredPages: summary.measured,
    incompletePages: summary.incomplete,
    completedWithoutCount: summary.completedWithoutCount,
    verifiedClicks: pages.filter(page => page.verifiedClick).length,
    pages,
  };
}
