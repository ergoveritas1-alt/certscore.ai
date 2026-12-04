export const siteAssessmentOpenApi = {
  type: "object", additionalProperties: false,
  description: "Retained site-wide scores and counts of pages with verified consent evidence.",
  required: ["scope", "gdprEprivacyScore", "ccpaCpraScore", "scoredPages", "limitedPages"],
  properties: {
    scope: { type: "string", enum: ["full_site"] },
    gdprEprivacyScore: { type: ["integer", "null"], minimum: 0, maximum: 100 },
    ccpaCpraScore: { type: ["integer", "null"], minimum: 0, maximum: 100 },
    pagesScanned: { type: "integer", minimum: 0, description: "Completed and partially captured pages in the crawl, including the starting page when captured." },
    scoredPages: { type: ["integer", "null"], minimum: 0 },
    limitedPages: { type: ["integer", "null"], minimum: 0 },
    rejectCoverage: {
      type: "object", additionalProperties: false,
      description: "Verified Reject observations, counted once per completed or partially captured crawl page. Each observation comes from an independent visit to that page.",
      required: ["pagesScanned", "clickCompletedPages", "cmpConfirmedPages", "activityMeasuredPages"],
      properties: {
        pagesScanned: { type: "integer", minimum: 0 },
        clickCompletedPages: { type: "integer", minimum: 0 },
        cmpConfirmedPages: { type: "integer", minimum: 0 },
        activityMeasuredPages: { type: "integer", minimum: 0, description: "Pages with retained request measurement after the click. A complete window can contain zero requests, and a limited window counts when requests were observed." },
      },
    },
    choiceCoverage: {
      type: "object", additionalProperties: false,
      required: ["verifiedAcceptClicks", "verifiedRejectClicks", "gpcDelivered", "visibleGpcAcknowledgments"],
      properties: {
        verifiedAcceptClicks: { type: "integer", minimum: 0 }, verifiedRejectClicks: { type: "integer", minimum: 0 },
        gpcDelivered: { type: "integer", minimum: 0 }, visibleGpcAcknowledgments: { type: "integer", minimum: 0 },
      },
    },
  },
} as const;
