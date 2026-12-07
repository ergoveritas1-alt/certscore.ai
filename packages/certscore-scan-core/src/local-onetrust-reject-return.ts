import { setTimeout as delay } from "node:timers/promises";
import { chromium, type BrowserContext, type Page, type Request } from "playwright";
import {
  LOCAL_KLARO_REJECT_RETURN_GAP_MS as gapMs, LOCAL_KLARO_REJECT_RETURN_WINDOW_MS as windowMs,
  ONETRUST_LOOPBACK_RETURN_ASSET, localOneTrustRejectReturnSchema, type LocalOneTrustRejectReturn,
} from "@certscore/contracts";
import { requireWithinActionBoundary } from "./action-operation-boundary.js";
import { parseOneTrustCookieGroups } from "./onetrust-consent-state.js";
import { chromiumLaunchOptions } from "./playwright-runtime.js";
import { installPublicNetworkGuardRoute, isScopedLocalOneTrustRejectReturn } from "./public-network-guard.js";

export const localOneTrustRejectCookie = "groups=C0001:1,C0002:0,C0004:0&interactionCount=1";
const version = "local_onetrust_reject_return.v1" as const;
const decisionCookie = "OptanonConsent";
const closedCookie = "OptanonAlertBoxClosed";
const prompt = "#onetrust-banner-sdk";
const storageKey = "optional-analytics";
type StorageState = Awaited<ReturnType<BrowserContext["storageState"]>>;
type ReturnRequest = Extract<LocalOneTrustRejectReturn, { status: "completed" }>["requests"][number];

function cookieValue(header: string, name: string) {
  const rows = header.split(/;\s*/).filter(row => row.startsWith(name + "="));
  return rows.length === 1 ? rows[0]!.slice(name.length + 1) : undefined;
}

function rejectsOptionalGroups(value: string | undefined) {
  if (!value || new URLSearchParams(value).get("interactionCount") !== "1") return false;
  const groups = parseOneTrustCookieGroups(value);
  return groups?.size === 3 && groups.get("C0001") === true &&
    groups.get("C0002") === false && groups.get("C0004") === false;
}

function sample(page: Page) {
  return page.evaluate(({ prompt, storageKey }) => {
    const runtime = window as Window & { OnetrustActiveGroups?: string; __localOneTrustReturn?: { promptSeen: boolean } };
    return { timeOrigin: performance.timeOrigin, cookie: document.cookie,
      activeGroups: runtime.OnetrustActiveGroups?.split(",").filter(Boolean),
      promptObserved: runtime.__localOneTrustReturn?.promptSeen || !!document.querySelector(prompt)?.getClientRects().length,
      analyticsKey: localStorage.getItem(storageKey) !== null };
  }, { prompt, storageKey });
}

