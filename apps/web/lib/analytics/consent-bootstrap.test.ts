import assert from "node:assert/strict";
import test from "node:test";
import { createGoogleAnalytics, googleAnalyticsPagePath } from "./consent-bootstrap";
import { isAnalyticsBlocked } from "./consent-shared";

function browser(hostname = "certscore.ai") {
  const scripts: Array<Pick<HTMLScriptElement, "src" | "referrerPolicy">> = [];
  const location = { hostname, origin: `https://${hostname}`, pathname: "/pricing" };
  const window = { location, dataLayer: [] as IArguments[] };
  Object.defineProperty(globalThis, "window", { configurable: true, value: window });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({}), head: { append: (script: typeof scripts[number]) => scripts.push(script) } }
  });
  return { window, location, scripts, calls: () => window.dataLayer.map((args) => Array.from(args)) };
}

test("the production tag stays off on localhost and other preview domains", () => {
  for (const hostname of ["localhost", "127.0.0.1", "preview.certscore.ai", "certscore.ai.example.com"]) {
    const result = browser(hostname);
    createGoogleAnalytics("G-TEST")(true);
    assert.equal(result.scripts.length, 0);
    assert.deepEqual(result.calls(), []);
  }
});

test("Google uses basic consent mode and loads once after analytics-only consent", () => {
  const result = browser();
  const sync = createGoogleAnalytics("G-TEST");
  sync(false);
  assert.equal(Reflect.get(result.window, "ga-disable-G-TEST"), true);
  assert.deepEqual(result.calls(), []);
  assert.equal(result.scripts.length, 0);

  sync(true);
  sync(true);
  assert.equal(result.scripts.length, 1);
  assert.equal(result.scripts[0]?.referrerPolicy, "no-referrer");
  assert.equal(result.scripts[0]?.src, "https://www.googletagmanager.com/gtag/js?id=G-TEST");
  assert.deepEqual(result.calls().slice(0, 2), [
    ["consent", "default", { ad_personalization: "denied", ad_storage: "denied", ad_user_data: "denied", analytics_storage: "denied" }],
    ["consent", "update", { ad_personalization: "denied", ad_storage: "denied", ad_user_data: "denied", analytics_storage: "granted" }]
  ]);
  const config = result.calls().find((call) => call[0] === "config")?.[2];
  assert.equal(config.allow_google_signals, false);
  assert.equal(config.allow_ad_personalization_signals, false);
  assert.equal(config.send_page_view, false);
  assert.equal(result.calls().filter((call) => call[1] === "page_view").length, 1);

  sync(false);
  assert.equal(Reflect.get(result.window, "ga-disable-G-TEST"), true);
  assert.equal(result.calls().at(-1)?.[2].analytics_storage, "denied");
  result.location.pathname = "/contact";
  sync(false);
  assert.equal(result.calls().filter((call) => call[1] === "page_view").length, 1);
  sync(true);
  assert.equal(result.calls().filter((call) => call[1] === "page_view").length, 2);
  assert.equal(result.scripts.length, 1);
});

test("manual page views omit private route details and campaign exclusions stay in place", () => {
  for (const [pathname, gpc] of [["/pilot30", true], ["/pilot30/activate", false], ["/black-friday", true], ["/black-friday/apply", true], ["/black-friday/activate", false], ["/calibration/consent-controls", false]] as const) {
    assert.equal(isAnalyticsBlocked(pathname, gpc), true, pathname);
  }
  assert.equal(isAnalyticsBlocked("/pilot30", false), false);
  assert.equal(googleAnalyticsPagePath("/pricing?utm_source=private#section"), "/pricing");
  assert.equal(googleAnalyticsPagePath("/preview/private-reference?email=person@example.test"), "/preview/:detail");
});

test("California measurement uses its own destination and an opt-in does not repeat the page view", () => {
  const result = browser();
  const sync = createGoogleAnalytics("G-PRIMARY", "G-CALIFORNIA");
  sync(false, true);
  assert.match(result.scripts[0]!.src, /id=G-CALIFORNIA$/);
  assert.equal(Reflect.get(result.window, "ga-disable-G-PRIMARY"), true);
  assert.equal(Reflect.get(result.window, "ga-disable-G-CALIFORNIA"), false);
  const config = result.calls().find(call => call[0] === "config")?.[2];
  assert.equal(config.groups, "california_page_views");
  assert.equal(config.restricted_data_processing, true);
  assert.equal(result.calls().at(-1)?.[2].send_to, "G-CALIFORNIA");
  sync(true);
  assert.equal(Reflect.get(result.window, "ga-disable-G-CALIFORNIA"), false);
  assert.equal(Reflect.get(result.window, "ga-disable-G-PRIMARY"), false);
  assert.equal(result.calls().filter(call => call[1] === "page_view").length, 1);
  result.location.pathname = "/pricing/next";
  sync(true);
  assert.equal(result.calls().at(-1)?.[1].page_title, "/pricing/next");
  assert.equal(result.calls().filter(call => call[1] === "page_view").length, 1);
  sync(false);
  assert.equal(Reflect.get(result.window, "ga-disable-G-CALIFORNIA"), true);
  assert.equal(Reflect.get(result.window, "ga-disable-G-PRIMARY"), true);
});
