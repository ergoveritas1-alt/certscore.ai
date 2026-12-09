import { AsyncLocalStorage } from "node:async_hooks";
import { lookup } from "node:dns/promises";
import { ERGOVERITAS_KLARO_CANARY_ROOT, ERGOVERITAS_NESTED_REJECT_ORIGIN, ERGOVERITAS_NESTED_REJECT_PATH, isErgoVeritasHomepageRejectPair, isErgoVeritasKlaroCanaryPage, isErgoVeritasKlaroChoiceCanaryPage, isKlaroLoopbackCanaryPage, isKlaroLoopbackHomepage, KLARO_LOOPBACK_CANARY_PATH, isLocalOneTrustRejectReturnPage, ONETRUST_LOOPBACK_RETURN_PATH, ONETRUST_LOOPBACK_RETURN_ASSET } from "@certscore/contracts";
import {
  PUBLIC_TARGET_POLICY_VERSION,
  assertPublicTargetHostname,
  classifyPublicTargetAddress,
} from "@website-signal-risk-scanner/shared";
import type { BrowserContext, Page, Request, Route } from "playwright";
import { isExactHttpsCrossPageRejectPair } from "@certscore/contracts";
import localVendorReplay from "./local-klaro-vendor-replay.json";

export const PUBLIC_NETWORK_GUARD_ERROR_CODE = "unsafe_target_blocked" as const;

const crawlRejectRoute = new AsyncLocalStorage<{ scanId: string; auditedUrl: string; rejectUrl: string }>();

/** Bind the already admitted crawl link to this worker call and its isolated browser. */
export function withCrawlRejectRoute<T>(scanId: string, auditedUrl: string, rejectUrl: string, run: () => Promise<T>) {
  if (!isExactHttpsCrossPageRejectPair(auditedUrl, rejectUrl)) throw new Error("Invalid crawl Reject route");
  return crawlRejectRoute.run({ scanId, auditedUrl, rejectUrl }, run);
}

export function localCrossPageRejectTarget(scanId: string | undefined, auditedUrl: string, env = process.env) {
  const crawl = crawlRejectRoute.getStore();
  if (crawl && crawl.scanId === scanId && crawl.auditedUrl === auditedUrl &&
      env.CERTSCORE_FULL_SITE_LOCAL_EXECUTION === "1" && env.CERTSCORE_V2_DAG_LAMBDA_SIMULATED === "true" &&
      env.NODE_ENV !== "production" && !env.AWS_LAMBDA_RUNTIME_API && publicNetworkGuardEnabled(env)) return crawl.rejectUrl;
  if (!scanId || env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID !== scanId ||
      env.CERTSCORE_FULL_SITE_LOCAL_EXECUTION !== "1" || env.NODE_ENV === "production" ||
      env.AWS_LAMBDA_RUNTIME_API || !env.CERTSCORE_LOCAL_CROSS_PAGE_REJECT_ROUTES ||
      env.CERTSCORE_LOCAL_CROSS_PAGE_REJECT_ROUTES.length > 8192) return;
  try {
    const routes: unknown = JSON.parse(env.CERTSCORE_LOCAL_CROSS_PAGE_REJECT_ROUTES);
    if (!Array.isArray(routes) || routes.length > 3) return;
    const pairs = routes.filter(route => route?.auditedUrl === auditedUrl);
    const target: unknown = pairs.length === 1 ? pairs[0].rejectUrl : undefined;
    if (typeof target === "string" && target.length <= 500 && isExactHttpsCrossPageRejectPair(auditedUrl, target)) return target;
  } catch { /* Invalid local route configuration must not authorize a visit. */ }
}

export type PublicNetworkGuardReason =
  | "invalid_url" | "unsupported_url" | "disallowed_hostname" | "non_public_literal"
  | "dns_resolution_failed" | "dns_no_answers" | "non_public_dns_answer" | "redirect_limit" | "unspecified";
