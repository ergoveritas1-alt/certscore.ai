import { jsonResourceLabel } from "./json-resource-label.js";
import { createHash } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import {
  CROSS_PAGE_REJECT_PILOT_BUDGET_MS,
  crossPageRejectEvidenceSchema,
  crossPageRejectPilotSchema,
  ERGOVERITAS_KLARO_AUDIT_ROOT,
  ERGOVERITAS_KLARO_CANARY_ROOT,
  ERGOVERITAS_NESTED_REJECT_ORIGIN,
  ERGOVERITAS_NESTED_REJECT_PATH,
  ergoVeritasKlaroAuditRejectTarget,
  ergoVeritasKlaroRejectTarget,
  ergoVeritasProductionRejectTarget,
  isErgoVeritasHomepageRejectPair,
  readErgoVeritasProductionGrant,
  type ErgoVeritasProductionGrant,
  ergoVeritasCrossPageRejectRootFor,
  isKlaroLoopbackRejectPair,
  isKlaroLoopbackHomepage,
  isLocalKlaroRejectReturnPage,
  KLARO_LOOPBACK_CONSENT_COOKIE,
  type CrossPageRejectEvidence,
  type PostRefusalNetworkRequest,
  type CrossPageRejectTermination,
} from "@certscore/contracts";
import { inspectMeasurementRequest } from "@certscore/vendor-resolver";
import { LIVE_KLARO_DIRTY_ASSETS, assertPublicNetworkUrl, isLocalErgoVeritasHomepageReject, localKlaroFixtureOrigin, localLiveKlaroAuditRejectEnabled, localLiveKlaroEnabled } from "./public-network-guard.js";
import { localCrossPageRejectTarget, publicNetworkGuardEnabled } from "./public-network-guard.js";
import type { Page, Request, Route } from "playwright";
import { classifyPostRefusalRequestPurpose, collectStorageSnapshot, runPostRefusalObserver, type PostRefusalActionRecipe } from "./post-refusal-observer.js";
import { californiaProofRecipient, captureCaliforniaRejectRequest } from "./california-reject-request.js";
import { installCrossPageRejectProbe } from "./cross-page-reject-browser-probe.js";
import { captureKlaroConfiguration, captureRenderedKlaroStorage, decodeKlaroServiceDecision, renderedKlaroStorageDecision, type KlaroCookieConfiguration, type KlaroStorageConfiguration } from "./klaro-consent-state.js";
import { buildCanonicalPostRefusalActionRecipes, CANONICAL_POST_REFUSAL_RECIPE_SET_ID } from "./post-refusal-cmp-recipes.js";
import { readWithinActionBoundary } from "./action-operation-boundary.js";
import { localSyntheticCollectors, type SyntheticCollectorPurpose } from "./local-synthetic-collectors.js";

const banner = "#certscore-fixture-consent-banner";
const klaroBanner = ".klaro #klaro-cookie-notice";
const recipe = {
  artifactVersion: "certscore.post_refusal_action_recipe.v1",
  recipeId: "certscore-local-fixture-cross-page-reject-v1",
  cmpId: "certscore_local_fixture",
  controlSelector: '[data-certscore-consent-action="reject"]',
  bannerSelector: banner,
  confirmation: { kind: "local_storage_equals", key: "certscore_fixture_consent", expectedValue: "rejected" },
} satisfies PostRefusalActionRecipe;
const fixtureService = "fixture-analytics";
const localStorageRecipe = {
  ...recipe,
  recipeId: "certscore-local-klaro-storage-cross-page-reject-v1",
  confirmation: { kind: "local_storage_equals", key: KLARO_LOOPBACK_CONSENT_COOKIE,
    expectedValue: encodeURIComponent(JSON.stringify({ [fixtureService]: false })) },
} satisfies PostRefusalActionRecipe;

const totalBudgetMs = CROSS_PAGE_REJECT_PILOT_BUDGET_MS;
const navigationBudgetMs = 4_000;
const auditedWindowMs = 5_000;
const rejectConfirmationBudgetMs = 3_000;
const rejectWindowMs = 2_000;
const maxRequests = 128;
const maxRows = 32;
const analyticsPath = "/fixture-resources/analytics.json";
const iframeReplayPath = "/fixture-resources/replay.json";
const earlierAnalyticsPath = "/fixture-resources/earlier-analytics.json";
const fixtureAnalyticsFrames = new Set([
  "/fixture-resources/analytics-frame.html", "/fixture-resources/earlier-analytics-frame.html", "/fixture-resources/quiet-analytics-frame.html",
]);
function isFixtureAnalyticsFrame(value: string, origin: string) {
  const path = value.slice(origin.length);
  return value.startsWith(origin + "/") && fixtureAnalyticsFrames.has(origin === ERGOVERITAS_NESTED_REJECT_ORIGIN
    ? path.replace(ERGOVERITAS_NESTED_REJECT_PATH, "/fixture-resources/") : path);
}
function nestedFixtureParentUrl(frameUrl: string, origin: string) {
  return origin + new URL(frameUrl).pathname.replace(/-frame\.html$/, "-parent.html");
}
const fixtureAnalyticsWorker = /^\/fixture-resources\/(analytics|earlier-analytics|quiet-analytics)-worker\.js$/;

function isFixtureCollectorRequest(url: URL, collectorOrigin?: string, allowReplay = false) {
  const path = fixtureCollectorPath(url.pathname);
  return url.origin === collectorOrigin && !url.search && !url.hash &&
    (path === analyticsPath || path === earlierAnalyticsPath || allowReplay && path === iframeReplayPath);
}
function fixtureCollectorPath(path: string) {
  return path.startsWith(ERGOVERITAS_NESTED_REJECT_PATH)
    ? "/fixture-resources/" + path.slice(ERGOVERITAS_NESTED_REJECT_PATH.length) : path;
}
type PageSample = NonNullable<CrossPageRejectEvidence["before"]>;
type ReturnSample = NonNullable<CrossPageRejectEvidence["returned"]>;
type StoredDecision = NonNullable<ReturnSample["localStorageDecision"]>["onReturn"]["start"];
type RejectSample = NonNullable<CrossPageRejectEvidence["reject"]>;
type ExtendedCoverage = NonNullable<PageSample["extendedCoverage"]>;
type ScopedObservation = ExtendedCoverage["network"][number];
type NavigationFailure = Pick<CrossPageRejectTermination, "reason" | "httpStatus" | "existingDecision">;

function isPermittedHomepageAsset(method: string, path: string) {
  return method === "GET" && (path.startsWith("/assets/") || path === "/favicon.ico");
}

class JourneyFailure extends Error {
  constructor(readonly evidence: NavigationFailure) {
    super(evidence.reason);
  }
}

type RequestRecord = {
  documentId: string;
  frameId: string;
  path: string;
  method: PageSample["requests"][number]["method"];
  startedAtMs: number;
  status?: number;
  respondedAtMs?: number;
  finishedAtMs?: number;
  documentRequest: boolean;
  redirected?: boolean;
  failedAtMs?: number;
  blocked?: boolean;
  scope?: "cross_origin" | "iframe";
  fixtureCollectorUrl?: string;
  iframeOwnerDocumentId?: string;
  ownerLoaderId?: string;
  scoringRequest?: PostRefusalNetworkRequest;
  qualificationInput?: Parameters<typeof captureCaliforniaRejectRequest>[0];
  scoringResponse?: boolean;
  syntheticPurpose?: SyntheticCollectorPurpose;
  sameOriginJsonCandidate?: boolean;
  syntheticResponseVerified?: boolean;
  nonEssential?: boolean;
  cached?: boolean;
};

