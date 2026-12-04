import type { SiteRejectCoverage } from "@certscore/api-contracts";
import { assessChoicePathExecution, postRefusalReportProjectionSchema } from "@certscore/contracts";
import { crawlDisplayUrl, type CrawlPage } from "@website-signal-risk-scanner/shared";

type RejectPage = SiteRejectCoverage["pages"][number];

/** Describe only the retained, source-bound Reject visit. A click receipt can
 * establish execution on its own. Confirmation and measurement have their own proof. */
export function projectSiteRejectPage(page: Pick<CrawlPage, "id" | "url">, value: unknown): RejectPage {
  const projection = postRefusalReportProjectionSchema.safeParse(value).data;
  const execution = projection && (projection.execution ?? assessChoicePathExecution(projection, "reject"));
  const result: RejectPage = {
    pageId: page.id,
    url: crawlDisplayUrl(page.url),
    clickCompleted: execution?.clickCompleted === true,
    cmpConfirmed: execution?.consentConfirmed === true,
    activity: null,
  };
  if (!projection?.packetSha256 || !result.clickCompleted || projection.receiptAvailability?.documentStable === false ||
      projection.interactionDiagnostics?.postClickNavigation?.elapsedAfterClickMs !== undefined) return result;

  const capture = projection.afterActionCapture;
  const timing = projection.retainedActionTiming;
  const completion = projection.registeredObservationCompletion;
  const start = capture?.actionDispatchedAtMs ?? projection.scoringEvidence?.actionDispatchedAtMs ??
    timing?.actionDispatchedAtMs;
  const end = capture?.captureEndedAtMs ?? completion?.completedAtMs ?? timing?.observationEndedAtMs;
  const requests = capture ? projection.afterActionRequests : projection.scoringEvidence?.requests;
  if (capture?.stopReason === "target_changed" || start === undefined || end === undefined || end <= start || !requests) return result;
  const requestCount = new Set(requests.filter(row => row.startedAtMs >= start && row.startedAtMs <= end)
    .map(row => row.requestId)).size;
  const complete = execution?.observationCompleted === true;
  if (complete || requestCount > 0) result.activity = {
    windowMs: end - start,
    requestCount,
    coverage: complete ? "complete" : "limited",
  };
  return result;
}

export function summarizeSiteRejectPages(rows: Iterable<RejectPage>): SiteRejectCoverage {
  const pages = [...new Map(Array.from(rows, page => [page.pageId, page])).values()];
  return {
    pagesScanned: pages.length,
    clickCompletedPages: pages.filter(page => page.clickCompleted).length,
    cmpConfirmedPages: pages.filter(page => page.cmpConfirmed).length,
    activityMeasuredPages: pages.filter(page => page.activity !== null).length,
    pages,
  };
}