const DNS_ERROR_CODES = ["EAI_AGAIN", "ENOTFOUND", "ETIMEOUT", "ESERVFAIL", "ECONNREFUSED", "ECANCELLED"] as const;
export type PublicNetworkGuardDiagnostic = Readonly<{
  version: "public_network_guard_failure.v1";
  reason: PublicNetworkGuardReason;
  resolverCode?: typeof DNS_ERROR_CODES[number] | "other";
}>;

export class PublicNetworkGuardError extends Error {
  readonly code = PUBLIC_NETWORK_GUARD_ERROR_CODE;
  readonly policyVersion = PUBLIC_TARGET_POLICY_VERSION;

  readonly diagnostic: PublicNetworkGuardDiagnostic;

  constructor(reason: PublicNetworkGuardReason = "unspecified", resolverCode?: string) {
    super("This target is not eligible for public website scanning.");
    this.name = "PublicNetworkGuardError";
    this.diagnostic = Object.freeze({ version: "public_network_guard_failure.v1", reason,
      ...(reason === "dns_resolution_failed" ? {
        resolverCode: DNS_ERROR_CODES.find(code => code === resolverCode) ?? "other",
      } : {}),
    });
  }
}

export type PublicNetworkResolver = (
  hostname: string,
) => Promise<readonly { address: string; family: number }[]>;

export function publicNetworkGuardEnabled(env: Record<string, string | undefined> = process.env) {
  if (env.CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE?.trim().toLowerCase() === "true") return true;
  if (env.NODE_TEST_CONTEXT) return false;
  return env.CERTSCORE_PUBLIC_NETWORK_GUARD_DISABLED?.trim().toLowerCase() !== "true";
}

function localKlaroScanEnabled(env: NodeJS.ProcessEnv) {
  return env.NODE_ENV !== "production" && !env.AWS_LAMBDA_RUNTIME_API &&
    env.CERTSCORE_V2_DAG_LAMBDA_SIMULATED === "true" && env.CERTSCORE_FULL_SITE_LOCAL_EXECUTION === "1" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID ?? "");
}

/** Isolated local simulator only. */
export function localLiveKlaroEnabled(env = process.env) {
  return localKlaroScanEnabled(env) && env.CERTSCORE_FULL_SITE_KLARO_LIVE_FIXTURES === "1";
}

export function localLiveKlaroAuditRejectEnabled(env = process.env) {
  return localKlaroScanEnabled(env) && publicNetworkGuardEnabled(env) &&
    env.CERTSCORE_LOCAL_LIVE_AUDIT_REJECT === "1" &&
    env.CERTSCORE_LOCAL_LIVE_VENDOR_REPLAY_SCAN_ID === env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID;
}

export function isScopedLiveKlaroChoiceVisit(url: string, scanId: string | undefined, env = process.env) {
  return localLiveKlaroEnabled(env) && publicNetworkGuardEnabled(env) && !!scanId &&
    scanId === env.CERTSCORE_LOCAL_LIVE_KLARO_CHOICE_SCAN_ID &&
    scanId === env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID && isErgoVeritasKlaroChoiceCanaryPage(url);
}

export function localKlaroFixtureOrigin(env = process.env) {
  const value = env.CERTSCORE_FULL_SITE_KLARO_FIXTURE_ORIGIN;
  const http = value && /^http:\/\/127\.0\.0\.1:\d+$/.test(value);
  const https = env.CERTSCORE_LOCAL_KLARO_TRUSTED_HTTPS === "1" && value && /^https:\/\/(127\.0\.0\.1|localhost):\d+$/.test(value);
  if (!localKlaroScanEnabled(env) || localLiveKlaroEnabled(env) ||
    !value || (!http && !https) || !URL.canParse(value) || new URL(value).origin !== value) return;
  return value;
}

function localOneTrustFixtureOrigin(env = process.env) {
  const value = env.CERTSCORE_LOCAL_ONETRUST_FIXTURE_ORIGIN;
  if (!localKlaroScanEnabled(env) || !publicNetworkGuardEnabled(env) ||
      env.CERTSCORE_LOCAL_REJECT_RETURN_SCAN_ID !== env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID ||
      !value || !/^http:\/\/127\.0\.0\.1:\d+$/.test(value) || !URL.canParse(value) || new URL(value).origin !== value) return;
  return value;
}

