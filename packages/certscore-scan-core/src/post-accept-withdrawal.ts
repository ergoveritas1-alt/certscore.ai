import { setTimeout as delay } from "node:timers/promises";
import { choiceRequestRole, type PostAcceptWithdrawal } from "@certscore/contracts";
import { resolveCanonicalVendor } from "@certscore/vendor-resolver";
import type { Frame, Locator, Page, Request, Response } from "playwright";
import { requireWithinActionBoundary } from "./action-operation-boundary.js";
import { captureKlaroConfiguration, decodeKlaroServiceDecision } from "./klaro-consent-state.js";
import { captureOneTrustBaseline, verifyOneTrustCookieDecision } from "./onetrust-consent-state.js";
import { isWithdrawalTrackingPurpose } from "./withdrawal-eligibility.js";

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

function trackingRequest(request: Request) {
  const resourceType = request.resourceType();
  if (!["fetch", "xhr", "beacon", "ping", "image"].includes(resourceType)) return;
  const url = new URL(request.url());
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return;
  const role = choiceRequestRole(url.href, request.method(), resourceType);
  if (role === "tag_library") return;
  const purpose = resolveCanonicalVendor({
    type: "request", url: url.href, sourceScanner: "post_accept_observer",
    scenario: "accept_all_flow", consentStateAtTime: "post_accept", matchSource: "network_request",
  }).observation?.purpose;
  const classified = isWithdrawalTrackingPurpose(purpose) ? purpose
    : role === "advertising" || role === "analytics" ? role : undefined;
  if (!classified || resourceType === "image" && role !== "advertising" && role !== "analytics") return;
  return { purpose: classified, resource: (url.origin + url.pathname).slice(0, 500), method: request.method() };
}

