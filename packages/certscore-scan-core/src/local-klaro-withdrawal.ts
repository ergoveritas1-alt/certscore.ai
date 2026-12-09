import { setTimeout as delay } from "node:timers/promises";
import type { BrowserContext, Frame, Page, Request, Response } from "playwright";
import { individualSelectionResources, isKlaroLoopbackCanaryPage, KLARO_LOOPBACK_CANARY_PATH, localDirtyCookieNames,
  localDirtyCookieServiceIds, type PostAcceptWithdrawal } from "@certscore/contracts";
import { readWithinActionBoundary, requireWithinActionBoundary } from "./action-operation-boundary.js";
import { isLocalKlaroFixtureHomepage, isScopedLiveKlaroChoiceVisit, localKlaroFixtureOrigin } from "./public-network-guard.js";
import localVendorReplay from "./local-klaro-vendor-replay.json";

const observationMs = 8_000;
const readinessMs = 8_000;
const lateActivityMs = 1_000;
const maxExtensionMs = 2_000;
// The opt-in dirty fixture restores Analytics five seconds after Save.
const dirtyReversalCheckpointMs = 5_250;
const dirtyReversalReadBudgetMs = 100;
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
type AnalyticsSettingsEntry = { documentUrl: string; endpointUrl: string; serviceId: "fixture-analytics"; label: string; description: string };
type DirtySettingsInventory = {
  documentUrl: string;
  entries: { serviceId: string; label: string; description: string }[];
};

export function unavailableLocalKlaroWithdrawal(url: string, reason: string) {
  return {
    version: "local_klaro_withdrawal.v1" as const, status: "unavailable" as const,
    reason, url, extended: false, captureScope: "same_origin_fixture_fetches_and_analytics_storage" as const,
    requests: [],
  };
}

