import { setTimeout as delay } from "node:timers/promises";
import type { Browser, Page, Response } from "playwright";
import { KLARO_LOOPBACK_CANARY_PATH, localDirtyCookieNames, localDirtyCookieServiceIds, type LocalIndividualSelection } from "@certscore/contracts";
import { requireWithinActionBoundary } from "./action-operation-boundary.js";

type Coverage = NonNullable<Extract<LocalIndividualSelection, { status: "completed" }>["consentControlCoverage"]>;
type CookiePresence = NonNullable<Coverage["dirty"]>["beforeChoice"];
type Bounded = <T>(operation: () => Promise<T>, onLate?: (value: T) => Promise<void>) => Promise<T>;
type KlaroWindow = Window & { klaro?: { getManager: () => { getConsent: (id: string) => boolean } } };
const advertisingResource = "selection-advertising-impression.json";
const trackingServices = localDirtyCookieServiceIds;

export async function observeLocalConsentControlCoverage(
  browser: Browser, homeUrl: string, homeAssets: ReadonlySet<string>, deadline: number, signal: AbortSignal,
) {
  const bounded: Bounded = (operation, onLate) => requireWithinActionBoundary(operation, deadline, signal, onLate);
  const timeout = () => Math.max(1, deadline - Date.now());
  const assetRoot = new URL(KLARO_LOOPBACK_CANARY_PATH, homeUrl);
  const dirtyUrl = new URL("dirty.html", assetRoot).href;
  const dirtyAssets = new Set([
    "klaro-0.7.21.js", "journey.js", "analytics.json", "dirty-fixture-v2.js", "dirty-replay.json",
    "meta-ad-impression.json",
  ].map(asset => new URL(asset, assetRoot).href));

  const results = await Promise.allSettled([
    withFixturePage(browser, homeUrl, homeAssets, bounded, timeout, page =>
      observeAdvertising(page, new URL(advertisingResource, assetRoot).href, bounded, timeout, signal)),
    withFixturePage(browser, dirtyUrl, dirtyAssets, bounded, timeout, page =>
      observeDirtyCookies(page, dirtyUrl, bounded, timeout, signal)),
  ] as const);
  for (const result of results) {
    if (result.status === "rejected") {
      console.warn("[full-site] Local consent controls unavailable", {
        error: result.reason instanceof Error ? result.reason.message.split("\n")[0] : "unknown",
      });
    }
  }
  const [advertising, dirty] = results;
  return {
    ...(advertising.status === "fulfilled" && advertising.value && { advertising: advertising.value }),
    ...(dirty.status === "fulfilled" && dirty.value && { dirty: dirty.value }),
  };
}

async function withFixturePage<T>(
  browser: Browser, url: string, assets: ReadonlySet<string>, bounded: Bounded, timeout: () => number,
  observe: (page: Page) => Promise<T>,
) {
  const context = await bounded(() => browser.newContext({ serviceWorkers: "block" }), late => late.close());
  try {
    const page = await bounded(() => context.newPage());
    let navigations = 0;
    let blocked = false;
    await bounded(() => context.route("**/*", route => {
      const request = route.request();
      if (!request.redirectedFrom() && request.method() === "GET" && request.frame() === page.mainFrame() &&
          (request.isNavigationRequest() ? request.url() === url && ++navigations === 1 : assets.has(request.url()))) {
        return route.continue();
      }
      blocked = true;
      return route.abort();
    }));
    const response = await bounded(() => page.goto(url, { waitUntil: "domcontentloaded", timeout: timeout() }));
    if (!response?.ok() || page.url() !== url ||
        !await bounded(() => page.locator('body[data-fixture-completeness="true"]').count())) return;
    const result = await observe(page);
    return !blocked && navigations === 1 && page.url() === url ? result : undefined;
  } finally {
    await context.close();
  }
}

async function readServiceChoices(page: Page, ids: readonly string[], bounded: Bounded, readRecord = false) {
  return bounded(() => page.evaluate(({ ids, readRecord }) => {
    const prefix = "certscore_klaro_fixture=";
    const entries = document.cookie.split(/;\s*/).filter(entry => entry.startsWith(prefix));
    const manager = (window as KlaroWindow).klaro?.getManager();
    if (entries.length !== 1 || !manager) return null;
    const cookie = JSON.parse(decodeURIComponent(entries[0]!.slice(prefix.length)));
    const rawRecord = readRecord ? localStorage.getItem("ergo_fixture_cmp_decision") : null;
    const record = rawRecord ? JSON.parse(rawRecord) : null;
    return {
      verifiedAtMs: Date.now(),
      recordedAtMs: record ? Date.parse(record.savedAt) : null,
      states: ids.map(id => ({ cookie: cookie[id] === true ? true : cookie[id] === false ? false : null,
        manager: manager.getConsent(id), cmpRecord: record?.serviceChoices?.[id] ?? null })),
    };
  }, { ids, readRecord }));
}

