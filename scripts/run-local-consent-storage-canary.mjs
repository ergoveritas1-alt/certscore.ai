import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";

const output = process.argv[2];
if (!output || process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API) {
  throw new Error("Supply an evidence output path and run locally.");
}
const requireScanner = createRequire(new URL("../packages/certscore-scan-core/package.json", import.meta.url));
const { chromium } = requireScanner("playwright");
const fixtureRoot = new URL("../infra/aws/ergoveritas-canary/.well-known/certscore-canary/cross-page-reject-klaro-v1/", import.meta.url);
const [klaro, fixtureClient] = await Promise.all([
  readFile(new URL("../../../../ergoveritas-navigation/consent/klaro-0.7.21.js", fixtureRoot)),
  readFile(new URL("./local-consent-storage-client.js", fixtureRoot)),
]);
const services = ["analytics_pageviews", "analytics_performance", "advertising"];
const none = Object.fromEntries(services.map(name => [name, false]));
const all = Object.fromEntries(services.map(name => [name, true]));
const markerCookie = "fixture_analytics_marker";
const choiceCookie = "fixture_service_choice";
const declaredMarkerLifetimeMs = 4_000;
const servers = [];
let browser;

async function listen(handler) {
  const server = createServer(handler);
  servers.push(server);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return `http://127.0.0.1:${server.address().port}`;
}

function reply(response, type, body, headers = {}) {
  response.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store", ...headers }).end(body);
}

