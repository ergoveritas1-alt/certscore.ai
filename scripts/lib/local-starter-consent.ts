import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import type { Page, Response } from "playwright";
import { individualSelectionResources, KLARO_LOOPBACK_CANARY_PATH } from "@certscore/contracts";

const cookieName = "certscore_klaro_fixture";
const fixtureService = "fixture-analytics";
const performanceService = "fixture-performance";
const advertisingService = "fixture-advertising";
const granularityServiceIds = [fixtureService, performanceService, advertisingService] as const;
const granularityResources = {
  [fixtureService]: "selection-analytics-pageview.json",
  [performanceService]: "selection-analytics-engagement.json",
  [advertisingService]: "selection-advertising-impression.json",
} as const;
type ServiceChoices = Record<(typeof granularityServiceIds)[number], boolean>;
const recordKey = "ergo_fixture_cmp_decision";

function assertFixturePage(page: Page, starterOnly = false) {
  const url = new URL(page.url());
  const pagePath = /^\/\.well-known\/certscore-canary\/cross-page-reject-klaro-v1\/(clean|dirty|reject|runtime-transport|multilingual-rtl)\.html$/;
  if (url.protocol !== "https:" || !/^forms-[a-f0-9]{8}\.fixture\.test$/.test(url.hostname) ||
      !url.port || url.search || url.hash || (url.pathname !== "/" && (starterOnly || !pagePath.test(url.pathname)))) {
    throw new Error("CMP inventory and choice evidence are restricted to the local fixture");
  }
}

export async function captureStarterCmpInventory(page: Page) {
  assertFixturePage(page, true);
  const notice = page.locator("#klaro .cookie-notice [data-fixture-cmp-disclosure]");
  await notice.waitFor({ state: "visible" });
  const rows = (name: string) => notice.getByRole("table", { name, exact: true }).locator("tbody tr")
    .evaluateAll(elements => elements.map(element => [...(element as HTMLTableRowElement).cells]
      .map(cell => cell.innerText.trim())));
  const [cookieRows, serviceRows, loaded] = await Promise.all([
    rows("Cookie disclosures"),
    rows("Service disclosures"),
    page.evaluate(() => {
      // Read the already-loaded fixture configuration. Do not invoke a CMP
      // method, open a preference panel, or click a consent control here.
      const config = Object.getOwnPropertyDescriptor(window, "klaroConfig")?.value;
      if (!config || !Array.isArray(config.services) || config.services.length > 8) return null;
      return {
        defaults: config.services.map((service: { name: string; purposes: string[]; default?: boolean }) => ({
          service: service.name,
          categories: service.purposes,
          enabledByDefault: service.default ?? config.default,
        })),
        storage: { method: config.storageMethod, name: config.storageName, configuredLifetimeDays: config.cookieExpiresAfterDays },
      };
    }),
  ]);
  assert.ok(loaded);
  const cookies = cookieRows.map(([name, provider, purpose, lifetime]) => ({ name, provider, purpose, lifetime }));
  const services = serviceRows.map(([name, provider, purpose, lifetime, endpoint]) =>
    ({ name, provider, purpose, lifetime, endpoints: endpoint?.split(",").map(item => item.trim()) ?? [] }));
  assert.ok(cookies.length <= 12 && services.length <= 8);
  assert.ok([...cookies, ...services].every(row => Object.values(row).every(Boolean)));
  const expected = services.length === 1 ? [fixtureService] : granularityServiceIds;
  assert.deepEqual(loaded.defaults, expected.map(service => ({
    service, categories: [service === advertisingService ? "advertising" : "analytics"], enabledByDefault: false,
  })));
  assert.ok(services.every(row => row.endpoints.length && row.endpoints.every(endpoint => /^[a-z.-]+\.json$/.test(endpoint))));
  return { source: "visible first-layer disclosures and already-loaded fixture config", cookies, services, ...loaded };
}

