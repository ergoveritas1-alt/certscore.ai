import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { chromium, type Cookie, type Page } from "playwright";
import { captureKlaroBaseline, captureKlaroConfiguration, captureRenderedKlaroStorage, decodeKlaroServiceDecision, findKlaroConsentCookie, renderedKlaroStorageDecision } from "./klaro-consent-state.js";
import { verifiedCanonicalStateWrite } from "./consent-action-semantic-state.js";
import { installPostRefusalStorageWriteProbe } from "./post-refusal-storage-write-probe.js";

const configuration = {
  services: [
    { name: "required-service", required: true },
    { name: "analytics", required: false },
    { name: "optional-feedback", required: false },
  ],
  timeOrigin: 123,
};
const decode = (receipt: string) => decodeKlaroServiceDecision(encodeURIComponent(receipt), configuration);

test("a mounted programmatic Klaro view binds local storage to its rendered controls", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await installPostRefusalStorageWriteProbe(page);
    await page.route("**/*", route => route.fulfill({ contentType: "text/html", body: '<div id="consent-view"></div>' }));
    await page.goto("https://example.test/");
    await page.addScriptTag({ path: fileURLToPath(new URL(
      "../../../apps/web/public/vendor/klaro/0.7.22/klaro-no-css.js", import.meta.url)) });
    await page.evaluate(() => {
      const klaro = (window as unknown as { klaro: { render(config: unknown): void } }).klaro;
      klaro.render({ elementID: "consent-view", storageMethod: "localStorage", storageName: "test:settings:v1",
        default: false, acceptAll: true, services: [{ name: "analytics" }] });
    });
    const accept = page.locator("#klaro-cookie-notice button.cm-btn-success");
    const baseline = await captureKlaroBaseline(accept, "accept");
    assert.ok(baseline && "storageKey" in baseline);
    assert.equal(baseline.storageKey, "test:settings:v1");
    const actionAt = await page.evaluate(() => performance.timeOrigin + performance.now());
    const evidence = { context: page.context(), scope: page, actionAt, klaroBaseline: baseline };
    assert.equal(await verifiedCanonicalStateWrite(evidence), undefined);
    await accept.click();
    assert.equal(renderedKlaroStorageDecision(await captureRenderedKlaroStorage(page)), "granted");
    assert.equal((await verifiedCanonicalStateWrite(evidence))?.decision, "granted");
    await page.evaluate(() => localStorage.setItem("test:settings:v1", encodeURIComponent('{"analytics":false}')));
    assert.equal(renderedKlaroStorageDecision(await captureRenderedKlaroStorage(page)), undefined);
    assert.equal(await verifiedCanonicalStateWrite(evidence), undefined);
  } finally {
    await browser.close();
  }
});

test("the serialized Klaro reader works in a browser realm without the tsx helper", async () => {
  const window: Record<string, unknown> = { klaro: {}, klaroConfig: { services: configuration.services } };
  window.top = window;
  const page = { evaluate: async (script: string) =>
    runInNewContext(script, { window, performance: { timeOrigin: configuration.timeOrigin } }),
  } as unknown as Page;
  assert.deepEqual(JSON.parse(JSON.stringify(await captureKlaroConfiguration(page))), configuration);
  assert.equal(Object.hasOwn(window, "__name"), false);
});

test("same-page Klaro confirmation can bind a named, path-scoped cookie", async () => {
  const klaroConfig = { services: configuration.services, storageName: "example_choices", cookiePath: "/audit/" };
  const window: Record<string, unknown> = { klaro: {}, klaroConfig };
  window.top = window;
  const location = { pathname: "/audit/clean.html" };
  const page = { evaluate: async (script: string) =>
    runInNewContext(script, { window, location, performance: { timeOrigin: configuration.timeOrigin } }),
  } as unknown as Page;
  assert.equal(await captureKlaroConfiguration(page), undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(await captureKlaroConfiguration(page, true))), {
    ...configuration, cookieName: "example_choices", cookiePath: "/audit/",
  });
  location.pathname = "/audit-other/clean.html";
  assert.equal(await captureKlaroConfiguration(page, true), undefined);
  location.pathname = "/audit/clean.html";
  window.klaroConfig = { ...klaroConfig, cookieDomain: "example.com" };
  assert.equal(await captureKlaroConfiguration(page, true), undefined);
});

test("Klaro decodes only a complete decision over the configured optional services", () => {
  assert.equal(decode('{"required-service":true,"analytics":false,"optional-feedback":false}'), "denied");
  assert.equal(decode('{"required-service":true,"analytics":true,"optional-feedback":true}'), "granted");
  assert.equal(decode('{"required-service":true,"analytics":false,"optional-feedback":true}'), "mixed");
  for (const receipt of [
    '{"analytics":false,"optional-feedback":false}',
    '{"required-service":true,"analytics":false,"optional-feedback":false,"unknown":false}',
    '{"required-service":false,"analytics":false,"optional-feedback":false}',
    '{"required-service":true,"analytics":true,"analytics":false,"optional-feedback":false}',
    '{"required-service":true,"analytics":"false","optional-feedback":false}',
    '"denied"',
  ]) assert.equal(decode(receipt), undefined, receipt);
});

test("same-visit readback accepts only the uniquely scoped configured Klaro cookie", () => {
  const scoped = { ...configuration, cookieName: "example_choices", cookiePath: "/audit/" };
  const url = "https://example.test/audit/clean.html";
  const cookie: Cookie = { name: "example_choices", value: "", domain: "example.test", path: "/audit/",
    httpOnly: false, secure: true, sameSite: "Lax", expires: -1 };
  assert.equal(findKlaroConsentCookie([cookie], url, scoped), cookie);
  assert.equal(findKlaroConsentCookie([cookie, { ...cookie, path: "/" }], url, scoped), undefined);
  for (const wrong of [{ path: "/" }, { domain: ".example.test" }, { httpOnly: true }, { partitionKey: "https://other.test" }]) {
    assert.equal(findKlaroConsentCookie([{ ...cookie, ...wrong }], url, scoped), undefined);
  }
});