function pageHtml(variant, shortChoice, collector) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Local consent storage fixture</title>
    <body data-variant="${variant}" data-short-choice="${shortChoice}" data-collector="${collector}">
      <main><h1>Local consent storage fixture</h1><button id="settings" type="button">Manage consent</button></main>
      <p>The declared analytics marker lifetime is 4 seconds in this fixture.</p><div id="klaro"></div>
      <script defer src="/klaro.js"></script><script defer src="/fixture.js"></script>
    </body></html>`;
}

async function withPage(site, collector, variant, shortChoice, run) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(5_000);
    const prefix = `${site}/${variant}/${shortChoice ? "short/" : ""}`;
    const visits = [prefix, `${prefix}return.html`];
    const collectorUrls = new Map(services.flatMap(name => ["startup", "choice"].map(phase =>
      [`${collector}/${variant}/${name}?phase=${phase}`, { service: name, phase }])));
    const approved = new Set([...visits, `${site}/klaro.js`, `${site}/fixture.js`, ...collectorUrls.keys()]);
    await context.route("**/*", route => {
      const request = route.request();
      return request.method() === "GET" && !request.redirectedFrom() && approved.has(request.url())
        ? route.continue() : route.abort();
    });
    const observed = [];
    page.on("response", response => {
      if (collectorUrls.has(response.url())) observed.push(response);
    });
    let responseOffset = 0;
    const drain = async () => {
      await page.evaluate(() => window.fixtureIdle());
      const current = observed.slice(responseOffset);
      responseOffset = observed.length;
      return Promise.all(current.map(async response => {
        assert.equal(response.status(), 200);
        assert.equal((await response.serverAddr())?.ipAddress, "127.0.0.1");
        return { ...collectorUrls.get(response.url()), url: response.url(), status: response.status() };
      }));
    };
    const go = async (later = false) => {
      assert.equal((await page.goto(visits[Number(later)]))?.status(), 200);
      await page.locator('body[data-fixture-ready="true"]').waitFor();
      return drain();
    };
    const banner = page.locator("#klaro .cookie-notice");
    const modal = page.locator("#klaro .cookie-modal");
    const manage = page.getByRole("button", { name: "Manage consent", exact: true });
    const cookie = async name => (await context.cookies(prefix)).find(row => row.name === name);
    const saved = async () => {
      const record = await cookie(choiceCookie);
      return record ? { choices: JSON.parse(decodeURIComponent(record.value)), expiresAt: record.expires } : null;
    };
    const storage = () => page.evaluate(() => ({
      aggregatePresent: localStorage.getItem("fixture_analytics_aggregate") !== null,
      advertisingId: localStorage.getItem("fixture_advertising_visitor"),
    }));
    return await run({ page, variant, drain, go, banner, modal, manage, cookie, saved, storage });
  } finally {
    await context.close();
  }
}

async function observe({ page, variant, drain, go, banner, modal, manage, cookie, saved, storage }) {
  const dirty = variant === "dirty";
  const beforeChoice = await go();
  await banner.waitFor();
  assert.equal(await saved(), null);
  assert.deepEqual(beforeChoice.map(row => row.service), dirty ? ["advertising"] : []);
  assert.ok(beforeChoice.every(row => row.phase === "startup"));
  assert.match(await page.locator("main + p").innerText(), /lifetime is 4 seconds/);
  const initialId = (await storage()).advertisingId;
  assert.equal(Boolean(initialId), dirty);
  if (dirty) assert.match(initialId, /^fixture-[\da-f-]{36}$/);

  const open = async () => {
    await manage.click();
    await modal.waitFor();
  };
  const select = async choices => {
    for (const service of services) {
      const toggle = modal.locator(`#service-item-${service}`);
      if (await toggle.isChecked() !== choices[service]) await modal.locator(`label[for="service-item-${service}"]`).click();
    }
    for (const service of services) assert.equal(await modal.locator(`#service-item-${service}`).isChecked(), choices[service]);
    const startedAt = Date.now();
    await modal.getByRole("button", { name: /^(Accept selected|Save choices)$/ }).click();
    await modal.waitFor({ state: "hidden" });
    const readback = await saved();
    assert.deepEqual(readback?.choices, choices);
    return { startedAt, readback, requests: await drain() };
  };
  await banner.getByText("Cookie settings", { exact: true }).click();
  const performanceOnly = await select({ ...none, analytics_performance: true });
  assert.deepEqual(performanceOnly.requests.map(row => row.service), ["analytics_performance"]);
  await open();
  const pageviewsOnly = await select({ ...none, analytics_pageviews: true });
  assert.deepEqual(pageviewsOnly.requests.map(row => row.service), ["analytics_pageviews"]);
  const marker = await cookie(markerCookie);
  assert.ok(marker);
  const markerLifetimeMs = marker.expires * 1_000 - pageviewsOnly.startedAt;
  assert.ok(Math.abs(markerLifetimeMs - (dirty ? 86_400_000 : declaredMarkerLifetimeMs)) < 1_500);
  const storageAfterSelection = await storage();
  assert.equal(storageAfterSelection.aggregatePresent, !dirty);

  const checkAt = pageviewsOnly.startedAt + declaredMarkerLifetimeMs + 500;
  await new Promise(resolve => setTimeout(resolve, Math.max(0, checkAt - Date.now())));
  const markerAfterLimit = Boolean(await cookie(markerCookie));
  assert.equal(markerAfterLimit, dirty);
  const aggregateAfterLimit = (await storage()).aggregatePresent;
  assert.equal(aggregateAfterLimit, false);

  await open();
  const accepted = await select(all);
  assert.ok(Math.abs(accepted.readback.expiresAt * 1_000 - accepted.startedAt - (dirty ? 240 : 30) * 86_400_000) < 2_000);
  assert.ok(await cookie(markerCookie));
  const beforeWithdrawal = await go(true);
  assert.ok(beforeWithdrawal.some(row => row.service === "analytics_pageviews"));
  assert.deepEqual(await saved(), accepted.readback);
  assert.equal(await modal.isVisible(), false);
  await open();
  const withdrawn = await select(none);
  assert.ok(Math.abs(withdrawn.readback.expiresAt * 1_000 - withdrawn.startedAt - (dirty ? 240 : 30) * 86_400_000) < 2_000);
  assert.deepEqual(withdrawn.requests, []);
  const markerAfterWithdrawal = Boolean(await cookie(markerCookie));
  const storageAfterWithdrawal = await storage();
  assert.equal(markerAfterWithdrawal, dirty);
  assert.equal(storageAfterWithdrawal.aggregatePresent, false);
  const afterReturn = await go();
  const returnReadback = await saved();
  const promptVisible = await banner.isVisible();
  const manageVisible = await manage.isVisible();
  assert.deepEqual(afterReturn.map(row => row.service), dirty ? ["advertising"] : []);
  assert.deepEqual(returnReadback, withdrawn.readback);
  assert.equal(promptVisible, false);
  assert.equal(await modal.isVisible(), false);
  assert.equal(manageVisible, true);
  const storageOnReturn = await storage();
  const idPersisted = initialId !== null && initialId === storageAfterWithdrawal.advertisingId && initialId === storageOnReturn.advertisingId;
  assert.equal(idPersisted, dirty);
  return {
    variant: dirty ? "A_dirty" : "A_clean",
    beforeChoice,
    selections: { performanceOnly, pageviewsOnly },
    storage: { declaredMarkerLifetimeMs, markerLifetimeMs, markerExpiresAt: marker.expires, markerAfterLimit, aggregateAfterLimit,
      markerAfterWithdrawal, markerOnReturn: Boolean(await cookie(markerCookie)),
      aggregatePresentAfterSelection: storageAfterSelection.aggregatePresent,
      aggregateOnReturn: storageOnReturn.aggregatePresent, syntheticAdvertisingIdPersisted: idPersisted },
    withdrawal: { accepted, beforeWithdrawal, withdrawn, afterReturn, returnReadback, promptVisible, manageVisible },
  };
}

