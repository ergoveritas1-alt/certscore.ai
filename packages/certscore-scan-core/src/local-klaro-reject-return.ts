import { setTimeout as delay } from "node:timers/promises";
import { chromium, type BrowserContext, type Page, type Request } from "playwright";
import {
  isLocalKlaroRejectReturnPage, KLARO_LOOPBACK_CANARY_PATH, KLARO_LOOPBACK_CONSENT_COOKIE,
  LOCAL_KLARO_REJECT_RETURN_FIXTURE_TTL_MS, LOCAL_KLARO_REJECT_RETURN_GAP_MS, LOCAL_KLARO_REJECT_RETURN_WINDOW_MS,
  localKlaroRejectReturnSchema, type LocalKlaroRejectReturn,
} from "@certscore/contracts";
import { requireWithinActionBoundary } from "./action-operation-boundary.js";
import { chromiumLaunchOptions } from "./playwright-runtime.js";
import { installPublicNetworkGuardRoute, isScopedLiveKlaroChoiceVisit, isScopedProductionKlaroReturn, type ProductionKlaroReturnScope, localKlaroFixtureOrigin } from "./public-network-guard.js";

const version = "local_klaro_reject_return.v1" as const;
const key = "optional-analytics";
const service = "fixture-analytics";
const activity = new Set(["analytics.json", "replay.json"]);
const fixtureAssets = new Set(["journey.js", "klaro-0.7.21.js", ...activity]);
type StorageState = Awaited<ReturnType<BrowserContext["storageState"]>>;
type ReturnRequest = Extract<LocalKlaroRejectReturn, { status: "completed" }>["requests"][number];

function savedChoice(value: string | undefined): boolean | null {
  if (!value) return null;
  try {
    const choice = JSON.parse(decodeURIComponent(value))?.[service];
    return typeof choice === "boolean" ? choice : null;
  } catch { return null; }
}

async function sample(page: Page) {
  return page.evaluate(({ cookie, key, service }) => {
    let choice: boolean | null = null;
    const value = document.cookie.split(/;\s*/).find(entry => entry.startsWith(cookie + "="));
    try {
      const parsed = value && JSON.parse(decodeURIComponent(value.slice(cookie.length + 1)))?.[service];
      if (typeof parsed === "boolean") choice = parsed;
    } catch { /* An invalid decision stays unknown. */ }
    const runtime = window as Window & { klaro?: { getManager(config: unknown): { getConsent(name: string): unknown } }; klaroConfig?: unknown };
    const manager = runtime.klaro?.getManager(runtime.klaroConfig).getConsent(service);
    return { timeOrigin: performance.timeOrigin, cookie: choice,
      localStorageChoice: localStorage.getItem(cookie),
      fixtureDecision: document.querySelector("[data-certscore-fixture-decision]")?.getAttribute("data-certscore-fixture-decision"),
      manager: typeof manager === "boolean" ? manager : null, analyticsKey: localStorage.getItem(key) !== null };
  }, { cookie: KLARO_LOOPBACK_CONSENT_COOKIE, key, service });
}

