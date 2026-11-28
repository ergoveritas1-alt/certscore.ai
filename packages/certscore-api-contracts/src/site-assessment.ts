import { z } from "zod";

const score = z.number().int().min(0).max(100).nullable();
const count = z.number().int().nonnegative();

export const siteAssessmentSchema = z.object({
  scope: z.literal("full_site"),
  gdprEprivacyScore: score,
  ccpaCpraScore: score,
  pagesScanned: count.optional(),
  scoredPages: count.nullable(),
  limitedPages: count.nullable(),
  choiceCoverage: z.object({
    verifiedAcceptClicks: count,
    verifiedRejectClicks: count,
    gpcDelivered: count,
    visibleGpcAcknowledgments: count,
  }).optional(),
});

export type SiteAssessment = z.infer<typeof siteAssessmentSchema>;