export async function readLocalCmpChoice(page: Page) {
  assertFixturePage(page);
  const [cookies, record] = await Promise.all([
    page.context().cookies(page.url()),
    page.evaluate(key => ({
      decision: document.querySelector("[data-certscore-fixture-decision]")?.getAttribute("data-certscore-fixture-decision") ?? null,
      stored: localStorage.getItem(key),
    }), recordKey),
  ]);
  const choiceCookies = cookies.filter(cookie => cookie.name === cookieName);
  assert.ok(choiceCookies.length <= 1);
  const cookie = choiceCookies[0];
  const cookieNames = [...new Set(cookies.map(cookie => cookie.name))].sort();
  if (!cookie) {
    assert.equal(record.stored, null);
    return { decision: record.decision, cookie: null, cmpRecord: null, cookieNames };
  }
  const stored = JSON.parse(decodeURIComponent(cookie.value));
  const ids = Object.keys(stored).length === 1 ? [fixtureService] : granularityServiceIds;
  assert.deepEqual(Object.keys(stored).sort(),[...ids].sort());
  assert.ok(ids.every(id => typeof stored[id] === "boolean"));
  const serviceChoices = Object.fromEntries(ids.map(id => [id,stored[id] as boolean]));
  const analytics = stored[fixtureService] as boolean;
  const states = Object.values(serviceChoices);
  assert.equal(record.decision,states.every(Boolean) ? "accepted" : states.some(Boolean) ? "mixed" : "denied");
  let cmpRecord = null;
  if (record.stored) {
    const value = JSON.parse(record.stored);
    assert.equal(value.analytics, analytics);
    if (ids.length > 1) assert.deepEqual(value.serviceChoices, serviceChoices);
    assert.match(value.savedAt,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    assert.ok(Number.isFinite(Date.parse(value.savedAt)));
    cmpRecord = { location: "localStorage", key: recordKey, analytics, savedAt: String(value.savedAt), serviceChoices: value.serviceChoices ? serviceChoices : undefined };
  }
  return { decision: record.decision, cookie: { name: cookieName, analytics, serviceChoices, path: cookie.path, expiresAt: cookie.expires }, cmpRecord, cookieNames };
}

export async function observeLocalStarterChoice(page: Page, action: "accept" | "reject") {
  assertFixturePage(page, true);
  const before = await readLocalCmpChoice(page);
  assert.equal(before.decision, "undecided");
  assert.equal(before.cookie, null);
  const browserChoice = action === "accept" ? "accepted" : "denied";
  const button = page.locator("#klaro .cookie-notice").getByRole("button", {
    name: action === "accept" ? "Accept all" : "Reject all", exact: true,
  });
  const actionStartedAt = new Date().toISOString();
  await button.click();
  await page.locator(`[data-certscore-fixture-decision="${browserChoice}"]`).waitFor({ state: "attached" });
  const readback = await readLocalCmpChoice(page);
  const verifiedAt = new Date().toISOString();
  assert.equal(readback.decision, browserChoice);
  assert.equal(readback.cookie?.analytics, action === "accept");
  assert.ok(readback.cmpRecord);
  assert.ok(readback.cmpRecord.savedAt >= actionStartedAt && readback.cmpRecord.savedAt <= verifiedAt);
  assert.ok(readback.cookie);
  const remainingDays = (readback.cookie.expiresAt * 1000 - Date.parse(verifiedAt)) / 86_400_000;
  assert.ok(Math.abs(remainingDays - 30) < .01);
  return { action, actionStartedAt, verifiedAt, readback };
}

export async function observeLocalStarterGranularity(page: Page) {
  assertFixturePage(page, true);
  const url = page.url();
  const observationMs = 3_000;
  const resourceUrls = new Map(granularityServiceIds.map(service => {
    const resource = granularityResources[service];
    return [new URL(KLARO_LOOPBACK_CANARY_PATH + resource,url).href, {service, resource}];
  }));
  const requests: Response[] = [];
  const handle = (response: Response) => {
    const request = response.request();
    if (resourceUrls.has(response.url()) && request.frame() === page.mainFrame() && request.resourceType() === "fetch") {
      requests.push(response);
    }
  };
  page.on("response",handle);
  try {
    const notice = page.locator("#klaro .cookie-notice");
    const modal = page.locator("#klaro .cookie-modal");
    const expand = async () => {
      for (const [category, service] of [["analytics",fixtureService],["advertising",advertisingService]]) {
        const group = modal.locator("li.cm-purpose").filter({has:page.locator("#purpose-item-" + category)});
        const label = modal.locator(`label[for="service-item-${service}"]`);
        if (!await label.isVisible()) await group.locator(".cm-caret a").click();
        await label.waitFor({state:"visible"});
      }
    };
    const isChecked = (id: string) => modal.locator("#" + id).isChecked();
    const readServices = async () => Object.fromEntries(await Promise.all(granularityServiceIds.map(async service =>
      [service,await isChecked("service-item-" + service)]))) as ServiceChoices;
    const readCategories = async () => ({
      analytics: await isChecked("purpose-item-analytics"),
      advertising: await isChecked("purpose-item-advertising"),
    });
    const save = async (stage: string, expected: ServiceChoices) => {
      const visibleServices = await readServices();
      const visibleCategories = await readCategories();
      assert.deepEqual(visibleServices,expected);
      const start = Date.now();
      const previousRequests = requests.length;
      await modal.getByRole("button",{name:/^(Accept selected|Save choices)$/}).click();
      await modal.waitFor({state:"hidden"});
      const readback = await readLocalCmpChoice(page);
      assert.deepEqual(readback.cookie?.serviceChoices,expected);
      assert.deepEqual(readback.cmpRecord?.serviceChoices,expected);
      assert.equal(readback.decision,"mixed");
      const actionStartedAt = new Date(start).toISOString();
      const verifiedAt = new Date().toISOString();
      assert.ok(readback.cmpRecord && actionStartedAt <= readback.cmpRecord.savedAt && readback.cmpRecord.savedAt <= verifiedAt);
      await delay(observationMs);
      const observed = requests.slice(previousRequests).map(response => {
        const request = response.request();
        const details = resourceUrls.get(response.url())!;
        const afterSaveMs = Math.round(request.timing().startTime - start);
        assert.ok(afterSaveMs >= 0 && afterSaveMs <= observationMs,details.resource);
        assert.equal(response.status(),200);
        assert.ok(!request.redirectedFrom() && !response.fromServiceWorker());
        return { ...details, category: individualSelectionResources[details.resource], httpStatus: response.status(),
          afterSaveMs, expectedByChoice: expected[details.service] };
      });
      assert.equal(page.url(),url);
      assert.deepEqual((await readLocalCmpChoice(page)).cookie?.serviceChoices,expected);
      const expectedServices = ([fixtureService,performanceService] as const).filter(service => expected[service]);
      assert.deepEqual(observed.map(row => row.service).sort(),[...expectedServices,advertisingService].sort());
      return { stage, visibleServices, visibleCategories, actionStartedAt, verifiedAt, readback, requests: observed };
    };
    const open = async () => {
      await page.getByRole("button",{name:"Cookie settings",exact:true}).click();
      await expand();
    };
    const before = await readLocalCmpChoice(page);
    assert.equal(before.decision,"undecided");
    assert.equal(before.cookie,null);
    await notice.getByText("Cookie settings",{exact:true}).click();
    await expand();
    const defaults = { categories: await readCategories(), services: await readServices() };
    assert.deepEqual(defaults.categories,{analytics:false,advertising:false});
    assert.ok(Object.values(defaults.services).every(enabled => !enabled));
    await modal.locator('label[for="purpose-item-analytics"]').click();
    assert.deepEqual(await readCategories(),{analytics:true,advertising:false});
    const category = await save("analytics-category",{[fixtureService]:true,[performanceService]:true,[advertisingService]:false});
    await open();
    await modal.locator(`label[for="service-item-${performanceService}"]`).click();
    const pageviews = await save("pageviews-only",{[fixtureService]:true,[performanceService]:false,[advertisingService]:false});
    await open();
    await modal.locator(`label[for="service-item-${fixtureService}"]`).click();
    await modal.locator(`label[for="service-item-${performanceService}"]`).click();
    const performanceOnly = await save("performance-only",{[fixtureService]:false,[performanceService]:true,[advertisingService]:false});
    return { url, observationMs, defaults, steps: [category,pageviews,performanceOnly] };
  } finally {
    page.off("response",handle);
  }
}
