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
  return `Reject across ${pagesScanned} scanned ${pagesScanned === 1 ? "page" : "pages"}. Click completed on ${clickCompletedPages} of ${pagesScanned}. Consent manager confirmed Reject on ${cmpConfirmedPages} of ${pagesScanned}. Activity measured after Reject on ${activityMeasuredPages} of ${pagesScanned}. Each result comes from an independent visit to that page.`;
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