async function traceDocumentRequests(page: Page, origin: string, elapsed: () => number,
  fixtureResourceOrigin?: string, collectorOrigin?: string, captureIframeAnalytics?: boolean, captureWorkerAnalytics?: boolean,
  crossOriginFrameOrigin?: string, nestedIframe?: boolean, syntheticCollectors?: ReadonlyMap<string, SyntheticCollectorPurpose>) {
  const session = await page.context().newCDPSession(page);
  let requests = new Map<string, RequestRecord>();
  let earlierRequests: Map<string, RequestRecord> | undefined;
  const navigationFailures = new Map<string, NavigationFailure>();
  const childOwners = new Map<string, string>();
  const iframeDocuments = new Map<string, { frameId: string; ownerDocumentId: string }>();
  const scopedEvents: Array<{ atMs: number; scope: ScopedObservation["scope"]; evidence: ScopedObservation["evidence"] }> = [];
  let mainDocumentId: string | undefined;
  let mainFrameId: string | undefined;
  let lastAttachedFrameAtMs = -1;
  let lastUnboundRequestAtMs = -1;
  let workerNetworkAvailable = true;
  const workerSessions = new Map<string, { ownerDocumentId?: string; armed: boolean }>();
  const workerRequests = new Map<string, RequestRecord>();
  const verifiedWorkerOwners = new Set<string>();
  const crossOriginFrameRequests = new Map<string, RequestRecord>();
  const verifiedCrossOriginFrameOwners = new Set<string>();
  let crossOriginFrameAvailable = true;
  let overflow = false;
  let captureReturn = false;
  let qualificationInspections = 0;
  const requestHeaders = new Map<string, Record<string, string>>();
  const scopedEvent = (scope: ScopedObservation["scope"], evidence: ScopedObservation["evidence"]) => {
    if (scopedEvents.length < maxRequests) scopedEvents.push({ atMs: elapsed(), scope, evidence });
    else overflow = true;
  };
  if (crossOriginFrameOrigin) {
    page.on("framenavigated", frame => {
      const frameUrl = frame.url();
      if (!isFixtureAnalyticsFrame(frameUrl, crossOriginFrameOrigin)) return;
      const parentFrame = frame.parentFrame();
      const parentUrl = nestedIframe ? nestedFixtureParentUrl(frameUrl, origin) : undefined;
      if (parentUrl ? parentFrame?.url() !== parentUrl || parentFrame.parentFrame() !== page.mainFrame()
        : parentFrame !== page.mainFrame()) return;
      const ownerDocumentId = mainDocumentId;
      const ownerFrameId = mainFrameId;
      void (async () => {
        const child = await page.context().newCDPSession(frame);
        const [{ targetInfo }, { frameTree: { frame: bound } }, { frameTree: tree }, { targetInfo: topTarget }] = await Promise.all([
          child.send("Target.getTargetInfo"), child.send("Page.getFrameTree"), session.send("Page.getFrameTree"), session.send("Target.getTargetInfo"),
        ]);
        async function verifiesOwner(frameId: string, ownerUrl: string, src: string) {
          const { backendNodeId } = await session.send("DOM.getFrameOwner", { frameId });
          const { object } = await session.send("DOM.resolveNode", { backendNodeId });
          if (!object.objectId) return false;
          try {
            const { result } = await session.send("Runtime.callFunctionOn", {
              objectId: object.objectId, returnByValue: true,
              functionDeclaration: "function () { return [this.tagName, this.ownerDocument.URL, this.src]; }",
            });
            return Array.isArray(result.value) && result.value[0] === "IFRAME" && result.value[1] === ownerUrl && result.value[2] === src;
          } finally {
            await session.send("Runtime.releaseObject", { objectId: object.objectId }).catch(() => {});
          }
        }
        const top = tree.frame;
        const parent = parentUrl ? tree.childFrames?.find(entry => entry.frame.url === parentUrl)?.frame : top;
        if (!ownerDocumentId || top.loaderId !== ownerDocumentId || top.id !== ownerFrameId || !parent ||
            targetInfo.type !== "iframe" || targetInfo.url !== frameUrl || bound.url !== frameUrl ||
            targetInfo.targetId === topTarget.targetId || bound.loaderId === parent.loaderId || bound.loaderId === top.loaderId ||
            (parentUrl && (parent.parentId !== top.id || parent.loaderId === top.loaderId ||
              !await verifiesOwner(parent.id, top.url, parentUrl))) ||
            !await verifiesOwner(bound.id, parent.url, frameUrl) || frame.parentFrame() !== parentFrame ||
            frame.url() !== frameUrl || mainDocumentId !== ownerDocumentId) {
          crossOriginFrameAvailable = false;
          return;
        }
        const key = (requestId: string) => bound.loaderId + "/" + requestId;
        child.on("Network.requestWillBeSent", event => {
          const id = key(event.requestId);
          const row = crossOriginFrameRequests.get(id);
          if (row) { row.redirected = true; return; }
          const url = new URL(event.request.url);
          if (event.request.method !== "GET" || !isFixtureCollectorRequest(url, collectorOrigin, !nestedIframe)) return;
          if (event.frameId !== bound.id || event.loaderId !== bound.loaderId || event.documentURL !== frameUrl) {
            crossOriginFrameAvailable = false;
            return;
          }
          if (crossOriginFrameRequests.size >= maxRequests) { overflow = true; return; }
          scopedEvent("iframe", "attributed_request");
          crossOriginFrameRequests.set(id, { documentId: ownerDocumentId, frameId: bound.id, documentRequest: false,
            method: "GET", path: url.pathname, fixtureCollectorUrl: url.href, startedAtMs: elapsed(),
            redirected: Boolean(event.redirectResponse) });
        });
        child.on("Network.responseReceived", event => {
          const row = crossOriginFrameRequests.get(key(event.requestId));
          if (!row || row.fixtureCollectorUrl !== event.response.url) return;
          row.status = event.response.status;
          row.scoringResponse = !event.response.fromDiskCache && !event.response.fromServiceWorker && !event.response.fromPrefetchCache;
        });
        child.on("Network.requestServedFromCache", event => {
          const row = crossOriginFrameRequests.get(key(event.requestId));
          if (row) row.cached = true;
        });
        child.on("Network.loadingFinished", event => {
          const row = crossOriginFrameRequests.get(key(event.requestId));
          if (row) row.finishedAtMs = elapsed();
        });
        child.on("Network.loadingFailed", event => {
          const row = crossOriginFrameRequests.get(key(event.requestId));
          if (row) row.failedAtMs = elapsed();
        });
        await child.send("Network.enable");
        verifiedCrossOriginFrameOwners.add(ownerDocumentId);
      })().catch(() => { crossOriginFrameAvailable = false; });
    });
  }
  page.on("worker", () => scopedEvent("worker", "context_started"));
  session.on("Target.attachedToTarget", ({ sessionId, targetInfo }) => {
    if (targetInfo.type !== "worker") return;
    const ownerDocumentId = captureWorkerAnalytics && targetInfo.url.startsWith(origin + "/") &&
      fixtureAnalyticsWorker.test(targetInfo.url.slice(origin.length)) ? mainDocumentId : undefined;
    if (workerSessions.size < maxRequests) workerSessions.set(sessionId, { ownerDocumentId, armed: false });
    else overflow = true;
    const send = (id: number, method: string) => session.send("Target.sendMessageToTarget", {
      sessionId, message: JSON.stringify({ id, method }),
    });
    void send(1, "Network.enable").catch(() => { workerNetworkAvailable = false; })
      .finally(() => send(2, "Runtime.runIfWaitingForDebugger").catch(() => { workerNetworkAvailable = false; }));
  });
  session.on("Target.detachedFromTarget", ({ sessionId }) => workerSessions.delete(sessionId));
  session.on("Target.receivedMessageFromTarget", ({ sessionId, message }) => {
    const worker = workerSessions.get(sessionId);
    if (!worker) return;
    try {
      const event = JSON.parse(message);
      if (event.error) workerNetworkAvailable = false;
      if (event.id === 1 && !event.error && worker.ownerDocumentId) {
        worker.armed = true;
        verifiedWorkerOwners.add(worker.ownerDocumentId);
      }
      const { method, params } = event;
      if (method === "Network.requestWillBeSent") scopedEvent("worker", worker.armed ? "attributed_request" : "unattributed_request");
      if (method === "Network.responseReceived" && !worker.armed) scopedEvent("worker", "unattributed_response");
      if (!captureWorkerAnalytics || !params?.requestId) return;
      const key = sessionId + "/" + params.requestId;
      const row = workerRequests.get(key);
      if (method === "Network.requestWillBeSent") {
        if (row) row.redirected = true;
        else if (params.request.method === "GET" && isFixtureCollectorRequest(new URL(params.request.url), collectorOrigin)) {
          if (workerRequests.size >= maxRequests) overflow = true;
          else if (worker.armed && worker.ownerDocumentId) {
            workerRequests.set(key, { documentId: worker.ownerDocumentId, frameId: "", documentRequest: false,
              method: "GET", path: new URL(params.request.url).pathname, fixtureCollectorUrl: params.request.url,
              startedAtMs: elapsed(), redirected: Boolean(params.redirectResponse) });
          } else workerNetworkAvailable = false;
        }
      } else if (row && method === "Network.responseReceived" && row.fixtureCollectorUrl === params.response.url) {
        row.status = params.response.status;
        row.scoringResponse = !params.response.fromDiskCache && !params.response.fromServiceWorker && !params.response.fromPrefetchCache;
      } else if (row && method === "Network.loadingFinished") row.finishedAtMs = elapsed();
      else if (row && method === "Network.loadingFailed") row.failedAtMs = elapsed();
    } catch {
      workerNetworkAvailable = false;
    }
  });
  await session.send("Target.setAutoAttach", {
    autoAttach: true, waitForDebuggerOnStart: true, flatten: false, filter: [{ type: "worker" }, { exclude: true }],
  }).catch(() => { workerNetworkAvailable = false; });
  page.context().on("request", request => {
    if (request.isNavigationRequest()) return;
    try { request.frame(); } catch { scopedEvent("unresolved", "unattributed_request"); }
  });
  session.on("Page.frameNavigated", ({ frame }) => {
    if (!frame.parentId) {
      mainFrameId = frame.id;
      mainDocumentId = frame.loaderId;
    } else if (captureIframeAnalytics && mainDocumentId && frame.parentId === mainFrameId &&
        childOwners.get(frame.id) === mainDocumentId && isFixtureAnalyticsFrame(frame.url, origin)) {
      if (iframeDocuments.size >= maxRequests) overflow = true;
      else iframeDocuments.set(frame.loaderId, { frameId: frame.id, ownerDocumentId: mainDocumentId });
    }
  });
  session.on("Page.frameAttached", ({ frameId, parentFrameId }) => {
    lastAttachedFrameAtMs = elapsed();
    const owner = parentFrameId === mainFrameId ? mainDocumentId : childOwners.get(parentFrameId);
    if (owner && childOwners.size < maxRequests) childOwners.set(frameId, owner);
  });
  session.on("Page.frameDetached", ({ frameId }) => childOwners.delete(frameId));
  session.on("Network.requestWillBeSent", event => {
    const previous = requests.get(event.requestId) ?? earlierRequests?.get(event.requestId);
    if (previous) {
      previous.redirected = true;
      return;
    }
    if (!/^https?:\/\//.test(event.request.url)) return;
    if (!event.loaderId || !event.frameId) {
      lastUnboundRequestAtMs = elapsed();
      return;
    }
    if (crossOriginFrameOrigin && isFixtureAnalyticsFrame(event.documentURL, crossOriginFrameOrigin) &&
        isFixtureCollectorRequest(new URL(event.request.url), collectorOrigin, true)) return;
    if (requests.size >= maxRequests) {
      overflow = true;
      return;
    }
    const method = event.request.method;
    const url = new URL(event.request.url);
    const iframe = event.frameId !== mainFrameId;
    const iframeDocument = iframeDocuments.get(event.loaderId);
    const row: RequestRecord = {
      documentId: event.loaderId, frameId: event.frameId, path: url.pathname,
      method: method === "GET" || method === "POST" || method === "HEAD" ? method : "other",
      startedAtMs: elapsed(), documentRequest: event.type === "Document",
      redirected: Boolean(event.redirectResponse),
      iframeOwnerDocumentId: iframeDocument?.frameId === event.frameId ? iframeDocument.ownerDocumentId : undefined,
      fixtureCollectorUrl: method === "GET" && isFixtureCollectorRequest(url, collectorOrigin) ? url.href : undefined,
      scope: url.origin !== origin ? "cross_origin" : iframe ? "iframe" : undefined,
      ownerLoaderId: iframe ? childOwners.get(event.frameId) : event.loaderId,
    };
    if (captureReturn && !row.documentRequest && !iframe && url.protocol === "https:" && method !== "OPTIONS") {
      if (method === "GET" && url.origin === origin && (event.type === "Fetch" || event.type === "XHR")) {
        row.sameOriginJsonCandidate = true;
        row.syntheticPurpose = syntheticCollectors?.get(url.href);
      }
      const purpose = classifyPostRefusalRequestPurpose(url.href);
      row.nonEssential = purpose.nonEssential;
      const sanitizedUrl = url.origin + url.pathname;
      const requestId = `cross_return_request_${requests.size + 1}`;
      if (purpose.nonEssential && sanitizedUrl.length <= 500) {
        row.scoringRequest = { requestId, sanitizedUrl, hostname: url.hostname, method,
          resourceType: event.type ?? "Other", startedAtMs: row.startedAtMs, rootStartedAtMs: row.startedAtMs,
          inFlightAtRefusalRegistration: false, ...purpose };
        if (qualificationInspections < 48 && californiaProofRecipient(url.href, method)) {
          qualificationInspections++;
          row.qualificationInput = { url: url.href, requestId, method, startedAtMs: row.startedAtMs,
            hasBody: Boolean(event.request.hasPostData || event.request.postData !== undefined),
            body: event.request.postData?.slice(0, 32769) };
        }
      }
    }
    requests.set(event.requestId, row);
  });
  session.on("Network.requestWillBeSentExtraInfo", event => {
    if (!captureReturn || requestHeaders.size >= maxRequests || requestHeaders.has(event.requestId)) return;
    requestHeaders.set(event.requestId, Object.fromEntries(Object.entries(event.headers).map(([key, value]) => [key, String(value)])));
  });
  session.on("Network.requestServedFromCache", ({ requestId }) => {
    const row = requests.get(requestId) ?? earlierRequests?.get(requestId);
    if (row) row.cached = true;
  });
  session.on("Network.responseReceived", event => {
    const row = requests.get(event.requestId) ?? earlierRequests?.get(event.requestId);
    // Keepalive responses can have a different loader ID after navigation. Bind
    // the fixture response by its original CDP request ID and exact URL.
    if (row && (row.documentId === event.loaderId || row.fixtureCollectorUrl === event.response.url)) {
      row.status = event.response.status;
      row.respondedAtMs = elapsed();
      row.scoringResponse = !event.response.fromDiskCache && !event.response.fromServiceWorker && !event.response.fromPrefetchCache;
      if (row.sameOriginJsonCandidate) row.syntheticResponseVerified = row.scoringResponse && event.response.mimeType === "application/json";
    }
  });
  session.on("Network.loadingFinished", event => {
    const row = requests.get(event.requestId) ?? earlierRequests?.get(event.requestId);
    if (row) row.finishedAtMs = elapsed();
  });
  session.on("Network.loadingFailed", event => {
    const row = requests.get(event.requestId) ?? earlierRequests?.get(event.requestId);
    if (row) {
      row.failedAtMs = elapsed();
      row.blocked = Boolean(event.blockedReason) || event.errorText === "net::ERR_BLOCKED_BY_CLIENT";
    }
  });
  await session.send("Page.enable");
  const { frameTree: { frame } } = await session.send("Page.getFrameTree");
  mainFrameId = frame.id;
  mainDocumentId = frame.loaderId;
  await session.send("Network.enable");
  // Browser routing checks requests. The native response stage stops redirects before they can be followed.
  session.on("Fetch.requestPaused", event => {
    const status = event.responseStatusCode;
    if (event.resourceType === "Document" && event.frameId === mainFrameId && status !== undefined) {
      if (status >= 300 && status < 400) {
        navigationFailures.set(event.request.url, { reason: "navigation_redirected", httpStatus: status });
      } else if (status < 200 || status >= 400) {
        navigationFailures.set(event.request.url, { reason: "navigation_http_error", httpStatus: status });
      }
    }
    const resume = status !== undefined && status >= 200 && status < 300
      ? session.send("Fetch.continueResponse", { requestId: event.requestId })
      : session.send("Fetch.failRequest", { requestId: event.requestId, errorReason: "BlockedByClient" });
    void resume.catch(() => session.send("Fetch.failRequest", {
      requestId: event.requestId, errorReason: "BlockedByClient",
    }).catch(() => undefined));
  });
  await session.send("Fetch.enable", {
    patterns: [origin, ...(fixtureResourceOrigin ? [fixtureResourceOrigin] : [])].map(resourceOrigin =>
      ({ urlPattern: resourceOrigin + "/*", requestStage: "Response" as const })),
  });

  return {
    startReturnScoring: (separateReturnBudget: boolean) => {
      captureReturn = true;
      if (separateReturnBudget) {
        earlierRequests = requests;
        requests = new Map();
        overflow = false;
      }
    },
    sameOriginReturnActivity(document: { id: string; frameId: string }, start: number, end: number) {
      const activity: NonNullable<ReturnSample["sameOriginActivity"]> = [];
      let complete = !overflow && (lastUnboundRequestAtMs < start || lastUnboundRequestAtMs > end);
      for (const row of requests.values()) {
        if (row.documentId !== document.id || row.frameId !== document.frameId ||
            row.scope || row.documentRequest || row.method !== "GET" || row.startedAtMs < start || row.startedAtMs > end ||
            (!row.nonEssential && !row.syntheticPurpose)) continue;
        if (row.redirected || row.cached || row.failedAtMs !== undefined || row.finishedAtMs === undefined ||
            row.finishedAtMs > end || !row.scoringResponse || row.status === undefined ||
            row.path.length > 180 || (row.syntheticPurpose && !row.syntheticResponseVerified)) {
          complete = false;
          continue;
        }
        if (row.status < 200 || row.status >= 300) continue;
        activity.push({ path: row.path, method: "GET", status: row.status, startedAtMs: row.startedAtMs,
          completion: "finished", ...(row.syntheticPurpose ? { fixturePurpose: row.syntheticPurpose } : {}) });
      }
      return { requests: activity.slice(0, maxRows), complete: complete && activity.length <= maxRows };
    },
    pageGuideNetwork(document: { id: string; frameId: string }, startedAtMs: number, endedAtMs: number) {
      const inWindow = (at: number) => at >= startedAtMs && at <= endedAtMs;
      const window = [...requests.values()].filter(row => inWindow(row.startedAtMs));
      const limited = overflow || childOwners.size > 0 || !workerNetworkAvailable || workerSessions.size > 0 ||
        inWindow(lastAttachedFrameAtMs) || inWindow(lastUnboundRequestAtMs) || scopedEvents.some(event => inWindow(event.atMs)) ||
        window.some(row => row.documentId !== document.id || row.frameId !== document.frameId || row.redirected);
      return { startedAtMs, coverage: limited ? "limited" as const : "complete" as const,
        crossOriginRequests: window.filter(row => row.scope === "cross_origin").length };
    },
    scoringRequests(document: { id: string; frameId: string }, start: number, end: number) {
      return [...requests].flatMap(([id, row]) => {
        if (row.documentId !== document.id || row.frameId !== document.frameId || row.redirected || row.failedAtMs !== undefined ||
            !row.scoringRequest || !row.scoringResponse || row.syntheticPurpose || row.cached || row.status === undefined ||
            row.finishedAtMs === undefined || row.startedAtMs < start || row.finishedAtMs > end) return [];
        const input = row.qualificationInput;
        const headers = requestHeaders.get(id);
        const fact = input && captureCaliforniaRejectRequest({ ...input, headers, httpStatus: row.status });
        const measurement = input && (!input.hasBody || input.body !== undefined)
          ? inspectMeasurementRequest({ url: input.url, method: input.method, requestId: input.requestId,
              timestampMs: input.startedAtMs, body: input.body ?? null, headers,
              hashIdentifier: value => createHash("sha256").update(value).digest("hex") })
          : undefined;
        return [{ ...row.scoringRequest, completedAtMs: row.finishedAtMs, httpStatus: row.status,
          ...(fact ? { californiaCollection: fact } : {}), ...(measurement ? { measurementEvidence: measurement } : {}) }];
      }).slice(0, maxRows);
    },
    unclassifiedJsonRequests(document: { id: string; frameId: string }, start: number, end: number) {
      return [...requests.values()].filter(row => row.sameOriginJsonCandidate && row.syntheticResponseVerified &&
        !row.syntheticPurpose && !row.scoringRequest && !row.cached && !row.redirected && row.failedAtMs === undefined &&
        row.documentId === document.id && row.frameId === document.frameId && row.status !== undefined &&
        row.status >= 200 && row.status < 300 && row.startedAtMs >= start && row.finishedAtMs !== undefined && row.finishedAtMs <= end).slice(0, maxRows);
    },
    navigationFailure: (url: string) => navigationFailures.get(url),
    clearNavigationFailure: (url: string) => navigationFailures.delete(url),
    async document() {
      const { frameTree: { frame } } = await session.send("Page.getFrameTree");
      return { id: frame.loaderId, frameId: frame.id };
    },
    watchDocument(document: { id: string; frameId: string }, target: string, onChange: () => void) {
      const onCommit = ({ frame }: { frame: { id: string; loaderId: string; url: string } }) => {
        if (frame.id === document.frameId && (frame.loaderId !== document.id || frame.url !== target)) onChange();
      };
      const onSameDocument = ({ frameId, url }: { frameId: string; url: string }) => {
        // Framework hydration can replace history at the same exact URL, leaving the loader intact.
        if (frameId === document.frameId && url !== target) onChange();
      };
      session.on("Page.frameNavigated", onCommit);
      session.on("Page.navigatedWithinDocument", onSameDocument);
      return () => {
        session.off("Page.frameNavigated", onCommit);
        session.off("Page.navigatedWithinDocument", onSameDocument);
      };
    },
    evidence(document: { id: string; frameId: string }, navigationStartedAtMs: number, end: number, countHomepageActivity: boolean, countCrossOriginAnalytics: boolean) {
      const rows = [...requests.values()];
      const own = rows.filter(row => !row.documentRequest && !row.scope && row.documentId === document.id &&
        row.frameId === document.frameId && row.startedAtMs >= navigationStartedAtMs && row.startedAtMs <= end);
      const retained = own.flatMap<PageSample["requests"][number]>(row => !row.redirected && row.status !== undefined &&
        row.respondedAtMs !== undefined && row.respondedAtMs <= end && row.path.length <= 180
        ? [{ path: row.path, method: row.method, status: row.status, startedAtMs: row.startedAtMs,
          completion: row.finishedAtMs !== undefined && row.finishedAtMs <= end ? "finished" :
            row.failedAtMs !== undefined && row.failedAtMs <= end ? "canceled_after_response" : "response_only" }] : []);
      const excluded = (earlierRequests ? [...earlierRequests.values(), ...rows] : rows).filter(row => !row.documentRequest && row.documentId !== document.id &&
        row.frameId === document.frameId && row.startedAtMs < navigationStartedAtMs &&
        (row.finishedAtMs ?? row.failedAtMs ?? end) >= navigationStartedAtMs);
      const more = new Map<string, ScopedObservation>();
      function count(scope: ScopedObservation["scope"], evidence: ScopedObservation["evidence"]) {
        const key = scope + ":" + evidence;
        const previous = more.get(key);
        more.set(key, { scope, evidence, observations: Math.min(maxRequests, (previous?.observations ?? 0) + 1) });
      }
      for (const row of rows) {
        if (!row.scope || row.startedAtMs < navigationStartedAtMs || row.startedAtMs > end) continue;
        if (row.ownerLoaderId && row.ownerLoaderId !== document.id) continue;
        count(row.scope, row.blocked && row.failedAtMs !== undefined && row.failedAtMs <= end ? "blocked_attempt" :
          row.ownerLoaderId === document.id ? "attributed_request" : "unattributed_request");
      }
      for (const event of scopedEvents) {
        if (event.atMs >= navigationStartedAtMs && event.atMs <= end) count(event.scope, event.evidence);
      }
      let homepageActivity: ReturnSample["homepageActivity"];
      if (countHomepageActivity && !overflow) {
        const permitted = own.filter(row => isPermittedHomepageAsset(row.method, row.path));
        const complete = permitted.every(row => !row.redirected && row.finishedAtMs !== undefined && row.finishedAtMs <= end &&
          row.status !== undefined && row.failedAtMs === undefined);
        if (complete) {
          const items = new Map<string, PageSample["requests"][number]>();
          for (const row of permitted) {
            if (!row.scoringRequest || !row.scoringResponse || row.cached || row.status === undefined || row.status < 200 || row.status >= 300) continue;
            items.set(row.path, { path: row.path, method: row.method, status: row.status,
              startedAtMs: row.startedAtMs, completion: "finished" });
          }
          const requests = [...items.values()];
          if (requests.length <= maxRows && requests.every(row => row.path.length <= 180 && !/[?#]/.test(row.path))) {
            homepageActivity = { scope: "permitted_same_origin_requests", requests };
          }
        }
      }
      function analyticsEvidence(collectorRows: RequestRecord[], ownerId: (row: RequestRecord) => string | undefined, missingFrame = false) {
        const windowRows = collectorRows.filter(row => row.startedAtMs >= navigationStartedAtMs && row.startedAtMs <= end);
        const returnRows = windowRows.filter(row => fixtureCollectorPath(row.path) !== earlierAnalyticsPath && ownerId(row) === document.id);
        const responses = returnRows.flatMap<PageSample["requests"][number]>(row => !row.redirected && !row.cached &&
          row.scoringResponse && row.status !== undefined && row.status >= 200 && row.status < 300 &&
          row.finishedAtMs !== undefined && row.finishedAtMs <= end && row.failedAtMs === undefined
          ? [{ path: row.path, method: row.method, status: row.status, startedAtMs: row.startedAtMs, completion: "finished" }] : []);
        const limited = overflow || missingFrame || windowRows.some(row => !ownerId(row)) ||
          responses.length !== returnRows.length || responses.length > maxRows;
        return {
          capture: limited ? "limited" as const : "complete" as const,
          requests: responses.slice(0, maxRows),
          earlierDocumentRequestsExcluded: collectorRows.filter(row => ownerId(row) !== undefined && ownerId(row) !== document.id &&
            row.startedAtMs < navigationStartedAtMs).length,
        };
      }
      const collectorRows = collectorOrigin && countCrossOriginAnalytics
        ? rows.filter(row => row.fixtureCollectorUrl && !row.documentRequest) : undefined;
      return {
        homepageActivity,
        crossOriginAnalytics: collectorRows ? analyticsEvidence(
          collectorRows.filter(row => row.frameId === document.frameId), row => row.documentId) : undefined,
        iframeAnalytics: collectorRows && captureIframeAnalytics ? analyticsEvidence(
          collectorRows.filter(row => row.frameId !== document.frameId), row => row.iframeOwnerDocumentId,
          ![...iframeDocuments.values()].some(frame => frame.ownerDocumentId === document.id)) : undefined,
        workerAnalytics: collectorRows && captureWorkerAnalytics ? analyticsEvidence(
          [...workerRequests.values()], row => row.documentId,
          !workerNetworkAvailable || !verifiedWorkerOwners.has(document.id)) : undefined,
        crossOriginIframeAnalytics: collectorRows && crossOriginFrameOrigin ? {
          ...analyticsEvidence([...crossOriginFrameRequests.values()], row => row.documentId,
            !crossOriginFrameAvailable || !verifiedCrossOriginFrameOwners.has(document.id)),
          ...(nestedIframe ? { attribution: "nested" as const } : {}),
        } : undefined,
        networkCapture: overflow || own.length !== retained.length || retained.length > maxRows ? "limited" as const : "complete" as const,
        requests: retained.slice(0, maxRows),
        earlierDocumentRequestsExcluded: Math.min(maxRequests, excluded.length),
        scopedNetwork: [...more.values()],
        dedicatedWorkerNetwork: workerNetworkAvailable ? "sampled_separate_contexts" as const : "unavailable" as const,
      };
    },
  };
}

async function readFixturePage(page: Page, nativeKlaro: boolean, localStorageKlaro: boolean, scopedCookie = false, sameOriginRoute = false) {
  const config: KlaroCookieConfiguration | undefined = !nativeKlaro ? undefined : scopedCookie
    ? await captureKlaroConfiguration(page, true) : await captureKlaroConfiguration(page);
  const storage = sameOriginRoute && !config ? await captureRenderedKlaroStorage(page).catch(() => undefined) : undefined;
  const current = await page.evaluate(({ selector, rejectSelector, config, nativeKlaro, localStorageKlaro, storageKey, fixtureService }) => {
    type Probe = (() => Array<{ storageType: string; name: string }>) & {
      coverage(): { cookieHookHealthy: boolean; storageHookHealthy: boolean; ringEvictedCount: number; readbackOmittedCount: number };
    };
    const probe = (window as typeof window & { __certscoreReadPostRefusalWrites?: Probe }).__certscoreReadPostRefusalWrites;
    const extended = (window as typeof window & { __certscoreCrossPageRejectProbe?: () => {
      transitions: NonNullable<ReturnSample["consentTimeline"]>["transitions"];
      timelineTruncated: boolean;
      changes: ExtendedCoverage["storage"]["changes"];
      storageLimited: boolean;
    } }).__certscoreCrossPageRejectProbe?.();
    const coverage = probe?.coverage();
    const prompt = document.querySelector(selector);
    const state = document.querySelector("[data-certscore-fixture-decision]")?.getAttribute("data-certscore-fixture-decision");
    const cookiePrefix = (config?.cookieName ?? "klaro") + "=";
    const choices = nativeKlaro ? document.cookie.split(/;\s*/).filter(entry => entry.startsWith(cookiePrefix)) : [];
    const cookieValue = choices.length === 1 ? choices[0]?.slice(cookiePrefix.length) : undefined;
    const w = window as typeof window & { klaroConfig?: {
      storageMethod?: string; storageName?: string; services?: Array<{ name: string; required?: boolean }>;
    }; klaro?: { getManager(config: unknown): { getConsent(name: string): boolean } } };
    let storedValue: string | null | undefined;
    let localStorageApplied: boolean | undefined;
    const localConfig = w.klaroConfig;
    if (localStorageKlaro && localConfig?.storageMethod === "localStorage" && localConfig.storageName === storageKey &&
        localConfig.services?.length === 1 && localConfig.services[0]?.name === fixtureService && !localConfig.services[0].required) {
      try {
        const manager = w.klaro?.getManager(localConfig);
        if (manager) {
          localStorageApplied = manager.getConsent(fixtureService);
          storedValue = window.localStorage.getItem(storageKey);
        }
      } catch { /* Keep unreadable or unavailable storage unverified. */ }
    }
    let applied: boolean[] | undefined;
    if (cookieValue && config?.timeOrigin === performance.timeOrigin) {
      try {
        const manager = w.klaro?.getManager(w.klaroConfig);
        applied = manager && config.services.filter(service => !service.required).map(service => manager.getConsent(service.name));
      } catch { /* Keep unverified content separate from decoded cookie state. */ }
    }
    let fixtureAnalyticsStorage: PageSample["fixtureAnalyticsStorage"] = "unknown";
    try {
      if (!nativeKlaro) fixtureAnalyticsStorage = window.localStorage.getItem("optional-analytics") === null ? "absent" : "present";
    } catch {
      // Storage may be unavailable in a partially captured document.
    }
    return {
      decisionReadback: (state === "denied" || state === "undecided" || state === "accepted" ? state : "unknown") as ReturnSample["decisionReadback"],
      prompt: prompt ? prompt.checkVisibility({ visibilityProperty: true }) ? "visible" as const : "hidden" as const :
        config?.timeOrigin === performance.timeOrigin ? "hidden" as const : "unknown" as const,
      ready: document.readyState !== "loading",
      rejectControlCount: prompt?.querySelectorAll(rejectSelector).length,
      fixtureInventoryComplete: prompt?.getAttribute("data-certscore-fixture-control-inventory") === "complete",
      writes: (probe?.() ?? []).map(({ storageType, name }) => ({ storageType, name })),
      completeStorageSample: Boolean(coverage?.cookieHookHealthy && coverage.storageHookHealthy &&
        coverage.ringEvictedCount === 0 && coverage.readbackOmittedCount === 0),
      fixtureAnalyticsStorage,
      extended,
      cookieValue,
      storedValue,
      localStorageApplied,
      fresh: choices.length === 0 && config?.timeOrigin === performance.timeOrigin,
      applied,
    };
  }, { selector: nativeKlaro ? klaroBanner : banner,
    rejectSelector: nativeKlaro ? "button.cn-decline" : recipe.controlSelector, config, nativeKlaro,
    localStorageKlaro, storageKey: KLARO_LOOPBACK_CONSENT_COOKIE, fixtureService });
  if (storage && storage.documentUrl === page.url()) {
    const decision = renderedKlaroStorageDecision(storage);
    const storedDecision: StoredDecision = decision === "denied" ? "denied" : decision === "granted" ? "accepted"
      : storage.value === null && !storage.confirmed ? "absent" : "unknown";
    return { ...current, storedDecision, config: storage.configuration,
      prompt: current.prompt === "unknown" && current.ready ? "hidden" as const : current.prompt,
      decisionReadback: storedDecision === "absent" ? "undecided" as const : storedDecision };
  }
  if (localStorageKlaro) {
    const stored = typeof current.storedValue === "string" ? decodeKlaroServiceDecision(current.storedValue, {
      services: [{ name: fixtureService, required: false }],
    }) : undefined;
    const storedDecision: StoredDecision = current.storedValue === null ? "absent" :
      stored === "denied" ? "denied" : stored === "granted" ? "accepted" : "unknown";
    const decisionReadback: ReturnSample["decisionReadback"] = storedDecision === "absent" && current.localStorageApplied === false ? "undecided" :
      storedDecision === "denied" && current.localStorageApplied === false ? "denied" :
        storedDecision === "accepted" && current.localStorageApplied === true ? "accepted" : "unknown";
    return { ...current, storedDecision, decisionReadback, config };
  }
  const decoded = current.cookieValue && config ? decodeKlaroServiceDecision(current.cookieValue, config) : undefined;
  const decisionReadback = !nativeKlaro ? current.decisionReadback : current.fresh ? "undecided"
    : decoded === "denied" && current.applied?.every(value => value === false) ? "denied"
      : decoded === "granted" && current.applied?.every(value => value === true) ? "accepted" : "unknown";
  return { ...current, storedDecision: "unknown" as StoredDecision, decisionReadback, config };
}

type DocumentTrace = Awaited<ReturnType<typeof traceDocumentRequests>>;

type KlaroChoiceConfiguration = KlaroCookieConfiguration | KlaroStorageConfiguration;

function sameKlaroScope(a: KlaroChoiceConfiguration | undefined, b: KlaroChoiceConfiguration | undefined) {
  if (!a || !b || JSON.stringify(a.services) !== JSON.stringify(b.services)) return false;
  if ("storageKey" in a) return "storageKey" in b && a.storageKey === b.storageKey;
  return !("storageKey" in b) && a.cookieName === b.cookieName && a.cookiePath === b.cookiePath;
}

function failureDetails(error: unknown, signal: AbortSignal, timedOut: AbortSignal): NavigationFailure {
  if (signal.aborted) return { reason: timedOut.aborted ? "deadline_elapsed" : "cancelled" };
  if (error instanceof JourneyFailure) return error.evidence;
  if (error instanceof Error && error.name === "TimeoutError") return { reason: "navigation_timeout" };
  return { reason: "capture_incomplete" };
}

async function openAuditedPage(page: Page, target: string, trace: DocumentTrace,
  elapsed: () => number, signal: AbortSignal) {
  signal.throwIfAborted();
  const previousDocument = await trace.document();
  const navigationStartedAtMs = elapsed();
  trace.clearNavigationFailure(target);
  const response = await page.goto(target, { waitUntil: "domcontentloaded", timeout: navigationBudgetMs }).catch(error => {
    signal.throwIfAborted();
    throw new JourneyFailure(trace.navigationFailure(target) ??
      { reason: error instanceof Error && error.name === "TimeoutError" ? "navigation_timeout" : "navigation_failed" });
  });
  if (!response?.ok() || response.url() !== target || page.url() !== target ||
      response.fromServiceWorker() || response.request().redirectedFrom()) {
    throw new JourneyFailure(trace.navigationFailure(target) ?? { reason: "document_changed" });
  }
  const document = await trace.document();
  if (!document.id || document.id === previousDocument.id) throw new JourneyFailure({ reason: "document_changed" });
  return { document, navigationStartedAtMs, request: response.request() };
}

async function sampleAuditedPage(page: Page, target: string, trace: DocumentTrace,
  opened: Awaited<ReturnType<typeof openAuditedPage>>, elapsed: () => number, signal: AbortSignal,
  nativeKlaro: boolean, localStorageKlaro: boolean, captureReturn = false, openPageGuide = false, sameOriginRoute = false) {
  const { document, navigationStartedAtMs } = opened;
  const auditFixture = Boolean(ergoVeritasKlaroAuditRejectTarget(target));
  const first = await readFixturePage(page, nativeKlaro, localStorageKlaro, auditFixture || sameOriginRoute, sameOriginRoute);
  async function assertDocument() {
    if ((await trace.document()).id !== document.id || page.url() !== target) {
      throw new JourneyFailure({ reason: "document_changed" });
    }
  }
  await assertDocument();
  const windowStartedAtMs = elapsed();
  const windowDeadline = performance.now() + auditedWindowMs;
  const changedDocument = new AbortController();
  let documentChangedAtMs: number | undefined;
  const unwatch = trace.watchDocument(document, target, () => {
    if (changedDocument.signal.aborted) return;
    documentChangedAtMs = elapsed();
    changedDocument.abort(new JourneyFailure({ reason: "document_changed" }));
  });
  const observationSignal = AbortSignal.any([signal, changedDocument.signal]);
  let last = first;
  let guideCheck: { startedAtMs: number; checkedAtMs: number; verified: boolean } | undefined;
  let cookieSnapshot: { items: NonNullable<CrossPageRejectEvidence["returnScoringEvidence"]>["cookies"]; atMs: number } | undefined;
  let interruption: { error: unknown } | undefined;
  try {
    if (openPageGuide) {
      const untilGuide = windowDeadline - performance.now() - 4_000;
      if (untilGuide > 0) await wait(Math.ceil(untilGuide), undefined, { signal: observationSignal });
      const deadline = Date.now() + Math.min(650, Math.max(0, Math.floor(windowDeadline - performance.now())));
      const guide = page.locator("main details#fixture-page-guide");
      const content = guide.locator(":scope > p");
      const read = <T>(work: () => Promise<T>, fallback: T) =>
        readWithinActionBoundary(work, fallback, deadline, observationSignal).catch(() => fallback);
      if (await read(() => guide.count(), 0) === 1) {
        const startedAtMs = elapsed();
        const verified = await read(async () => {
          if ((await readFixturePage(page, nativeKlaro, localStorageKlaro)).decisionReadback !== "denied" ||
              !await page.locator("main h1").first().isVisible() || await content.isVisible()) return false;
          await assertDocument();
          if (observationSignal.aborted || Date.now() >= deadline) return false;
          await guide.locator(":scope > summary").click({ timeout: Math.max(1, deadline - Date.now()) });
          await assertDocument();
          return await content.isVisible() && (await readFixturePage(page, nativeKlaro, localStorageKlaro)).decisionReadback === "denied";
        }, false);
        guideCheck = { startedAtMs, checkedAtMs: elapsed(), verified };
      }
    }
    while (performance.now() < windowDeadline) {
      await wait(Math.ceil(windowDeadline - performance.now()), undefined, { signal: observationSignal });
    }
    observationSignal.throwIfAborted();
    await assertDocument();
    const terminal = await readFixturePage(page, nativeKlaro, localStorageKlaro, auditFixture || sameOriginRoute, sameOriginRoute);
    await assertDocument();
    observationSignal.throwIfAborted();
    last = terminal;
    if (captureReturn && terminal.decisionReadback !== "unknown") {
      const limitations: string[] = [];
      const items = await collectStorageSnapshot(page.context(), page, target, limitations, undefined, undefined, undefined,
        { deadlineAtMs: Date.now() + 150, signal: observationSignal }).catch(() => undefined);
      await assertDocument();
      observationSignal.throwIfAborted();
      const cookies = items?.filter(item => item.storageType === "cookie");
      if (cookies && cookies.length <= maxRows && !limitations.some(value => value.startsWith("cookie_snapshot"))) {
        cookieSnapshot = { items: cookies, atMs: elapsed() };
      }
    }
  } catch (error) {
    interruption = { error: changedDocument.signal.reason ?? error };
  } finally {
    unwatch();
  }
  const observedUntilMs = documentChangedAtMs ?? elapsed();
  const network = trace.evidence(document, navigationStartedAtMs, observedUntilMs, nativeKlaro && !auditFixture && !sameOriginRoute && captureReturn && !interruption, captureReturn && !interruption);
  const writes = new Map<string, PageSample["storageWrites"][number]>();
  for (const { name, storageType } of last.writes) {
    if (/^[A-Za-z0-9_.:-]{1,80}$/.test(name) &&
        (storageType === "local_storage" || storageType === "session_storage" || storageType === "cookie")) {
      writes.set(storageType + ":" + name, { type: storageType, name });
    }
  }
  const { earlierDocumentRequestsExcluded, scopedNetwork, dedicatedWorkerNetwork, homepageActivity, crossOriginAnalytics,
    iframeAnalytics, workerAnalytics, crossOriginIframeAnalytics, ...observations } = network;
  const changes = last.extended?.changes ?? [];
  const sample: PageSample = {
    documentId: document.id, navigationStartedAtMs, observedUntilMs, requestedWindowMs: auditedWindowMs,
    observedWindowMs: observedUntilMs - windowStartedAtMs, ...observations,
    networkCapture: interruption ? "limited" : observations.networkCapture,
    storageCapture: !interruption && last.completeStorageSample && writes.size <= maxRows ? "sampled_setter_calls" : "limited",
    fixtureAnalyticsStorage: interruption ? "unknown" : last.fixtureAnalyticsStorage,
    storageWrites: [...writes.values()].slice(0, maxRows),
    extendedCoverage: {
      network: scopedNetwork,
      dedicatedWorkerNetwork,
      serviceWorkers: "blocked",
      storage: {
        coverage: interruption || !last.extended || last.extended.storageLimited ? "limited" : "sampled_main_document",
        changes: changes.map(({ type, operation, name }) => ({
          type, operation, name: name && /^[A-Za-z0-9_.:-]{1,80}$/.test(name) ? name : undefined,
        })),
      },
    },
  };
  let pageAccess: ReturnSample["pageAccess"];
  if (guideCheck && !interruption && guideCheck.checkedAtMs < observedUntilMs) {
    const completed = guideCheck.verified && last.decisionReadback === "denied";
    const network = trace.pageGuideNetwork(document, guideCheck.startedAtMs, observedUntilMs);
    pageAccess = { interaction: "open_page_guide", status: completed ? "completed" : "unverified",
      checkedAtMs: guideCheck.checkedAtMs, network: { ...network, coverage: completed ? network.coverage : "limited" } };
  }
  return { sample, first, last, earlierDocumentRequestsExcluded, interruption, cookieSnapshot, homepageActivity, pageAccess,
    crossOriginAnalytics, iframeAnalytics, workerAnalytics, crossOriginIframeAnalytics };
}

function decisionCookie(request: Request, klaroFixture: boolean, nativeKlaroConfig?: KlaroCookieConfiguration): Promise<ReturnSample["decisionCookie"]> {
  return request.headerValue("cookie").then(
    header => {
      const cookies = (header ?? "").split(/;\s*/);
      if (nativeKlaroConfig) {
        const prefix = (nativeKlaroConfig.cookieName ?? "klaro") + "=";
        const received = cookies.filter(value => value.startsWith(prefix));
        if (received.length === 0) return "not_sent";
        if (received.length !== 1) return "unknown";
        const state = decodeKlaroServiceDecision(received[0]!.slice(prefix.length), nativeKlaroConfig);
        return state === "denied" ? "sent" : state ? "not_sent" : "unknown";
      }
      if (!klaroFixture) return cookies.includes("certscore_fixture_choice=denied") ? "sent" : "not_sent";
      const prefix = KLARO_LOOPBACK_CONSENT_COOKIE + "=";
      const cookie = cookies.find(value => value.startsWith(prefix));
      if (!cookie) return "not_sent";
      try {
        const choice = JSON.parse(decodeURIComponent(cookie.slice(prefix.length)))?.["fixture-analytics"];
        return choice === false ? "sent" : choice === true ? "not_sent" : "unknown";
      } catch {
        return "unknown";
      }
    },
    () => "unknown",
  );
}

function pilotRequestGuard(page: Page, origin: string, allowedDocument: () => string, publicFixtureRoot: string | undefined,
  fixtureResourceOrigin: string | undefined, nativeKlaro: boolean, collectorOrigin?: string, captureIframeAnalytics?: boolean,
  crossOriginFrameOrigin?: string, nestedIframe?: boolean, liveFixtureProof?: string, productionFixture = false) {
  const auditFixture = publicFixtureRoot === ERGOVERITAS_KLARO_AUDIT_ROOT;
  const publicAssets = auditFixture
    ? ["journey.js", "analytics.json", "klaro-0.7.21.js", "dirty-fixture-v2.js", "dirty-replay.json"]
    : publicFixtureRoot === ERGOVERITAS_KLARO_CANARY_ROOT
    ? ["journey.js", "analytics.json", "klaro-0.7.21.js"] : ["journey.js", "analytics.json"];
  function ownsCrossOriginFrame(frame: ReturnType<Page["mainFrame"]>, frameUrl: string) {
    if (!crossOriginFrameOrigin || !isFixtureAnalyticsFrame(frameUrl, crossOriginFrameOrigin)) return false;
    const parent = frame.parentFrame();
    return nestedIframe
      ? parent?.url() === nestedFixtureParentUrl(frameUrl, origin) && parent.parentFrame() === page.mainFrame()
      : parent === page.mainFrame();
  }
  return async (route: Route) => {
    const request = route.request();
    if (liveFixtureProof) {
      const url = new URL(request.url());
      if (url.pathname.startsWith(ERGOVERITAS_NESTED_REJECT_PATH)) {
        try {
          const frame = request.frame();
          const childOwned = crossOriginFrameOrigin && ownsCrossOriginFrame(frame, request.isNavigationRequest() ? url.href : frame.url());
          const allowedParent = url.origin === origin && request.isNavigationRequest() && frame.parentFrame() === page.mainFrame() &&
            [...fixtureAnalyticsFrames].some(path => nestedFixtureParentUrl(
              ERGOVERITAS_NESTED_REJECT_ORIGIN + ERGOVERITAS_NESTED_REJECT_PATH + path.slice("/fixture-resources/".length), origin) === url.href);
          const allowedChild = url.origin === ERGOVERITAS_NESTED_REJECT_ORIGIN && childOwned &&
            (request.isNavigationRequest() || url.href === ERGOVERITAS_NESTED_REJECT_ORIGIN + ERGOVERITAS_NESTED_REJECT_PATH + "analytics-frame.js" ||
              isFixtureCollectorRequest(url, collectorOrigin));
          const allowedMain = frame === page.mainFrame() && !request.isNavigationRequest() &&
            url.href === ERGOVERITAS_NESTED_REJECT_ORIGIN + ERGOVERITAS_NESTED_REJECT_PATH + "analytics.json";
          if (request.method() === "GET" && !request.redirectedFrom() && (allowedParent || allowedChild || allowedMain)) {
            return route.fallback({ headers: { ...request.headers(), "x-ergo-nested-proof": liveFixtureProof } });
          }
        } catch { /* Fail closed. */ }
        return route.abort("blockedbyclient");
      }
    }
    if (crossOriginFrameOrigin && request.method() === "GET" && !request.redirectedFrom() &&
        request.url().startsWith(crossOriginFrameOrigin + "/")) {
      try {
        const frame = request.frame();
        if (request.isNavigationRequest() ? ownsCrossOriginFrame(frame, request.url())
          : request.url() === crossOriginFrameOrigin + "/fixture-resources/analytics-frame.js" &&
            ownsCrossOriginFrame(frame, frame.url())) return route.fallback();
      } catch { /* Fail closed. */ }
    }
    if (request.url().startsWith(origin + "/")) {
      if (request.isNavigationRequest()) {
        const isExactPrimaryDocument = request.method() === "GET" &&
          request.url() === allowedDocument() && !request.redirectedFrom() &&
          (() => { try { return request.frame() === page.mainFrame(); } catch { return false; } })();
        if (isExactPrimaryDocument) return route.fallback();
        if (!publicFixtureRoot && request.method() === "GET" && !request.redirectedFrom() &&
            request.url().startsWith(origin + "/fixture-resources/")) {
          try {
            if (request.frame().parentFrame() === page.mainFrame() &&
                (!nestedIframe || [...fixtureAnalyticsFrames].some(path => nestedFixtureParentUrl(origin + path, origin) === request.url()))) {
              return route.fallback();
            }
          } catch { /* Fail closed. */ }
        }
      } else if (nativeKlaro && !auditFixture) {
        const path = new URL(request.url()).pathname;
        if (!request.redirectedFrom() && isPermittedHomepageAsset(request.method(), path)) {
          return route.fallback();
        }
      } else if (!publicFixtureRoot || request.method() === "GET" && !request.redirectedFrom() &&
          (publicAssets.some(file => request.url() === publicFixtureRoot + file) ||
           publicFixtureRoot === ERGOVERITAS_KLARO_CANARY_ROOT && (productionFixture || localLiveKlaroEnabled()) &&
           (allowedDocument() === publicFixtureRoot + "dirty.html" &&
              LIVE_KLARO_DIRTY_ASSETS.some(file => request.url() === publicFixtureRoot + file) ||
            [publicFixtureRoot + "dirty.html", publicFixtureRoot + "clean.html"].includes(allowedDocument()) &&
              request.url() === publicFixtureRoot + "nested-reject-v1.js"))) {
        return route.fallback();
      }
    }
    if (fixtureResourceOrigin && !request.isNavigationRequest() && request.method() === "GET" && !request.redirectedFrom()) {
      if (collectorOrigin) {
        if (isFixtureCollectorRequest(new URL(request.url()), collectorOrigin, Boolean(crossOriginFrameOrigin))) {
          const frame = request.frame();
          if (ownsCrossOriginFrame(frame, frame.url())) return route.fallback();
          if (new URL(request.url()).pathname !== iframeReplayPath && (frame === page.mainFrame() ||
              (captureIframeAnalytics && frame.parentFrame() === page.mainFrame() &&
               isFixtureAnalyticsFrame(frame.url(), origin)))) return route.fallback();
        }
      } else if (request.url().startsWith(fixtureResourceOrigin + "/fixture-resources/")) return route.fallback();
    }
    await route.abort("blockedbyclient");
  };
}

export async function runCrossPageRejectPilot(
  raw: unknown,
  callerSignal?: AbortSignal,
  production?: { grant: ErgoVeritasProductionGrant; parentScanId: string },
): Promise<CrossPageRejectEvidence> {
  const { scanId, auditedUrl, rejectUrl, fixtureResourceOrigin, captureCrossOriginAnalytics, captureIframeAnalytics,
    captureWorkerAnalytics, fixtureCrossOriginFrameOrigin, captureNestedIframeAnalytics, routePolicy, localScopeScanId } = crossPageRejectPilotSchema.parse(raw);
  const sameOriginRoute = routePolicy !== undefined;
  const syntheticCollectors = sameOriginRoute ? localSyntheticCollectors(localScopeScanId, auditedUrl) : undefined;
  const collectorOrigin = captureCrossOriginAnalytics || captureIframeAnalytics || captureWorkerAnalytics || fixtureCrossOriginFrameOrigin
    ? fixtureResourceOrigin : undefined;
  const liveAuditFixture = localLiveKlaroAuditRejectEnabled() && ergoVeritasKlaroAuditRejectTarget(auditedUrl) === rejectUrl;
  const productionPair = production && process.env.AWS_LAMBDA_RUNTIME_API && process.env.AWS_REGION &&
    ergoVeritasProductionRejectTarget(auditedUrl) === rejectUrl &&
    readErgoVeritasProductionGrant(production.grant, production.parentScanId, process.env.AWS_REGION);
  if (production && !productionPair) throw new Error("unverified_production_cross_page_reject_grant");
  const nativeKlaro = sameOriginRoute || liveAuditFixture ||
    Boolean(productionPair && isErgoVeritasHomepageRejectPair(auditedUrl, rejectUrl)) ||
    isLocalErgoVeritasHomepageReject(auditedUrl, rejectUrl, scanId);
  const localLiveFixture = localLiveKlaroEnabled() && ergoVeritasKlaroRejectTarget(auditedUrl) === rejectUrl;
  const auditedTarget = new URL(auditedUrl);
  const loopbackKlaro = isKlaroLoopbackRejectPair(auditedUrl, rejectUrl);
  const trustedLoopback = loopbackKlaro && auditedTarget.origin === localKlaroFixtureOrigin();
  const publicCanary = auditedTarget.protocol === "https:" && !trustedLoopback;
  let liveFixtureProof: string | undefined;
  if (fixtureCrossOriginFrameOrigin === ERGOVERITAS_NESTED_REJECT_ORIGIN) {
    const proof = process.env.CERTSCORE_LOCAL_ERGOVERITAS_NESTED_PROOF;
    if (!localLiveFixture || !process.env.CERTSCORE_LOCAL_ERGOVERITAS_NESTED_SCAN_ID ||
        process.env.CERTSCORE_LOCAL_ERGOVERITAS_NESTED_SCAN_ID !== process.env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID ||
        !proof || !/^[0-9a-f]{64}$/.test(proof)) throw new Error("live_nested_fixture_requires_local_scan");
    await assertPublicNetworkUrl(ERGOVERITAS_NESTED_REJECT_ORIGIN + ERGOVERITAS_NESTED_REJECT_PATH + "analytics.json", { signal: callerSignal });
    liveFixtureProof = proof;
  }
  const publicFixtureRoot = liveAuditFixture ? ERGOVERITAS_KLARO_AUDIT_ROOT :
    localLiveFixture || (productionPair && !nativeKlaro) ? ERGOVERITAS_KLARO_CANARY_ROOT : ergoVeritasCrossPageRejectRootFor(auditedUrl);
  const klaroFixture = publicFixtureRoot === ERGOVERITAS_KLARO_CANARY_ROOT || loopbackKlaro;
  const localStorageKlaro = !publicCanary && loopbackKlaro &&
    process.env.CERTSCORE_FULL_SITE_KLARO_LOCAL_STORAGE === "1";
  if (publicCanary && !nativeKlaro && (!publicFixtureRoot || (!productionPair && !localLiveFixture && process.env.CERTSCORE_ERGOVERITAS_CROSS_PAGE_REJECT_CANARY !== "1"))) {
    throw new Error("ergoveritas_cross_page_reject_canary_disabled");
  }
  const start = performance.now();
  const scanStartedAtMs = Date.now();
  const elapsed = () => Math.round(performance.now() - start);
  const timedOut = AbortSignal.timeout(totalBudgetMs);
  const signal = AbortSignal.any([timedOut, ...(callerSignal ? [callerSignal] : [])]);
  const origin = new URL(auditedUrl).origin;
  if (sameOriginRoute) {
    if (localCrossPageRejectTarget(localScopeScanId, auditedUrl) !== rejectUrl || !publicNetworkGuardEnabled()) {
      throw new Error("Local guarded cross-page execution required");
    }
    await Promise.all([auditedUrl, rejectUrl].map(url => assertPublicNetworkUrl(url, { signal })));
  }
  const state: { outcome: CrossPageRejectEvidence["outcome"]; stage: CrossPageRejectTermination["stage"] } = {
    outcome: "baseline_incomplete", stage: "baseline",
  };
  let before: PageSample | undefined;
  let reject: RejectSample | undefined;
  let returned: ReturnSample | undefined;
  let returnScoringEvidence: CrossPageRejectEvidence["returnScoringEvidence"];
  let termination: CrossPageRejectTermination | undefined;
  let allowedDocument = auditedUrl;
  let trace: DocumentTrace | undefined;
  let rejectDocumentId: string | undefined;
  let nativeConfig: KlaroChoiceConfiguration | undefined;
  const canonicalRecipes = nativeKlaro ? buildCanonicalPostRefusalActionRecipes() : undefined;
  const stop = (failure: NavigationFailure) => {
    termination = { ...failure, stage: state.stage, atMs: elapsed() };
    return false;
  };

  const packet = await runPostRefusalObserver({
    scanId: scanId + ":cross_page_reject",
    parentScanId: scanId,
    url: rejectUrl,
    recipe: canonicalRecipes?.[0] ?? (localStorageKlaro ? localStorageRecipe : recipe),
    ...(canonicalRecipes ? { recipeCandidates: canonicalRecipes, allowCanonicalRejectDiscovery: true,
      recipeSetId: CANONICAL_POST_REFUSAL_RECIPE_SET_ID } : {}),
    scanStartedAtMs,
    resultBudgetMs: totalBudgetMs,
    actionSearchTimeoutMs: 1_200,
    confirmationTimeoutMs: rejectConfirmationBudgetMs,
    observationWindowMs: rejectWindowMs,
    signal,
    interactionAuthorization: publicCanary
      ? { kind: "scan_target", authorizationId: "sharded_scan_exact_target.v1", normalizedUrl: rejectUrl, scanId }
      : { kind: "loopback", authorizationId: "loopback_local_lab" },
    crossPageRejectJourney: {
      auditedUrl,
      ...(sameOriginRoute ? { localScopeScanId } : {}),
      navigationTimeoutMs: navigationBudgetMs,
      isolateLoopbackIframe: Boolean(fixtureCrossOriginFrameOrigin),
      async beforeRejectNavigation(context, page, boundary) {
        try {
          await context.route("**/*", sameOriginRoute ? async route => {
            const request = route.request();
            if (request.method() !== "GET" || request.redirectedFrom() || new URL(request.url()).origin !== origin) {
              return route.abort("blockedbyclient");
            }
            if (request.isNavigationRequest() && (request.url() !== allowedDocument || request.frame() !== page.mainFrame())) {
              return route.abort("blockedbyclient");
            }
            return route.fallback();
          } : pilotRequestGuard(page, origin, () => allowedDocument, publicFixtureRoot, fixtureResourceOrigin,
            nativeKlaro, collectorOrigin, captureIframeAnalytics, fixtureCrossOriginFrameOrigin, captureNestedIframeAnalytics, liveFixtureProof, Boolean(productionPair)));
          if (liveFixtureProof) await page.addInitScript(() => {
            Object.defineProperty(window, "__certscoreErgoNestedCanary", { value: true });
          });
          await installCrossPageRejectProbe(page, nativeKlaro ? klaroBanner : banner);
          trace = await traceDocumentRequests(page, origin, elapsed, fixtureResourceOrigin, collectorOrigin, captureIframeAnalytics,
            captureWorkerAnalytics, fixtureCrossOriginFrameOrigin, captureNestedIframeAnalytics, syntheticCollectors);
          const opened = await openAuditedPage(page, auditedUrl, trace, elapsed, boundary);
          state.stage = "select_b";
          state.outcome = "link_unavailable";
          const inspectLink = () => page.locator("a[href]:not([download])").evaluateAll((links, exactUrl) => ({
            found: links.slice(0, 64).some(link => link instanceof HTMLAnchorElement &&
              link.href === exactUrl && link.checkVisibility({ visibilityProperty: true })),
            truncated: links.length > 64,
          }), rejectUrl);
          const candidate = await inspectLink().catch(() => undefined);
          if (!candidate?.found) {
            return stop({ reason: !candidate || candidate.truncated ? "link_inspection_incomplete" : "no_eligible_second_page" });
          }
          state.stage = "baseline";
          state.outcome = "baseline_incomplete";
          const captured = await sampleAuditedPage(page, auditedUrl, trace, opened, elapsed, boundary, nativeKlaro, localStorageKlaro,
            false, false, sameOriginRoute);
          before = captured.sample;
          if (captured.interruption) {
            return stop(failureDetails(captured.interruption.error, signal, timedOut));
          }
          const baselineDecision = captured.last.decisionReadback;
          nativeConfig = captured.last.config;
          if (baselineDecision === "unknown") return stop({ reason: "capture_incomplete" });
          if (baselineDecision !== "undecided") {
            return stop({ reason: "existing_decision", existingDecision: baselineDecision });
          }
          state.stage = "select_b";
          state.outcome = "link_unavailable";
          if (!(await inspectLink().catch(() => undefined))?.found || page.url() !== auditedUrl) {
            return stop({ reason: "link_inspection_incomplete" });
          }
          boundary.throwIfAborted();
          allowedDocument = rejectUrl;
          state.stage = "open_b";
          state.outcome = "reject_unverified";
          return true;
        } catch (error) {
          return stop(failureDetails(error, signal, timedOut));
        }
      },
      async beforeRejectAction(page, boundary) {
        try {
          await page.waitForLoadState("domcontentloaded", { timeout: navigationBudgetMs });
          boundary.throwIfAborted();
          if (page.url() !== rejectUrl) return stop({ reason: "document_changed" });
          state.stage = "verify_b";
          const document = await trace?.document();
          if (!document?.id || document.id === before?.documentId) return stop({ reason: "document_changed" });
          rejectDocumentId = document.id;
          if (nativeKlaro) {
            await page.locator(klaroBanner).waitFor({ state: "visible", timeout: 1_200 }).catch(() => {});
            boundary.throwIfAborted();
            if ((await trace?.document())?.id !== document.id || page.url() !== rejectUrl)
              return stop({ reason: "document_changed" });
          }
          const current = await readFixturePage(page, nativeKlaro, localStorageKlaro, liveAuditFixture || sameOriginRoute, sameOriginRoute);
          if (nativeKlaro && !sameKlaroScope(current.config, nativeConfig)) {
            return stop({ reason: "reject_control_unverified" });
          }
          if (current.decisionReadback === "accepted" || current.decisionReadback === "denied") {
            return stop({ reason: "existing_decision", existingDecision: current.decisionReadback });
          }
          if (!current.ready || current.prompt !== "visible" || current.decisionReadback !== "undecided" ||
              current.rejectControlCount === undefined || current.rejectControlCount > 1) {
            return stop({ reason: "reject_control_unverified" });
          }
          if (current.rejectControlCount === 0 && (nativeKlaro || current.fixtureInventoryComplete)) return stop({ reason: "no_reject_control" });
          return true;
        } catch (error) {
          return stop(failureDetails(error, signal, timedOut));
        }
      },
      async afterRejectObservation(page, packet, boundary) {
        if (!trace || !before || !boundary || !rejectDocumentId ||
            packet.refusalRegistration.status !== "confirmed" || packet.interactionDiagnostics?.click.outcome !== "completed" ||
            packet.actionControlProof?.accessibleLabel !== "Reject all" ||
            packet.decisionEvidence?.basis !== "verified_state" || packet.decisionEvidence.decision !== "denied") return;
        const confirmedAtMs = packet.refusalRegistration.refusalRegisteredAtMs;
        if (confirmedAtMs === undefined) return;
        reject = { documentId: rejectDocumentId, label: "Reject all", confirmedAtMs,
          observedUntilMs: elapsed(), observedWindowMs: packet.timing.observationMs };
        state.outcome = "return_incomplete";
        state.stage = "observe_b";
        try {
          boundary.throwIfAborted();
          const remaining = confirmedAtMs + rejectWindowMs - elapsed();
          if (remaining > 0) await wait(remaining, undefined, { signal: boundary });
          if ((await trace.document()).id !== reject.documentId || page.url() !== rejectUrl) {
            throw new JourneyFailure({ reason: "document_changed" });
          }
          if (localStorageKlaro && (await readFixturePage(page, false, true)).decisionReadback !== "denied") {
            throw new JourneyFailure({ reason: "reject_confirmation_unverified" });
          }
          const storageConfig = nativeConfig && "storageKey" in nativeConfig ? nativeConfig : undefined;
          if (storageConfig) {
            const saved = await readFixturePage(page, true, false, false, true);
            if (!sameKlaroScope(saved.config, storageConfig) || saved.storedDecision !== "denied") {
              throw new JourneyFailure({ reason: "reject_confirmation_unverified" });
            }
          }
          reject.settledUntilMs = elapsed();
          state.stage = "return_a";
          allowedDocument = auditedUrl;
          trace.startReturnScoring(sameOriginRoute);
          const opened = await openAuditedPage(page, auditedUrl, trace, elapsed, boundary);
          const delivered = storageConfig ? "not_sent" : await decisionCookie(opened.request, klaroFixture,
            nativeConfig && !("storageKey" in nativeConfig) ? nativeConfig : undefined);
          const openPageGuide = isKlaroLoopbackRejectPair(auditedUrl, rejectUrl) &&
            (isKlaroLoopbackHomepage(auditedUrl) || isLocalKlaroRejectReturnPage(auditedUrl));
          const captured = await sampleAuditedPage(page, auditedUrl, trace, opened, elapsed, boundary,
            nativeKlaro, localStorageKlaro, true, openPageGuide, sameOriginRoute);
          if (captured.sample.documentId === before.documentId || captured.sample.documentId === reject.documentId) {
            throw new JourneyFailure({ reason: "document_changed" });
          }
          const observed = captured.interruption || sameOriginRoute && !sameKlaroScope(captured.last.config, nativeConfig)
            ? "unknown" : captured.last.decisionReadback;
          const timeline = captured.last.extended;
          returned = {
            ...captured.sample,
            ...(captured.crossOriginAnalytics ? { crossOriginAnalytics: captured.crossOriginAnalytics } : {}),
            ...(captured.iframeAnalytics ? { iframeAnalytics: captured.iframeAnalytics } : {}),
            ...(captured.workerAnalytics ? { workerAnalytics: captured.workerAnalytics } : {}),
            ...(captured.crossOriginIframeAnalytics ? { crossOriginIframeAnalytics: captured.crossOriginIframeAnalytics } : {}),
            ...(captured.homepageActivity ? { homepageActivity: captured.homepageActivity } : {}),
            decisionCookie: delivered,
            ...(localStorageKlaro || storageConfig ? { localStorageDecision: {
              key: storageConfig?.storageKey ?? KLARO_LOOPBACK_CONSENT_COOKIE, onReject: "denied" as const,
              onReturn: {
                start: !storageConfig || sameKlaroScope(captured.first.config, storageConfig) ? captured.first.storedDecision : "unknown",
                end: captured.interruption || storageConfig && !sameKlaroScope(captured.last.config, storageConfig)
                  ? "unknown" : captured.last.storedDecision,
              },
            } } : {}),
            decisionReadback: observed,
            ...(captured.pageAccess && { pageAccess: captured.pageAccess }),
            prompt: { start: captured.first.prompt, end: captured.interruption ? "unknown" : captured.last.prompt },
            consentTimeline: !nativeKlaro && timeline?.transitions.length ? {
              transitions: timeline.transitions, truncated: timeline.timelineTruncated,
            } : undefined,
            deliveryAssessment: delivered !== "sent" ? "not_applicable" :
              observed === "unknown" ? "cookie_sent_readback_unknown" : `cookie_sent_${observed}`,
            earlierDocumentRequestsExcluded: captured.earlierDocumentRequestsExcluded,
          };
          if (captured.interruption) {
            stop(failureDetails(captured.interruption.error, signal, timedOut));
            return;
          }
          const { actionControlProof, decisionEvidence, interactionDiagnostics } = packet;
          const exactRejectTarget = createHash("sha256").update(rejectUrl).digest("hex");
          const actionBound = packet.exactTargetSha256 === exactRejectTarget && actionControlProof.authorizedTargetSha256 === exactRejectTarget &&
            interactionDiagnostics.navigation.finalUrlAuthorized && interactionDiagnostics.navigation.documentCommitted;
          if (actionBound && delivered === "sent" && observed !== "unknown") {
            const requests = sameOriginRoute || returned.networkCapture === "complete"
              ? trace.scoringRequests(opened.document, returned.navigationStartedAtMs, returned.observedUntilMs) : [];
            returnScoringEvidence = {
              policyVersion: "cross_page_reject_return_collection.v1",
              documentId: returned.documentId,
              action: { actionControlProof, decisionEvidence, interactionDiagnostics },
              storageCapturedAtMs: captured.cookieSnapshot?.atMs,
              cookies: captured.cookieSnapshot?.items ?? [],
              requests,
            };
          }
          if (sameOriginRoute && actionBound &&
              (delivered === "sent" && observed !== "unknown" ||
                storageConfig && returned.localStorageDecision?.onReturn.end === "denied" && observed === "denied")) {
            const activity = trace.sameOriginReturnActivity(opened.document, returned.navigationStartedAtMs, returned.observedUntilMs);
            const unclassified = trace.unclassifiedJsonRequests(opened.document, returned.navigationStartedAtMs, returned.observedUntilMs);
            if (unclassified.length) {
              returned.unclassifiedJsonRequests = unclassified.length;
              returned.unclassifiedJsonResources = unclassified.flatMap(row => jsonResourceLabel(row.path));
            }
            returned.sameOriginActivity = activity.requests;
            if (activity.complete && observed === "denied" && returned.observedWindowMs >= returned.requestedWindowMs) {
              returned.sameOriginActivityScope = "main_document_same_origin_get";
            }
          }
          state.outcome = "completed";
        } catch (error) {
          stop(failureDetails(error, signal, timedOut));
        }
      },
    },
  });
  const click = packet.interactionDiagnostics?.click.outcome;
  const dispatchedAtMs = packet.refusalRegistration.actionDispatchedAtMs;
  if (state.outcome !== "completed" && !termination) {
    if (signal.aborted) stop(failureDetails(undefined, signal, timedOut));
    else if (state.stage === "open_b") stop(trace?.navigationFailure(rejectUrl) ??
      { reason: packet.interactionDiagnostics?.navigation.failureClass === "timeout" ? "navigation_timeout" : "navigation_failed" });
    else if (state.stage === "verify_b") stop({ reason: dispatchedAtMs === undefined ?
      "reject_control_unverified" : "reject_confirmation_unverified" });
    else stop({ reason: "capture_incomplete" });
  }
  return crossPageRejectEvidenceSchema.parse({
    contractVersion: "certscore.cross-page-reject-evidence.v1", synthetic: true,
    scanId, auditedUrl, rejectUrl, routePolicy, outcome: state.outcome, before, reject, returned, termination, returnScoringEvidence,
    rejectAttempt: dispatchedAtMs !== undefined ? { dispatchedAtMs, status: click === "completed" || click === "confirmed_after_error"
      ? "completed" : click === "failed_after_dispatch" ? "failed" : "dispatched" } : undefined,
    elapsedMs: elapsed(),
  });
}
