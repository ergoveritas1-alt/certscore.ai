import type { LaterRejectReturnPage, SiteAssessment } from "@certscore/api-contracts";
import type { FullSiteScore } from "../../server/scans/full-site-score";
import { laterRejectChoiceLabel } from "../scans/later-reject-return-labels";

type CrawlAssessmentSource = {
  crossPageReject?: SiteAssessment["crossPageReject"];
  individualSelection?: SiteAssessment["individualSelection"];
  summary: { counts: { completed: number; partial: number } };
  score: Pick<FullSiteScore, "value" | "californiaSiteScore" | "scoredPages" | "limitedPages" | "choiceCoverage" | "rejectCoverage" |
    "pageScores" | "withdrawalAfterAccept" | "laterRejectReturns" | "laterWithdrawalReturns"> | null;
};

export function projectLaterReturn(page: NonNullable<FullSiteScore["laterRejectReturns"]>[number]): LaterRejectReturnPage {
  if (page.status === "unavailable") return page;
  return { ...page, requestCount: page.requests.length, savedChoiceLabel: page.localStorageChoice || page.cookieExpiry ? "Reject" : laterRejectChoiceLabel(page.deliveredCookieChoice) };
}

export function projectSiteAssessment({ summary, score, crossPageReject, individualSelection }: CrawlAssessmentSource): SiteAssessment {
  const reject = score?.rejectCoverage;
  return {
    scope: "full_site",
    pagesScanned: summary.counts.completed + summary.counts.partial,
    gdprEprivacyScore: score?.value ?? null,
    ccpaCpraScore: score?.californiaSiteScore?.score ?? null,
    scoredPages: score?.scoredPages ?? null,
    limitedPages: score?.limitedPages ?? null,
    ...(reject ? { rejectCoverage: {
    ...(individualSelection ? { individualSelection } : {}),
      pagesScanned: reject.pagesScanned, clickCompletedPages: reject.clickCompletedPages,
      cmpConfirmedPages: reject.cmpConfirmedPages, activityMeasuredPages: reject.activityMeasuredPages,
    } } : {}),
    ...(score?.pageScores && Object.keys(score.pageScores).length ? { pageScores: score.pageScores } : {}),
    ...(crossPageReject ? { crossPageReject } : {}),
    ...(score?.withdrawalAfterAccept ? { withdrawalAfterAccept: score.withdrawalAfterAccept } : {}),
    ...(score?.laterRejectReturns?.length ? { laterRejectReturns: score.laterRejectReturns.map(projectLaterReturn) } : {}),
    ...(score?.laterWithdrawalReturns?.length ? { laterWithdrawalReturns: score.laterWithdrawalReturns.map(projectLaterReturn) } : {}),
    ...(score?.choiceCoverage ? { choiceCoverage: score.choiceCoverage } : {}),
  };
}
