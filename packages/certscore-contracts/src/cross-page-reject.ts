import { z } from "zod";
import { postRefusalInteractionDiagnosticsSchema, postRefusalNetworkRequestSchema, postRefusalStorageItemSchema } from "./post-refusal-observation";
import { consentActionControlProofSchema } from "./consent-action-control-proof";
import { consentDecisionEvidenceSchema } from "./consent-action-evidence-policy";


export const CROSS_PAGE_REJECT_PILOT_VERSION = "certscore.cross-page-reject-pilot.v1" as const;
export const CROSS_PAGE_REJECT_PILOT_BUDGET_MS = 28_000;
export const ERGOVERITAS_CROSS_PAGE_REJECT_ROOT = "https://www.ergoveritas.com/.well-known/certscore-canary/cross-page-reject-v1/" as const;
export const KLARO_LOOPBACK_CANARY_PATH = "/.well-known/certscore-canary/cross-page-reject-klaro-v1/" as const;
export const ERGOVERITAS_KLARO_CANARY_ROOT = `https://www.ergoveritas.com${KLARO_LOOPBACK_CANARY_PATH}` as const;
export const ERGOVERITAS_KLARO_AUDIT_ROOT = "https://www.ergoveritas.com/.well-known/certscore-canary/cross-page-reject-klaro-audit-v1/" as const;
export const ERGOVERITAS_NESTED_REJECT_ORIGIN = "https://d3o6ltn0513iqg.cloudfront.net";
export const ERGOVERITAS_NESTED_REJECT_PATH = `${KLARO_LOOPBACK_CANARY_PATH}nested-v1/`;
export const ERGOVERITAS_THREE_PAGE_CANARIES = ["dirty.html", "clean.html"] as const;
export const KLARO_LOOPBACK_CANARY_PAGES = [...ERGOVERITAS_THREE_PAGE_CANARIES, "reject.html", "runtime-transport.html", "multilingual-rtl.html"] as const;
export const KLARO_LOOPBACK_CONSENT_COOKIE = "certscore_klaro_fixture";
export const LOCAL_KLARO_REJECT_RETURN_FIXTURE_TTL_MS = 8_000;
export const LOCAL_KLARO_REJECT_RETURN_GAP_MS = 12_000;
export const LOCAL_KLARO_REJECT_RETURN_WINDOW_MS = 12_000;
export const ERGOVERITAS_HOMEPAGE = "https://www.ergoveritas.com/";
export const ERGOVERITAS_HOMEPAGE_REJECT_PAGE = "https://www.ergoveritas.com/privacy/";

export function isErgoVeritasHomepageRejectPair(auditedUrl: string, rejectUrl: string) {
  return auditedUrl === ERGOVERITAS_HOMEPAGE && rejectUrl === ERGOVERITAS_HOMEPAGE_REJECT_PAGE;
}
const RECEIPT_VERSION = "certscore.cross-page-reject-evidence.v1" as const;

export function ergoVeritasCrossPageRejectRootFor(auditedUrl: string) {
  return [ERGOVERITAS_CROSS_PAGE_REJECT_ROOT, ERGOVERITAS_KLARO_CANARY_ROOT].find(root =>
    auditedUrl === root + "dirty.html" || auditedUrl === root + "clean.html");
}

export function isErgoVeritasCrossPageRejectPair(auditedUrl: string, rejectUrl: string) {
  const root = ergoVeritasCrossPageRejectRootFor(auditedUrl);
  return Boolean(root && rejectUrl === root + "reject.html");
}

export function isErgoVeritasKlaroCanaryPage(url: string) {
  return KLARO_LOOPBACK_CANARY_PAGES.some(page => url === ERGOVERITAS_KLARO_CANARY_ROOT + page);
}

export function ergoVeritasKlaroRejectTarget(auditedUrl: string) {
  if (!isErgoVeritasKlaroCanaryPage(auditedUrl)) return;
  return ERGOVERITAS_KLARO_CANARY_ROOT + otherKlaroPage(auditedUrl.slice(ERGOVERITAS_KLARO_CANARY_ROOT.length));
}

export function ergoVeritasKlaroAuditRejectTarget(auditedUrl: string) {
  const page = ["starter", "clean", "dirty"].find(name => auditedUrl === ERGOVERITAS_KLARO_AUDIT_ROOT + name + ".html");
  if (page) return ERGOVERITAS_KLARO_AUDIT_ROOT + "reject.html?from=" + page;
}