export function isScopedLocalOneTrustRejectReturn(url: string, scanId?: string, env = process.env) {
  return !!scanId && scanId === env.CERTSCORE_LOCAL_REJECT_RETURN_SCAN_ID &&
    isLocalOneTrustRejectReturnPage(url) && new URL(url).origin === localOneTrustFixtureOrigin(env);
}

const fixtureAssets = ["journey.js", "klaro-0.7.21.js", "analytics.json", "privacy-policy.html"];
const localSecurityFixtureFiles = ["runtime-transport-report-only.html", "local-csp-marker.svg"];
export const LIVE_KLARO_DIRTY_ASSETS = ["dirty-fixture.js", "dirty-fixture-v2.js", "dirty-replay.json", "withdrawal-fixture-v1.js",
  "dirty-retained-withdrawal-v1.js"] as const;
const fixtureCrawlerFiles = ["/robots.txt", "/sitemap.xml"];
const liveKlaroOrigin = new URL(ERGOVERITAS_KLARO_CANARY_ROOT).origin;
const ergoVeritasHomepageOrigins = new Set([liveKlaroOrigin, "https://ergoveritas.com"]);
const homepagePolicyPaths = new Set(["/privacy", "/privacy/", "/privacy/index.html", "/privacy.html", "/privacy-policy.html"]);

function isLocalLiveNestedAsset(url: URL, env = process.env) {
  if (!localLiveKlaroEnabled(env) || !env.CERTSCORE_LOCAL_ERGOVERITAS_NESTED_SCAN_ID ||
      env.CERTSCORE_LOCAL_ERGOVERITAS_NESTED_SCAN_ID !== env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID ||
      !/^[a-f0-9]{64}$/.test(env.CERTSCORE_LOCAL_ERGOVERITAS_NESTED_PROOF ?? "") || url.search || url.hash) return false;
  if (url.href === ERGOVERITAS_KLARO_CANARY_ROOT + "nested-reject-v1.js") return true;
  if (!url.pathname.startsWith(ERGOVERITAS_NESTED_REJECT_PATH)) return false;
  const path = url.pathname.slice(ERGOVERITAS_NESTED_REJECT_PATH.length);
  return url.origin === liveKlaroOrigin && /^(analytics|earlier-analytics|quiet-analytics)-parent\.html$/.test(path) ||
    url.origin === ERGOVERITAS_NESTED_REJECT_ORIGIN &&
    /^(?:(analytics|earlier-analytics|quiet-analytics)-frame\.html|analytics-frame\.js|(?:earlier-)?analytics\.json)$/.test(path);
}

export function isLocalErgoVeritasHomepage(url: string) {
  return localLiveKlaroEnabled() && process.env.CERTSCORE_FULL_SITE_KLARO_HOMEPAGE === "1" &&
    [...ergoVeritasHomepageOrigins].some(origin => url === origin + "/");
}

export function isLocalErgoVeritasHomepageReject(auditedUrl: string, rejectUrl: string, scanId?: string) {
  return process.env.CERTSCORE_FULL_SITE_KLARO_HOMEPAGE_REJECT === "1" &&
    scanId === process.env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID &&
    isLocalErgoVeritasHomepage(auditedUrl) && isErgoVeritasHomepageRejectPair(auditedUrl, rejectUrl);
}

function isLocalErgoVeritasHomepageResource(target: URL) {
  return ergoVeritasHomepageOrigins.has(target.origin) && !target.hash &&
    isLocalErgoVeritasHomepage(target.origin + "/") &&
    ((target.pathname.startsWith("/assets/") || target.pathname === "/favicon.ico") ||
      (!target.search && (target.pathname === "/" || fixtureCrawlerFiles.includes(target.pathname) ||
        homepagePolicyPaths.has(target.pathname))));
}

