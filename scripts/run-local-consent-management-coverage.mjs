import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";
import { startLocalConsentCoverageFixture } from "../infra/aws/ergoveritas-canary/.well-known/certscore-canary/cross-page-reject-klaro-v1/local-consent-coverage-fixture.mjs";

const requireScanner = createRequire(new URL("../packages/certscore-scan-core/package.json", import.meta.url));
const { chromium } = requireScanner("playwright");
const output = process.argv[2];
if (!output) throw new Error("Supply an output path for the local evidence JSON");

const categories = ["analytics", "advertising"];
const cookieName = "fixture_consent_coverage";
const serviceFiles = ["analytics.json", "advertising.json", "unlisted.json"];
const browser = await chromium.launch({ headless: true, args: ["--no-proxy-server"] });

async function observe({ url }, variant) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(4_000);
  const approved = new Set(["", "privacy.html", "fixture.js", "klaro.js", ...serviceFiles]
    .map(path => new URL(path, url).href));
  await context.route("**/*", route => {
    const request = route.request();
    return request.method() === "GET" && !request.redirectedFrom() && approved.has(request.url())
      ? route.continue() : route.abort();
  });
  const requests = new Set();
  page.on("response", response => {
    const file = response.url().slice(url.length);
    if (approved.has(response.url()) && serviceFiles.includes(file) && response.status() === 200) requests.add(file);
  });
  const notice = page.locator("#klaro .cookie-notice");
  const options = page.locator("#klaro .cookie-modal");
  const choices = async () => Object.fromEntries(await Promise.all(categories.map(async name =>
    [name, await options.locator(`#purpose-item-${name}`).isChecked()]
  )));
  const go = async path => {
    const response = await page.goto(new URL(path, url).href);
    assert.equal(response?.status(), 200);
    await page.locator('body[data-fixture-ready="true"]').waitFor();
  };
  const saved = async () => {
    const cookie = (await context.cookies(url)).find(item => item.name === cookieName);
    const record = await page.evaluate(() => JSON.parse(localStorage.getItem("fixture_consent_decision") ?? "null"));
    const choice = cookie && JSON.parse(decodeURIComponent(cookie.value));
    return { choice, expiresAt: cookie?.expires ?? null, record };
  };
  try {
    await go("");
    await notice.waitFor();
    await notice.getByRole("button", { name: "Reject all", exact: true }).waitFor();
    const [policy] = await Promise.all([
      page.waitForResponse(response => response.url() === new URL("privacy.html", url).href),
      notice.getByRole("link", { name: "Privacy notice", exact: true }).click(),
    ]);
    assert.equal(policy.status(), 200);
    await page.getByRole("heading", { name: "Privacy notice", exact: true }).waitFor();
    assert.equal((await context.cookies(url)).some(item => item.name === cookieName), false);
    await go("");
    await notice.getByText("Cookie settings", { exact: true }).click();
    await options.waitFor();
    const defaults = await choices();
    assert.deepEqual(defaults, { analytics: false, advertising: variant === "A_dirty" });
    const disclosureRows = await options.getByRole("table", { name: "Cookie and service disclosures" })
      .locator("tbody tr").evaluateAll(rows => rows.map(row => {
        const [cookie, service, provider, purpose, duration] = [...row.cells].map(cell => cell.textContent.trim());
        return { cookie, service, provider, purpose, duration };
      }));
    assert.equal(disclosureRows.length, 2);
    assert.deepEqual(disclosureRows.map(row => row.cookie), ["fixture_demo_analytics", "fixture_demo_advertising"]);
    const completeDisclosure = disclosureRows.every(row => Object.values(row).every(Boolean));
    assert.equal(completeDisclosure, variant === "A_clean");
    // Collect the same-page Accept inventory and verify the same-page Reject.
    await context.clearCookies();
    requests.clear();
    await go("");
    await notice.getByRole("button", { name: "Accept all", exact: true }).click();
    const expectedFiles = variant === "A_clean" ? serviceFiles.slice(0, 2) : serviceFiles;
    const deadline = Date.now() + 4_000;
    while (!expectedFiles.every(file => requests.has(file)) && Date.now() < deadline) await delay(50);
    const detectedRequests = [...requests].sort();
    const cookieEvidence = (await context.cookies(url)).filter(item => item.name.startsWith("fixture_demo_"))
      .map(({ name, expires }) => ({ name, expires }));
    const detectedCookies = cookieEvidence.map(item => item.name).sort();
    const unmatchedCookies = detectedCookies.filter(name => !disclosureRows.some(row => row.cookie === name));
    const serviceByFile = { "analytics.json": "Demo analytics", "advertising.json": "Demo advertising", "unlisted.json": "Unlisted fixture service" };
    const detectedServices = detectedRequests.map(file => serviceByFile[file]);
    const unmatchedServices = detectedServices.filter(name => !disclosureRows.some(row => row.service === name));
    assert.deepEqual(detectedRequests, variant === "A_clean" ? serviceFiles.slice(0, 2).sort() : [...serviceFiles].sort());
    assert.deepEqual(detectedCookies, variant === "A_clean" ? ["fixture_demo_advertising", "fixture_demo_analytics"]
      : ["fixture_demo_advertising", "fixture_demo_analytics", "fixture_demo_unlisted"]);
    await context.clearCookies();
    await go("");
    await notice.getByRole("button", { name: "Reject all", exact: true }).click();
    await notice.waitFor({ state: "hidden" });
    const rejected = await saved();
    assert.deepEqual(rejected.choice, { analytics: false, advertising: false });
    return {
      variant, firstLayer: { bannerObserved: true, rejectControlObserved: true, privacyStatus: policy.status(), choiceCookieAbsentOnPrivacyPage: true },
      defaults, disclosures: { completeDisclosure, rows: disclosureRows },
      inventory: { detectedCookies, cookieEvidence, detectedServices, detectedRequests, unmatchedCookies, unmatchedServices },
      rejected,
    };
  } finally {
    await context.close();
  }
}

try {
  const cases = [];
  for (const variant of ["clean", "dirty"]) {
    const fixture = await startLocalConsentCoverageFixture(variant);
    try {
      cases.push(await observe(fixture, variant === "clean" ? "A_clean" : "A_dirty"));
    } finally {
      await fixture.close();
    }
  }
  await writeFile(output, JSON.stringify({
    verificationId: "localhost-consent-management-direct-evidence",
    capturedAt: new Date().toISOString(),
    chromium: browser.version(),
    scope: "Two isolated loopback Klaro fixtures with synthetic cookies and request markers. No production scan, credentials, or external requests.",
    cases,
  }, null, 2) + "\n");
} finally {
  await browser.close();
}