function otherKlaroPage(page: string) {
  // The shared Reject page needs a different destination when it is itself audited.
  return page === "reject.html" ? "runtime-transport.html" : "reject.html";
}

function isExactLoopbackPage(value: string, allowHttps = false) {
  try {
    const url = new URL(value);
    const loopbackHttp = url.protocol === "http:" && url.hostname === "127.0.0.1";
    const loopbackHttps = allowHttps && url.protocol === "https:" && Boolean(url.port) &&
      (url.hostname === "127.0.0.1" || url.hostname === "localhost");
    return (loopbackHttp || loopbackHttps) &&
      !url.username && !url.password && !url.search && !url.hash && url.href === value;
  } catch {
    return false;
  }
}

export function isKlaroLoopbackHomepage(value: string) {
  return isExactLoopbackPage(value, true) && new URL(value).pathname === "/";
}

export function isKlaroLoopbackCanaryPage(value: string) {
  return isExactLoopbackPage(value, true) && KLARO_LOOPBACK_CANARY_PAGES.some(page => new URL(value).pathname === KLARO_LOOPBACK_CANARY_PATH + page);
}

type LocalKlaroEnvironment = Record<string, string | undefined>;

export function localKlaroScanEnabled(env: LocalKlaroEnvironment) {
  return env.NODE_ENV !== "production" && !env.AWS_LAMBDA_RUNTIME_API &&
    env.CERTSCORE_V2_DAG_LAMBDA_SIMULATED === "true" && env.CERTSCORE_FULL_SITE_LOCAL_EXECUTION === "1" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID ?? "");
}

export function localKlaroFixtureOrigin(env: LocalKlaroEnvironment) {
  const value = env.CERTSCORE_FULL_SITE_KLARO_FIXTURE_ORIGIN;
  if (!localKlaroScanEnabled(env) || env.CERTSCORE_FULL_SITE_KLARO_LIVE_FIXTURES === "1" ||
      !value || !URL.canParse(value) || new URL(value).origin !== value) return;
  const httpFixture = /^http:\/\/127\.0\.0\.1:\d+$/.test(value);
  const trustedHttpsFixture = env.CERTSCORE_LOCAL_KLARO_TRUSTED_HTTPS === "1" &&
    isKlaroLoopbackHomepage(value + "/") && value.startsWith("https://");
  if (httpFixture || trustedHttpsFixture) return value;
}

export function isLocalKlaroFixtureHomepage(url: string, env: LocalKlaroEnvironment) {
  return env.CERTSCORE_FULL_SITE_KLARO_LOOPBACK_HOMEPAGE === "1" &&
    isKlaroLoopbackHomepage(url) && new URL(url).origin === localKlaroFixtureOrigin(env);
}

export function isLocalKlaroRejectReturnPage(url: string, includeExpiryOnly = false) {
  return isKlaroLoopbackCanaryPage(url) &&
    (/\/(dirty|clean)\.html$/.test(url) || includeExpiryOnly && url.endsWith("/runtime-transport.html"));
}

export function isErgoVeritasKlaroChoiceCanaryPage(url: string) {
  return url === ERGOVERITAS_KLARO_CANARY_ROOT + "dirty.html" || url === ERGOVERITAS_KLARO_CANARY_ROOT + "clean.html";
}

export const ONETRUST_LOOPBACK_RETURN_PATH = "/.well-known/certscore-canary/onetrust-reject-return-v1/";
export const ONETRUST_LOOPBACK_RETURN_ASSET = "fixture-analytics.json";

export function isLocalOneTrustRejectReturnPage(value: string) {
  return isExactLoopbackPage(value) &&
    ["quiet.html", "tracked.html"].some(file => new URL(value).pathname === ONETRUST_LOOPBACK_RETURN_PATH + file);
}