export function isLocalKlaroFixtureHomepage(url: string) {
  return process.env.CERTSCORE_FULL_SITE_KLARO_LOOPBACK_HOMEPAGE === "1" &&
    isKlaroLoopbackHomepage(url) && new URL(url).origin === localKlaroFixtureOrigin();
}

export function isLocalKlaroScanTarget(url: string) {
  return isLocalKlaroFixtureHomepage(url) || isLocalErgoVeritasHomepage(url) || localLiveKlaroEnabled() && isErgoVeritasKlaroCanaryPage(url) ||
    isKlaroLoopbackCanaryPage(url) && new URL(url).origin === localKlaroFixtureOrigin();
}

export async function assertPublicNetworkUrl(
  input: string | URL,
  options: { resolver?: PublicNetworkResolver; signal?: AbortSignal | null } = {},
) {
  options.signal?.throwIfAborted();
  let target: URL;
  try {
    target = input instanceof URL ? input : new URL(input);
  } catch {
    throw new PublicNetworkGuardError("invalid_url");
  }
  if ((target.protocol !== "http:" && target.protocol !== "https:") || target.username || target.password) {
    throw new PublicNetworkGuardError("unsupported_url");
  }
  const oneTrustOrigin = localOneTrustFixtureOrigin();
  if (oneTrustOrigin) {
    if (target.origin === oneTrustOrigin && !target.search && !target.hash &&
        (isLocalOneTrustRejectReturnPage(target.href) || target.pathname === ONETRUST_LOOPBACK_RETURN_PATH + ONETRUST_LOOPBACK_RETURN_ASSET))
      return target;
    throw new PublicNetworkGuardError("disallowed_hostname");
  }
  const fixtureOrigin = localKlaroFixtureOrigin();
  if (fixtureOrigin) {
    if (fixtureOrigin.startsWith("https:") && process.env.CERTSCORE_FULL_SITE_KLARO_LOOPBACK_HOMEPAGE === "1" &&
        target.href === fixtureOrigin.replace("https:", "http:") + "/") return target;
    if (target.origin === fixtureOrigin && !target.search && !target.hash &&
      (isLocalKlaroFixtureHomepage(target.href) || isKlaroLoopbackCanaryPage(target.href) || fixtureCrawlerFiles.includes(target.pathname) ||
        (process.env.CERTSCORE_FULL_SITE_KLARO_SECURITY_FIXTURE === "1" &&
          localSecurityFixtureFiles.some(file => target.pathname === KLARO_LOOPBACK_CANARY_PATH + file)) ||
        [...fixtureAssets, ...LIVE_KLARO_DIRTY_ASSETS, "replay.json"].some(file => target.pathname === KLARO_LOOPBACK_CANARY_PATH + file))) return target;
    throw new PublicNetworkGuardError("disallowed_hostname");
  }
  if (localLiveKlaroEnabled() && !isErgoVeritasKlaroCanaryPage(target.href) &&
    !isLocalLiveNestedAsset(target) &&
    target.href !== ERGOVERITAS_KLARO_CANARY_ROOT + "nested-reject-v1.js" &&
    !isLocalErgoVeritasHomepageResource(target) &&
    ![...fixtureAssets, ...LIVE_KLARO_DIRTY_ASSETS].some(file => target.href === ERGOVERITAS_KLARO_CANARY_ROOT + file) &&
    !fixtureCrawlerFiles.some(file => target.href === liveKlaroOrigin + file)) {
    throw new PublicNetworkGuardError("disallowed_hostname");
  }
  let hostname: string;
  try {
    hostname = assertPublicTargetHostname(target.hostname);
  } catch {
    throw new PublicNetworkGuardError("disallowed_hostname");
  }
  const literal = classifyPublicTargetAddress(hostname);
  if (literal.family !== null) {
    if (!literal.public) throw new PublicNetworkGuardError("non_public_literal");
    return target;
  }
  let answers: readonly { address: string; family: number }[];
  try {
    answers = await abortableNetworkValidation((options.resolver ?? defaultResolver)(hostname), options.signal);
  } catch (error) {
    options.signal?.throwIfAborted();
    // Retain only a bounded code; resolver messages may contain target details.
    const code = error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : undefined;
    throw new PublicNetworkGuardError("dns_resolution_failed", code);
  }
  options.signal?.throwIfAborted();
  if (answers.length === 0) throw new PublicNetworkGuardError("dns_no_answers");
  if (answers.some(({ address }) => !classifyPublicTargetAddress(address).public)) {
    throw new PublicNetworkGuardError("non_public_dns_answer");
  }
  return target;
}

