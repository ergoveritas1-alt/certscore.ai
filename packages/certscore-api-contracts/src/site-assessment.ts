import { z } from "zod";
import { withdrawalAssessmentSchema } from "./withdrawal-assessment.js";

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
const rejectItemDetailSchema = z.discriminatedUnion("kind", [
  z.object({
    id: z.enum(["analytics", "replay", "nonessential_request"]),
    kind: z.literal("request"),
    label: z.string(),
    method: z.enum(["GET", "POST", "HEAD", "other"]),
    resource: z.string(),
    httpStatus: z.number().int().min(100).max(599),
  }).strict(),
  z.object({
    id: z.literal("storage"),
    kind: z.literal("storage"),
    label: z.string(),
    storageKey: z.string(),
    state: z.literal("present"),
  }).strict(),
]);

export type CrossPageRejectItemDetail = z.infer<typeof rejectItemDetailSchema>;

const rejectReturnAnalyticsCounts = z.object({
  requestCount: count.nullable(),
  earlierDocumentRequestsExcluded: count,
}).strict();

const crossPageRejectAssessmentObject = z.object({
  itemCount: count.nullable(),
  lowerBound: z.boolean(),
  measuredPages: count,
  incompletePages: count,
  completedWithoutCount: count,
  verifiedClicks: count,
  pages: z.array(z.object({
    auditedUrl: z.string().url(),
    rejectUrl: z.string().url().optional(),
    status: z.enum(["completed", "link_unavailable", "reject_unverified", "return_incomplete", "baseline_incomplete", "unavailable"]),
    reason: z.string().optional(),
    verifiedClick: z.boolean(),
    itemCount: count.nullable(),
    observedItems: z.array(z.enum(["analytics", "replay", "storage", "nonessential_request"])),
    observedItemDetails: z.array(rejectItemDetailSchema).max(32).optional(),
    returned: z.object({
      observedWindowMs: count,
      itemCountScope: z.enum(["permitted_same_origin_requests", "same_origin_items"]).optional(),
      crossOriginAnalytics: rejectReturnAnalyticsCounts.optional(),
      iframeAnalytics: rejectReturnAnalyticsCounts.optional(),
      crossOriginIframeAnalytics: rejectReturnAnalyticsCounts.extend({ attribution: z.literal("nested").optional() }).optional(),
      workerAnalytics: rejectReturnAnalyticsCounts.optional(),
      localStorageDecision: z.object({
        key: z.string().regex(/^[a-zA-Z0-9_:-]{1,80}$/),
        onReject: z.literal("denied"),
        onReturn: z.object({
          start: z.enum(["denied", "accepted", "absent", "unknown"]),
          end: z.enum(["denied", "accepted", "absent", "unknown"]),
        }).strict(),
      }).strict().optional(),
      decisionCookie: z.enum(["sent", "not_sent", "unknown"]),
      decisionReadback: z.enum(["denied", "undecided", "accepted", "unknown"]),
      decisionReadbackLabel: z.string().min(1).optional(),
      reviewCookies: z.array(z.object({
        name: z.string(),
        entity: z.string(),
        purpose: z.string(),
      }).strict()).max(32).optional(),
      prompt: z.object({
        start: z.enum(["visible", "hidden", "unknown"]),
        end: z.enum(["visible", "hidden", "unknown"]),
      }).strict(),
    }).strict().optional(),
  }).strict()),
}).strict();

export type CrossPageRejectAssessment = z.infer<typeof crossPageRejectAssessmentObject>;
export const crossPageRejectAssessmentSchema: z.ZodType<CrossPageRejectAssessment> = crossPageRejectAssessmentObject;