const localKlaroReturnIdentity = {
  version: z.literal("local_klaro_reject_return.v1"),
  url: z.string().refine(url => isLocalKlaroRejectReturnPage(url, true) || isErgoVeritasKlaroChoiceCanaryPage(url)),
};
const localKlaroReadback = z.object({ cookie: z.boolean().nullable(), manager: z.boolean().nullable() }).strict();
const completedLocalKlaroReturn = z.object({ ...localKlaroReturnIdentity, status: z.literal("completed"),
    gapMs: z.number().int().min(LOCAL_KLARO_REJECT_RETURN_GAP_MS),
    windowMs: z.literal(LOCAL_KLARO_REJECT_RETURN_WINDOW_MS),
    deliveredCookieChoice: z.boolean().nullable(), start: localKlaroReadback, end: localKlaroReadback,
    cookieExpiry: z.object({
      savedChoice: z.literal("denied"),
      expiresAtMs: z.number().int().positive(),
      onReturn: z.enum(["expired", "retained"]),
    }).strict().optional(),
    localStorageChoice: z.object({
      savedChoice: z.literal("denied"),
      onReturn: z.enum(["denied", "undecided"]),
      fixtureTtlMs: z.literal(LOCAL_KLARO_REJECT_RETURN_FIXTURE_TTL_MS).optional(),
    }).strict().optional(),
    promptObserved: z.boolean(), analyticsKeyBefore: z.boolean(), analyticsKeyOnReturn: z.boolean(),
    requests: z.array(z.object({
      resource: z.enum(["analytics.json", "replay.json", "dirty-replay.json"]), method: z.enum(["GET", "POST"]),
      startedAtMs: z.number().int().nonnegative().lt(LOCAL_KLARO_REJECT_RETURN_WINDOW_MS),
      httpStatus: z.number().int().min(100).max(599).nullable(),
    }).strict()).max(16),
  }).strict();
const unavailableLocalKlaroReturn = z.object({ ...localKlaroReturnIdentity, status: z.literal("unavailable"),
    reason: z.enum(["exact_target_unavailable", "reject_not_verified", "saved_choice_unavailable", "return_timeout", "return_capture_incomplete"]),
  }).strict();
export const localKlaroRejectReturnSchema = z.discriminatedUnion("status", [completedLocalKlaroReturn, unavailableLocalKlaroReturn]);
export type LocalKlaroRejectReturn = z.infer<typeof localKlaroRejectReturnSchema>;

const localOneTrustReturnIdentity = {
  version: z.literal("local_onetrust_reject_return.v1"),
  url: z.string().refine(isLocalOneTrustRejectReturnPage),
};
export const localOneTrustRejectReturnSchema = z.discriminatedUnion("status", [
  completedLocalKlaroReturn.extend({
    ...localOneTrustReturnIdentity,
    deliveredCookieChoice: z.literal(false),
    start: z.object({ cookie: z.literal(false), manager: z.literal(false) }).strict(),
    end: z.object({ cookie: z.literal(false), manager: z.literal(false) }).strict(),
    cookieExpiry: z.never().optional(),
    localStorageChoice: z.never().optional(),
    requests: z.array(z.object({
      resource: z.literal(ONETRUST_LOOPBACK_RETURN_ASSET), method: z.literal("GET"),
      startedAtMs: z.number().int().nonnegative().lt(LOCAL_KLARO_REJECT_RETURN_WINDOW_MS),
      httpStatus: z.number().int().min(100).max(599).nullable(),
    }).strict()).max(16),
  }),
  unavailableLocalKlaroReturn.extend(localOneTrustReturnIdentity),
]);
export type LocalOneTrustRejectReturn = z.infer<typeof localOneTrustRejectReturnSchema>;
export const localRejectReturnSchema = z.union([localKlaroRejectReturnSchema, localOneTrustRejectReturnSchema]);
export type LocalRejectReturn = z.infer<typeof localRejectReturnSchema>;

export function isKlaroLoopbackRejectPair(auditedUrl: string, rejectUrl: string) {
  return klaroLoopbackRejectTarget(auditedUrl) === rejectUrl;
}

export function klaroLoopbackRejectTarget(auditedUrl: string) {
  if (isKlaroLoopbackHomepage(auditedUrl)) return new URL(auditedUrl).origin + KLARO_LOOPBACK_CANARY_PATH + "reject.html";
  if (!isKlaroLoopbackCanaryPage(auditedUrl)) return;
  const { origin, pathname } = new URL(auditedUrl);
  return origin + KLARO_LOOPBACK_CANARY_PATH + otherKlaroPage(pathname.slice(KLARO_LOOPBACK_CANARY_PATH.length));
}

const route = {
  scanId: z.string().regex(/^[A-Za-z0-9_-]{1,96}$/),
  auditedUrl: z.string().max(500),
  rejectUrl: z.string().max(500),
};
export const SAME_ORIGIN_CROSS_PAGE_REJECT_POLICY = "verified_same_origin.v1" as const;

