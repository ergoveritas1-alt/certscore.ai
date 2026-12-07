import { setTimeout as delay } from "node:timers/promises";
import type { BrowserContext, Frame, Page, Request, Response } from "playwright";
import { isKlaroLoopbackCanaryPage } from "@certscore/contracts";
import { requireWithinActionBoundary } from "./action-operation-boundary.js";
import { isScopedLiveKlaroChoiceVisit, isScopedProductionKlaroReturn, type ProductionKlaroReturnScope, localKlaroFixtureOrigin } from "./public-network-guard.js";

const observationMs = 8_000;
const readinessMs = 8_000;
const lateActivityMs = 1_000;
const maxExtensionMs = 2_000;
const maxRequests = 24;
const fixtureSequenceHeader = "x-certscore-fixture-withdrawal-sequence";
const endpoints = new Set(["analytics.json", "replay.json", "dirty-replay.json"]);
type FixtureStart = { resource: string; method: string; atMs: number; decision?: string };
type FixtureWindow = Window & {
  __certscoreFixtureWithdrawalSaveAt?: number;
  __certscoreFixtureWithdrawalStarts?: FixtureStart[];
  __certscoreReadPostAcceptWrites?: () => {
    storageType: string; name: string; observedAtEpochMs: number; deletion?: boolean;
  }[];
};

type SavedState = Awaited<ReturnType<BrowserContext["storageState"]>>;

export function unavailableLocalKlaroWithdrawal(url: string, reason: string) {
  return {
    version: "local_klaro_withdrawal.v1" as const, status: "unavailable" as const,
    reason, url, extended: false, captureScope: "same_origin_fixture_fetches_and_analytics_storage" as const,
    requests: [],
  };
}

