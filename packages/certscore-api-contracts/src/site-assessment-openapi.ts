const count = { type: "integer", minimum: 0 } as const;
const nullableCount = { type: ["integer", "null"], minimum: 0 } as const;
const prompt = { type: "string", enum: ["visible", "hidden", "unknown"] } as const;
const crossPageReject = {
  type: "object", additionalProperties: false,
  description: "Verified full-site evidence from returning to an audited page after rejecting on another page. A null item count means activity could not be counted.",
  required: ["itemCount", "lowerBound", "measuredPages", "incompletePages", "completedWithoutCount", "verifiedClicks", "pages"],
  properties: {
    itemCount: nullableCount,
    lowerBound: { type: "boolean" },
    measuredPages: count,
    incompletePages: count,
    completedWithoutCount: count,
    verifiedClicks: count,
    pages: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        required: ["auditedUrl", "status", "verifiedClick", "itemCount", "observedItems"],
        properties: {
          auditedUrl: { type: "string", format: "uri" },
          rejectUrl: { type: "string", format: "uri" },
          status: { type: "string", enum: ["completed", "link_unavailable", "reject_unverified", "return_incomplete", "baseline_incomplete", "unavailable"] },
          reason: { type: "string" },
          verifiedClick: { type: "boolean" },
          itemCount: nullableCount,
          observedItems: { type: "array", items: { type: "string", enum: ["analytics", "replay", "storage", "nonessential_request"] } },
          observedItemDetails: {
            type: "array", maxItems: 32,
            description: "Details for the items already listed in observedItems. Return-cookie review records are separate.",
            items: { oneOf: [
              {
                type: "object", additionalProperties: false, required: ["id", "kind", "label", "method", "resource", "httpStatus"],
                properties: {
                  id: { type: "string", enum: ["analytics", "replay", "nonessential_request"] },
                  kind: { type: "string", enum: ["request"] },
                  label: { type: "string" },
                  method: { type: "string", enum: ["GET", "POST", "HEAD", "other"] },
                  resource: { type: "string", description: "Filename of the observed resource, without query parameters." },
                  httpStatus: { type: "integer", minimum: 100, maximum: 599 },
                },
              },
              {
                type: "object", additionalProperties: false, required: ["id", "kind", "label", "storageKey", "state"],
                properties: {
                  id: { type: "string", enum: ["storage"] },
                  kind: { type: "string", enum: ["storage"] },
                  label: { type: "string" },
                  storageKey: { type: "string" },
                  state: { type: "string", enum: ["present"] },
                },
              },
            ] },
          },
          returned: {
            type: "object", additionalProperties: false,
            required: ["observedWindowMs", "decisionCookie", "decisionReadback", "prompt"],
            properties: {
              observedWindowMs: count,
              itemCountScope: { type: "string", enum: ["permitted_same_origin_requests", "same_origin_items"] },
              crossOriginAnalytics: {
                type: "object", additionalProperties: false, required: ["requestCount", "earlierDocumentRequestsExcluded"],
                description: "Cross-origin analytics activity attributed to the main return document. Counts do not contribute to itemCount.",
                properties: {
                  requestCount: { type: ["integer", "null"], minimum: 0, description: "Null when capture could not verify a total." },
                  earlierDocumentRequestsExcluded: count,
                },
              },
              iframeAnalytics: {
                type: "object", additionalProperties: false, required: ["requestCount", "earlierDocumentRequestsExcluded"],
                description: "Analytics activity attributed to same-origin iframes of the return document. Counts do not contribute to itemCount or crossOriginAnalytics.",
                properties: {
                  requestCount: { type: ["integer", "null"], minimum: 0, description: "Null when capture could not verify a total." },
                  earlierDocumentRequestsExcluded: count,
                },
              },
              crossOriginIframeAnalytics: {
                type: "object", additionalProperties: false, required: ["requestCount", "earlierDocumentRequestsExcluded"],
                description: "Requests attributed to cross-origin iframes of the return document, with a separate count of requests excluded because they started in earlier iframes.",
                properties: {
                  requestCount: { type: ["integer", "null"], minimum: 0, description: "Null when capture could not verify a total." },
                  earlierDocumentRequestsExcluded: count,
                  attribution: { type: "string", enum: ["nested"], description: "Both iframe parent links were verified for this capture." },
                },
              },
              workerAnalytics: {
                type: "object", additionalProperties: false, required: ["requestCount", "earlierDocumentRequestsExcluded"],
                description: "Analytics activity attributed to dedicated workers of the return document. These counts are separate from same-origin, main-document cross-origin, and iframe counts.",
                properties: {
                  requestCount: { type: ["integer", "null"], minimum: 0, description: "Null when capture could not verify a total." },
                  earlierDocumentRequestsExcluded: count,
                },
              },
              localStorageDecision: {
                type: "object", additionalProperties: false, required: ["key", "onReject", "onReturn"],
                properties: {
                  key: { type: "string", enum: ["certscore_klaro_fixture"] },
                  onReject: { type: "string", enum: ["denied"] },
                  onReturn: {
                    type: "object", additionalProperties: false, required: ["start", "end"],
                    properties: {
                      start: { type: "string", enum: ["denied", "accepted", "absent", "unknown"] },
                      end: { type: "string", enum: ["denied", "accepted", "absent", "unknown"] },
                    },
                  },
                },
              },
              decisionCookie: { type: "string", enum: ["sent", "not_sent", "unknown"] },
              decisionReadback: { type: "string", enum: ["denied", "undecided", "accepted", "unknown"] },
              decisionReadbackLabel: { type: "string", minLength: 1, description: "Display label for the raw decisionReadback value, such as Accept read back on return or Reject read back on return." },
              reviewCookies: {
                type: "array", maxItems: 32,
                description: "Classified return cookies used in California collection review. Excluded from itemCount and observedItems. Cookie values are omitted.",
                items: {
                  type: "object", additionalProperties: false, required: ["name", "entity", "purpose"],
                  properties: {
                    name: { type: "string" },
                    entity: { type: "string" },
                    purpose: { type: "string" },
                  },
                },
              },
              prompt: { type: "object", additionalProperties: false, required: ["start", "end"], properties: { start: prompt, end: prompt } },
            },
          },
        },
      },
    },
  },
} as const;