export async function observePostAcceptWithdrawal(page: Page, url: string, cmp: "klaro" | "onetrust",
  signal: AbortSignal, onReady?: () => void): Promise<PostAcceptWithdrawal> {
  const startedAtMs = Date.now();
  const actionDeadline = startedAtMs + actionBudgetMs;
  const navigation = new AbortController();
  const combined = AbortSignal.any([signal, navigation.signal]);
  const action = <T>(run: () => Promise<T>) => requireWithinActionBoundary(run, actionDeadline, combined);
  const context = page.context();
  const cookieSelector = cmp === "klaro"
    ? 'button[type="button"]:not(form button)' : 'button#ot-sdk-btn:not(form button)';
  const panel = page.locator(cmp === "klaro" ? ".klaro #klaro-cookie-modal" : "#onetrust-pc-sdk");
  const rejectSelector = cmp === "klaro" ? "button.cm-btn-decline" : "button.ot-pc-refuse-all-handler";
  const click = async (control: Locator) => {
    if (page.url() !== url || !await action(() => control.isVisible()) || !await action(() => control.isEnabled())) return false;
    await action(() => control.click({ timeout: Math.max(1, actionDeadline - Date.now()) }));
    return true;
  };
  const onNavigation = (frame: Frame) => { if (frame === page.mainFrame()) navigation.abort(); };
  let receipt: PostAcceptWithdrawal = { ...unavailableWithdrawal("accept_readback_missing"), cmp, startedAtMs };
  type RequestRow = PostAcceptWithdrawal["requests"][number] & { responseAtMs?: number; finishedAtMs?: number };
  const rows = new Map<Request, RequestRow>();
  let truncated = false;
  const onRequest = (request: Request) => {
    try {
      if (!receipt.confirmedAtMs || request.redirectedFrom() || request.frame() !== page.mainFrame() || page.url() !== url) return;
      const startedAt = Math.floor(request.timing().startTime);
      // Playwright may not have request timing until the response arrives.
      const startedAtMs = startedAt > 0 ? startedAt : Date.now();
      if (startedAtMs < receipt.confirmedAtMs) return;
      const tracking = trackingRequest(request);
      if (!tracking) return;
      if (rows.size >= 24) { truncated = true; return; }
      rows.set(request, { ...tracking, startedAtMs, awaitingResponseAtEnd: true });
    } catch { /* Workers or malformed URLs are outside this main-document observation. */ }
  };
  const onResponse = (response: Response) => {
    const row = rows.get(response.request());
    if (row) { row.responseAtMs = Date.now(); row.httpStatus = response.status(); }
  };
  const onDone = (request: Request) => { const row = rows.get(request); if (row) row.finishedAtMs = Date.now(); };
  page.on("framenavigated", onNavigation);
  page.on("request", onRequest);
  page.on("response", onResponse);
  page.on("requestfinished", onDone);
  page.on("requestfailed", onDone);
  try {
    const klaroConfig = cmp === "klaro" ? await action(() => captureKlaroConfiguration(page)) : undefined;
    const oneTrust = cmp === "onetrust" ? await action(() => captureOneTrustBaseline(context, page)) : undefined;
    let acceptedKlaroValue: string | undefined;
    const readDecision = async (initial = false) => {
      if (oneTrust?.status === "verified") {
        return (await verifyOneTrustCookieDecision(context, page, oneTrust, undefined, { readOnlyCurrent: initial }))?.decision;
      }
      if (!klaroConfig) return;
      const current = await captureKlaroConfiguration(page);
      if (JSON.stringify(current) !== JSON.stringify(klaroConfig)) return;
      const cookies = (await context.cookies(url)).filter(cookie => cookie.name === "klaro");
      const cookie = cookies.length === 1 ? cookies[0] : undefined;
      if (!cookie || cookie.domain !== new URL(url).hostname || cookie.path !== "/" || cookie.httpOnly || cookie.partitionKey) return;
      if (initial) acceptedKlaroValue = cookie.value;
      if (initial || cookie.value !== acceptedKlaroValue) return decodeKlaroServiceDecision(cookie.value, klaroConfig);
      return "granted";
    };
    if (page.url() !== url || await action(() => readDecision(true)) !== "granted") return receipt;
    receipt.reason = "preferences_unavailable";
    const reopen = page.locator(cookieSelector).and(page.getByRole("button", { name: reopenLabel }));
    if (!await action(() => reopen.isVisible()) || !await action(() => reopen.isEnabled())) {
      return { ...receipt, reason: "preferences_unavailable" };
    }
    try { onReady?.(); } catch { /* Progress reporting cannot change the observed evidence. */ }
    if (!await click(reopen)) return { ...receipt, reason: "preferences_unavailable" };
    const reject = panel.locator(rejectSelector).and(panel.getByRole("button", { name: rejectLabel }));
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
    receipt.extensionReason = [...rows.values()].some(row => row.startedAtMs >= baseEnd - 1_000 ||
      row.responseAtMs !== undefined && row.responseAtMs >= baseEnd - 1_000) ? "late_activity"
      : [...rows.values()].some(row => !row.finishedAtMs && !row.responseAtMs) ? "awaiting_response" : undefined;
    const windowMs = receipt.extensionReason ? 10_000 : 8_000;
    const endedAtMs = receipt.confirmedAtMs + windowMs;
    if (receipt.extensionReason) await delay(Math.max(0, endedAtMs - Date.now()), undefined, { signal: combined });
    receipt.endedAtMs = endedAtMs;
    receipt.windowMs = windowMs;
    receipt.terminalDecision = await requireWithinActionBoundary(readDecision, endedAtMs + readbackReserveMs, combined);
    receipt.requests = [...rows].flatMap(([request, row]) => {
      const browserStart = Math.floor(request.timing().startTime);
      const startedAtMs = browserStart > 0 ? browserStart : row.startedAtMs;
      if (startedAtMs < receipt.confirmedAtMs! || startedAtMs > endedAtMs) return [];
      const responseInWindow = row.responseAtMs !== undefined && row.responseAtMs <= endedAtMs;
      return [{ resource: row.resource, purpose: row.purpose, method: row.method, startedAtMs,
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
    page.off("requestfailed", onDone);
  }
}