/** Starts a new browser only after the caller's original Reject observer has returned. */
export async function runLocalKlaroRejectReturn(url: string, state: StorageState, callerSignal: AbortSignal,
  liveCanaryScanId?: string, mode?: "keep" | "expire" | "cookie-expiry", production?: ProductionKlaroReturnScope): Promise<LocalKlaroRejectReturn> {
  const { origin, hostname } = new URL(url);
  const live = isScopedLiveKlaroChoiceVisit(url, liveCanaryScanId) || isScopedProductionKlaroReturn(url, production);
  const cookieExpiry = mode === "cookie-expiry";
  const localStorageMode = cookieExpiry ? undefined : mode;
  if ((!live || mode) && (!isLocalKlaroRejectReturnPage(url, cookieExpiry || mode === "expire") || origin !== localKlaroFixtureOrigin())) {
    throw new Error("Unbound later Reject return target");
  }
  const unavailable = (reason: Extract<LocalKlaroRejectReturn, { status: "unavailable" }>["reason"]): LocalKlaroRejectReturn =>
    ({ version, url, status: "unavailable", reason });
  const cookies = state.cookies.filter(row => row.name === KLARO_LOOPBACK_CONSENT_COOKIE && row.domain === hostname && row.path === "/");
  const originStorage = state.origins.find(row => row.origin === origin)?.localStorage ?? [];
  const decisions = originStorage.filter(row => row.name === KLARO_LOOPBACK_CONSENT_COOKIE);
  if (localStorageMode) {
    if (cookies.length || decisions.length !== 1 || savedChoice(decisions[0]?.value) !== false)
      return unavailable("saved_choice_unavailable");
  } else if (cookies.length !== 1 || savedChoice(cookies[0]?.value) !== false || cookies[0]!.expires <= Date.now() / 1000) {
    return unavailable("saved_choice_unavailable");
  }
  const localStorage = originStorage.filter(row => (row.name === key && row.value === "active") ||
    (!localStorageMode && row.name === "certscore_fixture_consent" && row.value === "rejected"));
  const expiresAtMs = Math.round((cookies[0]?.expires ?? 0) * 1_000);
  const startedAt = Date.now();
  const captureBudgetMs = LOCAL_KLARO_REJECT_RETURN_GAP_MS + 18_000;
  const deadline = startedAt + captureBudgetMs;
  const signal = AbortSignal.any([callerSignal, AbortSignal.timeout(captureBudgetMs)]);
  try {
    await delay(LOCAL_KLARO_REJECT_RETURN_GAP_MS, undefined, { signal });
    // Klaro localStorage has no native TTL. The fixture expires its saved decision at the fresh-profile boundary.
    const expired = localStorageMode === "expire" && Date.now() >= startedAt + LOCAL_KLARO_REJECT_RETURN_FIXTURE_TTL_MS;
    if (localStorageMode === "expire" && !expired) return unavailable("return_capture_incomplete");
    const returnStorage = localStorageMode === "keep" ? [...localStorage, ...decisions] : localStorage;
    const browser = await requireWithinActionBoundary(() => chromium.launch(chromiumLaunchOptions({ headless: true })), deadline, signal, late => late.close());
    try {
      const context = await requireWithinActionBoundary(() => browser.newContext({ serviceWorkers: "block",
        storageState: { cookies, origins: [{ origin, localStorage: returnStorage }] } }), deadline, signal, late => late.close());
      const returnCookies = cookieExpiry ? await requireWithinActionBoundary(() => context.cookies(url), deadline, signal) : [];
      const page = await requireWithinActionBoundary(() => context.newPage(), deadline, signal);
      if (live) await requireWithinActionBoundary(() => installPublicNetworkGuardRoute(context, { signal }), deadline, signal);
      const liveDirty = live && url.endsWith("/dirty.html");
      const allowedAssets = live
        ? new Set(["journey.js", "klaro-0.7.21.js", "analytics.json", "nested-reject-v1.js",
          ...(liveDirty ? ["dirty-fixture-v2.js", "withdrawal-fixture-v1.js", "dirty-replay.json", "dirty-retained-withdrawal-v1.js"] : [])])
        : fixtureAssets;
      const observedAssets = live ? new Set(["analytics.json", ...(liveDirty ? ["dirty-replay.json"] : [])]) : activity;
      let blocked = false;
      await context.route("**/*", route => {
        const request = route.request();
        const target = new URL(request.url());
        const file = target.pathname.startsWith(KLARO_LOOPBACK_CANARY_PATH) ? target.pathname.slice(KLARO_LOOPBACK_CANARY_PATH.length) : "";
        if (!request.redirectedFrom() && target.origin === origin && (!live || request.method() === "GET") &&
            (request.isNavigationRequest() ? request.url() === url : allowedAssets.has(file) && !target.search && !target.hash)) {
          return live ? route.fallback() : route.continue();
        }
        blocked = true;
        return route.abort();
      });
      await page.addInitScript(() => {
        const state = { prompt: false };
        Object.defineProperty(window, "__localKlaroReturn", { value: state });
        new MutationObserver(() => {
          const prompt = document.querySelector("#klaro .cookie-notice, #klaro .cookie-modal, #klaro .cm-modal");
          if (prompt?.getClientRects().length) state.prompt = true;
        }).observe(document, { subtree: true, childList: true, attributes: true });
      });
      const requests = new Map<Request, Omit<ReturnRequest, "startedAtMs">>();
      page.on("request", request => {
        const file = new URL(request.url()).pathname.slice(KLARO_LOOPBACK_CANARY_PATH.length);
        const method = request.method();
        if (observedAssets.has(file) && request.url() === new URL(file, url).href &&
            request.frame() === page.mainFrame() && (method === "GET" || !live && method === "POST")) {
          if (requests.size >= 16) blocked = true;
          else requests.set(request, { resource: file as ReturnRequest["resource"], method, httpStatus: null });
        }
      });
      page.on("response", response => {
        const row = requests.get(response.request());
        if (row) row.httpStatus = response.status();
      });
      const response = await requireWithinActionBoundary(() => page.goto(url), deadline, signal);
      if (!response?.ok() || response.url() !== url || response.request().redirectedFrom()) return unavailable("return_capture_incomplete");
      const headers = await requireWithinActionBoundary(() => response.request().allHeaders(), deadline, signal);
      const deliveredCookies = (headers.cookie ?? "").split(/;\s*/).filter(row => row.startsWith(KLARO_LOOPBACK_CONSENT_COOKIE + "="));
      const deliveredCookieChoice = deliveredCookies.length === 1 ? savedChoice(deliveredCookies[0]!.slice(KLARO_LOOPBACK_CONSENT_COOKIE.length + 1)) : null;
      const start = await requireWithinActionBoundary(() => sample(page), deadline, signal);
      await requireWithinActionBoundary(() => page.waitForFunction(ms => performance.now() >= ms, LOCAL_KLARO_REJECT_RETURN_WINDOW_MS), deadline, signal);
      const end = await requireWithinActionBoundary(() => sample(page), deadline, signal);
      const promptObserved = await requireWithinActionBoundary(() => page.evaluate(() =>
        (window as Window & { __localKlaroReturn?: { prompt: boolean } }).__localKlaroReturn?.prompt), deadline, signal);
      const observedRequests = [...requests].map(([request, row]) => ({ ...row,
        startedAtMs: Math.floor(request.timing().startTime - start.timeOrigin) }));
      if (blocked || typeof promptObserved !== "boolean" || page.url() !== url || start.timeOrigin !== end.timeOrigin ||
          observedRequests.some(row => row.startedAtMs < 0)) return unavailable("return_capture_incomplete");
      const cookieExpired = expiresAtMs <= start.timeOrigin;
      if (cookieExpiry) {
        const retained = !cookieExpired;
        if (returnCookies.some(row => row.name === KLARO_LOOPBACK_CONSENT_COOKIE) !== retained ||
            deliveredCookies.length !== Number(retained) || deliveredCookieChoice !== (retained ? false : null) ||
            [start, end].some(snapshot => snapshot.cookie !== deliveredCookieChoice || snapshot.localStorageChoice !== null ||
              snapshot.fixtureDecision !== (retained ? "denied" : "undecided") || snapshot.manager !== false)) {
          return unavailable("return_capture_incomplete");
        }
      }
      const onReturn = expired ? "undecided" : "denied";
      if (localStorageMode && (deliveredCookies.length || [start, end].some(snapshot =>
        snapshot.fixtureDecision !== onReturn || snapshot.manager !== false ||
        snapshot.localStorageChoice !== (expired ? null : decisions[0]?.value)))) {
        return unavailable("return_capture_incomplete");
      }
      return localKlaroRejectReturnSchema.parse({ version, url, status: "completed", gapMs: Math.floor(start.timeOrigin - startedAt),
        windowMs: LOCAL_KLARO_REJECT_RETURN_WINDOW_MS, deliveredCookieChoice, promptObserved,
        ...(cookieExpiry ? { cookieExpiry: { savedChoice: "denied", expiresAtMs, onReturn: cookieExpired ? "expired" : "retained" } } : {}),
        ...(localStorageMode ? { localStorageChoice: { savedChoice: "denied", onReturn,
          ...(expired ? { fixtureTtlMs: LOCAL_KLARO_REJECT_RETURN_FIXTURE_TTL_MS } : {}) } } : {}),
        start: { cookie: start.cookie, manager: start.manager }, end: { cookie: end.cookie, manager: end.manager },
        analyticsKeyBefore: localStorage.some(row => row.name === key), analyticsKeyOnReturn: end.analyticsKey,
        requests: observedRequests.filter(row => row.startedAtMs < LOCAL_KLARO_REJECT_RETURN_WINDOW_MS),
      });
    } finally {
      await browser.close().catch(() => undefined);
    }
  } catch {
    return unavailable(signal.aborted ? "return_timeout" : "return_capture_incomplete");
  }
}
