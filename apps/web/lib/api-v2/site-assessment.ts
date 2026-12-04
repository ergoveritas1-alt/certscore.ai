import type { SiteAssessment } from "@certscore/api-contracts";
import type { FullSiteScore } from "../../server/scans/full-site-score";

type CrawlAssessmentSource = {
  summary: { counts: { completed: number; partial: number } };
  score: Pick<FullSiteScore, "value" | "californiaSiteScore" | "scoredPages" | "limitedPages" | "choiceCoverage" | "rejectCoverage"> | null;
};

export function projectSiteAssessment({ summary, score }: CrawlAssessmentSource): SiteAssessment {
  const reject = score?.rejectCoverage;
  return {
    scope: "full_site",
    pagesScanned: summary.counts.completed + summary.counts.partial,
    gdprEprivacyScore: score?.value ?? null,
    ccpaCpraScore: score?.californiaSiteScore?.score ?? null,
    scoredPages: score?.scoredPages ?? null,
    limitedPages: score?.limitedPages ?? null,
    ...(reject ? { rejectCoverage: {
      pagesScanned: reject.pagesScanned, clickCompletedPages: reject.clickCompletedPages,
      cmpConfirmedPages: reject.cmpConfirmedPages, activityMeasuredPages: reject.activityMeasuredPages,
    } } : {}),
    ...(score?.choiceCoverage ? { choiceCoverage: score.choiceCoverage } : {}),
  };
}