export async function observeLocalKlaroWithdrawal(page: Page, url: string, signal?: AbortSignal,
  onSavedState?: (state: SavedState) => void, liveCanaryScanId?: string, production?: ProductionKlaroReturnScope) {
  if (!isScopedLiveKlaroChoiceVisit(url, liveCanaryScanId) &&
      !(production?.path === "withdrawal" && isScopedProductionKlaroReturn(url, production)) &&
      (!isKlaroLoopbackCanaryPage(url) || new URL(url).origin !== localKlaroFixtureOrigin())) {
    throw new Error("Withdrawal requires an admitted exact Klaro fixture");
  }
  const startedAtMs = Date.now();
  const actionDeadline = startedAtMs + readinessMs;
  const navigation = new AbortController();
  const captureSignal = signal ? AbortSignal.any([signal, navigation.signal]) : navigation.signal;
  const actions = page.locator("#klaro");
  const read = () => page.evaluate(() => {
    type KlaroFixture = FixtureWindow & {
      klaro: { getManager(config: unknown): { getConsent(service: string): unknown } };
      klaroConfig: { storageName?: string };
    };
    const fixture = window as unknown as KlaroFixture;
    const service = "fixture-analytics";
    const cookieName = "certscore_klaro_fixture";
    const cookies = document.cookie.split(/;\s*/).filter(entry => entry.startsWith(cookieName + "="));
    const cookie = cookies.length === 1 ? cookies[0] : undefined;
    const saved: unknown = cookie ? JSON.parse(decodeURIComponent(cookie.slice(cookieName.length + 1)))?.[service] : null;
    const manager: unknown = fixture.klaroConfig?.storageName === cookieName
      ? fixture.klaro?.getManager(fixture.klaroConfig)?.getConsent(service) : null;
    return {
      url: location.href, documentOrigin: performance.timeOrigin, atMs: performance.timeOrigin + performance.now(),
      saveAtMs: fixture.__certscoreFixtureWithdrawalSaveAt,
      starts: fixture.__certscoreFixtureWithdrawalStarts ?? [],
      analyticsStorageOperations: fixture.__certscoreReadPostAcceptWrites?.().filter(write =>
        write.storageType === "local_storage" && write.name === "optional-analytics")
        .map(write => ({ atMs: write.observedAtEpochMs, operation: write.deletion ? "remove" : "set" })),
      cookie: typeof saved === "boolean" ? saved : null,
      manager: typeof manager === "boolean" ? manager : null,
      analyticsKeyPresent: localStorage.getItem("optional-analytics") !== null,
    };
  });
  type Snapshot = Awaited<ReturnType<typeof read>>;
  type RequestRow = { resource: string; method: string; observedAtMs: number; responseAtMs?: number; httpStatus?: number; finishedAtMs?: number };
  const requests = new Map<Request, RequestRow>();
  let truncated = false;
  const onNavigation = (frame: Frame) => {
    if (frame === page.mainFrame()) navigation.abort();
  };
  const onRequest = (request: Request) => {
    try {
      if (request.frame() !== page.mainFrame() || page.url() !== url) return;
      const resource = new URL(request.url()).pathname.split("/").at(-1);
      if (!resource || !endpoints.has(resource) || request.url() !== new URL(resource, url).href) return;
      if (requests.size >= maxRequests) {
        truncated = true;
        return;
      }
      requests.set(request, { resource, method: request.method(), observedAtMs: Date.now() });
    } catch { /* Requests without a page frame are outside fixture coverage. */ }
  };
  const onResponse = (response: Response) => {
    const row = requests.get(response.request());
    if (row) {
      row.httpStatus = response.status();
      row.responseAtMs = Date.now();
    }
  };
  const onDone = (request: Request) => {
    const row = requests.get(request);
    if (row) row.finishedAtMs = Date.now();
  };
  page.on("framenavigated", onNavigation);
  page.on("request", onRequest);
  page.on("response", onResponse);
  page.on("requestfinished", onDone);
  page.on("requestfailed", onDone);

  let before: Snapshot | undefined, confirmed: Snapshot | undefined, end: Snapshot | undefined;
  let latest: Snapshot | undefined, saveAtMs: number | undefined, endedAtMs: number | undefined;
  let extensionReason: "late_activity" | "awaiting_response" | undefined;
  let status: "completed" | "incomplete" | "unavailable" = "unavailable";
  let reason: string | undefined = "accept_readback_missing";
  const action = <T>(run: () => Promise<T>) => requireWithinActionBoundary(run, actionDeadline, captureSignal);
  const timeout = () => Math.max(1, actionDeadline - Date.now());
  try {
    before = await action(read);
    if (before.url === url && before.cookie === true && before.manager === true) {
      reason = "preferences_unavailable";
      await action(() => page.locator("#cookie-settings").and(page.getByRole("button", { name: "Cookie settings", exact: true }))
        .click({ timeout: timeout() }));
      const analytics = actions.getByRole("checkbox", { name: "Analytics", exact: true });
      if (!(await action(() => analytics.isChecked({ timeout: timeout() })))) throw new Error("Analytics choice not enabled");
      await action(() => actions.locator('label[for="purpose-item-analytics"]').click({ timeout: timeout() }));
      if (await action(() => analytics.isChecked({ timeout: timeout() }))) throw new Error("Analytics choice did not change");

      reason = "withdrawal_unverified";
      const save = actions.getByRole("button", { name: "Save", exact: true });
      await action(() => save.evaluate((button, { allowed, max, sequenceHeader }) => {
        const fixture = window as FixtureWindow;
        const starts: FixtureStart[] = [];
        fixture.__certscoreFixtureWithdrawalStarts = starts;
        const originalFetch = window.fetch;
        window.fetch = function (input, init) {
          if (typeof input === "string" && allowed.includes(input) && starts.length < max &&
              fixture.__certscoreFixtureWithdrawalSaveAt !== undefined) {
            starts.push({ resource: input, method: init?.method ?? "GET", atMs: performance.timeOrigin + performance.now(),
              decision: document.querySelector<HTMLElement>("[data-certscore-fixture-decision]")?.dataset.certscoreFixtureDecision });
            // Only the controlled same-origin fixture fetch carries this correlation ID.
            const headers = new Headers(init?.headers);
            headers.set(sequenceHeader, String(starts.length));
            return originalFetch.call(this, input, { ...init, headers });
          }
          return originalFetch.call(this, input, init);
        };
        const onSave = (event: MouseEvent) => {
          if (!event.isTrusted || !event.composedPath().includes(button)) return;
          fixture.__certscoreFixtureWithdrawalSaveAt = performance.timeOrigin + performance.now();
          window.removeEventListener("click", onSave, true);
        };
        window.addEventListener("click", onSave, true);
      }, { allowed: [...endpoints], max: maxRequests, sequenceHeader: fixtureSequenceHeader }, { timeout: timeout() }));
      await action(() => save.click({ timeout: timeout() }));
      status = "incomplete";
      while (Date.now() < actionDeadline && !captureSignal.aborted) {
        const state = latest = await action(read);
        if (state.documentOrigin !== before.documentOrigin || state.url !== url) {
          navigation.abort();
          break;
        }
        saveAtMs = state.saveAtMs;
        if (saveAtMs !== undefined && state.cookie === false && state.manager === false) {
          confirmed = state;
          break;
        }
        await delay(25, undefined, { signal: captureSignal });
      }
    }
    if (confirmed) {
      status = "incomplete";
      reason = "observation_interrupted";
      const confirmationTime = confirmed.atMs;
      const baseEnd = confirmationTime + observationMs;
      await delay(Math.max(0, Math.ceil(baseEnd - Date.now())), undefined, { signal: captureSignal });
      endedAtMs = baseEnd;
      const baseSnapshot = await requireWithinActionBoundary(read, baseEnd + 250, captureSignal);
      if (baseSnapshot.analyticsStorageOperations?.some(write => write.atMs >= baseEnd - lateActivityMs && write.atMs <= baseEnd)) {
        extensionReason = "late_activity";
      }
      for (const [request, row] of requests) {
        const timestamp = request.timing().startTime;
        const initiation = timestamp > 0 ? timestamp : row.observedAtMs;
        if (truncated || initiation < confirmationTime || initiation > baseEnd) continue;
        const response = row.responseAtMs ?? Infinity;
        if (initiation >= baseEnd - lateActivityMs || response >= baseEnd - lateActivityMs && response <= baseEnd) {
          extensionReason = "late_activity";
          break;
        }
        if (response > baseEnd && (row.finishedAtMs ?? Infinity) > baseEnd) extensionReason ??= "awaiting_response";
      }
      const cutoff = baseEnd + (extensionReason ? maxExtensionMs : 0);
      if (extensionReason) {
        await delay(Math.max(0, Math.ceil(cutoff - Date.now())), undefined, { signal: captureSignal });
        endedAtMs = cutoff;
        end = await requireWithinActionBoundary(read, cutoff + 250, captureSignal);
      } else end = baseSnapshot;
      if (end.url !== url || end.documentOrigin !== before?.documentOrigin) reason = "document_changed";
      else if (end.manager !== false || end.cookie !== false) reason = "withdrawal_changed";
      else if (truncated) reason = "capture_truncated";
      else {
        status = "completed";
        reason = undefined;
      }
      if (status === "completed" && onSavedState) {
        const state = await requireWithinActionBoundary(() => page.context().storageState(),
          Date.now() + 250, captureSignal).catch(() => undefined);
        if (state && !captureSignal.aborted && page.url() === url) onSavedState(state);
      }
    }
  } catch {
    if (navigation.signal.aborted) reason = "document_changed";
    else if (signal?.aborted) reason = "lane_deadline";
  } finally {
    page.off("framenavigated", onNavigation);
    page.off("request", onRequest);
    page.off("response", onResponse);
    page.off("requestfinished", onDone);
    page.off("requestfailed", onDone);
  }

  const stoppedAt = Date.now();
  const starts = end?.starts ?? latest?.starts ?? [];
  const retained = [...requests].flatMap(([request, row]) => {
    const start = request.timing().startTime;
    const browserStart = start > 0 ? start : row.observedAtMs;
    const candidate = starts[Number(request.headers()[fixtureSequenceHeader]) - 1];
    const instrumented = candidate?.resource === row.resource && candidate.method === row.method ? candidate : undefined;
    const initiation = instrumented?.atMs ?? browserStart;
    if (saveAtMs === undefined || initiation < saveAtMs || initiation > (endedAtMs ?? stoppedAt)) return [];
    const responseRetained = row.responseAtMs !== undefined && row.responseAtMs <= (endedAtMs ?? stoppedAt);
    return [{ resource: row.resource, method: row.method, httpStatus: responseRetained ? row.httpStatus : undefined,
      startedAtMs: instrumented?.atMs,
      browserRequestAtMs: start > 0 ? start : undefined,
      decisionAtInitiation: instrumented?.decision,
      responseObservedAtMs: responseRetained ? row.responseAtMs : undefined,
      awaitingResponseAtEnd: !responseRetained && (row.finishedAtMs === undefined || row.finishedAtMs > (endedAtMs ?? stoppedAt)),
      phase: !instrumented ? "unverified_initiation" : confirmed && initiation >= confirmed.atMs ? "confirmed_withdrawal" : "save_transition" }];
  });
  return {
    version: "local_klaro_withdrawal.v1" as const, status, reason, url, startedAtMs, saveAtMs,
    confirmedAtMs: confirmed?.atMs, endedAtMs: endedAtMs ?? stoppedAt,
    extended: extensionReason !== undefined, extensionReason, captureScope: "same_origin_fixture_fetches_and_analytics_storage" as const,
    observedMs: confirmed && Math.max(0, (endedAtMs ?? stoppedAt) - confirmed.atMs),
    before: before && { cookie: before.cookie, manager: before.manager, analyticsKeyPresent: before.analyticsKeyPresent },
    readback: confirmed && { cookie: confirmed.cookie, manager: confirmed.manager },
    end: end && { cookie: end.cookie, manager: end.manager, analyticsKeyPresent: end.analyticsKeyPresent },
    storageOperations: (end ?? latest)?.analyticsStorageOperations?.filter(write =>
      saveAtMs !== undefined && write.atMs >= saveAtMs && write.atMs <= (endedAtMs ?? stoppedAt)),
    requests: retained,
  };
}

export type LocalKlaroWithdrawal = Awaited<ReturnType<typeof observeLocalKlaroWithdrawal>> |
  ReturnType<typeof unavailableLocalKlaroWithdrawal>;
