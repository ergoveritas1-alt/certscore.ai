import { z } from "zod";

const score = z.number().int().min(0).max(100).nullable();
const count = z.number().int().nonnegative();

export const siteRejectCoverageSchema = z.object({
  pagesScanned: count,
  clickCompletedPages: count,
  cmpConfirmedPages: count,
  activityMeasuredPages: count,
  pages: z.array(z.object({
    pageId: z.string(),
    url: z.string(),
    clickCompleted: z.boolean(),
    cmpConfirmed: z.boolean(),
    activity: z.object({
      windowMs: z.number().int().positive(),
      requestCount: count,
      coverage: z.enum(["complete", "limited"]),
    }).nullable(),
  })),
});

export type SiteRejectCoverage = z.infer<typeof siteRejectCoverageSchema>;

export function siteRejectCoverageSummary(value: Omit<SiteRejectCoverage, "pages">): string {
  const { pagesScanned, clickCompletedPages, cmpConfirmedPages, activityMeasuredPages } = value;
  const pages = pagesScanned === 1 ? "page" : "pages";
  const clicks = clickCompletedPages === 1 ? "click" : "clicks";
  const completed = `Reject clicks completed on ${clickCompletedPages} of ${pagesScanned} scanned ${pages}.`;
  const scope = "Each page was tested independently.";
  if (clickCompletedPages === 0) return `${completed} Post-click measurement and choice confirmation were unavailable. ${scope}`;

  const measured = activityMeasuredPages === clickCompletedPages
    ? `Activity was measured after ${clickCompletedPages === 1 ? "the click" : `all ${clickCompletedPages} clicks`}.`
    : `Activity was measured after ${activityMeasuredPages} of ${clickCompletedPages} completed ${clicks}.`;
  const choice = cmpConfirmedPages === 0
    ? `CertScore.ai could not verify whether the consent manager saved the choice on ${clickCompletedPages === 1 ? "that page" : `those ${clickCompletedPages} pages`}.`
    : `CertScore.ai verified that the consent manager saved the choice on ${cmpConfirmedPages} of ${clickCompletedPages} ${clickCompletedPages === 1 ? "page" : "pages"} with a completed click.`;
  return `${completed} ${measured} ${choice} ${scope}`;
}

export function siteRejectClickLabel(clickCompleted: boolean): string {
  return clickCompleted ? "Completed" : "No completed click recorded";
}

export function siteRejectChoiceLabel(page: Pick<SiteRejectCoverage["pages"][number], "clickCompleted" | "cmpConfirmed">): string {
  if (!page.clickCompleted) return "—";
  return page.cmpConfirmed ? "Choice verified" : "Choice unverified";
}

export function siteRejectActivityLabel(activity: SiteRejectCoverage["pages"][number]["activity"]): string {
  if (!activity) return "Measurement unavailable";
  const { requestCount, windowMs, coverage } = activity;
  return `${requestCount} ${requestCount === 1 ? "request" : "requests"} observed in ${windowMs / 1000} s${coverage === "limited" ? " (limited capture)" : ""}`;
}

export const siteAssessmentSchema = z.object({
  scope: z.literal("full_site"),
  gdprEprivacyScore: score,
  ccpaCpraScore: score,
  pagesScanned: count.optional(),
  scoredPages: count.nullable(),
  limitedPages: count.nullable(),
  rejectCoverage: siteRejectCoverageSchema.omit({ pages: true }).optional(),
  choiceCoverage: z.object({
    verifiedAcceptClicks: count,
    verifiedRejectClicks: count,
    gpcDelivered: count,
    visibleGpcAcknowledgments: count,
  }).optional(),
});

export type SiteAssessment = z.infer<typeof siteAssessmentSchema>;
