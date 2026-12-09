import { jsonResourceLabel } from "./json-resource-label.js";
import { setTimeout as delay } from "node:timers/promises";
import { choiceRequestRole, ERGOVERITAS_KLARO_AUDIT_ROOT, type PostAcceptWithdrawal } from "@certscore/contracts";
import { resolveCanonicalVendor } from "@certscore/vendor-resolver";
import type { Frame, Locator, Page, Request, Response } from "playwright";
import { requireWithinActionBoundary } from "./action-operation-boundary.js";
import { captureKlaroConfiguration, captureRenderedKlaroStorage, decodeKlaroServiceDecision, findKlaroConsentCookie, renderedKlaroStorageDecision } from "./klaro-consent-state.js";
import { captureOneTrustBaseline, verifyOneTrustCookieDecision } from "./onetrust-consent-state.js";
import { isWithdrawalTrackingPurpose } from "./withdrawal-eligibility.js";
import { localLiveKlaroAuditRejectEnabled } from "./public-network-guard.js";
import { localSyntheticCollectors, type SyntheticCollectorPurpose } from "./local-synthetic-collectors.js";

const actionBudgetMs = 3_000;
const observationMs = 8_000;
const extensionMs = 2_000;
const readbackReserveMs = 350;
export const withdrawalContinuationBudgetMs = actionBudgetMs + observationMs + extensionMs + readbackReserveMs;
const reopenLabel = /^(cookie settings|cookie preferences|manage (cookie )?preferences|privacy settings)$/i;
const rejectLabel = /^(reject( all)?|decline( all)?|deny( all)?|reject optional cookies|use (only )?necessary cookies)$/i;

export function unavailableWithdrawal(reason: NonNullable<PostAcceptWithdrawal["reason"]>): PostAcceptWithdrawal {
  return { version: "certscore.post_accept_withdrawal.v1", status: "unavailable", reason, requests: [] };
}

function trackingRequest(request: Request, auditFixture: boolean, syntheticCollectors: ReadonlyMap<string, SyntheticCollectorPurpose>) {
  const resourceType = request.resourceType();
  if (!["fetch", "xhr", "beacon", "ping", "image"].includes(resourceType)) return;
  const url = new URL(request.url());
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return;
  const role = choiceRequestRole(url.href, request.method(), resourceType);
  if (role === "tag_library") return;
  const synthetic = (resourceType === "fetch" || resourceType === "xhr") && request.method() === "GET"
    ? syntheticCollectors.get(url.href) : undefined;
  const purpose = resolveCanonicalVendor({
    type: "request", url: url.href, sourceScanner: "post_accept_observer",
    scenario: "accept_all_flow", consentStateAtTime: "post_accept", matchSource: "network_request",
  }).observation?.purpose;
  const fixturePurpose = auditFixture && resourceType === "fetch" && request.method() === "GET"
    ? url.href === ERGOVERITAS_KLARO_AUDIT_ROOT + "dirty-replay.json" ? "session_replay"
      : url.href === ERGOVERITAS_KLARO_AUDIT_ROOT + "analytics.json" ? "analytics" : undefined
    : undefined;
  const classified = synthetic ?? (isWithdrawalTrackingPurpose(purpose) ? purpose
    : role === "advertising" || role === "analytics" ? role : fixturePurpose);
  if (!classified || resourceType === "image" && role !== "advertising" && role !== "analytics") return;
  return { purpose: classified, resource: (url.origin + url.pathname).slice(0, 500), method: request.method(),
    ...(synthetic ? { simulated: true as const } : {}) };
}