const individualSelectionIdentity = {
  version: { type: "string", enum: ["local_individual_selection.v1"] },
  pageId: { type: "string", format: "uuid" },
  url: { type: "string", format: "uri" },
} as const;
const individualSelection = {
  description: "Retained Individual selection evidence for an eligible starting page.",
  oneOf: [
    {
      type: "object", additionalProperties: false,
      required: ["version", "pageId", "url", "status", "reason"],
      properties: { ...individualSelectionIdentity, status: { type: "string", enum: ["unavailable"] }, reason: { type: "string" } },
    },
    {
      type: "object", additionalProperties: false,
      required: ["version", "pageId", "url", "status", "saved", "observationMs", "analyticsRequestCount", "unexpectedAdvertisingRequestCount", "requests"],
      properties: {
        ...individualSelectionIdentity, status: { type: "string", enum: ["completed"] },
        saved: {
          type: "object", additionalProperties: false, required: ["analytics", "advertising"],
          properties: { analytics: { type: "boolean", enum: [true] }, advertising: { type: "boolean", enum: [false] } },
        },
        observationMs: { type: "integer", minimum: 1 },
        analyticsRequestCount: count,
        unexpectedAdvertisingRequestCount: count,
        requests: {
          type: "array", maxItems: 24,
          items: {
            type: "object", additionalProperties: false, required: ["resource", "purpose", "httpStatus", "afterVerificationMs"],
            properties: {
              resource: { type: "string" },
              purpose: { type: "string", enum: ["analytics", "advertising"] },
              httpStatus: { type: "integer", minimum: 100, maximum: 599 },
              afterVerificationMs: count,
            },
          },
        },
      },
    },
  ],
} as const;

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
    pageScores: {
      type: "object", description: "Retained GDPR/ePrivacy and California scores keyed by crawl page ID.",
      additionalProperties: {
        type: "object", additionalProperties: false, required: ["eu", "ca"],
        properties: {
          eu: { type: ["integer", "null"], minimum: 0, maximum: 100 },
          ca: { type: ["integer", "null"], minimum: 0, maximum: 100 },
        },
      },
    },
    crossPageReject,
    individualSelection,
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