export async function runLocalOneTrustRejectReturn(url: string, state: StorageState, callerSignal: AbortSignal,
  scanId: string): Promise<LocalOneTrustRejectReturn> {
  if (!isScopedLocalOneTrustRejectReturn(url, scanId)) throw new Error("Unbound localhost OneTrust return target");
  const unavailable = (reason: Extract<LocalOneTrustRejectReturn, { status: "unavailable" }>["reason"]): LocalOneTrustRejectReturn =>
    ({ version, url, status: "unavailable", reason });
  const { origin, hostname } = new URL(url);
  const cookies = state.cookies.filter(cookie => cookie.domain === hostname && cookie.path === "/" &&
    (cookie.name === decisionCookie || cookie.name === closedCookie));
  const saved = cookies.find(cookie => cookie.name === decisionCookie);
  const closed = cookies.find(cookie => cookie.name === closedCookie);
  if (cookies.length !== 2 || !rejectsOptionalGroups(saved?.value) || !closed?.value ||
      cookies.some(cookie => cookie.expires <= Date.now() / 1000)) return unavailable("saved_choice_unavailable");
  const localStorage = state.origins.find(row => row.origin === origin)?.localStorage.filter(row => row.name === storageKey) ?? [];
  const startedAt = Date.now();
  const budget = gapMs + 18_000;
  const signal = AbortSignal.any([callerSignal, AbortSignal.timeout(budget)]);
  const within = <T>(step: () => Promise<T>, clean?: (value: T) => Promise<void>) =>
    requireWithinActionBoundary(step, startedAt + budget, signal, clean);
  try {
    await delay(gapMs, undefined, { signal });
    const browser = await within(() => chromium.launch(chromiumLaunchOptions({ headless: true })), value => value.close());
    try {
      const context = await within(() => browser.newContext({
        serviceWorkers: "block", storageState: { cookies, origins: [{ origin, localStorage }] },
      }), value => value.close());
      await within(() => installPublicNetworkGuardRoute(context));
      const analyticsUrl = new URL(ONETRUST_LOOPBACK_RETURN_ASSET, url).href;
      let blocked = false;
      await within(() => context.route("**/*", route => {
        const request = route.request();
        if (!request.redirectedFrom() && request.method() === "GET" &&
            request.url() === (request.isNavigationRequest() ? url : analyticsUrl)) return route.fallback();
        blocked = true;
        return route.abort();
      }));
      const page = await within(() => context.newPage());
      await within(() => page.addInitScript(({ prompt, windowMs }) => {
        const state = { promptSeen: false };
        Object.defineProperty(window, "__localOneTrustReturn", { value: state });
        const check = () => {
          if (performance.now() < windowMs && document.querySelector(prompt)?.getClientRects().length) state.promptSeen = true;
        };
        new MutationObserver(check).observe(document, { childList: true, subtree: true, attributes: true });
      }, { prompt, windowMs }));
      const requests = new Map<Request, Omit<ReturnRequest, "startedAtMs">>();
      page.on("request", request => {
        if (request.url() !== analyticsUrl || request.method() !== "GET") return;
        if (requests.size >= 16 || request.frame() !== page.mainFrame()) blocked = true;
        else requests.set(request, { resource: ONETRUST_LOOPBACK_RETURN_ASSET, method: "GET", httpStatus: null });
      });
      page.on("response", response => {
        const row = requests.get(response.request());
        if (row) row.httpStatus = response.status();
      });
      const response = await within(() => page.goto(url));
      if (!response?.ok() || response.url() !== url || response.request().redirectedFrom()) return unavailable("return_capture_incomplete");
      const headers = await within(() => response.request().allHeaders());
      const readbackMatches = (header: string) =>
        cookieValue(header, decisionCookie) === saved!.value && cookieValue(header, closedCookie) === closed.value;
      const start = await within(() => sample(page));
      await within(() => page.waitForFunction(ms => performance.now() >= ms, windowMs));
      const end = await within(() => sample(page));
      const rows = [...requests].map(([request, row]) => ({
        ...row, startedAtMs: Math.floor(request.timing().startTime - start.timeOrigin),
      }));
      if (blocked || page.url() !== url || start.timeOrigin !== end.timeOrigin ||
          !readbackMatches(headers.cookie ?? "") || [start, end].some(snapshot =>
            !readbackMatches(snapshot.cookie) || snapshot.activeGroups?.join(",") !== "C0001") ||
          rows.some(row => row.startedAtMs < 0)) return unavailable("return_capture_incomplete");
      return localOneTrustRejectReturnSchema.parse({
        version, url, status: "completed", gapMs: Math.floor(start.timeOrigin - startedAt), windowMs, deliveredCookieChoice: false,
        start: { cookie: false, manager: false }, end: { cookie: false, manager: false },
        promptObserved: start.promptObserved || end.promptObserved,
        analyticsKeyBefore: localStorage.length > 0, analyticsKeyOnReturn: end.analyticsKey,
        requests: rows.filter(row => row.startedAtMs < windowMs),
      });
    } finally {
      await browser.close().catch(() => undefined);
    }
  } catch {
    return unavailable(signal.aborted ? "return_timeout" : "return_capture_incomplete");
  }
}