async function observeAdvertising(
  page: Page, endpoint: string, bounded: Bounded, timeout: () => number, signal: AbortSignal,
): Promise<Coverage["advertising"]> {
  const startedAt = Date.now();
  const observationMs = 800;
  const responses: Response[] = [];
  page.on("response", response => {
    const request = response.request();
    if (response.url() === endpoint && request.resourceType() === "fetch" &&
        request.frame() === page.mainFrame() && !response.fromServiceWorker() && responses.length < 8) responses.push(response);
  });
  const dialog = page.locator("#klaro .cookie-modal");
  const group = dialog.locator("li.cm-purpose").filter({ has: page.locator("#purpose-item-advertising") });
  const control = group.locator("#service-item-fixture-advertising");
  const label = group.locator('label[for="service-item-fixture-advertising"]');
  const saves: NonNullable<Coverage["advertising"]>["saves"] = [];
  for (const enabled of [true, false]) {
    const settings = enabled ? page.locator("#klaro .cookie-notice").getByText("Cookie settings", { exact: true })
      : page.getByRole("button", { name: "Cookie settings", exact: true });
    await bounded(() => settings.click({ timeout: timeout() }));
    if (enabled) {
      await bounded(() => dialog.locator('label[for="purpose-item-analytics"]').click({ timeout: timeout() }));
    }
    if (!await bounded(() => label.isVisible())) {
      await bounded(() => group.locator(".cm-caret a").click({ timeout: timeout() }));
    }
    if (await bounded(() => control.isChecked({ timeout: timeout() })) === enabled) return;
    await bounded(() => label.click({ timeout: timeout() }));
    if (await bounded(() => control.isChecked({ timeout: timeout() })) !== enabled) return;
    const saveStartedAt = Date.now();
    await bounded(() => dialog.getByRole("button", { name: /^(Accept selected|Save choices)$/ }).click({ timeout: timeout() }));
    await bounded(() => dialog.waitFor({ state: "hidden", timeout: timeout() }));
    const readback = await readServiceChoices(page, ["fixture-advertising", "fixture-analytics", "fixture-performance"], bounded, true);
    if (!readback?.recordedAtMs || readback.recordedAtMs < saveStartedAt || readback.recordedAtMs > readback.verifiedAtMs) return;
    const [advertising, ...analytics] = readback.states;
    if (advertising?.cookie !== enabled || advertising.manager !== enabled || advertising.cmpRecord !== enabled ||
        analytics.some(state => state.cookie !== true || state.manager !== true || state.cmpRecord !== true)) return;
    await delay(observationMs, undefined, { signal });
    const requests = responses.flatMap(response => {
      const offset = Math.round(response.request().timing().startTime - readback.verifiedAtMs);
      return offset >= 0 && offset <= observationMs
        ? [{ resource: advertisingResource, httpStatus: response.status(), afterVerificationMs: offset } as const] : [];
    });
    saves.push({ enabled, readback: { cookie: advertising.cookie, manager: advertising.manager, cmpRecord: enabled },
      verifiedAtMs: readback.verifiedAtMs, requests });
  }
  return { observationMs, durationMs: Date.now() - startedAt, saves };
}

async function observeDirtyCookies(
  page: Page, url: string, bounded: Bounded, timeout: () => number, signal: AbortSignal,
): Promise<Coverage["dirty"]> {
  const startedAt = Date.now();
  const readCookies = async () => {
    const cookies = await bounded(() => page.context().cookies(url));
    return Object.fromEntries(localDirtyCookieNames.map(name =>
      [name, cookies.some(cookie => cookie.name === name && cookie.path === new URL(url).pathname)])) as CookiePresence;
  };
  const notice = page.locator("#klaro .cookie-notice");
  const accept = notice.getByRole("button", { name: "Accept all", exact: true });
  await bounded(() => accept.waitFor({ state: "visible", timeout: timeout() }));
  const beforeChoice = await readCookies();
  if (!Object.values(beforeChoice).every(Boolean)) return;
  await bounded(() => accept.click({ timeout: timeout() }));
  await bounded(() => notice.waitFor({ state: "hidden", timeout: timeout() }));
  const allOn = await readServiceChoices(page, trackingServices, bounded);
  if (!allOn?.states.every(state => state.cookie === true && state.manager === true)) return;
  const allEnabled = await readCookies();
  if (!Object.values(allEnabled).every(Boolean)) return;
  const dialog = page.locator("#klaro .cookie-modal");
  const group = dialog.locator("li.cm-purpose").filter({ has: page.locator("#purpose-item-tracking") });
  const controls: NonNullable<Coverage["dirty"]>["controls"] = [];
  for (const [index, cookieName] of localDirtyCookieNames.entries()) {
    await bounded(() => page.getByRole("button", { name: "Cookie settings", exact: true }).click({ timeout: timeout() }));
    const id = trackingServices[index]!;
    const label = group.locator(`label[for="service-item-${id}"]`);
    if (!await bounded(() => label.isVisible())) {
      await bounded(() => group.locator(".cm-caret a").click({ timeout: timeout() }));
    }
    const labelText = (await bounded(() => label.innerText({ timeout: timeout() }))).trim();
    if (!labelText.endsWith(`(${cookieName})`)) return;
    for (const [serviceIndex, service] of trackingServices.entries()) {
      const wanted = serviceIndex !== index;
      const checkbox = group.locator(`#service-item-${service}`);
      if (await bounded(() => checkbox.isChecked({ timeout: timeout() })) !== wanted) {
        await bounded(() => group.locator(`label[for="service-item-${service}"]`).click({ timeout: timeout() }));
      }
    }
    await bounded(() => dialog.getByRole("button", { name: "Save", exact: true }).click({ timeout: timeout() }));
    await bounded(() => dialog.waitFor({ state: "hidden", timeout: timeout() }));
    const saved = await readServiceChoices(page, trackingServices, bounded);
    if (!saved?.states.every((state, stateIndex) => state.cookie === (stateIndex !== index) &&
      state.manager === (stateIndex !== index))) return;
    await delay(150, undefined, { signal });
    controls.push({ cookieName, label: labelText, otherControlsStillEnabled: true,
      disabledReadback: { cookie: false, manager: false }, cookiesAfterSave: await readCookies() });
  }
  return { url, durationMs: Date.now() - startedAt, beforeChoice, allEnabled, controls };
}