export async function observeLocalKlaroWithdrawal(page: Page, url: string, signal?: AbortSignal,
  onSavedState?: (state: SavedState) => void, liveCanaryScanId?: string, onStarterReady?: () => void) {
  const fixtureOrigin = localKlaroFixtureOrigin();
  const starterFixture = onStarterReady !== undefined && url.startsWith("https:") && isLocalKlaroFixtureHomepage(url);
  if (!starterFixture && !isScopedLiveKlaroChoiceVisit(url, liveCanaryScanId) &&
      (!isKlaroLoopbackCanaryPage(url) || new URL(url).origin !== fixtureOrigin)) {
    throw new Error("Withdrawal requires an admitted exact Klaro fixture");
  }
  const dirtyFixture = fixtureOrigin !== undefined && url === fixtureOrigin + KLARO_LOOPBACK_CANARY_PATH + "dirty.html";
  const startedAtMs = Date.now();
  const actionDeadline = startedAtMs + readinessMs;
  const navigation = new AbortController();
  const captureSignal = signal ? AbortSignal.any([signal, navigation.signal]) : navigation.signal;
  const actions = page.locator("#klaro");
  const resourceUrls = new Map((starterFixture ? Object.keys(individualSelectionResources) : [...endpoints]).map(resource =>
    [new URL(starterFixture ? KLARO_LOOPBACK_CANARY_PATH + resource : resource, url).href, resource]));
  const replayEndpoint = dirtyFixture && fixtureOrigin.startsWith("https:") ? localVendorReplay["fullstory-after-withdrawal"] : undefined;
  if (replayEndpoint) resourceUrls.set(replayEndpoint, replayEndpoint);
  const read = () => page.evaluate(starter => {
    type KlaroFixture = FixtureWindow & {
      klaro: { getManager(config: unknown): { getConsent(service: string): unknown } };
      klaroConfig: { storageName?: string };
    };
    const fixture = window as unknown as KlaroFixture;
    const services = starter ? ["fixture-analytics", "fixture-performance"] : ["fixture-analytics"];
    const cookieName = "certscore_klaro_fixture";
    const cookies = document.cookie.split(/;\s*/).filter(entry => entry.startsWith(cookieName + "="));
    const cookie = cookies.length === 1 ? cookies[0] : undefined;
    const saved = cookie ? JSON.parse(decodeURIComponent(cookie.slice(cookieName.length + 1))) : null;
    const manager = fixture.klaroConfig?.storageName === cookieName ? fixture.klaro?.getManager(fixture.klaroConfig) : null;
    const combinedChoice = (choices: unknown[]) => choices.every(choice => choice === true) ? true
      : choices.every(choice => choice === false) ? false : null;
    return {
      url: location.href, documentOrigin: performance.timeOrigin, atMs: performance.timeOrigin + performance.now(),
      dirtyWithdrawalFailure: document.body?.dataset.fixtureDirtyWithdrawalFailure === "true",
      saveAtMs: fixture.__certscoreFixtureWithdrawalSaveAt,
      starts: fixture.__certscoreFixtureWithdrawalStarts ?? [],
      analyticsStorageOperations: fixture.__certscoreReadPostAcceptWrites?.().filter(write =>
        write.storageType === "local_storage" && write.name === "optional-analytics")
        .map(write => ({ atMs: write.observedAtEpochMs, operation: write.deletion ? "remove" : "set" })),
      cookie: combinedChoice(services.map(service => saved?.[service])),
      manager: combinedChoice(services.map(service => manager?.getConsent(service))),
      analyticsKeyPresent: localStorage.getItem("optional-analytics") !== null,
    };
  }, starterFixture);
  type Snapshot = Awaited<ReturnType<typeof read>>;
  type RequestRow = { resource: string; method: string; observedAtMs: number; responseAtMs?: number; httpStatus?: number; finishedAtMs?: number; replayed?: boolean };
  const requests = new Map<Request, RequestRow>();
  let truncated = false;
  const onNavigation = (frame: Frame) => {
    if (frame === page.mainFrame()) navigation.abort();
  };
  const onRequest = (request: Request) => {
    try {
      if (request.frame() !== page.mainFrame() || page.url() !== url) return;
      const resource = resourceUrls.get(request.url());
      if (!resource || request.redirectedFrom()) return;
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
      if (row.resource === replayEndpoint) {
        row.replayed = response.status() === 204 && response.headers()["x-certscore-fixture"] === "synthetic-vendor-replay";
      }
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
  let settingsInspection: { analyticsSettingsEntry: AnalyticsSettingsEntry; dirtySettingsInventory?: DirtySettingsInventory } | undefined;
  let extensionReason: "late_activity" | "awaiting_response" | undefined;
  let status: "completed" | "incomplete" | "unavailable" = "unavailable";
  let reason: string | undefined = "accept_readback_missing";
  const action = <T>(run: () => Promise<T>) => requireWithinActionBoundary(run, actionDeadline, captureSignal);
  const timeout = () => Math.max(1, actionDeadline - Date.now());
  try {
    before = await action(read);
    if (before.url === url && before.cookie === true && before.manager === true) {
      reason = "preferences_unavailable";
      onStarterReady?.();
      await action(() => page.locator("#cookie-settings").and(page.getByRole("button", { name: "Cookie settings", exact: true }))
        .click({ timeout: timeout() }));
      const analytics = actions.getByRole("checkbox", { name: "Analytics", exact: true });
      if (!(await action(() => analytics.isChecked({ timeout: timeout() })))) throw new Error("Analytics choice not enabled");
      await action(() => actions.locator('label[for="purpose-item-analytics"]').click({ timeout: timeout() }));
      if (await action(() => analytics.isChecked({ timeout: timeout() }))) throw new Error("Analytics choice did not change");

      reason = "withdrawal_unverified";
      const save = actions.getByRole("button", { name: starterFixture ? "Save choices" : "Save", exact: true });
      settingsInspection = await action(() => save.evaluate((button, { allowed, starter, max, sequenceHeader, replay, readSettingsEndpoint, dirtyCookieBindings }) => {
        const fixture = window as FixtureWindow;
        const starts: FixtureStart[] = [];
        fixture.__certscoreFixtureWithdrawalStarts = starts;
        const originalFetch = window.fetch;
        window.fetch = function (input, init) {
          const resource = allowed.find(([href, name]) => starter
            ? href === (input instanceof URL ? input.href : input) : input === name)?.[1];
          if (resource && starts.length < max &&
              fixture.__certscoreFixtureWithdrawalSaveAt !== undefined) {
            starts.push({ resource, method: init?.method ?? "GET", atMs: performance.timeOrigin + performance.now(),
              decision: document.querySelector<HTMLElement>("[data-certscore-fixture-decision]")?.dataset.certscoreFixtureDecision });
            if (resource === replay) return originalFetch.call(this, input, init);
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
        if (!readSettingsEndpoint || document.body.dataset.fixtureSettingsEndpoints !== "true") return;
        const settings = button.closest(".cookie-modal");
        const id = "service-item-fixture-analytics";
        const control = settings?.querySelector<HTMLInputElement>(`input[type="checkbox"]#${id}`);
        const title = settings?.querySelector(`label[for="${id}"] #${id}-title`);
        const description = settings?.querySelector(`#${id}-description .cm-list-description`)?.textContent?.trim();
        if (!control || control.disabled || title?.textContent?.trim() !== "Simulated analytics" ||
            control.getAttribute("aria-describedby") !== `${id}-description` || description !== "Request endpoint analytics.json") return;
        const documentUrl = location.href;
        const analyticsSettingsEntry = { documentUrl, endpointUrl: new URL("analytics.json", documentUrl).href,
          serviceId: "fixture-analytics" as const, label: "Simulated analytics", description };
        if (!settings || !dirtyCookieBindings.length) return { analyticsSettingsEntry };
        const { klaroConfig } = window as Window & { klaroConfig?: { services?: { name: string }[] } };
        const expected = new Map([[analyticsSettingsEntry.serviceId as string, description], ...dirtyCookieBindings]);
        const configured = klaroConfig?.services;
        const inputs = settings.querySelectorAll<HTMLInputElement>('input[type="checkbox"][id^="service-item-"]');
        if (!Array.isArray(configured) || configured.length !== expected.size || inputs.length !== expected.size ||
            new Set(configured.map(service => service.name)).size !== expected.size ||
            !configured.every(service => expected.has(service.name))) return { analyticsSettingsEntry };
        const entries = [...inputs].flatMap(input => {
          const serviceId = input.id.slice("service-item-".length);
          if (!expected.has(serviceId) || input.disabled || input.getAttribute("aria-describedby") !== `${input.id}-description`) return [];
          const label = settings.querySelector(`label[for="${input.id}"] #${input.id}-title`)?.textContent?.trim();
          const detail = settings.querySelector(`#${input.id}-description .cm-list-description`)?.textContent?.trim();
          return label && detail && detail === expected.get(serviceId) ? [{ serviceId, label, description: detail }] : [];
        });
        if (entries.length !== expected.size || new Set(entries.map(entry => entry.serviceId)).size !== expected.size) return { analyticsSettingsEntry };
        return { analyticsSettingsEntry, dirtySettingsInventory: { documentUrl, entries } };
      }, { allowed: [...resourceUrls], starter: starterFixture, max: maxRequests, sequenceHeader: fixtureSequenceHeader, replay: replayEndpoint,
        readSettingsEndpoint: fixtureOrigin?.startsWith("https:") === true,
        dirtyCookieBindings: dirtyFixture ? localDirtyCookieServiceIds.map((id, index) =>
          [id, `Cookie control ${localDirtyCookieNames[index]}`] as const) : [],
      }, { timeout: timeout() }));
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
      if (dirtyFixture && confirmed.dirtyWithdrawalFailure) {
        const checkpoint = confirmationTime + dirtyReversalCheckpointMs;
        await delay(Math.max(0, Math.ceil(checkpoint - Date.now())), undefined, { signal: captureSignal });
        const snapshot = await readWithinActionBoundary<Snapshot | undefined>(read, undefined,
          checkpoint + dirtyReversalReadBudgetMs, captureSignal).catch(() => undefined);
        if (snapshot?.url === url && snapshot.documentOrigin === confirmed.documentOrigin &&
            snapshot.saveAtMs === confirmed.saveAtMs && snapshot.cookie === true && snapshot.manager === true) {
          end = snapshot;
          endedAtMs = snapshot.atMs;
        }
      }
      if (!end) {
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
        if (extensionReason && !starterFixture) {
          const cutoff = baseEnd + maxExtensionMs;
          await delay(Math.max(0, Math.ceil(cutoff - Date.now())), undefined, { signal: captureSignal });
          endedAtMs = cutoff;
          end = await requireWithinActionBoundary(read, cutoff + 250, captureSignal);
        } else end = baseSnapshot;
      }
      if (end.url !== url || end.documentOrigin !== before?.documentOrigin) reason = "document_changed";
      else if (end.manager !== false || end.cookie !== false) reason = "withdrawal_changed";
      else if (truncated || (starterFixture && extensionReason)) reason = "capture_truncated";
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
  const replayStarts = replayEndpoint ? starts.filter(entry => entry.resource === replayEndpoint) : [];
  const replayRequests = replayEndpoint ? [...requests.values()].filter(row => row.resource === replayEndpoint) : [];
  const retained = [...requests].flatMap(([request, row]) => {
    const start = request.timing().startTime;
    const browserStart = start > 0 ? start : row.observedAtMs;
    // The exact synthetic cross-origin request has no correlation header.
    const replay = row.resource === replayEndpoint;
    if (replay && (!row.replayed || replayStarts.length !== 1 || replayRequests.length !== 1)) return [];
    const candidate = replay ? replayStarts[0] : starts[Number(request.headers()[fixtureSequenceHeader]) - 1];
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
    extended: !starterFixture && extensionReason !== undefined, extensionReason,
    captureScope: retained.some(row => row.resource === replayEndpoint)
      ? "fixture_fetches_with_replayed_fullstory_and_analytics_storage" as const
      : "same_origin_fixture_fetches_and_analytics_storage" as const,
    observedMs: confirmed && Math.max(0, (endedAtMs ?? stoppedAt) - confirmed.atMs),
    before: before && { cookie: before.cookie, manager: before.manager, analyticsKeyPresent: before.analyticsKeyPresent },
    ...(confirmed && settingsInspection?.analyticsSettingsEntry.documentUrl === url && settingsInspection),
    readback: confirmed && { cookie: confirmed.cookie, manager: confirmed.manager },
    end: end && { cookie: end.cookie, manager: end.manager, analyticsKeyPresent: end.analyticsKeyPresent },
    storageOperations: (end ?? latest)?.analyticsStorageOperations?.filter(write =>
      saveAtMs !== undefined && write.atMs >= saveAtMs && write.atMs <= (endedAtMs ?? stoppedAt)),
    requests: retained,
  };
}

export type LocalKlaroWithdrawal = Awaited<ReturnType<typeof observeLocalKlaroWithdrawal>> |
  ReturnType<typeof unavailableLocalKlaroWithdrawal>;

export async function observeStarterKlaroWithdrawal(page: Page, url: string, signal: AbortSignal,
  onReady: () => void): Promise<PostAcceptWithdrawal> {
  const result = await observeLocalKlaroWithdrawal(page, url, signal, undefined, undefined, onReady);
  const time = (value?: number) => value === undefined ? undefined : Math.floor(value);
  const reason: PostAcceptWithdrawal["reason"] = result.status === "completed" ? undefined
    : result.extensionReason ? "capture_truncated"
    : result.reason === "observation_interrupted" ? "lane_deadline"
    : result.reason === "preferences_unavailable" || result.reason === "withdrawal_unverified" ||
        result.reason === "withdrawal_changed" || result.reason === "document_changed" ||
        result.reason === "capture_truncated" || result.reason === "lane_deadline"
      ? result.reason : "accept_readback_missing";
  const readback = result.before?.cookie === true && result.before.manager === true &&
    result.readback?.cookie === false && result.readback.manager === false;
  const terminal = result.end && { cookie: result.end.cookie, manager: result.end.manager };
  const requests = result.requests.flatMap(request => {
    if (request.phase !== "confirmed_withdrawal" || request.startedAtMs === undefined ||
        !Object.hasOwn(individualSelectionResources, request.resource)) return [];
    return [{ resource: new URL(KLARO_LOOPBACK_CANARY_PATH + request.resource, url).href,
      purpose: individualSelectionResources[request.resource as keyof typeof individualSelectionResources],
      method: request.method, startedAtMs: Math.floor(request.startedAtMs),
      httpStatus: request.httpStatus, awaitingResponseAtEnd: request.awaitingResponseAtEnd }];
  });
  return { version: "certscore.post_accept_withdrawal.v1", cmp: "klaro", status: result.status, reason,
    startedAtMs: time(result.startedAtMs), savedAtMs: time(result.saveAtMs), confirmedAtMs: time(result.confirmedAtMs),
    endedAtMs: time(result.endedAtMs), windowMs: result.observedMs === 8_000 ? 8_000 : undefined,
    terminalDecision: terminal?.cookie === false && terminal.manager === false ? "denied"
      : terminal?.cookie === true && terminal.manager === true ? "granted" : undefined,
    fixtureAnalyticsReadback: readback ? { accepted: { cookie: true, manager: true },
      saved: { cookie: false, manager: false }, terminal } : undefined,
    requests,
  };
}