const laterRejectReturnIdentity = {
  version: z.enum(["local_klaro_reject_return.v1", "local_onetrust_reject_return.v1"]),
  url: z.string().url(),
};
const laterRejectReturnReadback = z.object({ cookie: z.boolean().nullable(), manager: z.boolean().nullable() }).strict();
const laterRejectReturnObject = z.discriminatedUnion("status", [
  z.object({
    ...laterRejectReturnIdentity,
    status: z.literal("completed"),
    savedChoiceLabel: z.enum(["Reject", "Accept", "Unknown"]),
    gapMs: count,
    windowMs: count,
    deliveredCookieChoice: z.boolean().nullable(),
    start: laterRejectReturnReadback,
    end: laterRejectReturnReadback,
    cookieExpiry: z.object({
      savedChoice: z.literal("denied"),
      expiresAtMs: z.number().int().positive(),
      onReturn: z.enum(["expired", "retained"]),
    }).strict().optional(),
    localStorageChoice: z.object({
      savedChoice: z.literal("denied"),
      onReturn: z.enum(["denied", "undecided"]),
      fixtureTtlMs: count.optional(),
    }).strict().optional(),
    promptObserved: z.boolean(),
    analyticsKeyBefore: z.boolean(),
    analyticsKeyOnReturn: z.boolean(),
    requestCount: count,
    requests: z.array(z.object({
      resource: z.enum(["analytics.json", "replay.json", "dirty-replay.json", "fixture-analytics.json"]),
      method: z.enum(["GET", "POST"]),
      startedAtMs: count,
      httpStatus: z.number().int().min(100).max(599).nullable(),
    }).strict()).max(16),
  }).strict(),
  z.object({
    ...laterRejectReturnIdentity,
    status: z.literal("unavailable"),
    reason: z.enum(["exact_target_unavailable", "reject_not_verified", "saved_choice_unavailable", "return_timeout", "return_capture_incomplete"]),
  }).strict(),
]);
export type LaterRejectReturnPage = z.infer<typeof laterRejectReturnObject>;
const laterRejectReturnSchema: z.ZodType<LaterRejectReturnPage> = laterRejectReturnObject;

const individualSelectionPage = {
  version: z.literal("local_individual_selection.v1"),
  pageId: z.string().uuid(),
  url: z.string().url(),
};
export const individualSelectionAssessmentSchema = z.discriminatedUnion("status", [
  z.object({ ...individualSelectionPage, status: z.literal("unavailable"), reason: z.string() }).strict(),
  z.object({
    ...individualSelectionPage,
    status: z.literal("completed"),
    saved: z.object({ analytics: z.literal(true), advertising: z.literal(false) }).strict(),
    observationMs: z.number().int().positive(),
    analyticsRequestCount: count,
    unexpectedAdvertisingRequestCount: count,
    requests: z.array(z.object({
      resource: z.string(),
      purpose: z.enum(["analytics", "advertising"]),
      httpStatus: z.number().int().min(100).max(599),
      afterVerificationMs: count,
    }).strict()).max(24),
  }).strict(),
]);
export type IndividualSelectionAssessment = z.infer<typeof individualSelectionAssessmentSchema>;

const siteAssessmentObject = z.object({
  // Decode historical exports. Current report projections omit this field.
  individualSelection: individualSelectionAssessmentSchema.optional(),
  scope: z.literal("full_site"),
  gdprEprivacyScore: score,
  ccpaCpraScore: score,
  pagesScanned: count.optional(),
  scoredPages: count.nullable(),
  limitedPages: count.nullable(),
  rejectCoverage: siteRejectCoverageSchema.omit({ pages: true }).optional(),
  pageScores: z.record(z.string(), z.object({
    eu: score,
    ca: score,
  }).strict()).optional(),
  choiceCoverage: z.object({
    verifiedAcceptClicks: count,
    verifiedRejectClicks: count,
    gpcDelivered: count,
    visibleGpcAcknowledgments: count,
  }).optional(),
  crossPageReject: crossPageRejectAssessmentSchema.optional(),
  withdrawalAfterAccept: withdrawalAssessmentSchema.optional(),
  laterRejectReturns: laterRejectReturnSchema.array().optional(),
  laterWithdrawalReturns: laterRejectReturnSchema.array().optional(),
});

export type SiteAssessment = z.infer<typeof siteAssessmentObject>;
export const siteAssessmentSchema: z.ZodType<SiteAssessment> = siteAssessmentObject;