async function observeExpiry({ variant, drain, go, banner, saved }, choice) {
  await go();
  await banner.getByRole("button", { name: choice === "accept" ? "Accept all" : "Reject all", exact: true }).click();
  await banner.waitFor({ state: "hidden" });
  const readback = await saved();
  assert.deepEqual(readback?.choices, choice === "accept" ? all : none);
  const requestsOnSave = await drain();
  const beforeExpiryPromptHidden = !(await banner.isVisible());
  await new Promise(resolve => setTimeout(resolve, Math.max(0, readback.expiresAt * 1_000 + 300 - Date.now())));
  const afterExpiry = await saved();
  assert.equal(afterExpiry, null);
  const requests = await go(true);
  const promptVisible = await banner.isVisible();
  assert.equal(promptVisible, true);
  assert.equal(await saved(), null);
  assert.deepEqual(requests.map(row => row.service), variant === "dirty" ? ["advertising"] : []);
  return { choice, readback, beforeExpiryPromptHidden, choicePresentAfterExpiry: false, promptVisible, requestsOnSave, requests };
}

try {
  const collector = await listen((request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    const [, variant, service] = url.pathname.split("/");
    if (request.method !== "GET" || request.headers.origin !== site || !["clean", "dirty"].includes(variant) ||
      !services.includes(service) || !["startup", "choice"].includes(url.searchParams.get("phase"))) return response.writeHead(404).end();
    reply(response, "application/json", '{"synthetic":true}', { "Access-Control-Allow-Origin": site });
  });
  const site = await listen((request, response) => {
    if (request.method !== "GET") return response.writeHead(404).end();
    if (request.url === "/klaro.js") return reply(response, "text/javascript", klaro);
    if (request.url === "/fixture.js") return reply(response, "text/javascript", fixtureClient);
    const match = /^\/(clean|dirty)\/(short\/)?(?:return\.html)?$/.exec(request.url);
    if (!match) return response.writeHead(404).end();
    reply(response, "text/html; charset=utf-8", pageHtml(match[1], Boolean(match[2]), collector), {
      "Content-Security-Policy": `default-src 'none'; script-src 'self'; connect-src ${collector}; style-src 'unsafe-inline'; base-uri 'none'`,
    });
  });
  browser = await chromium.launch({ args: ["--no-proxy-server", "--disable-background-networking",
    "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"] });
  const cases = await Promise.all(["clean", "dirty"].map(async variant => {
    const [observations, shortChoiceExpiry] = await Promise.all([
      withPage(site, collector, variant, false, observe),
      Promise.all(["accept", "reject"].map(choice =>
        withPage(site, collector, variant, true, session => observeExpiry(session, choice)))),
    ]);
    return { ...observations, shortChoiceExpiry };
  }));
  await writeFile(output, JSON.stringify({
    verificationId: "localhost-consent-storage-direct-evidence",
    capturedAt: new Date().toISOString(),
    chromium: browser.version(),
    scope: "Only known synthetic loopback services. No personal data, real third parties or browser storage values retained. The 5-second control tests browser expiry and re-prompting; it does not simulate waiting 30 or 240 days.",
    cases,
  }, null, 2) + "\n");
} finally {
  await browser?.close();
  await Promise.all(servers.map(server => new Promise(resolve => {
    server.close(resolve);
    server.closeAllConnections();
  })));
}