export function isExactHttpsCrossPageRejectPair(auditedUrl: string, rejectUrl: string) {
  if (auditedUrl === rejectUrl || !URL.canParse(auditedUrl) || !URL.canParse(rejectUrl)) return false;
  const audited = new URL(auditedUrl);
  const reject = new URL(rejectUrl);
  return audited.origin === reject.origin && audited.pathname !== reject.pathname &&
    audited.href === auditedUrl && reject.href === rejectUrl &&
    [audited, reject].every(url => url.protocol === "https:" && !url.username && !url.password && !url.hash);
}

function sameOriginPair(input: { auditedUrl: string; rejectUrl: string }) {
  return isErgoVeritasCrossPageRejectPair(input.auditedUrl, input.rejectUrl) ||
    isErgoVeritasHomepageRejectPair(input.auditedUrl, input.rejectUrl) ||
    ergoVeritasKlaroRejectTarget(input.auditedUrl) === input.rejectUrl ||
    ergoVeritasKlaroAuditRejectTarget(input.auditedUrl) === input.rejectUrl ||
    klaroLoopbackRejectTarget(input.auditedUrl) === input.rejectUrl ||
    isExactLoopbackPage(input.auditedUrl) && isExactLoopbackPage(input.rejectUrl) &&
    input.auditedUrl !== input.rejectUrl &&
    new URL(input.auditedUrl).origin === new URL(input.rejectUrl).origin;
}

export const crossPageRejectPilotSchema = z.object({
  ...route,
  contractVersion: z.literal(CROSS_PAGE_REJECT_PILOT_VERSION),
  routePolicy: z.literal(SAME_ORIGIN_CROSS_PAGE_REJECT_POLICY).optional(),
  localScopeScanId: z.string().uuid().optional(),
  fixtureResourceOrigin: z.string().min(1).max(100).optional(),
  captureCrossOriginAnalytics: z.boolean().optional(),
  captureIframeAnalytics: z.boolean().optional(),
  captureWorkerAnalytics: z.boolean().optional(),
  fixtureCrossOriginFrameOrigin: z.union([
    z.string().regex(/^http:\/\/localhost:[1-9]\d{0,4}$/), z.literal(ERGOVERITAS_NESTED_REJECT_ORIGIN),
  ]).optional(),
  captureNestedIframeAnalytics: z.literal(true).optional(),
}).strict().refine(input => {
  if (input.routePolicy) {
    return !!input.localScopeScanId && isExactHttpsCrossPageRejectPair(input.auditedUrl, input.rejectUrl) &&
      !input.fixtureResourceOrigin && !input.captureCrossOriginAnalytics && !input.captureIframeAnalytics &&
      !input.captureWorkerAnalytics && !input.fixtureCrossOriginFrameOrigin && !input.captureNestedIframeAnalytics;
  }
  if (input.localScopeScanId || !sameOriginPair(input)) return false;
  if (input.fixtureCrossOriginFrameOrigin === ERGOVERITAS_NESTED_REJECT_ORIGIN) {
    return isErgoVeritasKlaroChoiceCanaryPage(input.auditedUrl) &&
      ergoVeritasKlaroRejectTarget(input.auditedUrl) === input.rejectUrl &&
      input.fixtureResourceOrigin === ERGOVERITAS_NESTED_REJECT_ORIGIN &&
      input.captureNestedIframeAnalytics && input.captureCrossOriginAnalytics &&
      !input.captureIframeAnalytics && !input.captureWorkerAnalytics;
  }
  return (!(input.captureCrossOriginAnalytics || input.captureIframeAnalytics || input.captureWorkerAnalytics || input.fixtureCrossOriginFrameOrigin) ||
      !!input.fixtureResourceOrigin && isKlaroLoopbackRejectPair(input.auditedUrl, input.rejectUrl) && /\/(clean|dirty)\.html$/.test(input.auditedUrl)) &&
    (!input.fixtureCrossOriginFrameOrigin || input.fixtureCrossOriginFrameOrigin === "http://localhost:" + new URL(input.auditedUrl).port) &&
    (!input.captureNestedIframeAnalytics || !!input.fixtureCrossOriginFrameOrigin && input.captureCrossOriginAnalytics === true) &&
    (!input.fixtureResourceOrigin || isExactLoopbackPage(input.auditedUrl) && isExactLoopbackPage(input.fixtureResourceOrigin + "/") &&
      new URL(input.auditedUrl).origin !== input.fixtureResourceOrigin);
});
export type CrossPageRejectPilot = z.infer<typeof crossPageRejectPilotSchema>;