export async function observePostAcceptWithdrawal(page: Page, url: string, cmp: "klaro" | "onetrust",
  signal: AbortSignal, onReady?: () => void, localSimulationScanId?: string): Promise<PostAcceptWithdrawal> {
  const startedAtMs = Date.now();
  const actionDeadline = startedAtMs + actionBudgetMs;
  const navigation = new AbortController();
  const combined = AbortSignal.any([signal, navigation.signal]);
  const action = <T>(run: () => Promise<T>) => requireWithinActionBoundary(run, actionDeadline, combined);
  const context = page.context();
  const auditFixture = url === ERGOVERITAS_KLARO_AUDIT_ROOT + "dirty.html" && localLiveKlaroAuditRejectEnabled();
  const syntheticCollectors = localSyntheticCollectors(localSimulationScanId, url);
  const cookieSelector = cmp === "klaro"
    ? 'button[type="button"]:not(form button)' : 'button#ot-sdk-btn:not(form button)';
  const panel = page.locator(cmp === "klaro" ? ".klaro #klaro-cookie-modal, .klaro #cookieScreen.cookie-modal .cm-modal.cm-klaro" : "#onetrust-pc-sdk");
  const rejectSelector = cmp === "klaro" ? "button.cm-btn-decline" : "button.ot-pc-refuse-all-handler";
  const click = async (control: Locator) => {
    if (page.url() !== url || !await action(() => control.isVisible()) || !await action(() => control.isEnabled())) return false;
    await action(() => control.click({ timeout: Math.max(1, actionDeadline - Date.now()) }));
    return true;
  };
  const onNavigation = (frame: Frame) => { if (frame === page.mainFrame()) navigation.abort(); };
  let receipt: PostAcceptWithdrawal = { ...unavailableWithdrawal("accept_readback_missing"), cmp, startedAtMs };
  type RequestRow = PostAcceptWithdrawal["requests"][number] & {
    responseAtMs?: number; finishedAtMs?: number; failed?: boolean; syntheticResponseVerified?: boolean;
  };
  const rows = new Map<Request, RequestRow>();
  const unclassified = new Map<Request, { startedAtMs: number; json?: boolean; finishedAtMs?: number }>();
  const origin = new URL(url).origin;
  let truncated = false;
  const onRequest = (request: Request) => {
    try {
      if (!receipt.confirmedAtMs || request.redirectedFrom() || request.frame() !== page.mainFrame() || page.url() !== url) return;
      const startedAt = Math.floor(request.timing().startTime);
      // Playwright may not have request timing until the response arrives.
      const startedAtMs = startedAt > 0 ? startedAt : Date.now();
      if (startedAtMs < receipt.confirmedAtMs) return;
      const tracking = trackingRequest(request, auditFixture, syntheticCollectors);
      if (!tracking) {
        if ((request.resourceType() === "fetch" || request.resourceType() === "xhr") &&
            request.method() === "GET" && new URL(request.url()).origin === origin && unclassified.size < 24) {
          unclassified.set(request, { startedAtMs });
        }
        return;
      }
      if (rows.size >= 24) { truncated = true; return; }
      rows.set(request, { ...tracking, startedAtMs, awaitingResponseAtEnd: true });
    } catch { /* Workers or malformed URLs are outside this main-document observation. */ }
  };
  const onResponse = (response: Response) => {
    const candidate = unclassified.get(response.request());
    if (candidate) candidate.json = response.ok() && !response.fromServiceWorker() &&
      /^application\/json(?:\s*;|$)/i.test(response.headers()["content-type"] ?? "");
    const row = rows.get(response.request());
    if (row) {
      row.responseAtMs = Date.now();
      row.httpStatus = response.status();
      if (row.simulated) row.syntheticResponseVerified = !response.fromServiceWorker() &&
        /^application\/json(?:\s*;|$)/i.test(response.headers()["content-type"] ?? "");
    }
  };
  const onDone = (request: Request) => { const row = rows.get(request) ?? unclassified.get(request); if (row) row.finishedAtMs = Date.now(); };
  const onFailure = (request: Request) => {
    const row = rows.get(request);
    if (row) { row.failed = true; row.finishedAtMs = Date.now(); }
  };
  page.on("framenavigated", onNavigation);
  page.on("request", onRequest);
  page.on("response", onResponse);
  page.on("requestfinished", onDone);
  page.on("requestfailed", onFailure);
  try {
    const klaroConfig = cmp === "klaro" ? await action(() => captureKlaroConfiguration(page, true)) : undefined;
    const klaroStorage = cmp === "klaro" && !klaroConfig ? await action(() => captureRenderedKlaroStorage(page)) : undefined;
    const oneTrust = cmp === "onetrust" ? await action(() => captureOneTrustBaseline(context, page)) : undefined;
    const readDecision = async (initial = false) => {
      if (oneTrust?.status === "verified") {
        return (await verifyOneTrustCookieDecision(context, page, oneTrust, undefined, { readOnlyCurrent: initial }))?.decision;
      }
      if (klaroStorage) {
        const current = initial ? klaroStorage : await captureRenderedKlaroStorage(page);
        if (current?.documentUrl !== url ||
            JSON.stringify(current.configuration) !== JSON.stringify(klaroStorage.configuration)) return;
        return renderedKlaroStorageDecision(current);
      }
      if (!klaroConfig) return;
      const [current, cookies] = await Promise.all([captureKlaroConfiguration(page, true), context.cookies(url)]);
      if (page.url() !== url || JSON.stringify(current) !== JSON.stringify(klaroConfig)) return;
      const cookie = findKlaroConsentCookie(cookies, url, klaroConfig);
      return cookie ? decodeKlaroServiceDecision(cookie.value, klaroConfig) : undefined;
    };
    if (page.url() !== url || await action(() => readDecision(true)) !== "granted") return receipt;
    receipt.reason = "preferences_unavailable";
    const reopen = page.locator(cookieSelector).and(page.getByRole("button", { name: reopenLabel }));
    if (!await action(() => reopen.isVisible()) || !await action(() => reopen.isEnabled())) {
      return { ...receipt, reason: "preferences_unavailable" };
    }
    try { onReady?.(); } catch { /* Progress reporting cannot change the observed evidence. */ }
    if (!await click(reopen)) return { ...receipt, reason: "preferences_unavailable" };
    await action(() => panel.waitFor({ state: "visible", timeout: Math.max(1, actionDeadline - Date.now()) }));
    let reject = panel.locator(rejectSelector).and(panel.getByRole("button", { name: rejectLabel }));
    if (klaroConfig && !await action(() => reject.count())) {
      // Confirmed Klaro visits can expose the all-services switch and Save in place of Reject.
      const switchAll = panel.locator('input[type="checkbox"]#purpose-item-disableAll');
      if (await action(() => switchAll.count()) !== 1 || !await action(() => switchAll.isChecked())) return receipt;
      if (!await click(panel.locator('label[for="purpose-item-disableAll"]'))) return receipt;
      const services = panel.locator('input[type="checkbox"][id^="service-item-"]');
      const matchesDisabledChoice = await action(() => services.evaluateAll((inputs, expected) =>
        inputs.length === expected.length && expected.every(({ name, required }) => inputs.some(input =>
          input instanceof HTMLInputElement && input.id === "service-item-" + name && input.checked === required)),
      klaroConfig.services));
      if (!matchesDisabledChoice) return receipt;
      reject = panel.locator("button.cm-btn-accept").and(panel.getByRole("button", { name: /^(save|save choices)$/i }));
    }
    // Wait only for this exact preferences-panel control. Never fall back to a generic Reject.
    await action(() => reject.waitFor({ state: "visible", timeout: Math.max(1, actionDeadline - Date.now()) }));
    if (combined.aborted || page.url() !== url) return { ...receipt, reason: "document_changed" };
    receipt.reason = "withdrawal_unverified";
    receipt.savedAtMs = Date.now();
    if (!await click(reject)) return receipt;
    receipt.status = "incomplete";
    while (!combined.aborted && Date.now() < actionDeadline) {
      if (await action(readDecision) === "denied") { receipt.confirmedAtMs = Date.now(); break; }
      await delay(50, undefined, { signal: combined });
    }
    if (receipt.confirmedAtMs === undefined) return receipt;
    const baseEnd = receipt.confirmedAtMs + observationMs;
    await delay(Math.max(0, baseEnd - Date.now()), undefined, { signal: combined });
    const lateJson = [...unclassified.values()].some(row => row.json && row.startedAtMs >= baseEnd - 1_000);
    receipt.extensionReason = lateJson || [...rows.values()].some(row => row.startedAtMs >= baseEnd - 1_000 ||
      row.responseAtMs !== undefined && row.responseAtMs >= baseEnd - 1_000) ? "late_activity"
      : [...rows.values()].some(row => !row.finishedAtMs && !row.responseAtMs) ? "awaiting_response" : undefined;
    const windowMs = receipt.extensionReason ? 10_000 : 8_000;
    const endedAtMs = receipt.confirmedAtMs + windowMs;
    if (receipt.extensionReason) await delay(Math.max(0, endedAtMs - Date.now()), undefined, { signal: combined });
    receipt.endedAtMs = endedAtMs;
    receipt.windowMs = windowMs;
    receipt.terminalDecision = await requireWithinActionBoundary(readDecision, endedAtMs + readbackReserveMs, combined);
    const unclassifiedRequests = [...unclassified].filter(([request, row]) => {
      const browserStart = Math.floor(request.timing().startTime);
      return row.json && row.finishedAtMs !== undefined && row.finishedAtMs <= endedAtMs &&
        (browserStart > 0 ? browserStart : row.startedAtMs) >= receipt.confirmedAtMs!;
    });
    if (unclassifiedRequests.length) {
      receipt.unclassifiedJsonRequests = unclassifiedRequests.length;
      receipt.unclassifiedJsonResources = unclassifiedRequests.flatMap(([request]) => jsonResourceLabel(new URL(request.url()).pathname));
    }
    receipt.requests = [...rows].flatMap(([request, row]) => {
      const browserStart = Math.floor(request.timing().startTime);
      const startedAtMs = browserStart > 0 ? browserStart : row.startedAtMs;
      if (startedAtMs < receipt.confirmedAtMs! || startedAtMs > endedAtMs) return [];
      const responseInWindow = row.responseAtMs !== undefined && row.responseAtMs <= endedAtMs;
      if (row.simulated && (!responseInWindow || !row.syntheticResponseVerified || row.failed ||
          row.finishedAtMs === undefined || row.finishedAtMs > endedAtMs ||
          row.httpStatus === undefined || row.httpStatus < 200 || row.httpStatus >= 300)) return [];
      return [{ resource: row.resource, purpose: row.purpose, method: row.method, startedAtMs,
        ...(row.simulated ? { simulated: true as const } : {}),
        httpStatus: responseInWindow ? row.httpStatus : undefined,
        awaitingResponseAtEnd: !responseInWindow && (row.finishedAtMs === undefined || row.finishedAtMs > endedAtMs) }];
    });
    if (page.url() !== url || navigation.signal.aborted) receipt.reason = "document_changed";
    else if (receipt.terminalDecision !== "denied") receipt.reason = "withdrawal_changed";
    else if (truncated) receipt.reason = "capture_truncated";
    else { receipt.status = "completed"; delete receipt.reason; }
    return receipt;
  } catch {
    if (navigation.signal.aborted) receipt.reason = "document_changed";
    else if (signal.aborted || receipt.confirmedAtMs !== undefined) receipt.reason = "lane_deadline";
    return receipt;
  } finally {
    page.off("framenavigated", onNavigation);
    page.off("request", onRequest);
    page.off("response", onResponse);
    page.off("requestfinished", onDone);
    page.off("requestfailed", onFailure);
  }
}