export async function installPublicNetworkGuardRoute(
  context: BrowserContext | Page,
  options: {
    resolver?: PublicNetworkResolver;
    env?: Record<string, string | undefined>;
    signal?: AbortSignal;
    /** Internal diagnostics only; observer errors must never alter enforcement. */
    onRequestPhase?: (request: Request, phase: "validation_pending" | "validated" | "denied", diagnostic?: PublicNetworkGuardDiagnostic) => void;
  } = {},
) {
  if (!publicNetworkGuardEnabled(options.env)) return;
  const notify = (route: Route, phase: "validation_pending" | "validated" | "denied", diagnostic?: PublicNetworkGuardDiagnostic) => {
    try { options.onRequestPhase?.(route.request(), phase, diagnostic); } catch { /* Diagnostics are not policy. */ }
  };
  const cache = new Map<string, Promise<void>>();
  const fixtureOrigin = localKlaroFixtureOrigin();
  const exactFixtureScope = fixtureOrigin || localLiveKlaroEnabled();
  const replayPages = fixtureOrigin?.startsWith("https:") && process.env.CERTSCORE_LOCAL_KLARO_VENDOR_REPLAY !== "0" &&
    process.env.CERTSCORE_LOCAL_INDIVIDUAL_SELECTION_SCAN_ID === process.env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID
    ? [fixtureOrigin + "/", ...["dirty.html", "clean.html"].map(file => fixtureOrigin + KLARO_LOOPBACK_CANARY_PATH + file)]
    : [];
  const replayUrls = new Set<string>(replayPages.length ? Object.values(localVendorReplay) : []);
  if (replayPages.length) {
    await context.addInitScript(`(({ pages, urls }) => {
      if (window !== window.top || !pages.includes(location.href)) return;
      Object.defineProperty(window, "__certscoreReplayVendor", {
        value: event => {
          if (!Object.hasOwn(urls, event)) return;
          void fetch(urls[event], {
            mode: "cors", credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
          }).catch(() => {});
        },
      });
    })(${JSON.stringify({ pages: replayPages, urls: localVendorReplay })});`);
  }
  const cleanPage = fixtureOrigin && fixtureOrigin + KLARO_LOOPBACK_CANARY_PATH + "clean.html";
  const badgeUrl = fixtureOrigin && fixtureOrigin.replace(/\/\/(127\.0\.0\.1|localhost):/, (_, host) =>
    host === "localhost" ? "//127.0.0.1:" : "//localhost:") + "/fixture-resources/ergo-status/availability.svg";
  await context.route("**/*", async (route: Route) => {
    const url = route.request().url();
    notify(route, "validation_pending");
    let origin: string;
    try {
      origin = new URL(url).origin;
    } catch {
      notify(route, "denied", new PublicNetworkGuardError("invalid_url").diagnostic);
      await route.abort("blockedbyclient");
      return;
    }
    if (replayUrls.has(url)) {
      const request = route.request();
      const frame = request.serviceWorker() ? null : request.frame();
      if (options.signal?.aborted || request.method() !== "GET" || request.resourceType() !== "fetch" ||
          request.redirectedFrom() || !frame || frame.parentFrame() || !replayPages.includes(frame.url())) {
        notify(route, "denied", new PublicNetworkGuardError("disallowed_hostname").diagnostic);
        await route.abort("blockedbyclient");
        return;
      }
      // Respond inside Chromium. These vendor URLs must never reach live DNS or servers.
      notify(route, "validated");
      await route.fulfill({ status: 204, headers: {
        "access-control-allow-origin": fixtureOrigin!,
        "cache-control": "no-store",
        "x-certscore-fixture": "synthetic-vendor-replay",
      } });
      return;
    }
    if (url === badgeUrl && route.request().resourceType() === "image" &&
        route.request().method() === "GET" && !route.request().redirectedFrom() &&
        route.request().frame().url() === cleanPage && !options.signal?.aborted) {
      notify(route, "validated");
      await route.fallback();
      return;
    }
    const cacheKey = exactFixtureScope ? url : origin;
    let validation = cache.get(cacheKey);
    if (!validation) {
      validation = assertPublicNetworkUrl(url, { resolver: options.resolver, signal: options.signal }).then(() => undefined);
      cache.set(cacheKey, validation);
    }
    let validated = false;
    try {
      await validation;
      options.signal?.throwIfAborted();
      validated = true;
      notify(route, "validated");
      await route.fallback();
    } catch (error) {
      if (!validated) notify(route, "denied", error instanceof PublicNetworkGuardError ? error.diagnostic : undefined);
      cache.delete(cacheKey);
      await route.abort("blockedbyclient").catch(() => undefined);
    }
  });
}