const duration = z.number().int().nonnegative().max(30_000);
const documentId = z.string().regex(/^[A-Fa-f0-9]{16,64}$/);
const safeStorageName = z.string().regex(/^[A-Za-z0-9_.:-]{1,80}$/);
const decision = z.enum(["denied", "undecided", "accepted", "unknown"]);
const prompt = z.enum(["visible", "hidden", "unknown"]);
export const crossPageRejectTerminationSchema = z.object({
  stage: z.enum(["baseline", "select_b", "open_b", "verify_b", "observe_b", "return_a"]),
  reason: z.enum([
    "no_eligible_second_page", "link_inspection_incomplete", "existing_decision", "no_reject_control",
    "reject_control_unverified", "reject_confirmation_unverified", "navigation_redirected",
    "navigation_http_error", "navigation_timeout", "navigation_failed", "document_changed",
    "capture_incomplete", "deadline_elapsed", "cancelled",
  ]),
  atMs: duration,
  httpStatus: z.number().int().min(100).max(599).optional(),
  existingDecision: z.enum(["accepted", "denied"]).optional(),
}).strict();
export type CrossPageRejectTermination = z.infer<typeof crossPageRejectTerminationSchema>;

const sampledRequest = z.object({
  path: z.string().startsWith("/").max(180).regex(/^\/[^?#]*$/),
  method: z.enum(["GET", "POST", "HEAD", "other"]),
  status: z.number().int().min(100).max(599),
  startedAtMs: duration,
  completion: z.enum(["finished", "canceled_after_response", "response_only"]),
}).strict();

const pageSample = z.object({
  documentId,
  navigationStartedAtMs: duration,
  observedUntilMs: duration,
  requestedWindowMs: duration,
  observedWindowMs: duration,
  networkCapture: z.enum(["complete", "limited"]),
  requests: sampledRequest.array().max(32),
  fixtureAnalyticsStorage: z.enum(["present", "absent", "unknown"]),
  storageWrites: z.array(z.object({
    type: z.enum(["local_storage", "session_storage", "cookie"]),
    name: safeStorageName,
  }).strict()).max(32),
  storageCapture: z.enum(["sampled_setter_calls", "limited"]),
  extendedCoverage: z.object({
    network: z.array(z.object({
      scope: z.enum(["cross_origin", "iframe", "worker", "unresolved"]),
      observations: z.number().int().min(1).max(128),
      evidence: z.enum(["blocked_attempt", "attributed_request", "unattributed_request", "unattributed_response", "context_started"]),
    }).strict()).max(9),
    dedicatedWorkerNetwork: z.enum(["sampled_separate_contexts", "unavailable"]).optional(),
    serviceWorkers: z.literal("blocked"),
    storage: z.object({
      coverage: z.enum(["sampled_main_document", "limited"]),
      changes: z.array(z.object({
        type: z.enum(["local_storage", "session_storage", "indexed_db", "cache_storage"]),
        operation: z.enum(["delete", "clear", "write"]),
        name: safeStorageName.optional(),
      }).strict()).max(32),
    }).strict(),
  }).strict().optional(),
}).strict();
type PageSample = z.infer<typeof pageSample>;

function validatePageSample(page: PageSample, context: z.RefinementCtx) {
  if (page.observedUntilMs < page.navigationStartedAtMs ||
      page.observedWindowMs > page.observedUntilMs - page.navigationStartedAtMs ||
      page.requests.some(row => row.startedAtMs < page.navigationStartedAtMs || row.startedAtMs > page.observedUntilMs)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Activity must be inside the observed document interval" });
  }
}

const fixtureAnalyticsCapture = z.object({
  capture: z.enum(["complete", "limited"]),
  requests: sampledRequest.array().max(32),
  earlierDocumentRequestsExcluded: z.number().int().nonnegative().max(128),
}).strict();

const returnSample = pageSample.extend({
  localStorageDecision: z.object({
    key: z.string().regex(/^[a-zA-Z0-9_:-]{1,80}$/),
    onReject: z.literal("denied"),
    onReturn: z.object({
      start: z.enum(["denied", "accepted", "absent", "unknown"]),
      end: z.enum(["denied", "accepted", "absent", "unknown"]),
    }).strict(),
  }).strict().optional(),
  homepageActivity: z.object({
    scope: z.literal("permitted_same_origin_requests"),
    requests: sampledRequest.array().max(32),
  }).strict().optional(),
  unclassifiedJsonRequests: z.number().int().positive().max(32).optional(),
  unclassifiedJsonResources: z.array(z.string().regex(/^[a-z][a-z_-]{0,47}\.json$/i)).max(32).optional(),
  sameOriginActivity: sampledRequest.extend({
    fixturePurpose: z.enum(["advertising", "analytics", "session_replay"]).optional(),
  }).array().max(32).optional(),
  sameOriginActivityScope: z.literal("main_document_same_origin_get").optional(),
  crossOriginAnalytics: fixtureAnalyticsCapture.optional(),
  iframeAnalytics: fixtureAnalyticsCapture.optional(),
  workerAnalytics: fixtureAnalyticsCapture.optional(),
  crossOriginIframeAnalytics: fixtureAnalyticsCapture.extend({ attribution: z.literal("nested").optional() }).optional(),
  decisionCookie: z.enum(["sent", "not_sent", "unknown"]),
  decisionReadback: decision,
  pageAccess: z.object({
    interaction: z.literal("open_page_guide"),
    status: z.enum(["completed", "unverified"]),
    checkedAtMs: duration,
    network: z.object({
      startedAtMs: duration,
      coverage: z.enum(["complete", "limited"]),
      crossOriginRequests: z.number().int().nonnegative().max(128),
    }).strict().optional(),
  }).strict().optional(),
  prompt: z.object({ start: prompt, end: prompt }).strict(),
  consentTimeline: z.object({
    transitions: z.array(z.object({ offsetMs: duration, decision, prompt }).strict()).min(1).max(32),
    truncated: z.boolean(),
  }).strict().optional(),
  deliveryAssessment: z.enum(["not_applicable", "cookie_sent_denied", "cookie_sent_undecided",
    "cookie_sent_accepted", "cookie_sent_readback_unknown"]).optional(),
  earlierDocumentRequestsExcluded: z.number().int().nonnegative().max(128),
}).superRefine((page, context) => {
  validatePageSample(page, context);
  const outsideReturn = (request: z.infer<typeof sampledRequest>) =>
    request.method !== "GET" || request.status < 200 || request.status >= 300 || request.completion !== "finished" ||
    request.startedAtMs < page.navigationStartedAtMs || request.startedAtMs > page.observedUntilMs;
  if (page.sameOriginActivity?.some(outsideReturn)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Same-origin requests must finish within the return interval" });
  }
  const analyticsPaths = ["/fixture-resources/analytics.json", ERGOVERITAS_NESTED_REJECT_PATH + "analytics.json"];
  if ([...(page.crossOriginAnalytics?.requests ?? []), ...(page.iframeAnalytics?.requests ?? []),
      ...(page.workerAnalytics?.requests ?? [])].some(request => !analyticsPaths.includes(request.path) || outsideReturn(request)) ||
      page.crossOriginIframeAnalytics?.requests.some(request =>
        !(page.crossOriginIframeAnalytics?.attribution === "nested" ? analyticsPaths
          : ["/fixture-resources/analytics.json", "/fixture-resources/replay.json"]).includes(request.path) || outsideReturn(request))) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Fixture requests must finish within the return interval" });
  }
  if (page.homepageActivity?.requests.some(request => request.completion !== "finished" ||
      request.status < 200 || request.status >= 300 ||
      request.startedAtMs < page.navigationStartedAtMs || request.startedAtMs > page.observedUntilMs)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Homepage activity must be successful within the return interval" });
  }
});

const returnScoringEvidence = z.object({
  policyVersion: z.literal("cross_page_reject_return_collection.v1"),
  action: z.object({
    actionControlProof: consentActionControlProofSchema,
    decisionEvidence: consentDecisionEvidenceSchema,
    interactionDiagnostics: postRefusalInteractionDiagnosticsSchema,
  }).strict(),
  documentId,
  storageCapturedAtMs: duration.optional(),
  cookies: postRefusalStorageItemSchema.array().max(32),
  requests: postRefusalNetworkRequestSchema.array().max(32),
}).strict();

export const crossPageRejectEvidenceSchema = z.object({
  ...route,
  contractVersion: z.literal(RECEIPT_VERSION),
  routePolicy: z.literal(SAME_ORIGIN_CROSS_PAGE_REJECT_POLICY).optional(),
  synthetic: z.literal(true),
  outcome: z.enum(["completed", "link_unavailable", "reject_unverified", "return_incomplete", "baseline_incomplete"]),
  termination: crossPageRejectTerminationSchema.optional(),
  rejectAttempt: z.object({
    status: z.enum(["dispatched", "completed", "failed"]),
    dispatchedAtMs: duration,
  }).strict().optional(),
  before: pageSample.superRefine(validatePageSample).optional(),
  reject: z.object({
    documentId,
    confirmedAtMs: duration,
    observedUntilMs: duration,
    observedWindowMs: duration,
    settledUntilMs: duration.optional(),
    label: z.literal("Reject all"),
  }).strict().optional(),
  returned: returnSample.optional(),
  returnScoringEvidence: returnScoringEvidence.optional(),
  elapsedMs: duration,
}).strict().superRefine((input, context) => {
  const validPair = input.routePolicy
    ? isExactHttpsCrossPageRejectPair(input.auditedUrl, input.rejectUrl)
    : sameOriginPair(input);
  if ((input.returned?.unclassifiedJsonResources?.length ?? 0) > (input.returned?.unclassifiedJsonRequests ?? 0)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Resource samples exceed the observed JSON request count" });
  }
  if (!validPair) context.addIssue({ code: z.ZodIssueCode.custom, message: "Expected an exact authorized cross-page route" });
  const returned = input.returned;
  const cookieReadback = returned?.decisionCookie === "sent" && returned.decisionReadback !== "unknown";
  const savedReject = returned?.decisionReadback === "denied" &&
    (cookieReadback || returned.localStorageDecision?.onReturn.end === "denied");
  if ((returned?.sameOriginActivity || returned?.unclassifiedJsonRequests) &&
      (!input.routePolicy || input.outcome !== "completed" || (!cookieReadback && !savedReject))) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Same-origin activity requires a verified return" });
  }
  if (returned?.sameOriginActivityScope && (!returned.sameOriginActivity || !savedReject ||
      returned.requestedWindowMs <= 0 || returned.observedWindowMs < returned.requestedWindowMs)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "A scoped activity count requires a completed observation with saved Reject" });
  }
  const localStorage = input.returned?.localStorageDecision;
  if (localStorage && (input.routePolicy ? input.returned!.decisionCookie !== "not_sent" ||
      input.returned!.deliveryAssessment !== "not_applicable" ||
      (input.returned!.decisionReadback === "denied" && localStorage.onReturn.end !== "denied")
    : localStorage.key !== KLARO_LOOPBACK_CONSENT_COOKIE || !isKlaroLoopbackRejectPair(input.auditedUrl, input.rejectUrl))) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Local storage evidence must match the authorized return route" });
  }
  const access = input.returned?.pageAccess;
  if (access && input.returned && (!isKlaroLoopbackRejectPair(input.auditedUrl, input.rejectUrl) ||
      !(isKlaroLoopbackHomepage(input.auditedUrl) || isLocalKlaroRejectReturnPage(input.auditedUrl)) ||
      input.outcome !== "completed" || (access.network
        ? access.network.startedAtMs < input.returned.navigationStartedAtMs || access.network.startedAtMs > access.checkedAtMs ||
          access.checkedAtMs >= input.returned.observedUntilMs ||
          (access.status !== "completed" && access.network.coverage === "complete")
        : access.checkedAtMs < input.returned.observedUntilMs) ||
      access.checkedAtMs > input.elapsedMs ||
      (access.status === "completed" && input.returned.decisionReadback !== "denied"))) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Page access requires a completed exact loopback return" });
  }
  const liveNested = isErgoVeritasKlaroChoiceCanaryPage(input.auditedUrl) &&
    ergoVeritasKlaroRejectTarget(input.auditedUrl) === input.rejectUrl &&
    input.returned?.crossOriginIframeAnalytics?.attribution === "nested" && !!input.returned.crossOriginAnalytics &&
    !input.returned.iframeAnalytics && !input.returned.workerAnalytics &&
    [...input.returned.crossOriginAnalytics.requests, ...input.returned.crossOriginIframeAnalytics.requests]
      .every(request => request.path === ERGOVERITAS_NESTED_REJECT_PATH + "analytics.json");
  if ((input.returned?.crossOriginAnalytics || input.returned?.iframeAnalytics || input.returned?.workerAnalytics ||
      input.returned?.crossOriginIframeAnalytics) && (!liveNested && !isKlaroLoopbackRejectPair(input.auditedUrl, input.rejectUrl) ||
      !/\/(clean|dirty)\.html$/.test(input.auditedUrl) || input.outcome !== "completed" ||
      input.returned.observedWindowMs < input.returned.requestedWindowMs || input.returned.requestedWindowMs <= 0)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Fixture analytics requires a completed loopback return window" });
  }
  if (input.returned?.homepageActivity && (!isErgoVeritasHomepageRejectPair(input.auditedUrl, input.rejectUrl) ||
      input.outcome !== "completed" || input.returned.observedWindowMs < input.returned.requestedWindowMs ||
      input.returned.requestedWindowMs <= 0)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Homepage activity requires a completed homepage return window" });
  }
  if (input.termination && (input.outcome === "completed" || input.termination.atMs > input.elapsedMs) ||
      input.rejectAttempt && input.rejectAttempt.dispatchedAtMs > input.elapsedMs ||
      input.before && input.before.observedUntilMs > input.elapsedMs ||
      input.reject && (!input.before || input.before.observedUntilMs > input.reject.confirmedAtMs ||
        input.reject.observedUntilMs < input.reject.confirmedAtMs || input.reject.observedUntilMs > input.elapsedMs ||
        input.reject.settledUntilMs !== undefined &&
          (input.reject.settledUntilMs < input.reject.observedUntilMs || input.reject.settledUntilMs > input.elapsedMs) ||
        input.before.documentId === input.reject.documentId) ||
      input.returned && (!input.before || !input.reject ||
        (input.reject.settledUntilMs ?? input.reject.observedUntilMs) > input.returned.navigationStartedAtMs ||
        input.returned.observedUntilMs > input.elapsedMs || input.returned.documentId === input.before.documentId ||
        input.returned.documentId === input.reject.documentId) ||
      (input.outcome === "completed" && !input.returned) ||
      (input.returned && input.outcome !== "completed" &&
        (input.outcome !== "return_incomplete" || input.termination?.stage !== "return_a")) ||
      Boolean(input.reject) !== ["completed", "return_incomplete"].includes(input.outcome) ||
      (input.outcome === "baseline_incomplete" && input.before && input.termination?.stage !== "baseline") ||
      (input.outcome !== "baseline_incomplete" && input.outcome !== "link_unavailable" && !input.before) ||
      Boolean(input.outcome === "link_unavailable" && !input.before && input.termination?.stage !== "select_b")) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid cross-page Reject evidence sequence" });
  }
});
export type CrossPageRejectEvidence = z.infer<typeof crossPageRejectEvidenceSchema>;

export function crossPageRejectEvidenceForScan(value: unknown, scanId: string, auditedUrl: string) {
  const parsed = crossPageRejectEvidenceSchema.safeParse(value);
  return parsed.success && parsed.data.scanId === scanId && parsed.data.auditedUrl === auditedUrl ? parsed.data : undefined;
}

export const fullSiteCrossPageRejectSchema = z.object({
  scanId: z.string().uuid(),
  auditedUrl: z.string().url(),
  result: z.discriminatedUnion("status", [
    z.object({ status: z.literal("observed"), evidence: crossPageRejectEvidenceSchema }).strict(),
    z.object({ status: z.literal("unavailable"), reason: z.enum([
      "no_approved_route", "baseline_unverified", "crawl_policy", "deadline", "worker_unavailable",
    ]) }).strict(),
  ]),
}).strict().refine(({ scanId, auditedUrl, result }) => result.status !== "observed" || (
  result.evidence.scanId === scanId && result.evidence.auditedUrl === auditedUrl &&
  (result.evidence.routePolicy === SAME_ORIGIN_CROSS_PAGE_REJECT_POLICY ||
    isErgoVeritasCrossPageRejectPair(auditedUrl, result.evidence.rejectUrl) ||
    isErgoVeritasHomepageRejectPair(auditedUrl, result.evidence.rejectUrl) ||
    ergoVeritasKlaroRejectTarget(auditedUrl) === result.evidence.rejectUrl ||
    ergoVeritasKlaroAuditRejectTarget(auditedUrl) === result.evidence.rejectUrl ||
    isKlaroLoopbackRejectPair(auditedUrl, result.evidence.rejectUrl))
));

export type FullSiteCrossPageReject = z.infer<typeof fullSiteCrossPageRejectSchema>;

export function fullSiteCrossPageRejectForScan(value: unknown, scanId: string, auditedUrl: string) {
  const parsed = fullSiteCrossPageRejectSchema.safeParse(value);
  return parsed.success && parsed.data.scanId === scanId && parsed.data.auditedUrl === auditedUrl ? parsed.data : undefined;
}