export async function guardedPublicFetch(
  input: string | URL,
  init: RequestInit = {},
  options: {
    env?: Record<string, string | undefined>;
    fetchImpl?: typeof fetch;
    maxRedirects?: number;
    /** Return a redirect without opening its destination. Default remains guarded follow. */
    returnRedirectResponse?: boolean;
    resolver?: PublicNetworkResolver;
  } = {},
) {
  const fetchImpl = options.fetchImpl ?? fetch;
  let target = input instanceof URL ? input : new URL(input);
  const maxRedirects = Math.max(0, Math.min(options.maxRedirects ?? 5, 10));
  for (let redirectCount = 0; ; redirectCount += 1) {
    if (publicNetworkGuardEnabled(options.env)) {
      await assertPublicNetworkUrl(target, { resolver: options.resolver, signal: init.signal });
    }
    init.signal?.throwIfAborted();
    const response = await fetchImpl(target, { ...init, redirect: "manual" });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    if (options.returnRedirectResponse) return response;
    const location = response.headers.get("location");
    if (!location || redirectCount >= maxRedirects) {
      await response.body?.cancel().catch(() => undefined);
      throw new PublicNetworkGuardError("redirect_limit");
    }
    await response.body?.cancel().catch(() => undefined);
    target = new URL(location, target);
  }
}

/** Coalesce only simultaneous lookups, never cache an authorization or a settled answer. */
export function createInFlightPublicNetworkResolver(resolver: PublicNetworkResolver): PublicNetworkResolver {
  const pending = new Map<string, ReturnType<PublicNetworkResolver>>();
  return hostname => {
    const existing = pending.get(hostname);
    if (existing) return existing;
    const work = resolver(hostname).finally(() => { if (pending.get(hostname) === work) pending.delete(hostname); });
    if (pending.size < 2000) pending.set(hostname, work);
    return work;
  };
}

// Simulated lanes share a process. Repeated DNS calls for a shared CDN must not
// crowd the native resolver pool while other policy/CMP hosts wait to resolve.
const defaultResolver = createInFlightPublicNetworkResolver(hostname => lookup(hostname, { all: true, verbatim: true }));

/** Stop awaiting DNS at the caller's existing deadline; late answers cannot open a request. */
function abortableNetworkValidation<T>(work: Promise<T>, signal?: AbortSignal | null): Promise<T> {
  if (!signal) return work;
  return new Promise((resolve, reject) => {
    const abort = () => {
      signal.removeEventListener("abort", abort);
      reject(signal.reason ?? new DOMException("Network validation aborted", "AbortError"));
    };
    signal.addEventListener("abort", abort, { once: true });
    // Install both handlers even after cancellation: native lookup cannot be
    // cancelled and a late resolver failure must not become an unhandled rejection.
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
    if (signal.aborted) abort();
  });
}
